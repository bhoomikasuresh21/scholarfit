from collections.abc import AsyncIterator

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings


def asyncpg_connect_args() -> dict[str, object]:
    """Return asyncpg options that work with hosted transaction poolers.

    Supabase's Supavisor (and PgBouncer in transaction mode) cannot keep a
    prepared statement on one server connection, so asyncpg caching must be
    disabled. Passing this through ``connect_args`` is the supported way;
    putting it in the URL query string makes asyncpg treat it as a string.
    """
    return {"statement_cache_size": 0}


# Engine is lazy: no connection is opened until a query is actually executed.
engine = create_async_engine(
    settings.database_url,
    echo=False,
    connect_args=asyncpg_connect_args(),
    pool_pre_ping=True,
)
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
    except Exception:  # noqa: BLE001 - a health check must report failure, never crash
        return False
    return True
