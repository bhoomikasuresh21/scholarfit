from fastapi import FastAPI

from app.api.v1.routes.applications import router as applications_router
from app.api.v1.routes.assistant import router as assistant_router
from app.api.v1.routes.audit import router as audit_router
from app.api.v1.routes.auth import router as auth_router
from app.api.v1.routes.classifications import (
    admin_router as admin_classifications_router,
)
from app.api.v1.routes.classifications import router as classifications_router
from app.api.v1.routes.combinations import admin_router as admin_combinations_router
from app.api.v1.routes.combinations import router as combinations_router
from app.api.v1.routes.deadlines import router as deadlines_router
from app.api.v1.routes.documents import admin_router as admin_documents_router
from app.api.v1.routes.documents import router as documents_router
from app.api.v1.routes.health import router as health_router
from app.api.v1.routes.matches import router as matches_router
from app.api.v1.routes.notifications import (
    admin_inbox_router as admin_notification_inbox_router,
)
from app.api.v1.routes.notifications import inbox_router as notification_inbox_router
from app.api.v1.routes.notifications import router as notifications_router
from app.api.v1.routes.profiles import router as profiles_router
from app.api.v1.routes.readiness import router as readiness_router
from app.api.v1.routes.renewals import router as renewals_router
from app.api.v1.routes.scholarships import admin_router as admin_scholarships_router
from app.api.v1.routes.scholarships import router as scholarships_router

app = FastAPI(
    title="ScholarFit API",
    version="0.1.0",
    description=(
        "ScholarFit — Scholarship & Government Scheme Eligibility "
        "and Readiness Platform"
    ),
)

app.include_router(health_router, prefix="/api/v1")
app.include_router(auth_router, prefix="/api/v1")
app.include_router(assistant_router, prefix="/api/v1")
app.include_router(profiles_router, prefix="/api/v1")
app.include_router(applications_router, prefix="/api/v1")
app.include_router(renewals_router, prefix="/api/v1")
app.include_router(deadlines_router, prefix="/api/v1")
app.include_router(documents_router, prefix="/api/v1")
app.include_router(readiness_router, prefix="/api/v1")
app.include_router(classifications_router, prefix="/api/v1")
app.include_router(scholarships_router, prefix="/api/v1")
app.include_router(matches_router, prefix="/api/v1")
app.include_router(combinations_router, prefix="/api/v1")
app.include_router(admin_combinations_router, prefix="/api/v1")
app.include_router(notifications_router, prefix="/api/v1")
app.include_router(notification_inbox_router, prefix="/api/v1")
app.include_router(admin_notification_inbox_router, prefix="/api/v1")
app.include_router(admin_classifications_router, prefix="/api/v1")
app.include_router(admin_scholarships_router, prefix="/api/v1")
app.include_router(admin_documents_router, prefix="/api/v1")
app.include_router(audit_router, prefix="/api/v1")
