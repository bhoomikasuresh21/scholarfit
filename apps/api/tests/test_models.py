"""Tests for the classification taxonomy and scholarship database layer."""

import asyncio

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool

from app.core.config import settings
from app.db.base import Base
from app.db.models import ClassificationCategory
from app.db.seed_taxonomy import seed_taxonomy


def test_metadata_contains_all_classification_tables() -> None:
    assert {
        "student_profiles",
        "classification_categories",
        "scholarship_classifications",
        "scholarships",
        "scholarship_rules",
    } <= set(Base.metadata.tables)


def test_category_has_unique_dimension_and_code() -> None:
    constraints = Base.metadata.tables["classification_categories"].constraints
    assert any(
        set(constraint.columns.keys()) == {"dimension", "code"}
        for constraint in constraints
        if hasattr(constraint, "columns")
    )


def test_scholarship_has_unique_slug_and_required_url() -> None:
    table = Base.metadata.tables["scholarships"]
    assert any(
        set(constraint.columns.keys()) == {"slug"}
        for constraint in table.constraints
        if hasattr(constraint, "columns")
    )
    assert table.c.official_url.nullable is False


def test_scholarship_classification_has_composite_primary_key() -> None:
    table = Base.metadata.tables["scholarship_classifications"]
    assert {column.name for column in table.primary_key.columns} == {
        "scholarship_id",
        "category_id",
    }


def test_seed_taxonomy_is_idempotent() -> None:
    async def run() -> tuple[int, int]:
        # A private engine with NullPool avoids reusing connections bound to
        # the TestClient portal's event loop.
        engine = create_async_engine(settings.database_url, poolclass=NullPool)
        factory = async_sessionmaker(engine, expire_on_commit=False)
        try:
            async with factory() as session:
                await seed_taxonomy(session)
                await session.commit()
                first = await session.scalar(
                    select(func.count()).select_from(ClassificationCategory)
                )
                await seed_taxonomy(session)
                await session.commit()
                second = await session.scalar(
                    select(func.count()).select_from(ClassificationCategory)
                )
            return int(first or 0), int(second or 0)
        finally:
            await engine.dispose()

    first, second = asyncio.run(run())
    assert first == second
    assert first >= 47
