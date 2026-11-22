from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.db.session import database_is_available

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
