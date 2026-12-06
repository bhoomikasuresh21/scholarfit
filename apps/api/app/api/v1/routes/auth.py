"""Registration, login, logout and current-account endpoints."""

from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import (
    bearer_or_cookie_token,
    get_current_user,
    record_audit,
)
from app.core.config import settings
from app.core.security import (
    SESSION_COOKIE_NAME,
    SESSION_TTL_SECONDS,
    generate_session_token,
    hash_password,
    hash_session_token,
    verify_password,
)
from app.db.models import StudentProfile, User, UserSession
from app.db.session import get_db
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserRead
from app.schemas.student import StudentProfileCreate

router = APIRouter(prefix="/auth", tags=["auth"])
DbSession = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


def _set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        max_age=SESSION_TTL_SECONDS,
        httponly=True,
        samesite="lax",
        secure=settings.environment == "production",
        path="/",
    )


async def _create_or_adopt_profile(
    db: AsyncSession,
    user: User,
    payload: StudentProfileCreate,
) -> StudentProfile:
    """Create the signup profile, or adopt an orphan one with the same email.

    Profiles created before accounts existed have no owner; if the student
    signs up with that email, the old profile is updated with the details
    they just entered and linked to the new account instead of failing.
    A profile owned by someone else is a conflict.
    """
    existing = await db.scalar(
        select(StudentProfile).where(
            StudentProfile.email == payload.email.lower()
        )
    )
    if existing is None:
        profile = StudentProfile(**payload.model_dump(), user_id=user.id)
        db.add(profile)
        return profile
    if existing.user_id is not None and existing.user_id != user.id:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists",
        )
    for field, value in payload.model_dump().items():
        setattr(existing, field, value)
    existing.user_id = user.id
    return existing


async def _start_session(
    db: AsyncSession,
    user: User,
    request: Request,
) -> tuple[str, UserSession]:
    token = generate_session_token()
    session = UserSession(
        user_id=user.id,
        token_hash=hash_session_token(token),
        expires_at=datetime.now(UTC) + timedelta(seconds=SESSION_TTL_SECONDS),
        user_agent=(request.headers.get("user-agent") or "")[:300] or None,
    )
    db.add(session)
    return token, session


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: DbSession,
) -> TokenResponse:
    email = payload.email.lower()
    existing = await db.scalar(select(User).where(User.email == email))
    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists",
        )

    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role="student",
    )
    db.add(user)
    try:
        await db.flush()
        if payload.profile is not None:
            await _create_or_adopt_profile(db, user, payload.profile)
        token, _ = await _start_session(db, user, request)
        record_audit(
            db,
            actor=user,
            action="auth.register",
            entity_type="user",
            entity_id=user.id,
        )
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists",
        ) from exc

    await db.refresh(user)
    _set_session_cookie(response, token)
    return TokenResponse(access_token=token, user=UserRead.model_validate(user))


@router.post("/login", response_model=TokenResponse)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: DbSession,
) -> TokenResponse:
    email = payload.email.lower()
    user = await db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="This account is inactive")

    user.last_login_at = datetime.now(UTC)
    token, _ = await _start_session(db, user, request)
    record_audit(
        db,
        actor=user,
        action="auth.login",
        entity_type="user",
        entity_id=user.id,
    )
    await db.commit()
    await db.refresh(user)
    _set_session_cookie(response, token)
    return TokenResponse(access_token=token, user=UserRead.model_validate(user))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(request: Request, response: Response, db: DbSession) -> None:
    token = bearer_or_cookie_token(request)
    if token is not None:
        session = await db.scalar(
            select(UserSession).where(
                UserSession.token_hash == hash_session_token(token)
            )
        )
        if session is not None and session.revoked_at is None:
            session.revoked_at = datetime.now(UTC)
            await db.commit()
    response.delete_cookie(SESSION_COOKIE_NAME, path="/")


@router.get("/me", response_model=UserRead)
async def me(user: CurrentUser) -> User:
    return user
