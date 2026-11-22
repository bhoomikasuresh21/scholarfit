"""Tests for published-rule scholarship combination checks."""

from uuid import uuid4

from fastapi.testclient import TestClient


def _create_scholarship(client: TestClient, suffix: str) -> str:
    response = client.post(
        "/api/v1/admin/scholarships",
        json={
            "title": f"Combination Test Scholarship {suffix}",
            "slug": f"combination-test-{suffix}",
            "official_url": f"https://example.gov.in/combinations/{suffix}",
            "source_name": "Official Test Portal",
            "description": "Test record for combination rules.",
            "rules": [
                {
                    "field": "state",
                    "operator": "equals",
                    "value": "Karnataka",
                    "required": True,
                    "source": "Published test rule",
                }
            ],
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _create_profile(client: TestClient) -> str:
    response = client.post(
        "/api/v1/profiles",
        json={
            "full_name": "Combination Student",
            "email": f"combination-{uuid4()}@example.com",
            "date_of_birth": "2005-04-10",
            "state": "Karnataka",
            "annual_family_income": 150000,
            "education_level": "post_matric",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _pair(client: TestClient, first: str, second: str, *, allowed: bool) -> dict:
    response = client.post(
        "/api/v1/admin/combinations",
        json={
            "scholarship_a_id": first,
            "scholarship_b_id": second,
            "allowed": allowed,
            "notes": "Published guideline says these can be held together."
            if allowed
            else "Published guideline says these cannot be combined.",
            "source": "https://example.gov.in/combination-guidelines",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_admin_can_add_and_public_can_list_combination_rule(
    client: TestClient,
) -> None:
    first = _create_scholarship(client, str(uuid4())[:8])
    second = _create_scholarship(client, str(uuid4())[:8])
    created = _pair(client, first, second, allowed=True)

    assert created["allowed"] is True
    assert {created["scholarship_a_id"], created["scholarship_b_id"]} == {
        first,
        second,
    }

    listed = client.get("/api/v1/combinations")
    assert listed.status_code == 200, listed.text
    assert any(item["id"] == created["id"] for item in listed.json())

    filtered = client.get("/api/v1/combinations", params={"scholarship_id": first})
    assert filtered.status_code == 200, filtered.text
    assert any(item["id"] == created["id"] for item in filtered.json())


def test_duplicate_pair_in_reverse_order_is_rejected(client: TestClient) -> None:
    first = _create_scholarship(client, str(uuid4())[:8])
    second = _create_scholarship(client, str(uuid4())[:8])
    _pair(client, first, second, allowed=True)

    duplicate = client.post(
        "/api/v1/admin/combinations",
        json={
            "scholarship_a_id": second,
            "scholarship_b_id": first,
            "allowed": False,
            "source": "https://example.gov.in/combination-guidelines",
        },
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "Combination rule already exists"


def test_combination_rule_requires_official_source(client: TestClient) -> None:
    first = _create_scholarship(client, str(uuid4())[:8])
    second = _create_scholarship(client, str(uuid4())[:8])

    response = client.post(
        "/api/v1/admin/combinations",
        json={
            "scholarship_a_id": first,
            "scholarship_b_id": second,
            "allowed": True,
            "source": "https://random-blog.example.com/combinations",
        },
    )
    assert response.status_code == 422


def test_student_cannot_add_combination_rule(client: TestClient) -> None:
    first = _create_scholarship(client, str(uuid4())[:8])
    second = _create_scholarship(client, str(uuid4())[:8])

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "student@scholarfit.dev", "password": "StudentPass123!"},
    )
    assert login.status_code == 200, login.text
    saved_token = client.headers["Authorization"]
    client.headers["Authorization"] = f"Bearer {login.json()['access_token']}"

    response = client.post(
        "/api/v1/admin/combinations",
        json={
            "scholarship_a_id": first,
            "scholarship_b_id": second,
            "allowed": True,
            "source": "https://example.gov.in/combination-guidelines",
        },
    )
    assert response.status_code == 403
    assert response.json()["detail"] == "Admin access required"
    client.headers["Authorization"] = saved_token


def test_check_uses_published_allowed_and_not_allowed_rules(
    client: TestClient,
) -> None:
    first = _create_scholarship(client, str(uuid4())[:8])
    second = _create_scholarship(client, str(uuid4())[:8])
    third = _create_scholarship(client, str(uuid4())[:8])
    fourth = _create_scholarship(client, str(uuid4())[:8])
    profile_id = _create_profile(client)
    _pair(client, first, second, allowed=True)
    _pair(client, third, fourth, allowed=False)

    response = client.post(
        "/api/v1/combinations/check",
        json={
            "profile_id": profile_id,
            "scholarship_ids": [first, second, third, fourth],
        },
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["profile_id"] == profile_id
    by_pair = {
        frozenset((item["scholarship_a_id"], item["scholarship_b_id"])): item
        for item in body["results"]
    }
    allowed = by_pair[frozenset((first, second))]
    not_allowed = by_pair[frozenset((third, fourth))]
    assert allowed["combination_status"] == "allowed"
    assert allowed["source"] == "https://example.gov.in/combination-guidelines"
    assert not_allowed["combination_status"] == "not_allowed"
    assert all(item["a_status"] == "eligible" for item in body["results"])


def test_pair_without_published_rule_is_unknown(client: TestClient) -> None:
    first = _create_scholarship(client, str(uuid4())[:8])
    second = _create_scholarship(client, str(uuid4())[:8])
    profile_id = _create_profile(client)

    response = client.post(
        "/api/v1/combinations/check",
        json={"profile_id": profile_id, "scholarship_ids": [first, second]},
    )
    assert response.status_code == 200, response.text
    result = response.json()["results"][0]
    assert result["combination_status"] == "unknown"
    assert result["source"] is None
    assert "No published combination rule" in result["explanation"]


def test_rejected_scholarship_is_excluded_from_check(client: TestClient) -> None:
    first = _create_scholarship(client, str(uuid4())[:8])
    second = _create_scholarship(client, str(uuid4())[:8])
    profile_id = _create_profile(client)
    _pair(client, first, second, allowed=True)

    rejected = client.post(
        f"/api/v1/admin/scholarships/{second}/reject",
        json={"notes": "Superseded by a newer official notice."},
    )
    assert rejected.status_code == 200, rejected.text

    response = client.post(
        "/api/v1/combinations/check",
        json={"profile_id": profile_id, "scholarship_ids": [first, second]},
    )
    assert response.status_code == 404
    assert response.json()["detail"] == "Scholarship not found"


def test_foreign_profile_returns_same_not_found(client: TestClient) -> None:
    first = _create_scholarship(client, str(uuid4())[:8])
    second = _create_scholarship(client, str(uuid4())[:8])

    response = client.post(
        "/api/v1/combinations/check",
        json={
            "profile_id": str(uuid4()),
            "scholarship_ids": [first, second],
        },
    )
    assert response.status_code == 404
    assert response.json()["detail"] == "Profile not found"
