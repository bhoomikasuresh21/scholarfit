"""Admin-controlled email delivery attempts and their private audit log."""

from uuid import uuid4

from fastapi.testclient import TestClient

from app.services.email import EmailResult


def _profile_with_notification(client: TestClient) -> tuple[str, str]:
    profile = client.post(
        "/api/v1/profiles",
        json={
            "full_name": "Delivery Student",
            "email": f"delivery-{uuid4()}@example.com",
            "date_of_birth": "2005-04-18",
            "state": "Karnataka",
            "district": "Belagavi",
        },
    )
    assert profile.status_code == 201, profile.text
    profile_id = profile.json()["id"]
    refresh = client.post(f"/api/v1/profiles/{profile_id}/notifications/refresh")
    assert refresh.status_code == 200, refresh.text
    notifications = refresh.json()["notifications"]
    assert notifications
    return profile_id, notifications[0]["id"]


def test_admin_can_deliver_a_reminder_and_read_the_log(
    client: TestClient, monkeypatch
) -> None:
    _, notification_id = _profile_with_notification(client)

    calls: list[dict[str, str]] = []

    def fake_send(recipient: str, subject: str, body: str) -> EmailResult:
        calls.append({"recipient": recipient, "subject": subject, "body": body})
        return EmailResult(status="sent", provider="test", message_id="msg-1")

    monkeypatch.setattr(
        "app.api.v1.routes.notifications.send_email",
        fake_send,
    )

    response = client.post(f"/api/v1/admin/notifications/{notification_id}/deliver")
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["status"] == "sent"
    assert payload["provider"] == "test"
    assert calls and "@example.com" in calls[0]["recipient"]

    log = client.get("/api/v1/admin/notifications/deliveries?limit=10")
    assert log.status_code == 200, log.text
    entries = [
        item for item in log.json() if item["notification_id"] == notification_id
    ]
    assert len(entries) == 1
    assert entries[0]["status"] == "sent"
    assert entries[0]["message_id"] == "msg-1"


def test_delivery_is_skipped_when_no_provider_is_configured(client: TestClient) -> None:
    _, notification_id = _profile_with_notification(client)

    response = client.post(f"/api/v1/admin/notifications/{notification_id}/deliver")
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "skipped"


def test_failed_delivery_is_recorded_with_an_error(
    client: TestClient, monkeypatch
) -> None:
    _, notification_id = _profile_with_notification(client)

    def failing_send(recipient: str, subject: str, body: str) -> EmailResult:
        return EmailResult(status="failed", provider="test", error="Provider offline")

    monkeypatch.setattr(
        "app.api.v1.routes.notifications.send_email",
        failing_send,
    )

    response = client.post(f"/api/v1/admin/notifications/{notification_id}/deliver")
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "failed"
    assert response.json()["error"] == "Provider offline"


def test_students_cannot_deliver_or_read_the_delivery_log(client: TestClient) -> None:
    _, notification_id = _profile_with_notification(client)

    admin_headers = dict(client.headers)
    admin_cookies = dict(client.cookies)
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "student@scholarfit.dev", "password": "StudentPass123!"},
    )
    assert login.status_code == 200, login.text
    client.headers["Authorization"] = f"Bearer {login.json()['access_token']}"
    client.cookies.clear()

    assert (
        client.post(
            f"/api/v1/admin/notifications/{notification_id}/deliver"
        ).status_code
        == 403
    )
    assert client.get("/api/v1/admin/notifications/deliveries").status_code == 403

    client.headers.clear()
    client.headers.update(admin_headers)
    client.cookies.clear()
    client.cookies.update(admin_cookies)


def test_unknown_notification_is_hidden(client: TestClient) -> None:
    response = client.post(f"/api/v1/admin/notifications/{uuid4()}/deliver")
    assert response.status_code == 404
