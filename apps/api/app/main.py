from fastapi import FastAPI

from app.api.v1.routes.health import router as health_router

app = FastAPI(
    title="ScholarFit API",
    version="0.1.0",
    description=(
        "ScholarFit — Scholarship & Government Scheme Eligibility "
        "and Readiness Platform"
    ),
)

app.include_router(health_router, prefix="/api/v1")
