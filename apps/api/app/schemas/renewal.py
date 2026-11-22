"""Schemas for the private renewal planning assistant."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.domain.eligibility.models import CriterionResult
from app.domain.renewals import RenewalStatus


class RenewalCreate(BaseModel):
    """Start planning a renewal for an already awarded scholarship."""

    scholarship_id: UUID
    academic_year: str = Field(
        pattern=r"^\d{4}-\d{2}$",
        description="Academic year in the form 2026-27",
    )
    notes: str | None = Field(default=None, max_length=2000)


class RenewalUpdate(BaseModel):
    """Update only the supplied renewal planning fields."""

    status: RenewalStatus | None = None
    notes: str | None = Field(default=None, max_length=2000)


class RenewalCriterionRead(BaseModel):
    """One published criterion re-checked against the student's saved profile."""

    field: str
    label: str
    student_value: Any
    required_value: Any
    result: CriterionResult
    reason: str
    source: str | None


class RenewalRead(BaseModel):
    """A renewal plan with deterministic, source-backed guidance."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    profile_id: UUID
    scholarship_id: UUID
    scholarship_title: str
    scholarship_slug: str
    official_url: str
    verification_status: str
    academic_year: str
    status: RenewalStatus
    status_label: str
    notes: str | None
    criteria: list[RenewalCriterionRead]
    suggested_documents: list[str]
    document_labels: list[str]
    created_at: datetime
    updated_at: datetime
    disclaimer: str


class RenewalListResponse(BaseModel):
    """Renewal plans for one profile, with a standing disclaimer."""

    profile_id: UUID
    renewals: list[RenewalRead]
    disclaimer: str
