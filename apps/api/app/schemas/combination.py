"""Schemas for published scholarship combination rules and checks."""

from datetime import datetime
from enum import Enum
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.config import settings
from app.domain.eligibility.models import EligibilityStatus
from app.domain.scholarships import official_source_error


class CombinationStatus(str, Enum):
    """What a published rule says about holding two scholarships together."""

    ALLOWED = "allowed"
    NOT_ALLOWED = "not_allowed"
    UNKNOWN = "unknown"


class CombinationCreate(BaseModel):
    """Admin input for an official-source combination rule."""

    scholarship_a_id: UUID
    scholarship_b_id: UUID
    allowed: bool
    notes: str | None = Field(default=None, max_length=2000)
    source: str = Field(min_length=8, max_length=2000)

    @field_validator("source")
    @classmethod
    def check_source_domain(cls, value: str) -> str:
        extra_domains = tuple(
            domain.strip()
            for domain in settings.extra_official_domains.split(",")
            if domain.strip()
        )
        problem = official_source_error(value, extra_domains)
        if problem is not None:
            raise ValueError(problem)
        return value


class CombinationRead(BaseModel):
    """Public view of a published combination rule."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    scholarship_a_id: UUID
    scholarship_b_id: UUID
    scholarship_a_slug: str
    scholarship_b_slug: str
    allowed: bool
    notes: str | None
    source: str
    created_at: datetime


class CombinationCheckRequest(BaseModel):
    """A student's request to check a set of scholarships."""

    # "me" resolves to the caller's own profile; a real UUID still works.
    profile_id: str
    scholarship_ids: list[UUID] = Field(min_length=2, max_length=10)


class PairCheck(BaseModel):
    """One pair result. Eligibility and combinability stay separate."""

    scholarship_a_id: UUID
    scholarship_b_id: UUID
    scholarship_a_slug: str
    scholarship_b_slug: str
    scholarship_a_title: str
    scholarship_b_title: str
    a_status: EligibilityStatus
    b_status: EligibilityStatus
    combination_status: CombinationStatus
    allowed: bool | None
    source: str | None
    notes: str | None
    explanation: str


class CombinationCheckResponse(BaseModel):
    """All pair results for one student's selected scholarships."""

    profile_id: UUID
    results: list[PairCheck]
    disclaimer: Literal[
        "ScholarFit combination check uses only published rules. "
        "Confirm the final decision with the scholarship provider."
    ] = (
        "ScholarFit combination check uses only published rules. "
        "Confirm the final decision with the scholarship provider."
    )
