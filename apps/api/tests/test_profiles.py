from uuid import uuid4

from fastapi.testclient import TestClient


def test_create_profile_returns_201_with_stored_fields(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    response = client.post("/api/v1/profiles", json=profile_payload)

    assert response.status_code == 201
    body = response.json()
    assert body["id"]
    for key, value in profile_payload.items():
        assert body[key] == value


def test_create_profile_rejects_invalid_email(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile_payload["email"] = "not-an-email"

    response = client.post("/api/v1/profiles", json=profile_payload)

    assert response.status_code == 422


def test_create_profile_rejects_duplicate_email(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    client.post("/api/v1/profiles", json=profile_payload)

    response = client.post("/api/v1/profiles", json=profile_payload)

    assert response.status_code == 409
    assert response.json() == {"detail": "Email already registered"}


def test_get_profile_returns_404_for_unknown_id(client: TestClient) -> None:
    response = client.get(f"/api/v1/profiles/{uuid4()}")

    assert response.status_code == 404


def test_get_profile_returns_created_profile(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    created = client.post("/api/v1/profiles", json=profile_payload).json()

    response = client.get(f"/api/v1/profiles/{created['id']}")

    assert response.status_code == 200
    assert response.json() == created


def test_current_profile_can_be_reloaded_and_updated(
    student_client: TestClient, profile_payload: dict[str, object]
) -> None:
    created = student_client.post("/api/v1/profiles", json=profile_payload)
    assert created.status_code == 201, created.text

    loaded = student_client.get("/api/v1/profiles/me/current")
    assert loaded.status_code == 200, loaded.text
    assert loaded.json()["id"] == created.json()["id"]

    updated = student_client.patch(
        "/api/v1/profiles/me/current", json={"district": "Mysuru"}
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["district"] == "Mysuru"
