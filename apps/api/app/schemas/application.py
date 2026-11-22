"""Schemas for the student's application tracker."""

from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.domain.applications import ApplicationStatus
from app.domain.deadlines import DeadlineStatus


class ApplicationCreate(BaseModel):
    """Start tracking a sourced scholarship."""

    scholarship_id: UUID
    status: ApplicationStatus = ApplicationStatus.INTERESTED
    notes: str | None = Field(default=None, max_length=2000)


class ApplicationUpdate(BaseModel):
    """Change a tracked application. Only supplied fields are updated."""

    status: ApplicationStatus | None = None
    notes: str | None = Field(default=None, max_length=2000)


class ApplicationRead(BaseModel):
    """One tracked application, joined to its sourced scholarship record."""

    id: UUID
    profile_id: UUID
    scholarship_id: UUID
    scholarship_title: str
    scholarship_slug: str
    official_url: str
    verification_status: str
    application_deadline: date | None
    deadline_status: DeadlineStatus
    days_remaining: int | None
    deadline_label: str
    status: ApplicationStatus
    status_label: str
    notes: str | None
    submitted_at: datetime | None
    decided_at: datetime | None
    created_at: datetime
    updated_at: datetime
