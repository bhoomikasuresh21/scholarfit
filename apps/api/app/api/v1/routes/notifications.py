"""Private reminder inbox for a student's own profile."""

from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import get_current_user, get_profile_for_user, require_admin, resolve_profile
from app.db.models import Notification, User
from app.db.session import get_db
from app.schemas.notification import (
    NotificationDeliveryRead,
    NotificationRead,
    NotificationUpdate,
    RefreshResponse,
)
from app.services.email import send_email
from app.services.notification_delivery import deliver_notification, list_deliveries
from app.services.notifications import list_notifications, refresh_notifications

router = APIRouter(prefix="/profiles", tags=["notifications"])
inbox_router = APIRouter(prefix="/notifications", tags=["notifications"])
admin_inbox_router = APIRouter(prefix="/admin/notifications", tags=["admin"])

DbSession = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]
AdminUser = Annotated[User, Depends(require_admin)]


@router.post("/{profile_id}/notifications/refresh", response_model=RefreshResponse)
async def refresh_profile_notifications(
    profile_id: str, db: DbSession, user: CurrentUser
) -> RefreshResponse:
    profile = await resolve_profile(db, user, profile_id)
    created, rows = await refresh_notifications(db, profile)
    return RefreshResponse(
        created=created,
        notifications=[NotificationRead.model_validate(row) for row in rows],
    )


@router.get("/{profile_id}/notifications", response_model=list[NotificationRead])
async def get_profile_notifications(
    profile_id: str, db: DbSession, user: CurrentUser
) -> list[NotificationRead]:
    profile = await resolve_profile(db, user, profile_id)
    rows = await list_notifications(db, profile.id)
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


@admin_inbox_router.post(
    "/{notification_id}/deliver", response_model=NotificationDeliveryRead
)
async def deliver_reminder_email(
    notification_id: UUID, db: DbSession, admin: AdminUser
) -> NotificationDeliveryRead:
    """Send one stored reminder by email and log the provider's response."""
    notification = await db.get(Notification, notification_id)
    if notification is None:
        raise HTTPException(status_code=404, detail="Notification not found")
    delivery = await deliver_notification(
        db, notification, actor=admin, sender=send_email
    )
    return NotificationDeliveryRead.model_validate(delivery)


@admin_inbox_router.get("/deliveries", response_model=list[NotificationDeliveryRead])
async def get_email_deliveries(
    db: DbSession, admin: AdminUser, limit: int = 100
) -> list[NotificationDeliveryRead]:
    """Admin-only delivery history. Students cannot see this endpoint."""
    rows = await list_deliveries(db, limit=min(max(limit, 1), 200))
    return [NotificationDeliveryRead.model_validate(row) for row in rows]
