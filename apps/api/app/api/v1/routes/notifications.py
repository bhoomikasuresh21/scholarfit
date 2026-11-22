"""Private reminder inbox for a student's own profile."""

from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, get_profile_for_user
from app.db.models import Notification, User
from app.db.session import get_db
from app.schemas.notification import (
    NotificationRead,
    NotificationUpdate,
    RefreshResponse,
)
from app.services.notifications import list_notifications, refresh_notifications

router = APIRouter(prefix="/profiles", tags=["notifications"])
inbox_router = APIRouter(prefix="/notifications", tags=["notifications"])

DbSession = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


@router.post("/{profile_id}/notifications/refresh", response_model=RefreshResponse)
async def refresh_profile_notifications(
    profile_id: UUID, db: DbSession, user: CurrentUser
) -> RefreshResponse:
    profile = await get_profile_for_user(db, profile_id, user)
    created, rows = await refresh_notifications(db, profile)
    return RefreshResponse(
        created=created,
        notifications=[NotificationRead.model_validate(row) for row in rows],
    )


@router.get("/{profile_id}/notifications", response_model=list[NotificationRead])
async def get_profile_notifications(
    profile_id: UUID, db: DbSession, user: CurrentUser
) -> list[NotificationRead]:
    await get_profile_for_user(db, profile_id, user)
    rows = await list_notifications(db, profile_id)
    return [NotificationRead.model_validate(row) for row in rows]


@inbox_router.patch("/{notification_id}", response_model=NotificationRead)
async def mark_notification_read(
    notification_id: UUID, payload: NotificationUpdate, db: DbSession, user: CurrentUser
) -> NotificationRead:
    notification = await db.get(Notification, notification_id)
    if notification is None:
        raise HTTPException(status_code=404, detail="Notification not found")
    await get_profile_for_user(db, notification.profile_id, user)
    if payload.read and notification.read_at is None:
        notification.read_at = datetime.now(UTC)
        await db.commit()
        await db.refresh(notification)
    return NotificationRead.model_validate(notification)
