"""Private in-app reminders derived from tracked deadlines and readiness gaps."""

from datetime import date, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient


def _profile(client: TestClient) -> str:
    response = client.post(
        "/api/v1/profiles",
        json={
            "full_name": "Reminder Student",
            "email": f"reminder-{uuid4()}@example.com",
            "date_of_birth": "2005-03-12",
            "state": "Karnataka",
            "district": "Mysuru",
            "category": "OBC",
            "annual_family_income": 180000,
            "education_level": "undergraduate",
            "graduation_year": 2028,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _scholarship(client: TestClient, *, deadline: date | None) -> str:
    suffix = uuid4().hex[:10]
    response = client.post(
        "/api/v1/admin/scholarships",
        json={
            "title": f"Reminder Test Scholarship {suffix}",
            "slug": f"reminder-test-{suffix}",
            "official_url": f"https://ssp.karnataka.gov.in/{suffix}",
            "source_name": "Karnataka SSP",
            "application_deadline": deadline.isoformat() if deadline else None,
            "description": "Test record from an official domain.",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def test_refresh_creates_deadline_and_document_reminders(client: TestClient) -> None:
    profile_id = _profile(client)
    scholarship_id = _scholarship(client, deadline=date.today() + timedelta(days=7))
    tracked = client.post(
        f"/api/v1/profiles/{profile_id}/applications",
        json={"scholarship_id": scholarship_id},
    )
    assert tracked.status_code == 201, tracked.text

    response = client.post(f"/api/v1/profiles/{profile_id}/notifications/refresh")
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["created"] >= 2
    kinds = {item["kind"] for item in payload["notifications"]}
    assert "deadline_soon" in kinds
    assert "documents_missing" in kinds
    deadline_item = next(
        item for item in payload["notifications"] if item["kind"] == "deadline_soon"
    )
    assert deadline_item["reference"] == scholarship_id
    assert deadline_item["link"] == "/applications"
    assert "Closes in 7 days" in deadline_item["body"]


def test_refresh_is_idempotent_and_list_can_be_marked_read(
    client: TestClient,
) -> None:
    profile_id = _profile(client)
    first = client.post(f"/api/v1/profiles/{profile_id}/notifications/refresh")
    assert first.status_code == 200, first.text
    second = client.post(f"/api/v1/profiles/{profile_id}/notifications/refresh")
    assert second.status_code == 200, second.text
    assert second.json()["created"] == 0

    listed = client.get(f"/api/v1/profiles/{profile_id}/notifications")
    assert listed.status_code == 200, listed.text
    items = listed.json()
    assert len(items) == len(first.json()["notifications"])
    unread = next(item for item in items if item["read_at"] is None)

    patched = client.patch(f"/api/v1/notifications/{unread['id']}", json={"read": True})
    assert patched.status_code == 200, patched.text
    assert patched.json()["read_at"] is not None


def test_expired_deadline_creates_expired_reminder(client: TestClient) -> None:
    profile_id = _profile(client)
    scholarship_id = _scholarship(client, deadline=date.today() - timedelta(days=2))
    tracked = client.post(
        f"/api/v1/profiles/{profile_id}/applications",
        json={"scholarship_id": scholarship_id},
    )
    assert tracked.status_code == 201, tracked.text

    response = client.post(f"/api/v1/profiles/{profile_id}/notifications/refresh")
    assert response.status_code == 200, response.text
    expired = [
        item
        for item in response.json()["notifications"]
        if item["kind"] == "deadline_expired"
    ]
    assert len(expired) == 1


def test_far_future_deadline_does_not_create_deadline_reminder(
    client: TestClient,
) -> None:
    profile_id = _profile(client)
    scholarship_id = _scholarship(client, deadline=date.today() + timedelta(days=60))
    tracked = client.post(
        f"/api/v1/profiles/{profile_id}/applications",
        json={"scholarship_id": scholarship_id},
    )
    assert tracked.status_code == 201, tracked.text

    response = client.post(f"/api/v1/profiles/{profile_id}/notifications/refresh")
    assert response.status_code == 200, response.text
    deadline_kinds = {
        item["kind"]
        for item in response.json()["notifications"]
        if item["kind"].startswith("deadline")
    }
    assert deadline_kinds == set()


def test_notifications_are_private_and_unknown_ids_are_hidden(
    client: TestClient,
) -> None:
    profile_id = _profile(client)
    assert (
        client.post(f"/api/v1/profiles/{profile_id}/notifications/refresh").status_code
        == 200
    )

    admin_token = client.headers["Authorization"]
    student_login = client.post(
        "/api/v1/auth/login",
        json={"email": "student@scholarfit.dev", "password": "StudentPass123!"},
    )
    assert student_login.status_code == 200, student_login.text
    client.headers["Authorization"] = f"Bearer {student_login.json()['access_token']}"
    foreign = client.get(f"/api/v1/profiles/{profile_id}/notifications")
    assert foreign.status_code == 404
    client.headers["Authorization"] = admin_token

    missing = client.get(f"/api/v1/profiles/{uuid4()}/notifications")
    assert missing.status_code == 404
