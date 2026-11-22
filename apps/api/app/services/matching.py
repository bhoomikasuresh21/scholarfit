"""Bridge between stored profiles/rules and the pure eligibility engine.

This module owns all I/O. The fuzzy-free rule evaluation itself stays in
``app.domain.eligibility``: no LLM, no heuristics, no hidden criteria.
"""

from collections.abc import Iterable, Mapping
from dataclasses import replace
from typing import Any
from uuid import UUID

from sqlalchemy import exists, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.sql import Select

from app.db.models import (
    ClassificationCategory,
    Scholarship,
    ScholarshipClassification,
    ScholarshipRule,
    StudentProfile,
)
from app.domain.eligibility import (
    EligibilityRule,
    EligibilityStatus,
    RuleOperator,
    evaluate,
)
from app.schemas.match import CriterionRead, MatchFilters, MatchResult
from app.schemas.student import StudentProfileRead

FILTER_DIMENSIONS = (
    "education_level",
    "scholarship_type",
    "student_group",
    "geographic_coverage",
    "provider",
    "course_field",
)


class ProfileNotFoundError(Exception):
    """Raised when a match is requested for a profile that does not exist."""


def profile_to_mapping(profile: Any) -> dict[str, Any]:
    """Convert an ORM profile into the exact field names used by rules."""

    return StudentProfileRead.model_validate(profile).model_dump(mode="json")


def rules_from_records(rows: Iterable[ScholarshipRule]) -> tuple[EligibilityRule, ...]:
    """Turn stored rule rows into the engine's frozen dataclasses."""

    return tuple(
        EligibilityRule(
            field=row.field,
            operator=RuleOperator(row.operator),
            value=row.value_json,
            required=row.required,
            source=row.source,
        )
        for row in rows
    )


def apply_filters(
    statement: Select[Any],
    filters: Mapping[str, list[str] | None],
    q: str | None = None,
) -> Select[Any]:
    """Reuse the discovery filter semantics for the candidate list only."""

    for dimension in FILTER_DIMENSIONS:
        values = filters.get(dimension)
        if not values:
            continue
        codes = {
            code.strip()
            for value in values
            for code in value.split(",")
            if code.strip()
        }
        if not codes:
            continue
        statement = statement.where(
            exists().where(
                ScholarshipClassification.scholarship_id == Scholarship.id,
                ScholarshipClassification.category_id == ClassificationCategory.id,
                ClassificationCategory.dimension == dimension,
                ClassificationCategory.code.in_(codes),
            )
        )
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        statement = statement.where(
            or_(
                Scholarship.title.ilike(pattern),
                Scholarship.description.ilike(pattern),
            )
        )
    return statement


async def match_scholarships(
    db: AsyncSession, profile_id: UUID, filters: MatchFilters
) -> list[MatchResult]:
    """Evaluate every candidate scholarship against one saved profile."""

    profile = await db.get(StudentProfile, profile_id)
    if profile is None:
        raise ProfileNotFoundError(f"Profile {profile_id} not found")
    mapping = profile_to_mapping(profile)

    filter_values = {
        dimension: getattr(filters, dimension) for dimension in FILTER_DIMENSIONS
    }
    candidates = await db.scalars(
        apply_filters(select(Scholarship), filter_values, filters.q)
        .where(Scholarship.verification_status != "rejected")
        .order_by(Scholarship.title)
    )

    results: list[MatchResult] = []
    for scholarship in candidates:
        rows = await db.scalars(
            select(ScholarshipRule)
            .where(ScholarshipRule.scholarship_id == scholarship.id)
            .order_by(ScholarshipRule.created_at)
        )
        rules = rules_from_records(rows)
        explanation: str | None = None
        if rules:
            outcome = evaluate(rules, mapping)
        else:
            # Never invent a positive match when there are no published rules.
            outcome = replace(
                evaluate((), mapping), status=EligibilityStatus.MISSING_INFORMATION
            )
            explanation = (
                "No published rules recorded for this scholarship; "
                "eligibility cannot be decided."
            )
        results.append(
            MatchResult(
                scholarship_id=scholarship.id,
                slug=scholarship.slug,
                title=scholarship.title,
                official_url=scholarship.official_url,
                verification_status=scholarship.verification_status,
                status=outcome.status,
                criteria=[CriterionRead.model_validate(c) for c in outcome.criteria],
                matched=list(outcome.matched),
                missing=list(outcome.missing),
                not_matched=list(outcome.not_matched),
                explanation=explanation,
            )
        )
    return results
