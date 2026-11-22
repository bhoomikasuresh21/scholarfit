"""Targeted document checklists derived from a scholarship's published rules."""

from uuid import uuid4

from fastapi.testclient import TestClient

from app.domain.documents import documents_for_rules


def test_rule_fields_map_to_expected_documents() -> None:
    requirements = documents_for_rules(
        [
            "annual_family_income",
            "pwd_status",
            "state",
            "bank_account_number",
        ]
    )

    codes = {item.doc_type for item in requirements}
    assert codes == {
        "income_certificate",
        "disability_certificate",
        "domicile_certificate",
    }
    assert "bank_account" not in codes


def test_targeted_checklist_uses_claims_and_ignores_unrelated_documents(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = client.post("/api/v1/profiles", json=profile_payload)
    assert profile.status_code == 201, profile.text
    profile_id = profile.json()["id"]

    claimed = client.put(
        f"/api/v1/profiles/{profile_id}/documents/income_certificate",
        json={"claimed_available": True},
    )
    assert claimed.status_code == 200, claimed.text

    suffix = uuid4().hex[:8]
    scholarship = client.post(
        "/api/v1/admin/scholarships",
        json={
            "title": f"Targeted Checklist Scheme {suffix}",
            "slug": f"targeted-checklist-scheme-{suffix}",
            "description": "A test scheme with income and disability rules.",
            "official_url": f"https://example.gov.in/targeted/{suffix}",
            "source_name": "Test Portal",
            "categories": [{"dimension": "provider", "code": "karnataka_government"}],
            "rules": [
                {
                    "field": "annual_family_income",
                    "operator": "less_than_or_equal",
                    "value": 250000,
                    "required": True,
                    "source": "published rule",
                },
                {
                    "field": "pwd_status",
                    "operator": "equals",
                    "value": True,
                    "required": False,
                    "source": "published rule",
                },
            ],
        },
    )
    assert scholarship.status_code == 201, scholarship.text
    slug = scholarship.json()["slug"]

    response = client.get(
        f"/api/v1/scholarships/{slug}/checklist",
        params={"profile_id": profile_id},
    )
    assert response.status_code == 200, response.text
    body = response.json()

    assert body["profile_id"] == profile_id
    assert body["scholarship_slug"] == slug
    codes = {item["doc_type"] for item in body["checklist"]}
    assert codes == {"income_certificate", "disability_certificate"}
    income = next(
        item for item in body["checklist"] if item["doc_type"] == "income_certificate"
    )
    assert income["status"] == "claimed"
    assert income["verified"] is False
    assert "not an official assessment" in body["disclaimer"].lower()


def test_targeted_checklist_rejects_unknown_scholarship_and_requires_auth(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = client.post("/api/v1/profiles", json=profile_payload)
    assert profile.status_code == 201, profile.text

    missing = client.get(
        "/api/v1/scholarships/no-such-scheme/checklist",
        params={"profile_id": profile.json()["id"]},
    )
    assert missing.status_code == 404

    saved_headers = dict(client.headers)
    saved_cookies = dict(client.cookies)
    client.headers.clear()
    client.cookies.clear()
    try:
        anonymous = client.get(
            "/api/v1/scholarships/no-such-scheme/checklist",
            params={"profile_id": profile.json()["id"]},
        )
    finally:
        client.headers.update(saved_headers)
        client.cookies.update(saved_cookies)
    assert anonymous.status_code == 401
