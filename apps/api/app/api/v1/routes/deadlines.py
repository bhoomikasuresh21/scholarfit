"""Deadline intelligence for a saved profile.

Only dates stored on sourced scholarship records appear here. Nothing is
inferred, and every response tells the student to confirm on the official portal.
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, get_profile_for_user
from app.db.models import Scholarship, User
from app.db.session import get_db
from app.domain.deadlines import evaluate_deadline
from app.schemas.deadline import DeadlineEntry, DeadlineResponse
from app.schemas.match import MatchFilters
from app.services.matching import ProfileNotFoundError, match_scholarships

router = APIRouter(prefix="/profiles", tags=["deadlines"])

DbSession = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]

DEADLINE_DISCLAIMER = (
    "ScholarFit deadline reminder, not an official notice. "
    "Confirm the closing date on the official portal before applying."
)


@router.get("/{profile_id}/deadlines", response_model=DeadlineResponse)
async def list_deadlines(
    profile_id: UUID, db: DbSession, user: CurrentUser
) -> DeadlineResponse:
    """Return every matched scholarship that has a published deadline."""

    await get_profile_for_user(db, profile_id, user)
    try:
        matches = await match_scholarships(db, profile_id, MatchFilters())
    except ProfileNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found"
        ) from error

    if not matches:
        return DeadlineResponse(
            profile_id=profile_id, entries=[], disclaimer=DEADLINE_DISCLAIMER
        )

    ids = [match.scholarship_id for match in matches]
    scholarships = await db.scalars(select(Scholarship).where(Scholarship.id.in_(ids)))
    by_id = {scholarship.id: scholarship for scholarship in scholarships}

    entries: list[DeadlineEntry] = []
    for match in matches:
        scholarship = by_id.get(match.scholarship_id)
        if scholarship is None or scholarship.application_deadline is None:
            continue
        info = evaluate_deadline(scholarship.application_deadline)
        entries.append(
            DeadlineEntry(
                scholarship_id=scholarship.id,
                slug=scholarship.slug,
                title=scholarship.title,
                official_url=scholarship.official_url,
                verification_status=scholarship.verification_status,
                eligibility_status=match.status,
                deadline=scholarship.application_deadline,
                days_remaining=info.days_remaining or 0,
                status=info.status,
                label=info.label,
            )
        )

    entries.sort(key=lambda entry: (entry.deadline, entry.title))
    return DeadlineResponse(
        profile_id=profile_id, entries=entries, disclaimer=DEADLINE_DISCLAIMER
    )
