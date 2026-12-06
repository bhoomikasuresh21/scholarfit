"""Request and response schemas for explainable scholarship matching."""

from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.domain.eligibility.models import (
    CriterionResult,
    EligibilityStatus,
    RuleOperator,
)


class MatchFilters(BaseModel):
    """Optional category codes that narrow the candidate list only.

    Filters never change how a scholarship's published rules are evaluated.
    """

    education_level: list[str] | None = None
    scholarship_type: list[str] | None = None
    student_group: list[str] | None = None
    geographic_coverage: list[str] | None = None
    provider: list[str] | None = None
    course_field: list[str] | None = None
    q: str | None = None


class MatchRequest(BaseModel):
    """A saved profile plus optional discovery filters."""

    # "me" resolves to the caller's own profile; a real UUID still works.
    profile_id: str
    filters: MatchFilters = Field(default_factory=MatchFilters)


class CriterionRead(BaseModel):
    """One explainable criterion: student value, rule, result and reason."""

    model_config = ConfigDict(from_attributes=True)

    field: str
    student_value: Any
    required_value: Any
    operator: RuleOperator
    required: bool
    result: CriterionResult
    reason: str


class MatchResult(BaseModel):
    """A scholarship and the deterministic explanation of its match status."""

    scholarship_id: UUID
    slug: str
    title: str
    official_url: str
    verification_status: str
    status: EligibilityStatus
    criteria: list[CriterionRead]
    matched: list[str]
    missing: list[str]
    not_matched: list[str]
    explanation: str | None = None


class MatchResponse(BaseModel):
    profile_id: UUID
    results: list[MatchResult]
