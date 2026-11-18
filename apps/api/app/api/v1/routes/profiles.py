from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import StudentProfile
from app.db.session import get_db
from app.schemas.student import (
    StudentProfileCreate,
    StudentProfileRead,
    StudentProfileUpdate,
)

router = APIRouter(prefix="/profiles", tags=["profiles"])

DbSession = Annotated[AsyncSession, Depends(get_db)]


@router.post("", response_model=StudentProfileRead, status_code=status.HTTP_201_CREATED)
async def create_profile(
    payload: StudentProfileCreate, db: DbSession
) -> StudentProfile:
    profile = StudentProfile(**payload.model_dump())
    db.add(profile)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Email already registered") from exc
    await db.refresh(profile)
    return profile


@router.get("/{profile_id}", response_model=StudentProfileRead)
async def get_profile(profile_id: UUID, db: DbSession) -> StudentProfile:
    profile = await db.get(StudentProfile, profile_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile


@router.patch("/{profile_id}", response_model=StudentProfileRead)
async def update_profile(
    profile_id: UUID, payload: StudentProfileUpdate, db: DbSession
) -> StudentProfile:
    profile = await db.get(StudentProfile, profile_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Profile not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Email already registered") from exc
    await db.refresh(profile)
    return profile
