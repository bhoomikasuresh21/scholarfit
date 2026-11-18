"""Tests for the additive Advanced Student Eligibility Profile."""

from uuid import uuid4

from fastapi.testclient import TestClient

_ADVANCED = {
    "domicile_state": "Karnataka",
    "course": "Engineering",
    "branch": "Computer Science",
    "academic_year": "2nd year",
    "institution": "RV College",
    "marks_cgpa": "8.4",
    "income_certificate_available": True,
    "parent_guardian_occupation": "Teacher",
    "minority_status": False,
    "ews_status": False,
    "pwd_status": True,
    "disability_category": "Locomotor",
    "disability_percentage": 45,
    "is_orphan": False,
    "is_single_parent": False,
    "is_single_child": False,
    "is_only_girl_child": False,
    "parent_widowed": False,
    "parent_divorced_separated": False,
    "ex_servicemen_family": False,
    "parent_occupation_eligibility": None,
    "special_circumstances": None,
}


def test_original_payload_still_works_with_advanced_defaults(
    client: TestClient, profile_payload: dict
) -> None:
    response = client.post("/api/v1/profiles", json=profile_payload)
    assert response.status_code == 201
    body = response.json()
    assert body["full_name"] == "Ananya Rao"
    assert body["pwd_status"] is None
    assert body["is_single_child"] is None
    assert body["is_only_girl_child"] is None


def test_create_with_advanced_fields(client: TestClient) -> None:
    payload = {
        "full_name": "Advanced Student",
        "email": f"advanced-{uuid4().hex[:8]}@example.com",
        "date_of_birth": "2005-03-10",
        **_ADVANCED,
    }
    response = client.post("/api/v1/profiles", json=payload)
    assert response.status_code == 201
    body = response.json()
    assert body["course"] == "Engineering"
    assert body["pwd_status"] is True
    assert body["disability_percentage"] == 45
    assert body["is_only_girl_child"] is False


def test_patch_updates_only_supplied_fields(
    client: TestClient, profile_payload: dict
) -> None:
    created = client.post("/api/v1/profiles", json=profile_payload).json()
    response = client.patch(
        f"/api/v1/profiles/{created['id']}",
        json={"is_orphan": True, "disability_percentage": 60},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["is_orphan"] is True
    assert body["disability_percentage"] == 60
    assert body["full_name"] == "Ananya Rao"
    assert body["annual_family_income"] == 250000


def test_patch_unknown_profile_returns_404(client: TestClient) -> None:
    response = client.patch(f"/api/v1/profiles/{uuid4()}", json={"is_orphan": True})
    assert response.status_code == 404


def test_disability_percentage_must_be_0_to_100(client: TestClient) -> None:
    payload = {
        "full_name": "Invalid Percentage",
        "email": f"invalid-{uuid4().hex[:8]}@example.com",
        "date_of_birth": "2005-03-10",
        "disability_percentage": 140,
    }
    response = client.post("/api/v1/profiles", json=payload)
    assert response.status_code == 422


def test_no_public_profile_list_endpoint(client: TestClient) -> None:
    response = client.get("/api/v1/profiles")
    assert response.status_code in (404, 405)
