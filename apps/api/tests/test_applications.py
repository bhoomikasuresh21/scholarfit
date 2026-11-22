"""Application tracker: students mark progress on sourced scholarships."""

from uuid import uuid4

from fastapi.testclient import TestClient


def _profile(client: TestClient, payload: dict[str, object]) -> dict[str, object]:
    response = client.post("/api/v1/profiles", json=payload)
    assert response.status_code == 201
    return response.json()


def _scholarship(client: TestClient, label: str = "tracker") -> dict[str, object]:
    slug = f"{label}-{uuid4().hex[:8]}"
    response = client.post(
        "/api/v1/admin/scholarships",
        json={
            "title": f"Tracker test {slug}",
            "slug": slug,
            "description": "A test record with a published rule.",
            "official_url": f"https://example.gov.in/{slug}",
            "source_name": "Test source",
            "application_deadline": "2027-01-15",
            "categories": [{"dimension": "provider", "code": "karnataka_government"}],
            "rules": [
                {
                    "field": "annual_family_income",
                    "operator": "less_than_or_equal",
                    "value": 300000,
                }
            ],
        },
    )
    assert response.status_code == 201
    return response.json()


def _application_url(profile_id: str) -> str:
    return f"/api/v1/profiles/{profile_id}/applications"


def test_create_application_starts_interested(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = _profile(client, profile_payload)
    scholarship = _scholarship(client)

    response = client.post(
        _application_url(str(profile["id"])),
        json={"scholarship_id": scholarship["id"]},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["profile_id"] == profile["id"]
    assert data["scholarship_id"] == scholarship["id"]
    assert data["scholarship_title"] == scholarship["title"]
    assert data["official_url"] == scholarship["official_url"]
    assert data["status"] == "interested"
    assert data["status_label"] == "Interested"
    assert data["notes"] is None
    assert data["submitted_at"] is None


def test_duplicate_application_is_rejected(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = _profile(client, profile_payload)
    scholarship = _scholarship(client)
    body = {"scholarship_id": scholarship["id"]}

    first = client.post(_application_url(str(profile["id"])), json=body)
    second = client.post(_application_url(str(profile["id"])), json=body)

    assert first.status_code == 201
    assert second.status_code == 409
    assert second.json()["detail"] == (
        "This scholarship is already in your application tracker"
    )


def test_unknown_profile_or_scholarship_is_404(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = _profile(client, profile_payload)
    scholarship = _scholarship(client)

    missing_profile = client.post(
        _application_url(str(uuid4())), json={"scholarship_id": scholarship["id"]}
    )
    missing_scholarship = client.post(
        _application_url(str(profile["id"])), json={"scholarship_id": str(uuid4())}
    )

    assert missing_profile.status_code == 404
    assert missing_profile.json()["detail"] == "Profile not found"
    assert missing_scholarship.status_code == 404
    assert missing_scholarship.json()["detail"] == "Scholarship not found"


def test_list_is_scoped_to_the_profile(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    first = _profile(client, profile_payload)
    second_payload = dict(profile_payload)
    second_payload["email"] = f"other-{uuid4()}@example.com"
    second = _profile(client, second_payload)
    scholarship = _scholarship(client)

    created = client.post(
        _application_url(str(first["id"])),
        json={"scholarship_id": scholarship["id"]},
    )
    assert created.status_code == 201

    first_list = client.get(_application_url(str(first["id"])))
    second_list = client.get(_application_url(str(second["id"])))

    assert first_list.status_code == 200
    assert [row["scholarship_id"] for row in first_list.json()] == [scholarship["id"]]
    assert second_list.status_code == 200
    assert second_list.json() == []


def test_patch_status_sets_submission_time(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = _profile(client, profile_payload)
    scholarship = _scholarship(client)
    created = client.post(
        _application_url(str(profile["id"])),
        json={"scholarship_id": scholarship["id"]},
    ).json()

    response = client.patch(
        f"{_application_url(str(profile['id']))}/{created['id']}",
        json={"status": "applied", "notes": "Submitted on the official portal"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "applied"
    assert data["status_label"] == "Applied"
    assert data["notes"] == "Submitted on the official portal"
    assert data["submitted_at"] is not None


def test_invalid_status_is_rejected(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = _profile(client, profile_payload)
    scholarship = _scholarship(client)
    created = client.post(
        _application_url(str(profile["id"])),
        json={"scholarship_id": scholarship["id"]},
    ).json()

    response = client.patch(
        f"{_application_url(str(profile['id']))}/{created['id']}",
        json={"status": "pending"},
    )

    assert response.status_code == 422


def test_delete_removes_application(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = _profile(client, profile_payload)
    scholarship = _scholarship(client)
    created = client.post(
        _application_url(str(profile["id"])),
        json={"scholarship_id": scholarship["id"]},
    ).json()
    url = f"{_application_url(str(profile['id']))}/{created['id']}"

    deleted = client.delete(url)
    second_delete = client.delete(url)
    remaining = client.get(_application_url(str(profile["id"])))

    assert deleted.status_code == 204
    assert second_delete.status_code == 404
    assert remaining.json() == []
