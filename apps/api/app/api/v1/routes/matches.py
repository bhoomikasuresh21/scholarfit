"""Endpoint that explains eligibility for every candidate scholarship."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, get_profile_for_user
from app.db.models import User
from app.db.session import get_db
from app.schemas.match import MatchRequest, MatchResponse
from app.services.matching import ProfileNotFoundError, match_scholarships

router = APIRouter(prefix="/matches", tags=["matches"])

DbSession = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


@router.post("", response_model=MatchResponse)
async def find_matches(
    payload: MatchRequest, db: DbSession, user: CurrentUser
) -> MatchResponse:
    """Explain each match using only published rules and saved self-declarations."""

    await get_profile_for_user(db, payload.profile_id, user)
    try:
        results = await match_scholarships(db, payload.profile_id, payload.filters)
    except ProfileNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found"
        ) from error
    return MatchResponse(profile_id=payload.profile_id, results=results)
