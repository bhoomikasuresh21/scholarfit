from fastapi import APIRouter

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict[str, str]:
    """Liveness check. Kept database-independent in the foundation slice."""
    return {"status": "ok"}
