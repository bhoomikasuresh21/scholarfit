"""Deterministic guidance for renewing an awarded scholarship.

The service re-checks the scheme's published rules against the student's saved
profile. It never invents a rule, never treats a claim as proof, and never
states an official renewal decision.
"""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import RenewalRecord, Scholarship, ScholarshipRule, StudentProfile
from app.domain.documents import document_label, documents_for_rules
from app.domain.eligibility import evaluate
from app.domain.renewals import renewal_status_label
from app.schemas.renewal import RenewalCriterionRead, RenewalRead
from app.services.matching import profile_to_mapping, rules_from_records

RENEWAL_DISCLAIMER = (
    "ScholarFit renewal guidance is based only on published rules and your "
    "saved profile. It is not an official renewal decision or notice. "
    "Confirm eligibility, dates and documents on the official portal."
)

FIELD_LABELS: dict[str, str] = {
    "annual_family_income": "Annual family income",
    "marks_cgpa": "Marks / CGPA",
    "education_level": "Education level",
    "graduation_year": "Graduation year",
    "course": "Course",
    "branch": "Branch",
    "institution": "Institution",
    "category": "Category",
    "state": "State",
    "domicile_state": "Domicile state",
    "pwd_status": "Disability status",
    "disability_percentage": "Disability percentage",
    "minority_status": "Minority community",
    "is_orphan": "Orphan status",
    "is_single_parent": "Single-parent status",
    "ex_servicemen_family": "Ex-servicemen family",
}


def _field_label(field: str) -> str:
    if field in FIELD_LABELS:
        return FIELD_LABELS[field]
    return field.replace("_", " ").strip().title()


def renewal_to_read(
    record: RenewalRecord,
    scholarship: Scholarship,
    rules: list[ScholarshipRule],
    profile: StudentProfile,
) -> RenewalRead:
    """Build a renewal view with source-backed criteria and document hints."""

    mapping = profile_to_mapping(profile)
    engine_rules = rules_from_records(rules)
    criteria: list[RenewalCriterionRead] = []
    for rule in engine_rules:
        outcome = evaluate((rule,), mapping)
        for item in outcome.criteria:
            criteria.append(
                RenewalCriterionRead(
                    field=item.field,
                    label=_field_label(item.field),
                    student_value=item.student_value,
                    required_value=item.required_value,
                    result=item.result,
                    reason=item.reason,
                    source=rule.source,
                )
            )

    documents = documents_for_rules(rule.field for rule in engine_rules)
    document_codes = [requirement.doc_type for requirement in documents]
    return RenewalRead(
        id=record.id,
        profile_id=record.profile_id,
        scholarship_id=record.scholarship_id,
        scholarship_title=scholarship.title,
        scholarship_slug=scholarship.slug,
        official_url=scholarship.official_url,
        verification_status=scholarship.verification_status,
        academic_year=record.academic_year,
        status=record.status,
        status_label=renewal_status_label(record.status),
        notes=record.notes,
        criteria=criteria,
        suggested_documents=document_codes,
        document_labels=[document_label(code) for code in document_codes],
        created_at=record.created_at,
        updated_at=record.updated_at,
        disclaimer=RENEWAL_DISCLAIMER,
    )


async def renewals_for_profile(
    db: AsyncSession, profile: StudentProfile
) -> list[RenewalRead]:
    """Load all renewal plans for one profile with current guidance."""

    records = list(
        await db.scalars(
            select(RenewalRecord)
            .where(RenewalRecord.profile_id == profile.id)
            .order_by(
                RenewalRecord.academic_year.desc(), RenewalRecord.created_at.desc()
            )
        )
    )
    if not records:
        return []

    scholarship_ids = {record.scholarship_id for record in records}
    scholarships = await db.scalars(
        select(Scholarship).where(Scholarship.id.in_(scholarship_ids))
    )
    scholarship_by_id = {row.id: row for row in scholarships}
    rules = await db.scalars(
        select(ScholarshipRule)
        .where(ScholarshipRule.scholarship_id.in_(scholarship_ids))
        .order_by(ScholarshipRule.created_at)
    )
    rules_by_scholarship: dict[UUID, list[ScholarshipRule]] = {}
    for row in rules:
        rules_by_scholarship.setdefault(row.scholarship_id, []).append(row)

    results: list[RenewalRead] = []
    for record in records:
        scholarship = scholarship_by_id.get(record.scholarship_id)
        if scholarship is None:
            continue
        results.append(
            renewal_to_read(
                record,
                scholarship,
                rules_by_scholarship.get(record.scholarship_id, []),
                profile,
            )
        )
    return results
