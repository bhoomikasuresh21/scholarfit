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

from app.db.base import Base
from app.db.seed_taxonomy import seed_taxonomy
from app.main import app

TEST_DATABASE_URL = os.environ["DATABASE_URL"]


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
        await engine.dispose()

    asyncio.run(_reset())


@pytest.fixture(scope="session")
def client() -> Iterator[TestClient]:
    """One portal (event loop) for all requests; the async pool requires it."""
    with TestClient(app) as test_client:
        yield test_client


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
