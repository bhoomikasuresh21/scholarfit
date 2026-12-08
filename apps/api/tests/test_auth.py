"""Account, session and ownership tests.

These exercise the real HTTP contract: a browser keeps the HttpOnly session
cookie, while API clients may send the same token as a Bearer header.
"""

from uuid import uuid4

from fastapi.testclient import TestClient

ADMIN_EMAIL = "admin@scholarfit.dev"
ADMIN_PASSWORD = "AdminPass123!"


def _register(client: TestClient, email: str, password: str = "StudentPass123!"):
    return client.post(
        "/api/v1/auth/register",
        json={"full_name": "Test Student", "email": email, "password": password},
    )


def _profile_payload(email: str) -> dict[str, object]:
    return {
        "full_name": "Test Student",
        "email": email,
        "date_of_birth": "2004-08-15",
        "state": "Karnataka",
        "category": "OBC",
        "annual_family_income": 250000,
        "education_level": "Bachelor's",
        "graduation_year": 2026,
    }


def test_register_creates_session_and_returns_current_user(client: TestClient) -> None:
    client.cookies.clear()
    client.headers.pop("Authorization", None)
    email = f"new-{uuid4()}@example.com"

    response = _register(client, email)

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["user"]["email"] == email
    assert body["user"]["role"] == "student"
    assert body["access_token"]
    assert body["token_type"] == "bearer"

    me = client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == email


def test_register_saves_profile_in_the_same_request(client: TestClient) -> None:
    client.cookies.clear()
    client.headers.pop("Authorization", None)
    email = f"signup-profile-{uuid4()}@example.com"

    response = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Profile Student",
            "email": email,
            "password": "StudentPass123!",
            "profile": _profile_payload(email),
        },
    )

    assert response.status_code == 201, response.text
    profile = client.get("/api/v1/profiles/me")
    assert profile.status_code == 200, profile.text
    assert profile.json()["full_name"] == "Test Student"
    assert profile.json()["email"] == email


def test_duplicate_account_email_is_rejected(client: TestClient) -> None:
    client.cookies.clear()
    client.headers.pop("Authorization", None)
    email = f"duplicate-{uuid4()}@example.com"

    assert _register(client, email).status_code == 201
    second = _register(client, email)

    assert second.status_code == 409
    assert second.json()["detail"] == "An account with this email already exists"


def test_login_rejects_wrong_password_and_accepts_correct_one(
    client: TestClient,
) -> None:
    client.cookies.clear()
    client.headers.pop("Authorization", None)
    email = f"login-{uuid4()}@example.com"
    _register(client, email)

    wrong = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "NotThePassword1!"},
    )
    assert wrong.status_code == 401
    assert wrong.json()["detail"] == "Invalid email or password"

    right = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StudentPass123!"},
    )
    assert right.status_code == 200
    token = right.json()["access_token"]

    client.cookies.clear()
    client.headers["Authorization"] = f"Bearer {token}"
    me = client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == email


def test_logout_revokes_the_session(client: TestClient) -> None:
    client.cookies.clear()
    client.headers.pop("Authorization", None)
    _register(client, f"logout-{uuid4()}@example.com")

    assert client.get("/api/v1/auth/me").status_code == 200
    assert client.post("/api/v1/auth/logout").status_code == 204
    assert client.get("/api/v1/auth/me").status_code == 401


def test_profile_creation_requires_login(client: TestClient) -> None:
    client.cookies.clear()
    client.headers.pop("Authorization", None)

    response = client.post(
        "/api/v1/profiles", json=_profile_payload("anon@example.com")
    )

    assert response.status_code == 401


def test_students_cannot_reach_admin_routes(client: TestClient) -> None:
    client.cookies.clear()
    client.headers.pop("Authorization", None)
    _register(client, f"not-admin-{uuid4()}@example.com")

    response = client.post(
        "/api/v1/admin/classifications",
        json={
            "dimension": "provider",
            "code": f"test_{uuid4().hex[:8]}",
            "label": "Test provider",
        },
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "Admin access required"


def test_admin_can_reach_admin_routes(client: TestClient) -> None:
    client.cookies.clear()
    client.headers.pop("Authorization", None)
    login = client.post(
        "/api/v1/auth/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
    )
    assert login.status_code == 200, login.text

    response = client.post(
        "/api/v1/admin/classifications",
        json={
            "dimension": "provider",
            "code": f"admin_{uuid4().hex[:8]}",
            "label": "Admin test provider",
        },
    )

    assert response.status_code == 201, response.text


def test_one_student_cannot_read_another_students_profile(
    client: TestClient,
) -> None:
    client.cookies.clear()
    client.headers.pop("Authorization", None)
    first = _register(client, f"first-{uuid4()}@example.com")
    assert first.status_code == 201
    created = client.post(
        "/api/v1/profiles", json=_profile_payload(f"profile-{uuid4()}@example.com")
    )
    assert created.status_code == 201
    profile_id = created.json()["id"]

    client.post("/api/v1/auth/logout")
    second = _register(client, f"second-{uuid4()}@example.com")
    assert second.status_code == 201

    assert client.get(f"/api/v1/profiles/{profile_id}").status_code == 404
    assert (
        client.patch(
            f"/api/v1/profiles/{profile_id}", json={"district": "Mysuru"}
        ).status_code
        == 404
    )
    assert client.get(f"/api/v1/profiles/{profile_id}/documents").status_code == 404


def test_audit_trail_records_profile_creation(client: TestClient) -> None:
    created = client.post(
        "/api/v1/profiles", json=_profile_payload(f"audit-{uuid4()}@example.com")
    )
    assert created.status_code == 201

    events = client.get("/api/v1/admin/audit/events?limit=200")
    assert events.status_code == 200
    matching = [
        event
        for event in events.json()
        if event["action"] == "profile.create"
        and event["entity_id"] == created.json()["id"]
    ]
    assert matching


def test_admin_can_read_a_students_profile(client: TestClient) -> None:
    client.cookies.clear()
    client.headers.pop("Authorization", None)
    _register(client, f"owned-{uuid4()}@example.com")
    created = client.post(
        "/api/v1/profiles",
        json=_profile_payload(f"owned-profile-{uuid4()}@example.com"),
    )
    profile_id = created.json()["id"]

    client.post("/api/v1/auth/logout")
    login = client.post(
        "/api/v1/auth/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
    )
    assert login.status_code == 200

    response = client.get(f"/api/v1/profiles/{profile_id}")
    assert response.status_code == 200
    assert response.json()["id"] == profile_id
