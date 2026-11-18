"""Scenario tests for the explainable matching API."""

from uuid import uuid4

from fastapi.testclient import TestClient


def make_profile(client: TestClient, **advanced: object) -> dict:
    """Create a profile with unique email and optional advanced fields."""
    payload: dict[str, object] = {
        "full_name": "Match Test Student",
        "email": f"match-{uuid4()}@example.com",
        "date_of_birth": "2005-01-10",
        "state": "Karnataka",
        "district": "Bengaluru",
        "category": "OBC",
        "annual_family_income": 200000,
        "education_level": "undergraduate",
    }
    payload.update(advanced)
    response = client.post("/api/v1/profiles", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def make_scholarship(
    client: TestClient,
    rules: list[dict[str, object]],
    categories: list[dict[str, str]] | None = None,
) -> dict:
    """Create a sourced, unverified scholarship with explicit published rules."""
    suffix = uuid4().hex[:8]
    payload: dict[str, object] = {
        "title": f"Match Test Scheme {suffix}",
        "slug": f"match-test-scheme-{suffix}",
        "description": "Rules used by the matching scenario tests.",
        "official_url": f"https://example.gov.in/match/{suffix}",
        "source_name": "Test Published Source",
        "categories": categories
        or [{"dimension": "provider", "code": "karnataka_government"}],
        "rules": rules,
    }
    response = client.post("/api/v1/admin/scholarships", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def request_matches(
    client: TestClient, profile_id: str, filters: dict[str, object] | None = None
) -> dict:
    response = client.post(
        "/api/v1/matches",
        json={"profile_id": profile_id, "filters": filters or {}},
    )
    assert response.status_code == 200, response.text
    return response.json()


def result_for(client: TestClient, profile_id: str, slug: str) -> dict:
    """Find one scholarship's result in the response (other tests leave records)."""
    results = [
        item
        for item in request_matches(client, profile_id)["results"]
        if item["slug"] == slug
    ]
    assert len(results) == 1, results
    return results[0]


def test_no_special_circumstances_is_eligible(client: TestClient) -> None:
    profile = make_profile(client)
    scholarship = make_scholarship(
        client,
        [
            {
                "field": "state",
                "operator": "equals",
                "value": "Karnataka",
                "required": True,
            },
            {
                "field": "annual_family_income",
                "operator": "less_than_or_equal",
                "value": 250000,
                "required": True,
            },
        ],
    )
    result = result_for(client, profile["id"], scholarship["slug"])
    assert result["status"] == "eligible"
    assert set(result["matched"]) == {"state", "annual_family_income"}
    assert result["criteria"][0]["reason"]


def test_pwd_scenario(client: TestClient) -> None:
    profile = make_profile(client, pwd_status=True, disability_percentage=50)
    scholarship = make_scholarship(
        client,
        [
            {"field": "pwd_status", "operator": "equals", "value": True},
            {
                "field": "disability_percentage",
                "operator": "greater_than_or_equal",
                "value": 40,
            },
        ],
    )
    result = result_for(client, profile["id"], scholarship["slug"])
    assert result["status"] == "eligible"


def test_orphan_scenario(client: TestClient) -> None:
    profile = make_profile(client, is_orphan=True)
    scholarship = make_scholarship(
        client, [{"field": "is_orphan", "operator": "equals", "value": True}]
    )
    result = result_for(client, profile["id"], scholarship["slug"])
    assert result["status"] == "eligible"


def test_single_parent_scenario(client: TestClient) -> None:
    profile = make_profile(
        client, is_single_parent=True, single_parent_situation="parent_widowed"
    )
    scholarship = make_scholarship(
        client,
        [
            {"field": "is_single_parent", "operator": "equals", "value": True},
            {
                "field": "single_parent_situation",
                "operator": "equals",
                "value": "parent_widowed",
            },
        ],
    )
    result = result_for(client, profile["id"], scholarship["slug"])
    assert result["status"] == "eligible"


def test_only_girl_child_is_distinct_from_single_child(client: TestClient) -> None:
    profile = make_profile(client, is_only_girl_child=True, is_single_child=False)
    girl_scholarship = make_scholarship(
        client, [{"field": "is_only_girl_child", "operator": "equals", "value": True}]
    )
    single_child_scholarship = make_scholarship(
        client, [{"field": "is_single_child", "operator": "equals", "value": True}]
    )
    assert (
        result_for(client, profile["id"], girl_scholarship["slug"])["status"]
        == "eligible"
    )
    assert (
        result_for(client, profile["id"], single_child_scholarship["slug"])["status"]
        == "not_eligible"
    )


def test_multiple_circumstances_are_all_checked(client: TestClient) -> None:
    profile = make_profile(
        client,
        pwd_status=True,
        is_orphan=True,
        is_single_parent=True,
        ews_status=True,
        minority_status=True,
    )
    scholarship = make_scholarship(
        client,
        [
            {"field": field, "operator": "equals", "value": True}
            for field in (
                "pwd_status",
                "is_orphan",
                "is_single_parent",
                "ews_status",
                "minority_status",
            )
        ],
    )
    result = result_for(client, profile["id"], scholarship["slug"])
    assert result["status"] == "eligible"
    assert len(result["criteria"]) == 5


def test_missing_required_information_is_reported(client: TestClient) -> None:
    profile = make_profile(client)
    scholarship = make_scholarship(
        client, [{"field": "is_orphan", "operator": "equals", "value": True}]
    )
    result = result_for(client, profile["id"], scholarship["slug"])
    assert result["status"] == "missing_information"
    assert result["missing"] == ["is_orphan"]


def test_filters_only_change_candidate_list(client: TestClient) -> None:
    profile = make_profile(client)
    rule = [{"field": "state", "operator": "equals", "value": "Karnataka"}]
    state_scheme = make_scholarship(
        client,
        rule,
        [{"dimension": "provider", "code": "karnataka_government"}],
    )
    central_scheme = make_scholarship(
        client,
        rule,
        [{"dimension": "provider", "code": "central_government"}],
    )
    filtered = request_matches(
        client, profile["id"], {"provider": ["karnataka_government"]}
    )["results"]
    slugs = {item["slug"] for item in filtered}
    assert state_scheme["slug"] in slugs
    assert central_scheme["slug"] not in slugs
    assert (
        result_for(client, profile["id"], state_scheme["slug"])["status"] == "eligible"
    )


def test_scholarship_without_rules_reports_missing_information(
    client: TestClient,
) -> None:
    profile = make_profile(client)
    scholarship = make_scholarship(client, [])
    result = result_for(client, profile["id"], scholarship["slug"])
    assert result["status"] == "missing_information"
    assert "no published rules" in result["explanation"].lower()


def test_unknown_profile_returns_404(client: TestClient) -> None:
    response = client.post(
        "/api/v1/matches", json={"profile_id": str(uuid4()), "filters": {}}
    )
    assert response.status_code == 404
