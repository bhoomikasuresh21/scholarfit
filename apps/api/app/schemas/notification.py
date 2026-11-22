"""Schemas for private, in-app student reminders."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class NotificationRead(BaseModel):
    """A stored reminder. Contains no official decision or student secret."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    profile_id: UUID
    kind: str
    reference: str
    title: str
    body: str
    link: str | None
    due_at: datetime | None
    read_at: datetime | None
    emailed_at: datetime | None
    created_at: datetime


class NotificationUpdate(BaseModel):
    """The only student-controlled change is marking a reminder read."""

    read: bool = Field(default=True)


class RefreshResponse(BaseModel):
    """Result of deriving new reminders from current stored data."""

    created: int
    notifications: list[NotificationRead]


class NotificationDeliveryRead(BaseModel):
    """An admin-visible record of one email attempt. Contains no API key."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    notification_id: UUID
    recipient: str
    provider: str
    status: str
    subject: str
    message_id: str | None
    error: str | None
    sent_at: datetime | None
    created_at: datetime
