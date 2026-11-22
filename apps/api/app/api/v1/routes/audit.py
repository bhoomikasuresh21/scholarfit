"""Admin-only access to the audit trail."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import require_admin
from app.db.models import AuditEvent, User
from app.db.session import get_db
from app.schemas.audit import AuditEventRead

router = APIRouter(prefix="/admin/audit", tags=["admin"])
DbSession = Annotated[AsyncSession, Depends(get_db)]
AdminUser = Annotated[User, Depends(require_admin)]


@router.get("/events", response_model=list[AuditEventRead])
async def list_audit_events(
    db: DbSession,
    admin: AdminUser,
    limit: int = Query(default=50, ge=1, le=200),
) -> list[AuditEvent]:
    """Newest first. Passwords and session tokens are never written here."""
    _ = admin
    return list(
        await db.scalars(
            select(AuditEvent).order_by(AuditEvent.created_at.desc()).limit(limit)
        )
    )
