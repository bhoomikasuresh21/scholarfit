import asyncio
import os
from collections.abc import Iterator
from uuid import uuid4

# Must be set before any app module is imported: the engine binds at import time.
os.environ["DATABASE_URL"] = (
    "postgresql+asyncpg://scholarfit:scholarfit_dev_password@localhost:5432/scholarfit_test"
)

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.core.security import hash_password
from app.db.base import Base
from app.db.models import User
from app.db.seed_taxonomy import seed_taxonomy
from app.main import app

TEST_DATABASE_URL = os.environ["DATABASE_URL"]

ADMIN_EMAIL = "admin@scholarfit.dev"
ADMIN_PASSWORD = "AdminPass123!"
STUDENT_EMAIL = "student@scholarfit.dev"
STUDENT_PASSWORD = "StudentPass123!"


@pytest.fixture(scope="session", autouse=True)
def prepare_test_database() -> None:
    """Create a clean schema in the dedicated test database once per session."""

    async def _reset() -> None:
        engine = create_async_engine(TEST_DATABASE_URL)
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.drop_all)
            await connection.run_sync(Base.metadata.create_all)
            async with AsyncSession(bind=connection) as session:
                await seed_taxonomy(session)
                session.add_all(
                    [
                        User(
                            email=ADMIN_EMAIL,
                            full_name="ScholarFit Admin",
                            password_hash=hash_password(ADMIN_PASSWORD),
                            role="admin",
                        ),
                        User(
                            email=STUDENT_EMAIL,
                            full_name="ScholarFit Student",
                            password_hash=hash_password(STUDENT_PASSWORD),
                            role="student",
                        ),
                    ]
                )
                await session.commit()
        await engine.dispose()

    asyncio.run(_reset())


@pytest.fixture(scope="session")
def portal() -> Iterator[TestClient]:
    """One portal (event loop) for all requests; the async pool requires it."""
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def client(portal: TestClient) -> Iterator[TestClient]:
    """Existing feature tests run as the seeded admin.

    Admin access intentionally bypasses profile ownership, so tests about
    matching, documents, readiness, deadlines and applications stay focused on
    their own behaviour. Dedicated auth tests switch the identity themselves.
    """
    saved_headers = dict(portal.headers)
    saved_cookies = dict(portal.cookies)
    portal.headers.pop("Authorization", None)
    portal.cookies.clear()

    login = portal.post(
        "/api/v1/auth/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
    )
    assert login.status_code == 200, login.text
    portal.headers["Authorization"] = f"Bearer {login.json()['access_token']}"

    yield portal

    portal.headers.clear()
    portal.headers.update(saved_headers)
    portal.cookies.clear()
    portal.cookies.update(saved_cookies)


@pytest.fixture()
def student_client(client: TestClient) -> TestClient:
    """The same portal, now authenticated as a normal student."""
    login = client.post(
        "/api/v1/auth/login",
        json={"email": STUDENT_EMAIL, "password": STUDENT_PASSWORD},
    )
    assert login.status_code == 200, login.text
    client.headers["Authorization"] = f"Bearer {login.json()['access_token']}"
    return client


@pytest.fixture()
def profile_payload() -> dict[str, object]:
    """Unique email per test so profiles never collide across tests."""
    return {
        "full_name": "Ananya Rao",
        "email": f"student-{uuid4()}@example.com",
        "date_of_birth": "2004-08-15",
        "state": "Karnataka",
        "district": "Bengaluru",
        "category": "OBC",
        "annual_family_income": 250000,
        "education_level": "Bachelor's",
        "graduation_year": 2026,
    }
