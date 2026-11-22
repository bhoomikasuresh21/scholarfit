"""Authentication dependencies and profile ownership checks."""

from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import SESSION_COOKIE_NAME, hash_session_token
from app.db.models import AuditEvent, StudentProfile, User, UserSession
from app.db.session import get_db


def unauthorized() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated",
        headers={"WWW-Authenticate": "Bearer"},
    )


def bearer_or_cookie_token(request: Request) -> str | None:
    """Accept the browser cookie, or a Bearer token for API clients."""
    authorization = request.headers.get("Authorization", "")
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() == "bearer" and token.strip():
        return token.strip()
    cookie = request.cookies.get(SESSION_COOKIE_NAME)
    return cookie or None


async def get_current_user(
    request: Request,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> User:
    token = bearer_or_cookie_token(request)
    if token is None:
        raise unauthorized()

    session = await db.scalar(
        select(UserSession).where(UserSession.token_hash == hash_session_token(token))
    )
    if (
        session is None
        or session.revoked_at is not None
        or session.expires_at <= datetime.now(UTC)
    ):
        raise unauthorized()

    user = await db.get(User, session.user_id)
    if user is None or not user.is_active:
        raise unauthorized()
    return user


async def require_admin(
    user: Annotated[User, Depends(get_current_user)],
) -> User:
    if user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )
    return user


async def get_profile_for_user(
    db: AsyncSession,
    profile_id: UUID,
    user: User,
) -> StudentProfile:
    """Return a profile only if the user owns it (admins may review any).

    A missing profile and somebody else's profile deliberately produce the same
    404 so the API does not reveal that an ID exists.
    """
    profile = await db.get(StudentProfile, profile_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Profile not found")
    if profile.user_id != user.id and user.role != "admin":
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile


def record_audit(
    db: AsyncSession,
    *,
    actor: User | None,
    action: str,
    entity_type: str,
    entity_id: object | None = None,
    detail: dict | None = None,
) -> None:
    """Add an audit row to the caller's transaction. Never include secrets."""
    db.add(
        AuditEvent(
            actor_user_id=actor.id if actor else None,
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id) if entity_id is not None else None,
            detail=detail,
        )
    )
