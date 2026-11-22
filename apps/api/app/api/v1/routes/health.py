from fastapi import APIRouter
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.engine import make_url

from app.core.config import settings
from app.db.session import database_is_available, engine

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict[str, str]:
    """Liveness check. Kept database-independent on purpose."""
    return {"status": "ok"}


@router.get("/health/db")
async def health_db() -> dict[str, str]:
    """Readiness check: confirms the API can actually reach PostgreSQL."""
    if not await database_is_available():
        return JSONResponse(
            status_code=503,
            content={"status": "error", "database": "unavailable"},
        )
    return {"status": "ok", "database": "connected"}


@router.get("/health/db-debug")
async def health_db_debug() -> dict[str, object]:
    """Temporary diagnostic: never expose credentials, only host and error."""
    url = make_url(settings.database_url)
    info: dict[str, object] = {
        "driver": url.drivername,
        "host": url.host,
        "port": url.port,
        "database": url.database,
    }
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
        info["connected"] = True
    except Exception as exc:  # noqa: BLE001 - diagnostic endpoint
        info["connected"] = False
        info["error_type"] = type(exc).__name__
        info["error"] = str(exc)[:500]
    return info
