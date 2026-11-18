"""Deadline views for one saved profile."""

from datetime import date
from uuid import UUID

from pydantic import BaseModel

from app.domain.deadlines import DeadlineStatus
from app.domain.eligibility import EligibilityStatus


class DeadlineEntry(BaseModel):
    """One sourced deadline plus the student's explainable match status."""

    scholarship_id: UUID
    slug: str
    title: str
    official_url: str
    verification_status: str
    eligibility_status: EligibilityStatus
    deadline: date
    days_remaining: int
    status: DeadlineStatus
    label: str


class DeadlineResponse(BaseModel):
    """Deadlines sorted by date, with guidance and no official claim."""

    profile_id: UUID
    entries: list[DeadlineEntry]
    disclaimer: str
