"""Application tracker: self-reported progress on sourced scholarships.

This never decides eligibility and never claims an official outcome. It records
what the student reports so they can see their own next step.
"""

from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, record_audit, resolve_profile
from app.db.models import Scholarship, StudentApplication, StudentProfile, User
from app.db.session import get_db
from app.domain.applications import (
    ApplicationStatus,
    status_label,
)
from app.domain.deadlines import evaluate_deadline
from app.schemas.application import (
    ApplicationCreate,
    ApplicationRead,
    ApplicationUpdate,
)

router = APIRouter(prefix="/profiles", tags=["applications"])

DbSession = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]

SUBMITTED_STATUSES = {
    ApplicationStatus.APPLIED,
    ApplicationStatus.UNDER_REVIEW,
    ApplicationStatus.APPROVED,
    ApplicationStatus.REJECTED,
    ApplicationStatus.DISBURSED,
}
DECIDED_STATUSES = {
    ApplicationStatus.APPROVED,
    ApplicationStatus.REJECTED,
    ApplicationStatus.DISBURSED,
}


async def _profile_or_404(
    db: AsyncSession, profile_id: str, user: User
) -> StudentProfile:
    # "me" resolves to the caller's own profile; a real id still works.
    return await resolve_profile(db, user, profile_id)


async def _scholarship_or_404(db: AsyncSession, scholarship_id: UUID) -> Scholarship:
    scholarship = await db.get(Scholarship, scholarship_id)
    if scholarship is None:
        raise HTTPException(status_code=404, detail="Scholarship not found")
    return scholarship


def _to_read(
    application: StudentApplication, scholarship: Scholarship
) -> ApplicationRead:
    info = evaluate_deadline(scholarship.application_deadline)
    application_status = ApplicationStatus(application.status)
    return ApplicationRead(
        id=application.id,
        profile_id=application.profile_id,
        scholarship_id=application.scholarship_id,
        scholarship_title=scholarship.title,
        scholarship_slug=scholarship.slug,
        official_url=scholarship.official_url,
        verification_status=scholarship.verification_status,
        application_deadline=scholarship.application_deadline,
        deadline_status=info.status,
        days_remaining=info.days_remaining,
        deadline_label=info.label,
        status=application_status,
        status_label=status_label(application_status),
        notes=application.notes,
        submitted_at=application.submitted_at,
        decided_at=application.decided_at,
        created_at=application.created_at,
        updated_at=application.updated_at,
    )


@router.post(
    "/{profile_id}/applications",
    response_model=ApplicationRead,
    status_code=status.HTTP_201_CREATED,
)
async def create_application(
    profile_id: str, payload: ApplicationCreate, db: DbSession, user: CurrentUser
) -> ApplicationRead:
    profile = await _profile_or_404(db, profile_id, user)
    scholarship = await _scholarship_or_404(db, payload.scholarship_id)

    application = StudentApplication(
        profile_id=profile.id,
        scholarship_id=payload.scholarship_id,
        status=payload.status.value,
        notes=payload.notes,
    )
    db.add(application)
    try:
        await db.flush()
        record_audit(
            db,
            actor=user,
            action="application.create",
            entity_type="student_application",
            entity_id=application.id,
            detail={"scholarship_id": str(payload.scholarship_id)},
        )
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=409,
            detail="This scholarship is already in your application tracker",
        ) from exc
    await db.refresh(application)
    return _to_read(application, scholarship)


@router.get("/{profile_id}/applications", response_model=list[ApplicationRead])
async def list_applications(
    profile_id: str, db: DbSession, user: CurrentUser
) -> list[ApplicationRead]:
    profile = await _profile_or_404(db, profile_id, user)

    applications = list(
        await db.scalars(
            select(StudentApplication)
            .where(StudentApplication.profile_id == profile.id)
            .order_by(StudentApplication.created_at.desc())
        )
    )
    if not applications:
        return []

    scholarship_ids = {application.scholarship_id for application in applications}
    scholarships = await db.scalars(
        select(Scholarship).where(Scholarship.id.in_(scholarship_ids))
    )
    by_id = {scholarship.id: scholarship for scholarship in scholarships}
    return [
        _to_read(application, by_id[application.scholarship_id])
        for application in applications
        if application.scholarship_id in by_id
    ]


@router.patch(
    "/{profile_id}/applications/{application_id}",
    response_model=ApplicationRead,
)
async def update_application(
    profile_id: str,
    application_id: UUID,
    payload: ApplicationUpdate,
    db: DbSession,
    user: CurrentUser,
) -> ApplicationRead:
    profile = await _profile_or_404(db, profile_id, user)
    application = await db.scalar(
        select(StudentApplication).where(
            StudentApplication.id == application_id,
            StudentApplication.profile_id == profile.id,
        )
    )
    if application is None:
        raise HTTPException(status_code=404, detail="Application not found")

    changes = payload.model_dump(exclude_unset=True)
    if changes.get("status") is not None:
        new_status = ApplicationStatus(changes["status"])
        application.status = new_status.value
        now = datetime.now(UTC)
        if new_status in SUBMITTED_STATUSES and application.submitted_at is None:
            application.submitted_at = now
        if new_status in DECIDED_STATUSES and application.decided_at is None:
            application.decided_at = now
    if "notes" in changes:
        application.notes = changes["notes"]

    record_audit(
        db,
        actor=user,
        action="application.update",
        entity_type="student_application",
        entity_id=application.id,
        detail={"status": application.status},
    )
    await db.commit()
    await db.refresh(application)
    scholarship = await _scholarship_or_404(db, application.scholarship_id)
    return _to_read(application, scholarship)


@router.delete(
    "/{profile_id}/applications/{application_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_application(
    profile_id: str, application_id: UUID, db: DbSession, user: CurrentUser
) -> None:
    profile = await _profile_or_404(db, profile_id, user)
    application = await db.scalar(
        select(StudentApplication).where(
            StudentApplication.id == application_id,
            StudentApplication.profile_id == profile.id,
        )
    )
    if application is None:
        raise HTTPException(status_code=404, detail="Application not found")
    record_audit(
        db,
        actor=user,
        action="application.delete",
        entity_type="student_application",
        entity_id=application.id,
    )
    await db.delete(application)
    await db.commit()
