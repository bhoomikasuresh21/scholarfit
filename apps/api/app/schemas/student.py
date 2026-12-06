from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field

from app.core.short_id import short_id_for_profile


class AdvancedProfileFields(BaseModel):
    """Optional, additive eligibility details. None means 'not answered'.

    These are self-declarations used only for matching against published
    rules. No certificate files or medical records are stored here.
    """

    domicile_state: str | None = Field(default=None, max_length=100)
    course: str | None = Field(default=None, max_length=100)
    branch: str | None = Field(default=None, max_length=100)
    academic_year: str | None = Field(default=None, max_length=100)
    institution: str | None = Field(default=None, max_length=200)
    marks_cgpa: str | None = Field(default=None, max_length=50)
    income_certificate_available: bool | None = None
    parent_guardian_occupation: str | None = Field(default=None, max_length=200)
    minority_status: bool | None = None
    ews_status: bool | None = None
    pwd_status: bool | None = None
    disability_category: str | None = Field(default=None, max_length=100)
    disability_percentage: int | None = Field(default=None, ge=0, le=100)
    is_orphan: bool | None = None
    is_single_parent: bool | None = None
    single_parent_situation: str | None = Field(default=None, max_length=100)
    is_single_child: bool | None = None
    is_only_girl_child: bool | None = None
    parent_widowed: bool | None = None
    parent_divorced_separated: bool | None = None
    ex_servicemen_family: bool | None = None
    parent_occupation_eligibility: str | None = Field(default=None, max_length=200)
    special_circumstances: str | None = Field(default=None, max_length=2000)


class StudentProfileCreate(AdvancedProfileFields):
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


class StudentProfileUpdate(AdvancedProfileFields):
    """Partial update. Only fields actually sent are changed."""

    state: str | None = Field(default=None, max_length=100)
    district: str | None = Field(default=None, max_length=100)
    category: str | None = Field(default=None, max_length=50)
    gender: str | None = Field(default=None, max_length=50)
    annual_family_income: int | None = Field(default=None, ge=0)
    education_level: str | None = Field(default=None, max_length=100)
    graduation_year: int | None = Field(default=None, ge=1900, le=2100)


class StudentProfileRead(AdvancedProfileFields):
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

    @computed_field
    @property
    def short_id(self) -> str:
        """Short student-facing ID, derived from the UUID (no stored column)."""
        return short_id_for_profile(self.id)
