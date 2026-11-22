"""Tests for sourcing rules, bulk import and the verification workflow."""

import asyncio
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.core.config import settings
from app.db.models import Scholarship, User
from app.schemas.scholarship import ScholarshipCreate
from app.services.scholarship_import import import_scholarships


def record(**overrides: object) -> dict[str, object]:
    """A valid import row using a documented-style official URL."""
    suffix = uuid4().hex[:8]
    payload: dict[str, object] = {
        "title": f"Imported Test Scheme {suffix}",
        "slug": f"imported-test-scheme-{suffix}",
        "description": "Used only by import workflow tests.",
        "official_url": f"https://ssp.karnataka.gov.in/schemes/{suffix}",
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
                "source": "Published eligibility test rule",
            }
        ],
    }
    payload.update(overrides)
    return payload


def test_only_official_source_domains_are_accepted() -> None:
    assert ScholarshipCreate.model_validate(record()).official_url.startswith(
        "https://"
    )

    with pytest.raises(ValidationError, match="official government or academic"):
        ScholarshipCreate.model_validate(
            record(official_url="https://scholarship-blog.example.com/apply")
        )

    with pytest.raises(ValidationError, match="http"):
        ScholarshipCreate.model_validate(
            record(official_url="ftp://ssp.karnataka.gov.in/")
        )


def test_admin_create_rejects_a_non_official_source(client: TestClient) -> None:
    payload = record(official_url="https://untrusted-blog.example.com/scheme")
    response = client.post("/api/v1/admin/scholarships", json=payload)
    assert response.status_code == 422


def test_import_creates_unverified_records_and_skips_duplicate_slug() -> None:
    first = record()
    duplicate = record(slug=first["slug"], official_url=record()["official_url"])

    async def run() -> tuple[int, int, int]:
        engine = create_async_engine(settings.database_url, poolclass=NullPool)
        factory = async_sessionmaker(engine, expire_on_commit=False)
        try:
            async with factory() as session:
                admin = await session.scalar(select(User).where(User.role == "admin"))
                assert admin is not None
                report = await import_scholarships(
                    session, [first, duplicate], actor=admin
                )
                await session.commit()
                imported = await session.scalar(
                    select(Scholarship).where(Scholarship.slug == first["slug"])
                )
                assert imported is not None
                assert imported.verification_status == "unverified"
                return report.created, report.skipped, report.failed
        finally:
            await engine.dispose()

    assert asyncio.run(run()) == (1, 1, 0)


def test_import_dry_run_writes_nothing() -> None:
    row = record()

    async def run() -> int:
        engine = create_async_engine(settings.database_url, poolclass=NullPool)
        factory = async_sessionmaker(engine, expire_on_commit=False)
        try:
            async with factory() as session:
                admin = await session.scalar(select(User).where(User.role == "admin"))
                assert admin is not None
                report = await import_scholarships(
                    session, [row], actor=admin, dry_run=True
                )
                await session.commit()
                found = await session.scalar(
                    select(Scholarship).where(Scholarship.slug == row["slug"])
                )
                assert found is None
                return report.created
        finally:
            await engine.dispose()

    assert asyncio.run(run()) == 1


def test_import_reports_bad_categories_and_sources() -> None:
    bad_category = record(
        categories=[{"dimension": "provider", "code": "not_a_real_provider"}]
    )
    bad_source = record(official_url="https://untrusted.example.com/apply")

    async def run() -> tuple[int, int, list[str]]:
        engine = create_async_engine(settings.database_url, poolclass=NullPool)
        factory = async_sessionmaker(engine, expire_on_commit=False)
        try:
            async with factory() as session:
                admin = await session.scalar(select(User).where(User.role == "admin"))
                assert admin is not None
                report = await import_scholarships(
                    session, [bad_category, bad_source], actor=admin
                )
                await session.commit()
                return (
                    report.created,
                    report.failed,
                    [issue.message for issue in report.issues],
                )
        finally:
            await engine.dispose()

    created, failed, messages = asyncio.run(run())
    assert created == 0
    assert failed == 2
    assert any("category" in message.lower() for message in messages)
    assert any("official" in message.lower() for message in messages)


def test_admin_can_verify_and_reject_a_record(client: TestClient) -> None:
    created = client.post("/api/v1/admin/scholarships", json=record()).json()
    verified = client.post(
        f"/api/v1/admin/scholarships/{created['id']}/verify",
        json={"notes": "Checked against the official portal on 2026-11-22."},
    )
    assert verified.status_code == 200, verified.text
    body = verified.json()
    assert body["verification_status"] == "verified"
    assert body["verified_by"]
    assert body["verified_at"]
    assert "Checked against" in body["verification_notes"]

    rejected = client.post(
        f"/api/v1/admin/scholarships/{created['id']}/reject",
        json={"notes": "Official page no longer lists this scheme."},
    )
    assert rejected.status_code == 200, rejected.text
    assert rejected.json()["verification_status"] == "rejected"
    assert rejected.json()["verified_at"] is None

    audit = client.get("/api/v1/admin/audit/events?limit=50").json()
    actions = {event["action"] for event in audit}
    assert "scholarship.verify" in actions
    assert "scholarship.reject" in actions


def test_record_without_rules_cannot_be_verified(client: TestClient) -> None:
    created = client.post("/api/v1/admin/scholarships", json=record(rules=[])).json()
    response = client.post(
        f"/api/v1/admin/scholarships/{created['id']}/verify", json={}
    )
    assert response.status_code == 422
    assert "rule" in response.json()["detail"].lower()


def test_rejected_record_is_hidden_but_still_reviewable(
    client: TestClient, profile_payload: dict[str, object]
) -> None:
    created = client.post("/api/v1/admin/scholarships", json=record()).json()
    rejected = client.post(
        f"/api/v1/admin/scholarships/{created['id']}/reject",
        json={"notes": "Official page no longer lists this scheme."},
    )
    assert rejected.status_code == 200

    public_slugs = {item["slug"] for item in client.get("/api/v1/scholarships").json()}
    assert created["slug"] not in public_slugs
    assert client.get(f"/api/v1/scholarships/{created['slug']}").status_code == 404

    admin_records = client.get("/api/v1/admin/scholarships").json()
    assert created["slug"] in {item["slug"] for item in admin_records}

    profile = client.post("/api/v1/profiles", json=profile_payload).json()
    matches = client.post(
        "/api/v1/matches", json={"profile_id": profile["id"], "filters": {}}
    ).json()
    assert created["slug"] not in {item["slug"] for item in matches["results"]}


def test_students_cannot_verify_or_reject(client: TestClient) -> None:
    client_response = client.post("/api/v1/admin/scholarships", json=record())
    assert client_response.status_code == 201, client_response.text
    created = client_response.json()

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "student@scholarfit.dev", "password": "StudentPass123!"},
    )
    assert login.status_code == 200, login.text
    client.headers["Authorization"] = f"Bearer {login.json()['access_token']}"

    verify = client.post(f"/api/v1/admin/scholarships/{created['id']}/verify", json={})
    assert verify.status_code == 403
    reject = client.post(
        f"/api/v1/admin/scholarships/{created['id']}/reject",
        json={"notes": "Student attempt"},
    )
    assert reject.status_code == 403
