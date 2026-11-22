from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class DocumentClaim(BaseModel):
    """A student's own statement about a document. Never contains proof."""

    model_config = ConfigDict(extra="forbid")

    claimed_available: bool
    notes: str | None = Field(default=None, max_length=1000)


class DocumentVerification(BaseModel):
    """Admin confirmation that a claimed document was checked."""

    verified_by: str = Field(min_length=2, max_length=200)


class ChecklistItem(BaseModel):
    """One document in a student's application checklist."""

    doc_type: str
    label: str
    description: str
    required: bool
    claimed_available: bool
    verified: bool
    status: Literal["missing", "claimed", "verified"]
    verified_at: datetime | None
    verified_by: str | None
    notes: str | None


class DocumentChecklist(BaseModel):
    """The full checklist plus summary lists for quick UI rendering."""

    profile_id: UUID
    checklist: list[ChecklistItem]
    missing: list[str]
    unverified: list[str]
    verified: list[str]
    disclaimer: str


class TargetedChecklist(DocumentChecklist):
    """Checklist suggested by one scholarship's published rules."""

    scholarship_slug: str
    scholarship_title: str
    explanation: str
