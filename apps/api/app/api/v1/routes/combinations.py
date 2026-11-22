"""Published combination rules and the student-facing checker."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import (
    get_current_user,
    get_profile_for_user,
    record_audit,
    require_admin,
)
from app.db.models import Scholarship, ScholarshipCombination, User
from app.db.session import get_db
from app.schemas.combination import (
    CombinationCheckRequest,
    CombinationCheckResponse,
    CombinationCreate,
    CombinationRead,
)
from app.services.combinations import (
    ScholarshipNotFoundError,
    canonical_pair,
    check_combinations,
    combination_to_read,
)

router = APIRouter(prefix="/combinations", tags=["combinations"])
admin_router = APIRouter(prefix="/admin/combinations", tags=["admin"])

DbSession = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]
AdminUser = Annotated[User, Depends(require_admin)]


@admin_router.post(
    "", response_model=CombinationRead, status_code=status.HTTP_201_CREATED
)
async def create_combination(
    payload: CombinationCreate, db: DbSession, admin: AdminUser
) -> CombinationRead:
    """Record an official-source rule about two scholarships."""

    first, second = canonical_pair(payload.scholarship_a_id, payload.scholarship_b_id)
    if first == second:
        raise HTTPException(status_code=422, detail="Choose two different scholarships")

    existing = await db.scalars(
        select(Scholarship.id).where(
            Scholarship.id.in_((first, second)),
            Scholarship.verification_status != "rejected",
        )
    )
    if len(set(existing)) != 2:
        raise HTTPException(status_code=404, detail="Scholarship not found")

    duplicate = await db.scalar(
        select(ScholarshipCombination).where(
            ScholarshipCombination.scholarship_a_id == first,
            ScholarshipCombination.scholarship_b_id == second,
        )
    )
    if duplicate is not None:
        raise HTTPException(status_code=409, detail="Combination rule already exists")

    row = ScholarshipCombination(
        scholarship_a_id=first,
        scholarship_b_id=second,
        allowed=payload.allowed,
        notes=payload.notes,
        source=payload.source,
    )
    db.add(row)
    try:
        await db.flush()
        record_audit(
            db,
            actor=admin,
            action="combination.create",
            entity_type="scholarship_combination",
            entity_id=row.id,
            detail={"allowed": payload.allowed},
        )
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=409, detail="Combination rule already exists"
        ) from exc
    await db.refresh(row)

    scholarships = {
        scholarship.id: scholarship
        for scholarship in await db.scalars(
            select(Scholarship).where(Scholarship.id.in_((first, second)))
        )
    }
    return combination_to_read(row, scholarships)


@router.get("", response_model=list[CombinationRead])
async def list_combinations(
    db: DbSession, scholarship_id: UUID | None = None
) -> list[CombinationRead]:
    """List published combination rules, optionally for one scholarship."""

    statement = select(ScholarshipCombination)
    if scholarship_id is not None:
        statement = statement.where(
            (ScholarshipCombination.scholarship_a_id == scholarship_id)
            | (ScholarshipCombination.scholarship_b_id == scholarship_id)
        )
    rows = await db.scalars(
        statement.order_by(ScholarshipCombination.created_at.desc()).limit(200)
    )
    rules = list(rows)
    if not rules:
        return []

    ids = {
        scholarship_id
        for rule in rules
        for scholarship_id in (rule.scholarship_a_id, rule.scholarship_b_id)
    }
    scholarships = {
        scholarship.id: scholarship
        for scholarship in await db.scalars(
            select(Scholarship).where(Scholarship.id.in_(ids))
        )
    }
    return [combination_to_read(rule, scholarships) for rule in rules]


@router.post("/check", response_model=CombinationCheckResponse)
async def check_combination_set(
    payload: CombinationCheckRequest, db: DbSession, user: CurrentUser
) -> CombinationCheckResponse:
    """Check selected scholarships for one profile the user may access."""

    profile = await get_profile_for_user(db, payload.profile_id, user)
    try:
        results = await check_combinations(db, profile.id, payload.scholarship_ids)
    except ScholarshipNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return CombinationCheckResponse(profile_id=profile.id, results=results)
