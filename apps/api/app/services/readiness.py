"""Document checklists and readiness summaries built from stored data."""

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import StudentDocument as StudentDocumentRecord
from app.db.models import StudentProfile
from app.domain.documents import (
    DOCUMENT_DISCLAIMER,
    DOCUMENTS,
    documents_for_rules,
    requirements_for_profile,
)
from app.domain.readiness import compute_readiness
from app.domain.readiness.models import (
    DocumentRequirement,
    ReadinessInput,
    ReadinessResult,
    StudentDocument,
)
from app.schemas.document import ChecklistItem, DocumentChecklist
from app.schemas.student import StudentProfileRead

READINESS_DISCLAIMER = (
    "ScholarFit readiness guidance, not an official assessment. "
    "Confirm requirements and deadlines on the official portal."
)

PROFILE_COMPLETION_FIELDS = (
    "full_name",
    "email",
    "date_of_birth",
    "state",
    "district",
    "category",
    "gender",
    "annual_family_income",
    "education_level",
    "graduation_year",
    "course",
    "institution",
)

INFORMATION_FIELDS = (
    "state",
    "district",
    "category",
    "gender",
    "annual_family_income",
    "education_level",
    "pwd_status",
    "is_orphan",
    "is_single_parent",
    "is_single_child",
)


@dataclass(frozen=True)
class ReadinessOverview:
    """Everything an API response needs, computed once."""

    checklist: DocumentChecklist
    result: ReadinessResult
    profile_completion: int
    information_complete: bool


def profile_mapping(profile: StudentProfile) -> Mapping[str, Any]:
    """Turn the ORM profile into the plain mapping domain code expects."""
    return StudentProfileRead.model_validate(profile).model_dump()


def profile_completion(profile: StudentProfile) -> int:
    """Percentage of the profile fields that readiness guidance asks for."""
    filled = sum(
        1
        for field in PROFILE_COMPLETION_FIELDS
        if getattr(profile, field) not in (None, "")
    )
    return round(100 * filled / len(PROFILE_COMPLETION_FIELDS))


def has_complete_information(profile: StudentProfile) -> bool:
    """True when every eligibility-relevant question has an explicit answer."""
    return all(getattr(profile, field) is not None for field in INFORMATION_FIELDS)


async def load_documents(
    db: AsyncSession, profile_id: UUID
) -> Sequence[StudentDocumentRecord]:
    result = await db.scalars(
        select(StudentDocumentRecord).where(
            StudentDocumentRecord.profile_id == profile_id
        )
    )
    return result.all()


def build_checklist(
    profile: StudentProfile,
    rows: Sequence[StudentDocumentRecord],
    requirements: Sequence[DocumentRequirement] | None = None,
) -> DocumentChecklist:
    """Combine requirements with the student's claims.

    By default requirements come from the profile. A targeted checklist can
    pass the documents derived from a scholarship's published rules instead.
    """
    if requirements is None:
        requirements = requirements_for_profile(profile_mapping(profile))
    by_type = {row.doc_type: row for row in rows}

    items: list[ChecklistItem] = []
    missing: list[str] = []
    unverified: list[str] = []
    verified: list[str] = []

    for requirement in requirements:
        definition = DOCUMENTS[requirement.doc_type]
        row = by_type.get(requirement.doc_type)
        claimed = bool(row.claimed_available) if row is not None else False
        is_verified = bool(row.verified) if row is not None else False
        if is_verified:
            state = "verified"
            verified.append(requirement.doc_type)
        elif claimed:
            state = "claimed"
            unverified.append(requirement.doc_type)
        else:
            state = "missing"
            missing.append(requirement.doc_type)

        items.append(
            ChecklistItem(
                doc_type=requirement.doc_type,
                label=definition.label,
                description=definition.description,
                required=requirement.required,
                claimed_available=claimed,
                verified=is_verified,
                status=state,
                verified_at=row.verified_at if row is not None else None,
                verified_by=row.verified_by if row is not None else None,
                notes=row.notes if row is not None else None,
            )
        )

    return DocumentChecklist(
        profile_id=profile.id,
        checklist=items,
        missing=missing,
        unverified=unverified,
        verified=verified,
        disclaimer=DOCUMENT_DISCLAIMER,
    )


async def documents_for_profile(
    db: AsyncSession, profile: StudentProfile
) -> DocumentChecklist:
    rows = await load_documents(db, profile.id)
    return build_checklist(profile, rows)


async def targeted_checklist(
    db: AsyncSession, profile: StudentProfile, rule_fields: Iterable[str]
) -> DocumentChecklist:
    """Checklist for one scholarship, derived only from its published rules."""

    requirements = documents_for_rules(rule_fields)
    rows = await load_documents(db, profile.id)
    return build_checklist(profile, rows, requirements)


async def readiness_for_profile(
    db: AsyncSession,
    profile: StudentProfile,
    *,
    deadline_acknowledged: bool,
    application_prepared: bool,
) -> ReadinessOverview:
    """Compute the readiness score without treating any claim as proof."""
    rows = await load_documents(db, profile.id)
    checklist = build_checklist(profile, rows)
    completion = profile_completion(profile)
    information_complete = has_complete_information(profile)

    student_documents = tuple(
        StudentDocument(
            doc_type=row.doc_type,
            available=row.claimed_available,
            verified=row.verified,
        )
        for row in rows
    )
    result = compute_readiness(
        ReadinessInput(
            profile_completion=completion,
            required_documents=requirements_for_profile(profile_mapping(profile)),
            student_documents=student_documents,
            deadline_acknowledged=deadline_acknowledged,
            information_complete=information_complete,
            application_prepared=application_prepared,
        )
    )

    return ReadinessOverview(
        checklist=checklist,
        result=result,
        profile_completion=completion,
        information_complete=information_complete,
    )
