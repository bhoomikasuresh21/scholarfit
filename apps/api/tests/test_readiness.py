from fastapi.testclient import TestClient


def _create_profile(client: TestClient, payload: dict[str, object]) -> dict:
    response = client.post("/api/v1/profiles", json=payload)
    assert response.status_code == 201
    return response.json()


def _checklist(client: TestClient, profile_id: str) -> list[dict]:
    response = client.get(f"/api/v1/profiles/{profile_id}/documents")
    assert response.status_code == 200
    return response.json()["checklist"]


def _claim(client: TestClient, profile_id: str, doc_type: str) -> None:
    response = client.put(
        f"/api/v1/profiles/{profile_id}/documents/{doc_type}",
        json={"claimed_available": True},
    )
    assert response.status_code == 200


def _verify(client: TestClient, profile_id: str, doc_type: str) -> None:
    response = client.post(
        f"/api/v1/admin/profiles/{profile_id}/documents/{doc_type}/verify",
        json={"verified_by": "test reviewer"},
    )
    assert response.status_code == 200


def test_new_profile_has_low_readiness_with_explained_blockers(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = _create_profile(client, profile_payload)

    response = client.post("/api/v1/readiness", json={"profile_id": profile["id"]})

    assert response.status_code == 200
    body = response.json()
    assert body["profile_completion"] == 75
    assert body["information_complete"] is False
    assert body["score"] == 19
    components = {item["name"]: item for item in body["components"]}
    assert set(components) == {
        "profile_completion",
        "documents",
        "deadline_awareness",
        "information_complete",
        "application_prepared",
    }
    assert components["documents"]["score"] == 0
    assert "Profile is 75% complete" in body["blockers"]
    assert "Deadline has not been acknowledged" in body["blockers"]
    assert "Some eligibility information is still missing" in body["blockers"]
    assert len(body["missing_documents"]) == 9  # 8 base + caste certificate
    assert "not an official" in body["disclaimer"].lower()


def test_flags_raise_readiness_without_hiding_missing_documents(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile = _create_profile(client, profile_payload)

    response = client.post(
        "/api/v1/readiness",
        json={
            "profile_id": profile["id"],
            "deadline_acknowledged": True,
            "application_prepared": True,
        },
    )

    body = response.json()
    assert body["score"] == 49  # 18.75 + 10 + 20
    assert any("Required document missing" in b for b in body["blockers"])


def test_claimed_documents_help_but_verified_documents_reach_full_score(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    profile_payload.update(
        {
            "category": "General",
            "gender": "Female",
            "course": "B.E. Computer Science",
            "institution": "Bengaluru Institute of Technology",
            "pwd_status": False,
            "is_orphan": False,
            "is_single_parent": False,
            "is_single_child": False,
        }
    )
    profile = _create_profile(client, profile_payload)
    doc_types = [item["doc_type"] for item in _checklist(client, profile["id"])]
    assert len(doc_types) == 8
    for doc_type in doc_types:
        _claim(client, profile["id"], doc_type)

    claimed = client.post(
        "/api/v1/readiness",
        json={
            "profile_id": profile["id"],
            "deadline_acknowledged": True,
            "application_prepared": True,
        },
    ).json()

    assert claimed["profile_completion"] == 100
    assert claimed["information_complete"] is True
    assert claimed["score"] == 82  # 25 + 17.5 + 10 + 10 + 20 (half credit)
    assert len(claimed["unverified_documents"]) == 8
    assert any("Document not verified" in b for b in claimed["blockers"])

    for doc_type in doc_types:
        _verify(client, profile["id"], doc_type)

    verified = client.post(
        "/api/v1/readiness",
        json={
            "profile_id": profile["id"],
            "deadline_acknowledged": True,
            "application_prepared": True,
        },
    ).json()

    assert verified["score"] == 100
    assert verified["blockers"] == []
    assert verified["missing_documents"] == []
    assert verified["unverified_documents"] == []


def test_unknown_profile_returns_404(client: TestClient) -> None:
    response = client.post(
        "/api/v1/readiness",
        json={"profile_id": "00000000-0000-0000-0000-000000000000"},
    )

    assert response.status_code == 404
