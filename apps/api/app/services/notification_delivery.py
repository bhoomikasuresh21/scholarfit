"""Admin-triggered delivery of stored reminders, with a permanent log."""

from collections.abc import Callable
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import record_audit
from app.core.config import settings
from app.db.models import Notification, NotificationDelivery, StudentProfile, User
from app.services.email import EmailResult, send_email

Sender = Callable[[str, str, str], EmailResult]


def _message(notification: Notification) -> tuple[str, str]:
    subject = notification.title[:200]
    body = notification.body
    if notification.link:
        base = settings.public_app_url.rstrip("/")
        link = notification.link
        if not link.startswith(("http://", "https://")):
            link = f"{base}{link}"
        body = f"{body}\n\nOpen in ScholarFit: {link}"
    body = (
        f"{body}\n\n"
        "This is a ScholarFit reminder, not an official scholarship notice. "
        "Always confirm details on the official portal."
    )
    return subject, body


async def deliver_notification(
    db: AsyncSession,
    notification: Notification,
    *,
    actor: User,
    sender: Sender = send_email,
) -> NotificationDelivery:
    """Attempt one delivery and store the outcome, even when it fails."""
    profile = await db.get(StudentProfile, notification.profile_id)
    if profile is None:
        raise ValueError("Notification has no profile")

    subject, body = _message(notification)
    result = sender(profile.email, subject, body)
    now = datetime.now(UTC)
    delivery = NotificationDelivery(
        notification_id=notification.id,
        recipient=profile.email,
        provider=result.provider,
        status=result.status,
        subject=subject,
        message_id=result.message_id,
        error=result.error,
        sent_at=now if result.status == "sent" else None,
    )
    db.add(delivery)
    if result.status == "sent":
        notification.emailed_at = now

    record_audit(
        db,
        actor=actor,
        action="notification.deliver",
        entity_type="notification",
        entity_id=notification.id,
        detail={
            "provider": result.provider,
            "status": result.status,
            "kind": notification.kind,
        },
    )
    await db.commit()
    await db.refresh(delivery)
    return delivery


async def list_deliveries(
    db: AsyncSession, limit: int = 100
) -> list[NotificationDelivery]:
    """Newest delivery attempts first, for admin review only."""
    return list(
        await db.scalars(
            select(NotificationDelivery)
            .order_by(NotificationDelivery.created_at.desc(), NotificationDelivery.id)
            .limit(limit)
        )
    )
