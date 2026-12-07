"""Google sign-in (OAuth 2.0 authorization-code flow).

ScholarFit's own backend runs the flow — there is no third-party auth
service in between. The browser is sent to Google's consent screen, Google
redirects back to ``/api/v1/auth/google/callback`` with a code, and this
module exchanges that code for an ID token and verifies it against
Google's signing keys. Only a verified email is trusted; the caller then
finds-or-creates the ScholarFit account and starts a normal session.

Network access is kept in two small functions (``_exchange_code`` and the
verification call) and everything funnels through
``exchange_code_for_identity`` so tests can monkeypatch that one unit.
"""

from typing import Any
from urllib.parse import urlencode

import httpx
from google.auth.exceptions import GoogleAuthError
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token

from app.core.config import settings

GOOGLE_AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"


class GoogleOAuthError(Exception):
    """A Google sign-in failure with a short machine-readable reason."""

    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


def google_configured() -> bool:
    """Google sign-in is available only with a client id AND secret set."""
    return bool(settings.google_client_id and settings.google_client_secret)


def build_authorize_url(state: str, next_path: str) -> str:
    """The Google consent-screen URL for one sign-in attempt.

    ``next_path`` is not sent to Google; the caller carries it in the
    OAuth state cookie. ``state`` is the caller's random CSRF token.
    """
    params = {
        "client_id": settings.google_client_id,
        "redirect_uri": settings.google_redirect_uri,
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "online",
        "prompt": "select_account",
        "state": state,
    }
    return f"{GOOGLE_AUTHORIZE_URL}?{urlencode(params)}"


def _exchange_code(code: str) -> dict[str, Any]:
    """Trade the authorization code for Google's token response."""
    try:
        response = httpx.post(
            GOOGLE_TOKEN_URL,
            data={
                "code": code,
                "client_id": settings.google_client_id,
                "client_secret": settings.google_client_secret,
                "redirect_uri": settings.google_redirect_uri,
                "grant_type": "authorization_code",
            },
            timeout=10.0,
        )
        response.raise_for_status()
        payload = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise GoogleOAuthError("token_exchange_failed") from exc
    if not isinstance(payload, dict) or not payload.get("id_token"):
        raise GoogleOAuthError("token_exchange_failed")
    return payload


def _verify_id_token(raw_id_token: str) -> dict[str, Any]:
    """Verify an ID token's signature, issuer and audience with Google."""
    try:
        claims = google_id_token.verify_oauth2_token(
            raw_id_token,
            google_requests.Request(),
            settings.google_client_id,
        )
    except (GoogleAuthError, ValueError) as exc:
        raise GoogleOAuthError("id_token_invalid") from exc
    if not isinstance(claims, dict):
        raise GoogleOAuthError("id_token_invalid")
    return claims


def exchange_code_for_identity(code: str) -> dict[str, Any]:
    """Exchange a callback code for the verified Google identity.

    Returns ``{email, full_name, google_sub, picture}`` with the email
    lowercased. Raises :class:`GoogleOAuthError` on any failure — callers
    must never create an account from an unverified identity.
    """
    if not code:
        raise GoogleOAuthError("missing_code")
    payload = _exchange_code(code)
    claims = _verify_id_token(str(payload["id_token"]))

    email = str(claims.get("email") or "").strip().lower()
    if not email:
        raise GoogleOAuthError("email_missing")
    if claims.get("email_verified") is not True:
        raise GoogleOAuthError("email_not_verified")
    google_sub = str(claims.get("sub") or "")
    if not google_sub:
        raise GoogleOAuthError("subject_missing")

    return {
        "email": email,
        "full_name": str(claims.get("name") or "").strip(),
        "google_sub": google_sub,
        "picture": claims.get("picture"),
    }
