"""Admin-only profile discovery for document review."""

from fastapi.testclient import TestClient


def test_admin_can_list_profiles(client: TestClient, profile_payload: dict) -> None:
    created = client.post("/api/v1/profiles", json=profile_payload)
    assert created.status_code == 201, created.text
    profile_id = created.json()["id"]

    response = client.get("/api/v1/admin/profiles")
    assert response.status_code == 200, response.text
    rows = response.json()
    assert any(row["id"] == profile_id for row in rows)
    row = next(row for row in rows if row["id"] == profile_id)
    assert row["email"] == profile_payload["email"]
    assert "password" not in row


def test_student_cannot_list_profiles(student_client: TestClient) -> None:
    response = student_client.get("/api/v1/admin/profiles")
    assert response.status_code == 403, response.text
    assert response.json()["detail"] == "Admin access required"
