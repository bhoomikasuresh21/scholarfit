"""Combination checks built only from published rules and match results."""

from itertools import combinations
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Scholarship, ScholarshipCombination
from app.domain.eligibility import EligibilityStatus
from app.schemas.combination import (
    CombinationRead,
    CombinationStatus,
    PairCheck,
)
from app.schemas.match import MatchFilters
from app.services.matching import match_scholarships


class ScholarshipNotFoundError(Exception):
    """Raised when a selected scholarship is missing or rejected."""


def canonical_pair(first: UUID, second: UUID) -> tuple[UUID, UUID]:
    """Return the two IDs in a stable order so a pair has one key."""

    return tuple(sorted((first, second), key=str))  # type: ignore[return-value]


def combination_to_read(
    row: ScholarshipCombination,
    scholarships: dict[UUID, Scholarship],
) -> CombinationRead:
    """Build the public view with joined names, never student data."""

    first = scholarships[row.scholarship_a_id]
    second = scholarships[row.scholarship_b_id]
    return CombinationRead(
        id=row.id,
        scholarship_a_id=row.scholarship_a_id,
        scholarship_b_id=row.scholarship_b_id,
        scholarship_a_slug=first.slug,
        scholarship_b_slug=second.slug,
        allowed=row.allowed,
        notes=row.notes,
        source=row.source,
        created_at=row.created_at,
    )


async def check_combinations(
    db: AsyncSession,
    profile_id: UUID,
    scholarship_ids: list[UUID],
) -> list[PairCheck]:
    """Return one result per selected pair, using explicit rules only."""

    unique_ids = list(dict.fromkeys(scholarship_ids))
    selected = await db.scalars(
        select(Scholarship).where(
            Scholarship.id.in_(unique_ids),
            Scholarship.verification_status != "rejected",
        )
    )
    scholarships = {row.id: row for row in selected}
    if len(scholarships) != len(unique_ids):
        raise ScholarshipNotFoundError("Scholarship not found")

    matches = {
        result.scholarship_id: result
        for result in await match_scholarships(db, profile_id, MatchFilters())
    }

    rule_rows = await db.scalars(
        select(ScholarshipCombination).where(
            ScholarshipCombination.scholarship_a_id.in_(unique_ids),
            ScholarshipCombination.scholarship_b_id.in_(unique_ids),
        )
    )
    rules = {
        canonical_pair(row.scholarship_a_id, row.scholarship_b_id): row
        for row in rule_rows
    }

    results: list[PairCheck] = []
    for first, second in combinations(unique_ids, 2):
        key = canonical_pair(first, second)
        rule = rules.get(key)
        a = scholarships[first]
        b = scholarships[second]
        a_match = matches.get(first)
        b_match = matches.get(second)

        if rule is None:
            status = CombinationStatus.UNKNOWN
            explanation = (
                "No published combination rule is recorded for this pair; "
                "ScholarFit will not guess."
            )
        elif rule.allowed:
            status = CombinationStatus.ALLOWED
            explanation = (
                "A published rule allows these scholarships to be held together."
            )
        else:
            status = CombinationStatus.NOT_ALLOWED
            explanation = (
                "A published rule says these scholarships cannot be held together."
            )

        results.append(
            PairCheck(
                scholarship_a_id=key[0],
                scholarship_b_id=key[1],
                scholarship_a_slug=scholarships[key[0]].slug,
                scholarship_b_slug=scholarships[key[1]].slug,
                scholarship_a_title=a.title,
                scholarship_b_title=b.title,
                a_status=a_match.status
                if a_match
                else EligibilityStatus.MISSING_INFORMATION,
                b_status=b_match.status
                if b_match
                else EligibilityStatus.MISSING_INFORMATION,
                combination_status=status,
                allowed=None if rule is None else rule.allowed,
                source=None if rule is None else rule.source,
                notes=None if rule is None else rule.notes,
                explanation=explanation,
            )
        )
    return results
