"""Grounded assistant endpoint.

The assistant explains published rules from verified scholarship records. It
never decides eligibility; the deterministic match endpoint owns that job.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, get_my_profile, resolve_profile
from app.db.models import User
from app.db.session import get_db
from app.schemas.assistant import AssistantAnswer, AssistantQuestion
from app.services.assistant import answer_question

router = APIRouter(prefix="/assistant", tags=["assistant"])

DbSession = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


@router.post("/ask", response_model=AssistantAnswer)
async def ask_assistant(
    payload: AssistantQuestion, db: DbSession, user: CurrentUser
) -> AssistantAnswer:
    """Answer a question from verified records only, with official citations."""

    if payload.profile_id is not None:
        # "me" means the caller's own profile; a student without a profile
        # yet still gets a generic answer instead of an error.
        if payload.profile_id == "me":
            try:
                await get_my_profile(db, user)
            except HTTPException:
                pass
        else:
            await resolve_profile(db, user, payload.profile_id)
    return await answer_question(db, payload.question)
