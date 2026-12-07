"""Registration, login, logout and current-account endpoints."""

import secrets
from datetime import UTC, datetime, timedelta
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import RedirectResponse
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
from app.services import google_oauth
from app.services.google_oauth import GoogleOAuthError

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


@router.post("/supabase", response_model=TokenResponse)
async def sign_in_with_supabase(
    request: Request,
    response: Response,
    db: DbSession,
) -> TokenResponse:
    """Exchange a verified Supabase Auth session for a ScholarFit session.

    Supabase handles Google OAuth. The API only asks Supabase's Auth endpoint
    who the bearer token belongs to, then creates the existing HttpOnly
    ScholarFit session used by the rest of the application.
    """
    authorization = request.headers.get("Authorization", "")
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise HTTPException(status_code=401, detail="Not authenticated")
    if not settings.supabase_url or not settings.supabase_anon_key:
        raise HTTPException(status_code=503, detail="Supabase Auth is not configured")

    try:
        async with httpx.AsyncClient(timeout=10) as client:
            auth_response = await client.get(
                f"{settings.supabase_url.rstrip('/')}/auth/v1/user",
                headers={
                    "apikey": settings.supabase_anon_key,
                    "Authorization": f"Bearer {token.strip()}",
                },
            )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=503, detail="Could not reach Supabase Auth") from exc
    if auth_response.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid Supabase session")

    identity = auth_response.json()
    email = str(identity.get("email") or "").strip().lower()
    if not email:
        raise HTTPException(status_code=400, detail="Google did not provide an email address")
    metadata = identity.get("user_metadata") or {}
    full_name = str(
        metadata.get("full_name")
        or metadata.get("name")
        or email.split("@", 1)[0]
    ).strip()[:200]
    user = await db.scalar(select(User).where(User.email == email))
    created = user is None
    if user is None:
        user = User(
            email=email,
            full_name=full_name,
            password_hash=None,
            auth_provider="google",
            google_sub=str(identity.get("id") or "") or None,
            role="student",
        )
        db.add(user)
        try:
            await db.flush()
        except IntegrityError as exc:
            await db.rollback()
            raise HTTPException(status_code=409, detail="An account with this email already exists") from exc
    if not user.is_active:
        raise HTTPException(status_code=403, detail="This account is inactive")

    user.last_login_at = datetime.now(UTC)
    token_value, _ = await _start_session(db, user, request)
    record_audit(
        db,
        actor=user,
        action="auth.login" if not created else "auth.register",
        entity_type="user",
        entity_id=user.id,
        detail={"provider": "supabase_google"},
    )
    await db.commit()
    await db.refresh(user)
    _set_session_cookie(response, token_value)
    return TokenResponse(access_token=token_value, user=UserRead.model_validate(user))


# --- Google sign-in (OAuth 2.0) -------------------------------------------
#
# The flow is browser redirects only, so failures also redirect — back to
# the web login page with a short ?error= code the page turns into a
# friendly message. A successful callback ends exactly like a password
# login: a ScholarFit session row plus the HttpOnly session cookie, here
# set on the redirect response that sends the browser into the app.

GOOGLE_STATE_COOKIE_NAME = "google_oauth_state"
GOOGLE_STATE_TTL_SECONDS = 600


def _safe_next_path(value: str | None) -> str:
    """Only local paths may be a post-login destination (open-redirect guard)."""
    if value and value.startswith("/") and not value.startswith("//"):
        return value
    return "/scholarships"


def _google_error_redirect(error: str) -> RedirectResponse:
    base = settings.public_app_url.rstrip("/")
    response = RedirectResponse(
        url=f"{base}/login?error={error}",
        status_code=status.HTTP_302_FOUND,
    )
    response.delete_cookie(GOOGLE_STATE_COOKIE_NAME, path="/")
    return response


@router.get("/google")
async def google_sign_in(next: str = "/scholarships") -> RedirectResponse:
    """Start Google sign-in: remember state + destination, go to Google."""
    if not google_oauth.google_configured():
        return _google_error_redirect("google_not_configured")
    next_path = _safe_next_path(next)
    state = secrets.token_urlsafe(32)
    response = RedirectResponse(
        url=google_oauth.build_authorize_url(state, next_path),
        status_code=status.HTTP_302_FOUND,
    )
    response.set_cookie(
        key=GOOGLE_STATE_COOKIE_NAME,
        value=f"{state}|{next_path}",
        max_age=GOOGLE_STATE_TTL_SECONDS,
        httponly=True,
        samesite="lax",
        secure=settings.environment == "production",
        path="/",
    )
    return response


@router.get("/google/callback")
async def google_callback(
    request: Request,
    db: DbSession,
    code: str | None = None,
    state: str | None = None,
) -> RedirectResponse:
    """Finish Google sign-in and redirect into the app with a session."""
    saved = request.cookies.get(GOOGLE_STATE_COOKIE_NAME) or ""
    saved_state, _, saved_next = saved.partition("|")
    if (
        not state
        or not saved_state
        or not secrets.compare_digest(state, saved_state)
    ):
        return _google_error_redirect("google_state")
    next_path = _safe_next_path(saved_next)

    if not code:
        return _google_error_redirect("google_failed")
    try:
        identity = google_oauth.exchange_code_for_identity(code)
    except GoogleOAuthError:
        return _google_error_redirect("google_failed")

    email = identity["email"]
    user = await db.scalar(select(User).where(User.email == email))
    created = False
    if user is None:
        user = User(
            email=email,
            full_name=identity["full_name"] or email.split("@", 1)[0],
            password_hash=None,
            auth_provider="google",
            google_sub=identity["google_sub"],
            role="student",
        )
        db.add(user)
        created = True
        try:
            await db.flush()
        except IntegrityError:
            await db.rollback()
            return _google_error_redirect("google_conflict")
    else:
        if user.google_sub and user.google_sub != identity["google_sub"]:
            return _google_error_redirect("google_conflict")
        if not user.google_sub:
            # Link this Google identity to the existing account. The
            # original auth_provider stays: a password account that gains
            # a Google link can still sign in with its password.
            user.google_sub = identity["google_sub"]
    if not user.is_active:
        return _google_error_redirect("account_disabled")

    # Adopt a profile that predates accounts (same email, no owner yet).
    # No profile is created here — a brand-new Google user completes
    # theirs inside the app, like the register flow's step 2 but later.
    orphan = await db.scalar(
        select(StudentProfile).where(
            StudentProfile.email == email,
            StudentProfile.user_id.is_(None),
        )
    )
    if orphan is not None:
        orphan.user_id = user.id

    user.last_login_at = datetime.now(UTC)
    token, _ = await _start_session(db, user, request)
    if created:
        record_audit(
            db,
            actor=user,
            action="auth.register",
            entity_type="user",
            entity_id=user.id,
            detail={"provider": "google"},
        )
    record_audit(
        db,
        actor=user,
        action="auth.login",
        entity_type="user",
        entity_id=user.id,
        detail={"provider": "google"},
    )
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        return _google_error_redirect("google_conflict")

    base = settings.public_app_url.rstrip("/")
    response = RedirectResponse(
        url=f"{base}{next_path}",
        status_code=status.HTTP_302_FOUND,
    )
    _set_session_cookie(response, token)
    response.delete_cookie(GOOGLE_STATE_COOKIE_NAME, path="/")
    return response
