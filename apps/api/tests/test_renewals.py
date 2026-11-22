"""Renewal assistant: planning for scholarships already awarded."""

from uuid import uuid4

from fastapi.testclient import TestClient


def _profile(client: TestClient, email: str) -> dict[str, object]:
    response = client.post(
        "/api/v1/profiles",
        json={
            "full_name": "Renewal Test Student",
            "email": email,
            "date_of_birth": "2004-08-15",
            "state": "Karnataka",
            "district": "Bengaluru",
            "category": "OBC",
            "annual_family_income": 250000,
            "education_level": "undergraduate",
            "graduation_year": 2027,
        },
    )
    assert response.status_code == 201
    return response.json()


def _scholarship(client: TestClient, label: str = "renewal") -> dict[str, object]:
    slug = f"{label}-{uuid4().hex[:8]}"
    response = client.post(
        "/api/v1/admin/scholarships",
        json={
            "title": f"Renewal test {slug}",
            "slug": slug,
            "description": "Published criteria used for renewal planning.",
            "official_url": f"https://example.gov.in/{slug}",
            "source_name": "Test source",
            "categories": [{"dimension": "provider", "code": "karnataka_government"}],
            "rules": [
                {
                    "field": "annual_family_income",
                    "operator": "less_than_or_equal",
                    "value": 300000,
                    "source": "Published income ceiling",
                },
                {
                    "field": "marks_cgpa",
                    "operator": "greater_than_or_equal",
                    "value": 50,
                    "source": "Published marks requirement",
                },
            ],
        },
    )
    assert response.status_code == 201
    return response.json()


def _approved_application(
    client: TestClient, profile_id: str, scholarship_id: str
) -> dict[str, object]:
    created = client.post(
        f"/api/v1/profiles/{profile_id}/applications",
        json={"scholarship_id": scholarship_id},
    )
    assert created.status_code == 201
    application = created.json()
    patched = client.patch(
        f"/api/v1/profiles/{profile_id}/applications/{application['id']}",
        json={"status": "approved"},
    )
    assert patched.status_code == 200
    return patched.json()


def _renewal_url(profile_id: str) -> str:
    return f"/api/v1/profiles/{profile_id}/renewals"


def test_renewal_requires_an_awarded_application(client: TestClient) -> None:
    profile = _profile(client, f"renewal-require-{uuid4()}@example.com")
    scholarship = _scholarship(client)
    application = client.post(
        f"/api/v1/profiles/{profile['id']}/applications",
        json={"scholarship_id": scholarship["id"]},
    ).json()

    rejected = client.post(
        _renewal_url(str(profile["id"])),
        json={
            "scholarship_id": scholarship["id"],
            "academic_year": "2026-27",
        },
    )
    assert rejected.status_code == 409
    assert rejected.json()["detail"] == (
        "Only an approved or disbursed application can be renewed"
    )

    client.patch(
        f"/api/v1/profiles/{profile['id']}/applications/{application['id']}",
        json={"status": "disbursed"},
    )
    accepted = client.post(
        _renewal_url(str(profile["id"])),
        json={
            "scholarship_id": scholarship["id"],
            "academic_year": "2026-27",
            "notes": "Need to renew before the next academic year",
        },
    )
    assert accepted.status_code == 201
    data = accepted.json()
    assert data["status"] == "due"
    assert data["status_label"] == "Due"
    assert data["academic_year"] == "2026-27"
    assert data["scholarship_slug"] == scholarship["slug"]
    assert data["notes"] == "Need to renew before the next academic year"
    assert any(
        criterion["field"] == "annual_family_income"
        and criterion["result"] == "matched"
        for criterion in data["criteria"]
    )
    assert any(
        criterion["field"] == "marks_cgpa" and criterion["result"] == "missing_info"
        for criterion in data["criteria"]
    )
    assert "income_certificate" in data["suggested_documents"]
    assert "sslc_marks_card" in data["suggested_documents"]
    assert "not an official" in data["disclaimer"].lower()


def test_duplicate_renewal_year_is_rejected(client: TestClient) -> None:
    profile = _profile(client, f"renewal-duplicate-{uuid4()}@example.com")
    scholarship = _scholarship(client, "renewal-duplicate")
    _approved_application(client, str(profile["id"]), str(scholarship["id"]))
    body = {
        "scholarship_id": scholarship["id"],
        "academic_year": "2027-28",
    }

    first = client.post(_renewal_url(str(profile["id"])), json=body)
    second = client.post(_renewal_url(str(profile["id"])), json=body)

    assert first.status_code == 201
    assert second.status_code == 409
    assert second.json()["detail"] == (
        "A renewal for this scholarship and academic year already exists"
    )


def test_renewal_list_is_scoped_to_profile(client: TestClient) -> None:
    first = _profile(client, f"renewal-first-{uuid4()}@example.com")
    second = _profile(client, f"renewal-second-{uuid4()}@example.com")
    scholarship = _scholarship(client, "renewal-scoped")
    _approved_application(client, str(first["id"]), str(scholarship["id"]))
    created = client.post(
        _renewal_url(str(first["id"])),
        json={"scholarship_id": scholarship["id"], "academic_year": "2026-27"},
    )
    assert created.status_code == 201

    first_list = client.get(_renewal_url(str(first["id"])))
    second_list = client.get(_renewal_url(str(second["id"])))

    assert first_list.status_code == 200
    assert len(first_list.json()["renewals"]) == 1
    assert second_list.status_code == 200
    assert second_list.json()["renewals"] == []


def test_patch_renewal_updates_status_and_notes(client: TestClient) -> None:
    profile = _profile(client, f"renewal-patch-{uuid4()}@example.com")
    scholarship = _scholarship(client, "renewal-patch")
    _approved_application(client, str(profile["id"]), str(scholarship["id"]))
    created = client.post(
        _renewal_url(str(profile["id"])),
        json={"scholarship_id": scholarship["id"], "academic_year": "2026-27"},
    ).json()

    response = client.patch(
        f"{_renewal_url(str(profile['id']))}/{created['id']}",
        json={"status": "submitted", "notes": "Submitted on the official portal"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "submitted"
    assert data["status_label"] == "Submitted"
    assert data["notes"] == "Submitted on the official portal"


def test_invalid_renewal_inputs_are_rejected(client: TestClient) -> None:
    profile = _profile(client, f"renewal-invalid-{uuid4()}@example.com")
    scholarship = _scholarship(client, "renewal-invalid")
    _approved_application(client, str(profile["id"]), str(scholarship["id"]))

    bad_year = client.post(
        _renewal_url(str(profile["id"])),
        json={"scholarship_id": scholarship["id"], "academic_year": "27-28"},
    )
    bad_status = client.patch(
        f"{_renewal_url(str(profile['id']))}/{uuid4()}",
        json={"status": "granted"},
    )

    assert bad_year.status_code == 422
    assert bad_status.status_code in (404, 422)


def test_unknown_profile_is_404(client: TestClient) -> None:
    scholarship = _scholarship(client, "renewal-missing-profile")

    response = client.post(
        _renewal_url(str(uuid4())),
        json={"scholarship_id": scholarship["id"], "academic_year": "2026-27"},
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Profile not found"


def test_anonymous_renewal_access_is_401(client: TestClient) -> None:
    profile = _profile(client, f"renewal-anon-{uuid4()}@example.com")
    saved_headers = dict(client.headers)
    saved_cookies = dict(client.cookies)
    client.headers.clear()
    client.cookies.clear()
    try:
        response = client.get(_renewal_url(str(profile["id"])))
    finally:
        client.headers.update(saved_headers)
        client.cookies.update(saved_cookies)

    assert response.status_code == 401
