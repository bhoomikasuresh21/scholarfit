"""Schemas for the navigation-only classification taxonomy."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ClassificationCategoryCreate(BaseModel):
    """Admin input for a new taxonomy value."""

    dimension: str = Field(min_length=1, max_length=50)
    code: str = Field(min_length=1, max_length=80, pattern=r"^[a-z0-9_]+$")
    label: str = Field(min_length=1, max_length=150)
    description: str | None = Field(default=None, max_length=2000)
    sort_order: int = 0


class ClassificationCategoryRead(BaseModel):
    """Public representation of a taxonomy value."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    dimension: str
    code: str
    label: str
    sort_order: int
    is_active: bool
