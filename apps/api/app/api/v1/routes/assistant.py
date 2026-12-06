"""Grounded assistant endpoint.

The assistant explains published rules from verified scholarship records. It
never decides eligibility; the deterministic match endpoint owns that job.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import (
    get_my_profile,
    get_optional_user,
    resolve_profile,
)
from app.db.models import User
from app.db.session import get_db
from app.schemas.assistant import AssistantAnswer, AssistantQuestion
from app.services.assistant import answer_question

router = APIRouter(prefix="/assistant", tags=["assistant"])

DbSession = Annotated[AsyncSession, Depends(get_db)]
OptionalUser = Annotated[User | None, Depends(get_optional_user)]


@router.post("/ask", response_model=AssistantAnswer)
async def ask_assistant(
    payload: AssistantQuestion, db: DbSession, user: OptionalUser
) -> AssistantAnswer:
    """Answer a question from verified records only, with official citations.

    Open to everyone: a student who is not signed in still gets a general
    answer. Profile-aware answers need a signed-in student.
    """

    if user is not None and payload.profile_id is not None:
        # "me" means the caller's own profile; a student without a profile
        # yet still gets a generic answer instead of an error.
        if payload.profile_id == "me":
            try:
                await get_my_profile(db, user)
            except HTTPException:
                pass
        else:
            await resolve_profile(db, user, payload.profile_id)
    return await answer_question(
        db,
        payload.question,
        image_data=payload.image_data,
        image_name=payload.image_name,
    )
