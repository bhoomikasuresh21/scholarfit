from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, get_profile_for_user
from app.db.models import User
from app.db.session import get_db
from app.schemas.readiness import (
    ReadinessComponentRead,
    ReadinessRequest,
    ReadinessResponse,
)
from app.services.readiness import READINESS_DISCLAIMER, readiness_for_profile

router = APIRouter(prefix="/readiness", tags=["readiness"])

DbSession = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


@router.post("", response_model=ReadinessResponse)
async def calculate_readiness(
    payload: ReadinessRequest, db: DbSession, user: CurrentUser
) -> ReadinessResponse:
    profile = await get_profile_for_user(db, payload.profile_id, user)

    overview = await readiness_for_profile(
        db,
        profile,
        deadline_acknowledged=payload.deadline_acknowledged,
        application_prepared=payload.application_prepared,
    )
    result = overview.result

    return ReadinessResponse(
        profile_id=profile.id,
        score=result.score,
        components=[
            ReadinessComponentRead(
                name=component.name,
                score=component.score,
                weight=component.weight,
                contribution=component.contribution,
            )
            for component in result.components
        ],
        blockers=list(result.blockers),
        profile_completion=overview.profile_completion,
        information_complete=overview.information_complete,
        missing_documents=overview.checklist.missing,
        unverified_documents=overview.checklist.unverified,
        disclaimer=READINESS_DISCLAIMER,
    )
