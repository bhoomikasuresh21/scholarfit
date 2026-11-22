"""Grounded assistant endpoint.

The assistant explains published rules from verified scholarship records. It
never decides eligibility; the deterministic match endpoint owns that job.
"""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, get_profile_for_user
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
        await get_profile_for_user(db, payload.profile_id, user)
    return await answer_question(db, payload.question)
