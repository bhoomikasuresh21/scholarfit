"""Public schemas for the grounded AI assistant."""

from uuid import UUID

from pydantic import BaseModel, Field

from app.domain.eligibility.models import EligibilityStatus


class AssistantQuestion(BaseModel):
    """A question asked by a signed-in user."""

    question: str = Field(min_length=3, max_length=1000)
    # "me" resolves to the caller's own profile; a real UUID still works.
    profile_id: str | None = None


class Citation(BaseModel):
    """A verified record that supports the answer."""

    scholarship_id: UUID
    slug: str
    title: str
    official_url: str
    source_name: str


class AssistantAnswer(BaseModel):
    """An answer that never decides eligibility and always cites sources."""

    answer: str
    citations: list[Citation]
    model: str
    grounded: bool
    disclaimer: str
    # Kept in the response so clients can render a consistent "not decided" badge.
    eligibility_status: EligibilityStatus = EligibilityStatus.MISSING_INFORMATION
