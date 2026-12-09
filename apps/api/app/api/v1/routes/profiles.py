from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import (
    get_current_user,
    get_my_profile,
    record_audit,
    resolve_profile,
)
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


@router.get("/me", response_model=StudentProfileRead)
async def get_my_profile_route(
    db: DbSession, user: CurrentUser
) -> StudentProfile:
    """The signed-in student's own profile. No profile id is ever needed."""
    return await get_my_profile(db, user)


@router.get("/me/current", response_model=StudentProfileRead)
async def get_current_profile_route(
    db: DbSession, user: CurrentUser
) -> StudentProfile:
    """Canonical endpoint for the signed-in student's current profile."""
    return await get_my_profile(db, user)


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


async def _update_profile(
    profile: StudentProfile,
    payload: StudentProfileUpdate,
    db: AsyncSession,
    user: User,
) -> StudentProfile:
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


@router.patch("/me/current", response_model=StudentProfileRead)
async def update_current_profile_route(
    payload: StudentProfileUpdate, db: DbSession, user: CurrentUser
) -> StudentProfile:
    profile = await get_my_profile(db, user)
    return await _update_profile(profile, payload, db, user)


@router.get("/{profile_id}", response_model=StudentProfileRead)
async def get_profile(
    profile_id: str, db: DbSession, user: CurrentUser
) -> StudentProfile:
    # "me" resolves to the caller's own profile; a real id still works for
    # the ownership-checked lookup (admins reviewing another profile).
    return await resolve_profile(db, user, profile_id)


@router.patch("/{profile_id}", response_model=StudentProfileRead)
async def update_profile(
    profile_id: str,
    payload: StudentProfileUpdate,
    db: DbSession,
    user: CurrentUser,
) -> StudentProfile:
    profile = await resolve_profile(db, user, profile_id)
    return await _update_profile(profile, payload, db, user)
