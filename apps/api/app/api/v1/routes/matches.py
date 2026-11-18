"""Endpoint that explains eligibility for every candidate scholarship."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.schemas.match import MatchRequest, MatchResponse
from app.services.matching import ProfileNotFoundError, match_scholarships

router = APIRouter(prefix="/matches", tags=["matches"])

DbSession = Annotated[AsyncSession, Depends(get_db)]


@router.post("", response_model=MatchResponse)
async def find_matches(payload: MatchRequest, db: DbSession) -> MatchResponse:
    """Explain each match using only published rules and saved self-declarations."""

    try:
        results = await match_scholarships(db, payload.profile_id, payload.filters)
    except ProfileNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found"
        ) from error
    return MatchResponse(profile_id=payload.profile_id, results=results)
