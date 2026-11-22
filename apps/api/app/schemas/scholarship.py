"""Schemas for scholarships, their classifications and published rules."""

from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.config import settings
from app.domain.deadlines import DeadlineStatus
from app.domain.eligibility.models import RuleOperator
from app.domain.scholarships import official_source_error
from app.schemas.classification import ClassificationCategoryRead


class CategoryRef(BaseModel):
    """A taxonomy value referenced by dimension and stable code."""

    dimension: str = Field(min_length=1, max_length=50)
    code: str = Field(min_length=1, max_length=80)


class RuleRef(BaseModel):
    """A published rule as stored for the deterministic eligibility engine."""

    field: str = Field(min_length=1, max_length=100)
    operator: RuleOperator
    value: Any = None
    required: bool = True
    source: str | None = Field(default=None, max_length=2000)


class ScholarshipCreate(BaseModel):
    """Admin input. Every record must name a checkable official source."""

    title: str = Field(min_length=3, max_length=300)
    slug: str = Field(
        min_length=3, max_length=300, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
    )
    description: str | None = Field(default=None, max_length=4000)
    official_url: str = Field(min_length=8)
    source_name: str = Field(min_length=1, max_length=200)
    source_reference: str | None = Field(default=None, max_length=200)
    application_deadline: date | None = None
    deadline_notes: str | None = Field(default=None, max_length=1000)
    categories: list[CategoryRef] = Field(default_factory=list)
    rules: list[RuleRef] = Field(default_factory=list)

    @field_validator("official_url")
    @classmethod
    def check_url_scheme(cls, value: str) -> str:
        extra_domains = tuple(
            domain.strip()
            for domain in settings.extra_official_domains.split(",")
            if domain.strip()
        )
        problem = official_source_error(value, extra_domains)
        if problem is not None:
            raise ValueError(problem)
        return value


class ScholarshipReview(BaseModel):
    """An administrator's verification or rejection note."""

    notes: str | None = Field(default=None, max_length=2000)


class ScholarshipRuleRead(BaseModel):
    """Rule metadata returned to students as part of an explanation."""

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    field: str
    operator: str
    value: Any = Field(default=None, alias="value_json")
    required: bool
    source: str | None


class ScholarshipRead(BaseModel):
    """Public scholarship view. Contains no student data."""

    id: UUID
    title: str
    slug: str
    description: str | None
    official_url: str
    source_name: str
    source_reference: str | None
    application_deadline: date | None
    deadline_notes: str | None
    deadline_status: DeadlineStatus
    days_remaining: int | None
    deadline_label: str
    verification_status: str
    verified_at: datetime | None
    verified_by: str | None
    verification_notes: str | None
    categories: list[ClassificationCategoryRead]
    rules: list[ScholarshipRuleRead]
    created_at: datetime
