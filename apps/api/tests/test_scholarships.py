"""Tests for classification discovery and scholarship admin API."""

from uuid import uuid4

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def scholarship_payload() -> dict[str, object]:
    suffix = uuid4().hex[:8]
    return {
        "title": f"Karnataka Engineering Support {suffix}",
        "slug": f"karnataka-engineering-support-{suffix}",
        "description": "A test scheme for filtering.",
        "official_url": f"https://example.gov.in/schemes/{suffix}",
        "source_name": "Test Source Portal",
        "categories": [
            {"dimension": "education_level", "code": "undergraduate"},
            {"dimension": "provider", "code": "karnataka_government"},
            {"dimension": "course_field", "code": "engineering"},
            {"dimension": "geographic_coverage", "code": "karnataka_state"},
        ],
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


def create_scholarship(client: TestClient, payload: dict[str, object]) -> dict:
    response = client.post("/api/v1/admin/scholarships", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def test_taxonomy_lists_all_categories(client: TestClient) -> None:
    response = client.get("/api/v1/classifications")
    assert response.status_code == 200
    categories = response.json()
    assert len(categories) >= 47
    dimensions = {item["dimension"] for item in categories}
    assert dimensions == {
        "education_level",
        "scholarship_type",
        "student_group",
        "geographic_coverage",
        "provider",
        "course_field",
    }


def test_taxonomy_can_be_filtered_by_dimension(client: TestClient) -> None:
    response = client.get("/api/v1/classifications?dimension=provider")
    assert response.status_code == 200
    providers = response.json()
    assert len(providers) >= 8
    assert all(item["dimension"] == "provider" for item in providers)


def test_admin_can_create_and_deactivate_category(client: TestClient) -> None:
    code = f"test_provider_{uuid4().hex[:6]}"
    response = client.post(
        "/api/v1/admin/classifications",
        json={"dimension": "provider", "code": code, "label": "Test Provider"},
    )
    assert response.status_code == 201
    category_id = response.json()["id"]

    duplicate = client.post(
        "/api/v1/admin/classifications",
        json={"dimension": "provider", "code": code, "label": "Test Provider"},
    )
    assert duplicate.status_code == 409

    deactivated = client.post(f"/api/v1/admin/classifications/{category_id}/deactivate")
    assert deactivated.status_code == 200
    assert deactivated.json()["is_active"] is False
    codes = {
        item["code"]
        for item in client.get("/api/v1/classifications?dimension=provider").json()
    }
    assert code not in codes


def test_create_scholarship_is_unverified_and_has_categories(
    client: TestClient, scholarship_payload: dict[str, object]
) -> None:
    created = create_scholarship(client, scholarship_payload)
    assert created["verification_status"] == "unverified"
    assert created["official_url"] == scholarship_payload["official_url"]
    assert len(created["categories"]) == 4
    assert created["rules"][0]["field"] == "annual_family_income"

    detail = client.get(f"/api/v1/scholarships/{created['slug']}")
    assert detail.status_code == 200
    assert detail.json()["slug"] == created["slug"]
    assert "student" not in detail.json()


def test_duplicate_slug_and_url_are_rejected(
    client: TestClient, scholarship_payload: dict[str, object]
) -> None:
    create_scholarship(client, scholarship_payload)
    assert (
        client.post("/api/v1/admin/scholarships", json=scholarship_payload).status_code
        == 409
    )
    changed_slug = dict(scholarship_payload, slug=f"another-{uuid4().hex[:8]}")
    assert (
        client.post("/api/v1/admin/scholarships", json=changed_slug).status_code == 409
    )


def test_scholarship_requires_official_url(
    client: TestClient, scholarship_payload: dict[str, object]
) -> None:
    payload = dict(scholarship_payload)
    payload.pop("official_url")
    assert client.post("/api/v1/admin/scholarships", json=payload).status_code == 422
    payload = dict(scholarship_payload, official_url="not-a-url")
    assert client.post("/api/v1/admin/scholarships", json=payload).status_code == 422


def test_filters_are_and_across_dimensions_and_or_within_one(
    client: TestClient, scholarship_payload: dict[str, object]
) -> None:
    first = create_scholarship(client, scholarship_payload)

    second_payload = dict(scholarship_payload)
    second_payload["slug"] = f"central-computer-{uuid4().hex[:8]}"
    second_payload["title"] = f"Central Computer Support {uuid4().hex[:8]}"
    second_payload["official_url"] = f"https://example.gov.in/schemes/{uuid4().hex}"
    second_payload["categories"] = [
        {"dimension": "education_level", "code": "undergraduate"},
        {"dimension": "provider", "code": "central_government"},
        {"dimension": "course_field", "code": "computer_science"},
    ]
    second = create_scholarship(client, second_payload)

    searched = client.get(f"/api/v1/scholarships?q={first['title'].split()[-1]}")
    assert first["slug"] in {item["slug"] for item in searched.json()}

    both = client.get("/api/v1/scholarships?education_level=undergraduate")
    assert first["slug"] in {item["slug"] for item in both.json()}

    narrow = client.get(
        "/api/v1/scholarships"
        "?education_level=undergraduate&provider=karnataka_government"
        "&course_field=engineering"
    )
    narrow_slugs = {item["slug"] for item in narrow.json()}
    assert first["slug"] in narrow_slugs
    assert second["slug"] not in narrow_slugs

    either_provider = client.get(
        "/api/v1/scholarships?provider=karnataka_government&provider=central_government"
    )
    provider_slugs = {item["slug"] for item in either_provider.json()}
    assert first["slug"] in provider_slugs
    assert second["slug"] in provider_slugs
