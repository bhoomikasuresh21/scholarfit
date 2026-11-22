"""Private renewal planning for scholarships a student has been awarded."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, get_profile_for_user, record_audit
from app.db.models import (
    RenewalRecord,
    Scholarship,
    ScholarshipRule,
    StudentApplication,
    StudentProfile,
    User,
)
from app.db.session import get_db
from app.domain.applications import ApplicationStatus
from app.domain.renewals import RenewalStatus
from app.schemas.renewal import (
    RenewalCreate,
    RenewalListResponse,
    RenewalRead,
    RenewalUpdate,
)
from app.services.renewals import (
    RENEWAL_DISCLAIMER,
    renewal_to_read,
    renewals_for_profile,
)

router = APIRouter(prefix="/profiles", tags=["renewals"])

DbSession = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]

AWARDED_STATUSES = {ApplicationStatus.APPROVED, ApplicationStatus.DISBURSED}


def _not_found(detail: str) -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=detail)


async def _scholarship_or_404(db: AsyncSession, scholarship_id: UUID) -> Scholarship:
    scholarship = await db.get(Scholarship, scholarship_id)
    if scholarship is None or scholarship.verification_status == "rejected":
        raise _not_found("Scholarship not found")
    return scholarship


async def _renewal_read(
    db: AsyncSession, record: RenewalRecord, profile: StudentProfile
) -> RenewalRead:
    scholarship = await db.get(Scholarship, record.scholarship_id)
    if scholarship is None:
        raise _not_found("Scholarship not found")
    rules = list(
        await db.scalars(
            select(ScholarshipRule)
            .where(ScholarshipRule.scholarship_id == scholarship.id)
            .order_by(ScholarshipRule.created_at)
        )
    )
    return renewal_to_read(record, scholarship, rules, profile)


@router.post(
    "/{profile_id}/renewals",
    response_model=RenewalRead,
    status_code=status.HTTP_201_CREATED,
)
async def create_renewal(
    profile_id: UUID,
    payload: RenewalCreate,
    db: DbSession,
    user: CurrentUser,
) -> RenewalRead:
    profile = await get_profile_for_user(db, profile_id, user)
    await _scholarship_or_404(db, payload.scholarship_id)

    application = await db.scalar(
        select(StudentApplication).where(
            StudentApplication.profile_id == profile_id,
            StudentApplication.scholarship_id == payload.scholarship_id,
        )
    )
    if (
        application is None
        or ApplicationStatus(application.status) not in AWARDED_STATUSES
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only an approved or disbursed application can be renewed",
        )

    record = RenewalRecord(
        profile_id=profile_id,
        scholarship_id=payload.scholarship_id,
        academic_year=payload.academic_year.strip(),
        status=RenewalStatus.DUE.value,
        notes=payload.notes,
    )
    db.add(record)
    try:
        await db.flush()
        record_audit(
            db,
            actor=user,
            action="renewal.create",
            entity_type="renewal_record",
            entity_id=record.id,
            detail={"academic_year": record.academic_year},
        )
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A renewal for this scholarship and academic year already exists",
        ) from exc
    await db.refresh(record)
    return await _renewal_read(db, record, profile)


@router.get("/{profile_id}/renewals", response_model=RenewalListResponse)
async def list_renewals(
    profile_id: UUID, db: DbSession, user: CurrentUser
) -> RenewalListResponse:
    profile = await get_profile_for_user(db, profile_id, user)
    return RenewalListResponse(
        profile_id=profile_id,
        renewals=await renewals_for_profile(db, profile),
        disclaimer=RENEWAL_DISCLAIMER,
    )


@router.patch("/{profile_id}/renewals/{renewal_id}", response_model=RenewalRead)
async def update_renewal(
    profile_id: UUID,
    renewal_id: UUID,
    payload: RenewalUpdate,
    db: DbSession,
    user: CurrentUser,
) -> RenewalRead:
    profile = await get_profile_for_user(db, profile_id, user)
    record = await db.scalar(
        select(RenewalRecord).where(
            RenewalRecord.id == renewal_id,
            RenewalRecord.profile_id == profile_id,
        )
    )
    if record is None:
        raise _not_found("Renewal not found")

    changes = payload.model_dump(exclude_unset=True)
    if changes.get("status") is not None:
        record.status = changes["status"].value
    if "notes" in changes:
        record.notes = changes["notes"]

    record_audit(
        db,
        actor=user,
        action="renewal.update",
        entity_type="renewal_record",
        entity_id=record.id,
        detail={"status": record.status},
    )
    await db.commit()
    await db.refresh(record)
    return await _renewal_read(db, record, profile)
