import logging
from collections.abc import AsyncIterator

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings

# Engine is lazy: no connection is opened until a query is actually executed.
engine = create_async_engine(settings.database_url, echo=False)
SessionLocal = async_sessionmaker(bind=engine, expire_on_commit=False)


async def get_db() -> AsyncIterator[AsyncSession]:
    """Yield a database session that is always closed, even on error."""
    async with SessionLocal() as session:
        yield session


async def database_is_available() -> bool:
    """Return True when a trivial query reaches PostgreSQL; never raise here."""
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
    except Exception as exc:  # noqa: BLE001 - a health check must report failure, never crash
        logging.getLogger(__name__).exception("DB health check failed: %s", type(exc).__name__)
        return False
    return True
