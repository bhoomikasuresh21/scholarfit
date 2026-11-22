"""Read-only admin views. These schemas never expose credentials."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class AdminProfileSummary(BaseModel):
    """Minimal profile details for an administrator's review queue."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name: str
    email: str
    state: str
    district: str | None
    created_at: datetime
