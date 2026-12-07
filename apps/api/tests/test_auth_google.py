"""Google sign-in (OAuth) tests.

The Google token exchange is monkeypatched as one unit
(``exchange_code_for_identity``); no test talks to Google. Everything
else — the state cookie, account creation/linking, the session cookie and
``/auth/me`` — runs through the real HTTP contract.
"""

from urllib.parse import parse_qs, urlparse
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.core.security import SESSION_COOKIE_NAME
from app.services import google_oauth
from app.services.google_oauth import GoogleOAuthError

LOGIN_URL = f"{settings.public_app_url}/login"


def _identity(email: str, sub: str = "google-sub-1") -> dict[str, object]:
    return {
        "email": email,
        "full_name": "Google Student",
        "google_sub": sub,
        "picture": None,
    }


def _patch_identity(
    monkeypatch: pytest.MonkeyPatch, email: str, sub: str = "google-sub-1"
):
    monkeypatch.setattr(
        google_oauth,
        "exchange_code_for_identity",
        lambda code: _identity(email, sub),
    )


def _configure_google(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "google_client_id", "test-client-id")
    monkeypatch.setattr(settings, "google_client_secret", "test-client-secret")


def _start_google(client: TestClient, next_path: str = "/scholarships") -> str:
    """GET /auth/google and return the state Google would send back."""
    response = client.get(
        "/api/v1/auth/google",
        params={"next": next_path},
        follow_redirects=False,
    )
    assert response.status_code == 302, response.text
    location = response.headers["location"]
    assert location.startswith("https://accounts.google.com/o/oauth2/v2/auth")
    return parse_qs(urlparse(location).query)["state"][0]


def _callback(client: TestClient, state: str, code: str = "fake-code"):
    return client.get(
        "/api/v1/auth/google/callback",
        params={"code": code, "state": state},
        follow_redirects=False,
    )


def _fresh(client: TestClient) -> None:
    client.cookies.clear()
    client.headers.pop("Authorization", None)


def test_google_callback_creates_user_sets_session_and_redirects(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _fresh(client)
    _configure_google(monkeypatch)
    email = f"google-{uuid4()}@example.com"
    _patch_identity(monkeypatch, email)

    state = _start_google(client, next_path="/readiness")
    response = _callback(client, state)

    assert response.status_code == 302, response.text
    assert response.headers["location"] == f"{settings.public_app_url}/readiness"
    assert SESSION_COOKIE_NAME in response.headers.get("set-cookie", "")

    me = client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == email
    assert me.json()["full_name"] == "Google Student"


def test_google_callback_links_existing_password_account(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _fresh(client)
    _configure_google(monkeypatch)
    email = f"link-{uuid4()}@example.com"
    password = "StudentPass123!"
    registered = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Linked Student", "email": email, "password": password},
    )
    assert registered.status_code == 201, registered.text
    _fresh(client)

    _patch_identity(monkeypatch, email, sub="sub-for-linked")
    state = _start_google(client)
    response = _callback(client, state)
    assert response.status_code == 302, response.text
    assert response.headers["location"] == f"{settings.public_app_url}/scholarships"

    # Password sign-in still works for the linked account.
    _fresh(client)
    login = client.post(
        "/api/v1/auth/login", json={"email": email, "password": password}
    )
    assert login.status_code == 200, login.text

    # A different Google identity for the same email is a conflict, which
    # also proves the first sub was stored on the account.
    _fresh(client)
    _patch_identity(monkeypatch, email, sub="a-different-sub")
    state = _start_google(client)
    conflict = _callback(client, state)
    assert conflict.status_code == 302
    assert conflict.headers["location"] == f"{LOGIN_URL}?error=google_conflict"


def test_google_callback_failure_creates_nothing(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _fresh(client)
    _configure_google(monkeypatch)
    email = f"fail-{uuid4()}@example.com"

    def _boom(code: str):
        raise GoogleOAuthError("email_not_verified")

    monkeypatch.setattr(google_oauth, "exchange_code_for_identity", _boom)

    state = _start_google(client)
    response = _callback(client, state)

    assert response.status_code == 302
    assert response.headers["location"] == f"{LOGIN_URL}?error=google_failed"
    assert SESSION_COOKIE_NAME not in response.headers.get("set-cookie", "")

    me = client.get("/api/v1/auth/me")
    assert me.status_code == 401

    # No account was created: registering the same email still succeeds.
    registered = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Later Student",
            "email": email,
            "password": "StudentPass123!",
        },
    )
    assert registered.status_code == 201, registered.text


def test_google_callback_state_mismatch_redirects(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _fresh(client)
    _configure_google(monkeypatch)
    _patch_identity(monkeypatch, f"state-{uuid4()}@example.com")

    _start_google(client)
    response = _callback(client, state="not-the-saved-state")

    assert response.status_code == 302
    assert response.headers["location"] == f"{LOGIN_URL}?error=google_state"
    assert client.get("/api/v1/auth/me").status_code == 401


def test_google_sign_in_not_configured_redirects(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _fresh(client)
    monkeypatch.setattr(settings, "google_client_id", "")
    monkeypatch.setattr(settings, "google_client_secret", "")

    response = client.get("/api/v1/auth/google", follow_redirects=False)

    assert response.status_code == 302
    assert response.headers["location"] == f"{LOGIN_URL}?error=google_not_configured"


def test_google_sign_in_redirects_to_google_with_state_cookie(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _fresh(client)
    _configure_google(monkeypatch)

    response = client.get(
        "/api/v1/auth/google",
        params={"next": "/scholarships"},
        follow_redirects=False,
    )

    assert response.status_code == 302
    location = response.headers["location"]
    assert location.startswith("https://accounts.google.com/o/oauth2/v2/auth")
    query = parse_qs(urlparse(location).query)
    assert query["client_id"] == ["test-client-id"]
    assert query["redirect_uri"] == [settings.google_redirect_uri]
    assert query["response_type"] == ["code"]
    assert query["state"]
    assert "google_oauth_state" in response.headers.get("set-cookie", "")


def test_exchange_rejects_unverified_email(monkeypatch: pytest.MonkeyPatch) -> None:
    """The one unit that talks to Google must refuse unverified emails."""
    _configure_google(monkeypatch)
    monkeypatch.setattr(
        google_oauth, "_exchange_code", lambda code: {"id_token": "token"}
    )
    monkeypatch.setattr(
        google_oauth,
        "_verify_id_token",
        lambda raw: {
            "email": "person@example.com",
            "email_verified": False,
            "sub": "sub-1",
            "name": "Person",
        },
    )

    with pytest.raises(GoogleOAuthError):
        google_oauth.exchange_code_for_identity("any-code")
