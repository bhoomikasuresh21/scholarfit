"""Bulk import with validation and per-row error reporting.

Imported records are always ``unverified``. The importer never guesses a
deadline, rule or official source, and it never verifies its own data.
"""

from collections.abc import Iterable
from dataclasses import dataclass, field
from uuid import uuid4

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import record_audit
from app.db.models import (
    ClassificationCategory,
    Scholarship,
    ScholarshipClassification,
    ScholarshipRule,
    User,
)
from app.schemas.scholarship import ScholarshipCreate


@dataclass(frozen=True)
class ImportIssue:
    """One row that could not be imported, with a student-safe explanation."""

    row: int
    slug: str | None
    message: str


@dataclass
class ImportReport:
    """What happened during an import. ``created`` means "would create" in a dry run."""

    created: int = 0
    skipped: int = 0
    failed: int = 0
    dry_run: bool = False
    issues: list[ImportIssue] = field(default_factory=list)


def _validation_message(error: ValidationError) -> str:
    parts: list[str] = []
    for item in error.errors()[:3]:
        location = ".".join(str(part) for part in item["loc"])
        parts.append(f"{location}: {item['msg']}")
    return "; ".join(parts)


async def import_scholarships(
    db: AsyncSession,
    rows: Iterable[object],
    *,
    actor: User | None,
    dry_run: bool = False,
) -> ImportReport:
    """Validate and insert records without ever auto-verifying them.

    The caller owns the transaction. Each row uses a savepoint so one bad record
    does not discard the rest of the batch.
    """

    report = ImportReport(dry_run=dry_run)
    categories = {
        (category.dimension, category.code): category
        for category in await db.scalars(
            select(ClassificationCategory).where(
                ClassificationCategory.is_active.is_(True)
            )
        )
    }
    existing_slugs = set(await db.scalars(select(Scholarship.slug)))
    existing_urls = {
        url: slug
        for url, slug in await db.execute(
            select(Scholarship.official_url, Scholarship.slug)
        )
    }

    for index, raw in enumerate(rows, start=1):
        slug_hint = raw.get("slug") if isinstance(raw, dict) else None
        try:
            payload = ScholarshipCreate.model_validate(raw)
        except ValidationError as error:
            report.failed += 1
            report.issues.append(
                ImportIssue(
                    row=index,
                    slug=str(slug_hint) if slug_hint else None,
                    message=_validation_message(error),
                )
            )
            continue

        if payload.slug in existing_slugs:
            report.skipped += 1
            report.issues.append(
                ImportIssue(
                    row=index,
                    slug=payload.slug,
                    message="A scholarship with this slug already exists; skipped.",
                )
            )
            continue
        if payload.official_url in existing_urls:
            report.failed += 1
            report.issues.append(
                ImportIssue(
                    row=index,
                    slug=payload.slug,
                    message=(
                        "This official URL is already registered as "
                        f"'{existing_urls[payload.official_url]}'."
                    ),
                )
            )
            continue

        missing = [
            f"{ref.dimension}/{ref.code}"
            for ref in payload.categories
            if (ref.dimension, ref.code) not in categories
        ]
        if missing:
            report.failed += 1
            report.issues.append(
                ImportIssue(
                    row=index,
                    slug=payload.slug,
                    message=f"Unknown or inactive category codes: {', '.join(missing)}",
                )
            )
            continue

        if dry_run:
            report.created += 1
            existing_slugs.add(payload.slug)
            existing_urls[payload.official_url] = payload.slug
            continue

        try:
            async with db.begin_nested():
                scholarship = Scholarship(
                    id=uuid4(),
                    **payload.model_dump(exclude={"categories", "rules"}),
                )
                db.add(scholarship)
                for ref in payload.categories:
                    db.add(
                        ScholarshipClassification(
                            scholarship_id=scholarship.id,
                            category_id=categories[(ref.dimension, ref.code)].id,
                        )
                    )
                for rule in payload.rules:
                    db.add(
                        ScholarshipRule(
                            scholarship_id=scholarship.id,
                            field=rule.field,
                            operator=rule.operator.value,
                            value_json=rule.value,
                            required=rule.required,
                            source=rule.source,
                        )
                    )
                await db.flush()
                record_audit(
                    db,
                    actor=actor,
                    action="scholarship.import",
                    entity_type="scholarship",
                    entity_id=scholarship.id,
                    detail={"slug": scholarship.slug},
                )
        except IntegrityError:
            report.failed += 1
            report.issues.append(
                ImportIssue(
                    row=index,
                    slug=payload.slug,
                    message="Database rejected the row as a duplicate.",
                )
            )
            continue

        report.created += 1
        existing_slugs.add(payload.slug)
        existing_urls[payload.official_url] = payload.slug

    return report


__all__ = ["ImportIssue", "ImportReport", "import_scholarships"]
