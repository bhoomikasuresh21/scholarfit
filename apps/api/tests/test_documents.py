from fastapi.testclient import TestClient

BASE_DOCUMENTS = {
    "sslc_marks_card",
    "puc_or_diploma_marks_card",
    "income_certificate",
    "domicile_certificate",
    "study_certificate",
    "bank_account",
    "passport_photo",
    "signature",
}


def _create_profile(client: TestClient, payload: dict[str, object]) -> dict:
    response = client.post("/api/v1/profiles", json=payload)
    assert response.status_code == 201
    return response.json()


def _documents(client: TestClient, profile_id: str) -> dict:
    response = client.get(f"/api/v1/profiles/{profile_id}/documents")
    assert response.status_code == 200
    return response.json()


def test_new_profile_gets_base_checklist_without_proof(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = _create_profile(client, profile_payload)

    body = _documents(client, profile["id"])

    assert body["profile_id"] == profile["id"]
    codes = {item["doc_type"] for item in body["checklist"]}
    assert BASE_DOCUMENTS <= codes
    assert "caste_certificate" in codes  # fixture category is OBC

    item = next(i for i in body["checklist"] if i["doc_type"] == "income_certificate")
    assert item["status"] == "missing"
    assert item["claimed_available"] is False
    assert item["verified"] is False
    assert item["label"] == "Income certificate"
    assert set(body["missing"]) == codes
    assert body["verified"] == []
    assert "not an official assessment" in body["disclaimer"].lower()


def test_conditional_documents_follow_advanced_profile(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile_payload.update(
        {
            "pwd_status": True,
            "is_orphan": True,
            "is_single_parent": True,
            "minority_status": True,
        }
    )
    profile = _create_profile(client, profile_payload)

    codes = {
        item["doc_type"] for item in _documents(client, profile["id"])["checklist"]
    }

    assert {
        "disability_certificate",
        "orphan_certificate",
        "single_parent_document",
        "minority_certificate",
    } <= codes


def test_student_claim_is_not_proof(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = _create_profile(client, profile_payload)

    response = client.put(
        f"/api/v1/profiles/{profile['id']}/documents/income_certificate",
        json={"claimed_available": True},
    )

    assert response.status_code == 200
    item = response.json()
    assert item["claimed_available"] is True
    assert item["verified"] is False
    assert item["status"] == "claimed"

    body = _documents(client, profile["id"])
    assert "income_certificate" in body["unverified"]
    assert "income_certificate" not in body["missing"]


def test_claim_cannot_self_verify(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = _create_profile(client, profile_payload)

    response = client.put(
        f"/api/v1/profiles/{profile['id']}/documents/income_certificate",
        json={"claimed_available": True, "verified": True},
    )

    assert response.status_code == 422


def test_admin_verification_requires_a_claim_and_is_recorded(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = _create_profile(client, profile_payload)
    base = f"/api/v1/profiles/{profile['id']}/documents/income_certificate"
    verify = (
        f"/api/v1/admin/profiles/{profile['id']}/documents/income_certificate/verify"
    )

    unclaimed = client.post(verify, json={"verified_by": "district office"})
    assert unclaimed.status_code == 409

    client.put(base, json={"claimed_available": True})
    response = client.post(verify, json={"verified_by": "district office"})

    assert response.status_code == 200
    item = response.json()
    assert item["verified"] is True
    assert item["status"] == "verified"
    assert item["verified_by"] == "district office"
    assert item["verified_at"] is not None

    body = _documents(client, profile["id"])
    assert "income_certificate" in body["verified"]
    assert "income_certificate" not in body["unverified"]


def test_unclaiming_clears_previous_verification(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = _create_profile(client, profile_payload)
    base = f"/api/v1/profiles/{profile['id']}/documents/income_certificate"
    verify = (
        f"/api/v1/admin/profiles/{profile['id']}/documents/income_certificate/verify"
    )
    client.put(base, json={"claimed_available": True})
    client.post(verify, json={"verified_by": "district office"})

    response = client.put(base, json={"claimed_available": False})

    assert response.status_code == 200
    item = response.json()
    assert item["verified"] is False
    assert item["verified_at"] is None
    assert item["status"] == "missing"


def test_unknown_document_type_is_rejected(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = _create_profile(client, profile_payload)

    response = client.put(
        f"/api/v1/profiles/{profile['id']}/documents/not_a_document",
        json={"claimed_available": True},
    )

    assert response.status_code == 422


def test_unknown_profile_returns_404(client: TestClient) -> None:
    response = client.get(
        "/api/v1/profiles/00000000-0000-0000-0000-000000000000/documents"
    )

    assert response.status_code == 404
