from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, get_profile_for_user, record_audit
from app.db.models import StudentProfile, User
from app.db.session import get_db
from app.schemas.student import (
    StudentProfileCreate,
    StudentProfileRead,
    StudentProfileUpdate,
)

router = APIRouter(prefix="/profiles", tags=["profiles"])

DbSession = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


@router.post("", response_model=StudentProfileRead, status_code=status.HTTP_201_CREATED)
async def create_profile(
    payload: StudentProfileCreate, db: DbSession, user: CurrentUser
) -> StudentProfile:
    profile = StudentProfile(**payload.model_dump(), user_id=user.id)
    db.add(profile)
    try:
        await db.flush()
        record_audit(
            db,
            actor=user,
            action="profile.create",
            entity_type="student_profile",
            entity_id=profile.id,
        )
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Email already registered") from exc
    await db.refresh(profile)
    return profile


@router.get("/{profile_id}", response_model=StudentProfileRead)
async def get_profile(
    profile_id: UUID, db: DbSession, user: CurrentUser
) -> StudentProfile:
    return await get_profile_for_user(db, profile_id, user)


@router.patch("/{profile_id}", response_model=StudentProfileRead)
async def update_profile(
    profile_id: UUID,
    payload: StudentProfileUpdate,
    db: DbSession,
    user: CurrentUser,
) -> StudentProfile:
    profile = await get_profile_for_user(db, profile_id, user)
    changed = sorted(payload.model_dump(exclude_unset=True))
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    record_audit(
        db,
        actor=user,
        action="profile.update",
        entity_type="student_profile",
        entity_id=profile.id,
        detail={"fields": changed},
    )
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Email already registered") from exc
    await db.refresh(profile)
    return profile
