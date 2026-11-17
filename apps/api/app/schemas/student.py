from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class StudentProfileCreate(BaseModel):
    """Validated input for creating a profile. No sensitive identifiers."""

    full_name: str = Field(min_length=2, max_length=200)
    email: EmailStr
    date_of_birth: date
    state: str = Field(default="Karnataka", max_length=100)
    district: str | None = Field(default=None, max_length=100)
    category: str | None = Field(default=None, max_length=50)
    gender: str | None = Field(default=None, max_length=50)
    annual_family_income: int | None = Field(default=None, ge=0)
    education_level: str | None = Field(default=None, max_length=100)
    graduation_year: int | None = Field(default=None, ge=1900, le=2100)


class StudentProfileRead(BaseModel):
    """API representation of a stored profile."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name: str
    email: EmailStr
    date_of_birth: date
    state: str
    district: str | None
    category: str | None
    gender: str | None
    annual_family_income: int | None
    education_level: str | None
    graduation_year: int | None
    created_at: datetime
