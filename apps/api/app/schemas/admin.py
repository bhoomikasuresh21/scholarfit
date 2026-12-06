"""Read-only admin views. These schemas never expose credentials."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, computed_field

from app.core.short_id import short_id_for_profile


class AdminProfileSummary(BaseModel):
    """Minimal profile details for an administrator's review queue."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name: str
    email: str
    state: str
    district: str | None
    created_at: datetime

    @computed_field
    @property
    def short_id(self) -> str:
        """Short student-facing ID, derived from the UUID (no stored column)."""
        return short_id_for_profile(self.id)
