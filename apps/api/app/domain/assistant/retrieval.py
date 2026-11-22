"""Retrieve verified scholarship records for grounded assistant answers.

Only records that an administrator has verified are eligible to become context.
The ranking is deliberately simple and deterministic; it is not an eligibility
or relevance decision about the student.
"""

from collections import defaultdict
from dataclasses import dataclass
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Scholarship, ScholarshipRule


@dataclass(frozen=True)
class SourceRule:
    """One published rule, copied into a UI-independent value object."""

    field: str
    operator: str
    value_json: dict | None
    source: str | None


@dataclass(frozen=True)
class SourceRecord:
    """A verified record that may be cited in an answer."""

    id: UUID
    slug: str
    title: str
    official_url: str
    source_name: str
    description: str | None
    rules: tuple[SourceRule, ...]


def _rule_text(rule: SourceRule) -> str:
    value = rule.value_json if rule.value_json is not None else ""
    return f"{rule.field} {rule.operator} {value}".strip()


def rank_sources(
    sources: tuple[SourceRecord, ...], question: str, limit: int = 5
) -> tuple[SourceRecord, ...]:
    """Rank by overlap between the question and published, verified text."""

    tokens = {token for token in question.casefold().split() if len(token) > 2}
    if not tokens:
        return sources[:limit]

    scored: list[tuple[int, str, SourceRecord]] = []
    for source in sources:
        text = " ".join(
            [
                source.title,
                source.source_name,
                source.description or "",
                *[_rule_text(rule) for rule in source.rules],
            ]
        ).casefold()
        score = sum(1 for token in tokens if token in text)
        scored.append((score, source.title, source))

    scored.sort(key=lambda item: (-item[0], item[1]))
    return tuple(item[2] for item in scored[:limit])


async def verified_sources(db: AsyncSession) -> tuple[SourceRecord, ...]:
    """Load every verified scholarship with its published rules."""

    scholarships = list(
        await db.scalars(
            select(Scholarship)
            .where(Scholarship.verification_status == "verified")
            .order_by(Scholarship.title)
        )
    )
    if not scholarships:
        return ()

    ids = [scholarship.id for scholarship in scholarships]
    rule_rows = list(
        await db.scalars(
            select(ScholarshipRule)
            .where(ScholarshipRule.scholarship_id.in_(ids))
            .order_by(ScholarshipRule.created_at, ScholarshipRule.id)
        )
    )
    rules_by_id: dict[UUID, list[SourceRule]] = defaultdict(list)
    for row in rule_rows:
        rules_by_id[row.scholarship_id].append(
            SourceRule(
                field=row.field,
                operator=row.operator,
                value_json=row.value_json,
                source=row.source,
            )
        )

    return tuple(
        SourceRecord(
            id=scholarship.id,
            slug=scholarship.slug,
            title=scholarship.title,
            official_url=scholarship.official_url,
            source_name=scholarship.source_name,
            description=scholarship.description,
            rules=tuple(rules_by_id.get(scholarship.id, ())),
        )
        for scholarship in scholarships
    )
