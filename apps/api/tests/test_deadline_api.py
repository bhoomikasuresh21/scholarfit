"""Deadline intelligence for scholarship records and saved profiles."""

from datetime import date, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient


def scholarship_payload(
    deadline: date | None, *, suffix: str | None = None
) -> dict[str, object]:
    token = suffix or uuid4().hex[:8]
    payload: dict[str, object] = {
        "title": f"Deadline Scheme {token}",
        "slug": f"deadline-scheme-{token}",
        "description": "A sourced scheme with a published closing date.",
        "official_url": f"https://example.gov.in/schemes/{token}",
        "source_name": "Test Source Portal",
        "categories": [{"dimension": "provider", "code": "karnataka_government"}],
        "rules": [
            {
                "field": "annual_family_income",
                "operator": "less_than_or_equal",
                "value": 250000,
                "required": True,
                "source": "Test published rule",
            }
        ],
    }
    if deadline is not None:
        payload["application_deadline"] = deadline.isoformat()
    return payload


def create_profile(client: TestClient, payload: dict[str, object]) -> dict:
    response = client.post("/api/v1/profiles", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def create_scholarship(client: TestClient, payload: dict[str, object]) -> dict:
    response = client.post("/api/v1/admin/scholarships", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def test_scholarship_read_exposes_deadline_state(client: TestClient) -> None:
    deadline = date.today() + timedelta(days=30)
    created = create_scholarship(client, scholarship_payload(deadline))

    assert created["application_deadline"] == deadline.isoformat()
    assert created["deadline_status"] == "open"
    assert created["days_remaining"] == 30
    assert created["deadline_label"] == "30 days left"

    undated = create_scholarship(client, scholarship_payload(None))
    assert undated["deadline_status"] == "unknown"
    assert undated["days_remaining"] is None


def test_profile_deadlines_are_sorted_and_skip_undated(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = create_profile(client, profile_payload)
    soon = date.today() + timedelta(days=2)
    later = date.today() + timedelta(days=20)
    later_scheme = create_scholarship(client, scholarship_payload(later))
    soon_scheme = create_scholarship(client, scholarship_payload(soon))
    undated = create_scholarship(client, scholarship_payload(None))

    response = client.get(f"/api/v1/profiles/{profile['id']}/deadlines")
    assert response.status_code == 200, response.text
    body = response.json()

    assert body["profile_id"] == profile["id"]
    slugs = [entry["slug"] for entry in body["entries"]]
    assert slugs.index(soon_scheme["slug"]) < slugs.index(later_scheme["slug"])
    soon_entry = next(
        entry for entry in body["entries"] if entry["slug"] == soon_scheme["slug"]
    )
    later_entry = next(
        entry for entry in body["entries"] if entry["slug"] == later_scheme["slug"]
    )
    assert [soon_entry["days_remaining"], later_entry["days_remaining"]] == [2, 20]
    assert [soon_entry["status"], later_entry["status"]] == ["due_soon", "open"]
    assert soon_entry["eligibility_status"] == "eligible"
    assert undated["slug"] not in slugs
    assert "official portal" in body["disclaimer"]


def test_past_deadline_stays_visible_as_expired(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = create_profile(client, profile_payload)
    closed = create_scholarship(
        client, scholarship_payload(date.today() - timedelta(days=5))
    )

    response = client.get(f"/api/v1/profiles/{profile['id']}/deadlines")
    assert response.status_code == 200
    entry = next(
        item for item in response.json()["entries"] if item["slug"] == closed["slug"]
    )
    assert entry["status"] == "expired"
    assert entry["days_remaining"] == -5
    assert "Closed" in entry["label"]


def test_unknown_profile_has_no_deadlines(client: TestClient) -> None:
    response = client.get(f"/api/v1/profiles/{uuid4()}/deadlines")
    assert response.status_code == 404
