"""Tests for grounded, cited AI assistant answers."""

import json
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.domain.assistant.retrieval import SourceRecord, SourceRule
from app.services import assistant


def verified_record(client: TestClient, **overrides: object) -> dict[str, object]:
    """Create and verify a sourced record through the real admin workflow."""
    suffix = uuid4().hex[:8]
    payload: dict[str, object] = {
        "title": f"Assistant Test Scheme {suffix}",
        "slug": f"assistant-test-scheme-{suffix}",
        "description": "A verified scheme used only by assistant tests.",
        "official_url": f"https://ssp.karnataka.gov.in/assistant/{suffix}",
        "source_name": "Karnataka State Scholarship Portal",
        "source_reference": f"Test reference {suffix}",
        "categories": [
            {"dimension": "provider", "code": "karnataka_government"},
            {"dimension": "education_level", "code": "undergraduate"},
        ],
        "rules": [
            {
                "field": "annual_family_income",
                "operator": "less_than_or_equal",
                "value": 250000,
                "required": True,
                "source": "Published test eligibility rule",
            }
        ],
    }
    payload.update(overrides)
    created = client.post("/api/v1/admin/scholarships", json=payload)
    assert created.status_code == 201, created.text
    record = created.json()
    verified = client.post(
        f"/api/v1/admin/scholarships/{record['id']}/verify",
        json={"notes": "Checked against the official portal."},
    )
    assert verified.status_code == 200, verified.text
    return verified.json()


def test_retrieval_uses_only_verified_records(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    record = verified_record(client)
    unverified = client.post(
        "/api/v1/admin/scholarships",
        json={
            "title": "Unverified Assistant Scheme",
            "slug": f"unverified-assistant-{uuid4().hex[:8]}",
            "official_url": f"https://ssp.karnataka.gov.in/unverified/{uuid4().hex[:8]}",
            "source_name": "Karnataka State Scholarship Portal",
            "categories": [{"dimension": "provider", "code": "karnataka_government"}],
            "rules": [
                {
                    "field": "state",
                    "operator": "equals",
                    "value": "Karnataka",
                    "required": True,
                    "source": "Test",
                }
            ],
        },
    )
    assert unverified.status_code == 201

    unique = str(record["title"]).split()[-1]
    response = client.post(
        "/api/v1/assistant/ask",
        json={"question": f"What are the income rules for {unique}?"},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    slugs = {citation["slug"] for citation in body["citations"]}
    assert record["slug"] in slugs
    assert "unverified-assistant" not in " ".join(slugs)
    assert all(
        item["official_url"].startswith("https://") for item in body["citations"]
    )


def test_answer_is_grounded_in_published_rules(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    record = verified_record(client)
    prompts: list[str] = []

    def fake_generate(question: str, context: str) -> tuple[str, str]:
        prompts.append(context)
        return (
            "The published rule lists an annual family income limit of 250000.",
            "fake-model",
        )

    monkeypatch.setattr(assistant, "generate_with_ollama", fake_generate)
    unique = str(record["title"]).split()[-1]
    response = client.post(
        "/api/v1/assistant/ask",
        json={"question": f"Tell me about the income condition for {unique}."},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["model"] == "fake-model"
    assert "250000" in body["answer"]
    assert record["slug"] in {item["slug"] for item in body["citations"]}
    assert record["official_url"] in prompts[0]


def test_ollama_failure_falls_back_to_cited_extract(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    record = verified_record(client)

    def broken_generate(question: str, context: str) -> tuple[str, str]:
        raise RuntimeError("Ollama is not running")

    monkeypatch.setattr(assistant, "generate_with_ollama", broken_generate)
    unique = str(record["title"]).split()[-1]
    response = client.post(
        "/api/v1/assistant/ask",
        json={"question": f"What documents are needed for {unique}?"},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["grounded"] is True
    assert body["model"] == "offline-extractive"
    assert record["title"] in body["answer"]
    assert record["slug"] in {item["slug"] for item in body["citations"]}


def test_empty_verified_library_does_not_invent_a_scheme(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def should_not_be_called(question: str, context: str) -> tuple[str, str]:
        raise AssertionError("generator must not run without verified records")

    async def no_sources(db: object) -> tuple[object, ...]:
        return ()

    monkeypatch.setattr(assistant, "generate_with_ollama", should_not_be_called)
    monkeypatch.setattr(assistant, "verified_sources", no_sources)
    response = client.post(
        "/api/v1/assistant/ask", json={"question": "List all scholarships in India."}
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["citations"] == []
    assert body["grounded"] is False
    assert "verified scholarship records" in body["answer"].lower()


def test_assistant_respects_profile_ownership(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    verified_record(client)
    first = client.post("/api/v1/profiles", json=profile_payload).json()

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "student@scholarfit.dev", "password": "StudentPass123!"},
    )
    assert login.status_code == 200, login.text
    client.headers["Authorization"] = f"Bearer {login.json()['access_token']}"

    denied = client.post(
        "/api/v1/assistant/ask",
        json={"question": "Help me prepare", "profile_id": first["id"]},
    )
    assert denied.status_code == 404

    allowed = client.post(
        "/api/v1/assistant/ask",
        json={"question": "Help me prepare", "profile_id": str(uuid4())},
    )
    assert allowed.status_code == 404

    general = client.post(
        "/api/v1/assistant/ask", json={"question": "What schemes are verified?"}
    )
    assert general.status_code == 200, general.text


def test_extractive_answer_reads_like_an_answer() -> None:
    source = SourceRecord(
        id=uuid4(),
        slug="income-scheme",
        title="Income Scheme",
        official_url="https://ssp.karnataka.gov.in/income",
        source_name="Karnataka SSP",
        description=None,
        rules=(
            SourceRule(
                field="annual_family_income",
                operator="less_than_or_equal",
                value_json={"amount": 250000},
                source="Published rule",
            ),
        ),
    )
    answer = assistant.extractive_answer("What is the income limit?", (source,))
    assert answer.startswith("Here is what the verified records say")
    assert "Income Scheme" in answer
    assert "annual_family_income" in answer


def test_ollama_chat_request_uses_messages(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    requests: list[object] = []

    class FakeResponse:
        def __enter__(self) -> "FakeResponse":
            return self

        def __exit__(self, *args: object) -> None:
            return None

        def read(self) -> bytes:
            return b'{"message":{"content":"A grounded answer."}}'

    def fake_urlopen(request: object, timeout: float) -> FakeResponse:
        requests.append(request)
        assert timeout == assistant.settings.ollama_timeout_seconds
        return FakeResponse()

    monkeypatch.setattr(assistant, "urlopen", fake_urlopen)

    answer, model = assistant.generate_with_ollama(
        "What documents are needed?", "Verified context"
    )

    request = requests[0]
    payload = json.loads(request.data.decode("utf-8"))  # type: ignore[union-attr]
    assert payload["messages"][0] == {
        "role": "system",
        "content": assistant.SYSTEM_PROMPT,
    }
    assert payload["messages"][1] == {
        "role": "user",
        "content": "Student question: What documents are needed?\n\nVerified context",
    }
    assert "prompt" not in payload
    assert answer == "A grounded answer."
    assert model == assistant.settings.ollama_model
