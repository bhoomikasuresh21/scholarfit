"""Scholarship discovery and admin creation/verification endpoints."""

from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import (
    get_current_user,
    get_profile_for_user,
    record_audit,
    require_admin,
)
from app.db.models import (
    ClassificationCategory,
    Scholarship,
    ScholarshipClassification,
    ScholarshipRule,
    User,
)
from app.db.session import get_db
from app.domain.deadlines import evaluate_deadline
from app.schemas.document import TargetedChecklist
from app.schemas.scholarship import (
    ScholarshipCreate,
    ScholarshipRead,
    ScholarshipReview,
)
from app.services.matching import apply_filters
from app.services.readiness import targeted_checklist

router = APIRouter(prefix="/scholarships", tags=["scholarships"])
admin_router = APIRouter(prefix="/admin/scholarships", tags=["admin"])

DbSession = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]
AdminUser = Annotated[User, Depends(require_admin)]

DIMENSIONS = (
    "education_level",
    "scholarship_type",
    "student_group",
    "geographic_coverage",
    "provider",
    "course_field",
)


async def build_read(db: AsyncSession, scholarship: Scholarship) -> ScholarshipRead:
    """Assemble the public view from the scholarship and its link tables."""

    categories = await db.scalars(
        select(ClassificationCategory)
        .join(
            ScholarshipClassification,
            ScholarshipClassification.category_id == ClassificationCategory.id,
        )
        .where(ScholarshipClassification.scholarship_id == scholarship.id)
        .order_by(ClassificationCategory.dimension, ClassificationCategory.sort_order)
    )
    rules = await db.scalars(
        select(ScholarshipRule)
        .where(ScholarshipRule.scholarship_id == scholarship.id)
        .order_by(ScholarshipRule.created_at)
    )
    deadline = evaluate_deadline(scholarship.application_deadline)
    return ScholarshipRead.model_validate(
        {
            "id": scholarship.id,
            "title": scholarship.title,
            "slug": scholarship.slug,
            "description": scholarship.description,
            "official_url": scholarship.official_url,
            "source_name": scholarship.source_name,
            "source_reference": scholarship.source_reference,
            "application_deadline": scholarship.application_deadline,
            "deadline_notes": scholarship.deadline_notes,
            "deadline_status": deadline.status,
            "days_remaining": deadline.days_remaining,
            "deadline_label": deadline.label,
            "verification_status": scholarship.verification_status,
            "verified_at": scholarship.verified_at,
            "verified_by": scholarship.verified_by,
            "verification_notes": scholarship.verification_notes,
            "created_at": scholarship.created_at,
            "categories": list(categories),
            "rules": list(rules),
        }
    )


@router.get("", response_model=list[ScholarshipRead])
async def list_scholarships(
    db: DbSession,
    education_level: Annotated[list[str] | None, Query()] = None,
    scholarship_type: Annotated[list[str] | None, Query()] = None,
    student_group: Annotated[list[str] | None, Query()] = None,
    geographic_coverage: Annotated[list[str] | None, Query()] = None,
    provider: Annotated[list[str] | None, Query()] = None,
    course_field: Annotated[list[str] | None, Query()] = None,
    q: str | None = None,
) -> list[ScholarshipRead]:
    """Filter by category codes: AND across dimensions, OR within one."""

    filters = {
        "education_level": education_level,
        "scholarship_type": scholarship_type,
        "student_group": student_group,
        "geographic_coverage": geographic_coverage,
        "provider": provider,
        "course_field": course_field,
    }
    statement = (
        apply_filters(select(Scholarship), filters, q)
        .where(Scholarship.verification_status != "rejected")
        .order_by(Scholarship.created_at.desc(), Scholarship.title)
    )
    scholarships = await db.scalars(statement)
    return [await build_read(db, scholarship) for scholarship in scholarships]


@router.get("/{slug}", response_model=ScholarshipRead)
async def get_scholarship(slug: str, db: DbSession) -> ScholarshipRead:
    scholarship = await db.scalar(select(Scholarship).where(Scholarship.slug == slug))
    if scholarship is None or scholarship.verification_status == "rejected":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found"
        )
    return await build_read(db, scholarship)


@router.get("/{slug}/checklist", response_model=TargetedChecklist)
async def scholarship_checklist(
    slug: str, profile_id: UUID, db: DbSession, user: CurrentUser
) -> TargetedChecklist:
    """Documents suggested by one scholarship's published rules."""

    scholarship = await db.scalar(select(Scholarship).where(Scholarship.slug == slug))
    if scholarship is None or scholarship.verification_status == "rejected":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found"
        )
    profile = await get_profile_for_user(db, profile_id, user)
    rules = await db.scalars(
        select(ScholarshipRule)
        .where(ScholarshipRule.scholarship_id == scholarship.id)
        .order_by(ScholarshipRule.created_at)
    )
    checklist = await targeted_checklist(db, profile, (rule.field for rule in rules))
    if checklist.checklist:
        explanation = (
            "These documents are suggested by the published rules recorded for "
            "this scholarship. This is guidance, not an official checklist."
        )
    else:
        explanation = (
            "No published rule in this record maps to a document. Check the "
            "official portal for the exact application checklist."
        )
    return TargetedChecklist(
        **checklist.model_dump(),
        scholarship_slug=scholarship.slug,
        scholarship_title=scholarship.title,
        explanation=explanation,
    )


@admin_router.get("", response_model=list[ScholarshipRead])
async def list_admin_scholarships(
    db: DbSession, admin: AdminUser
) -> list[ScholarshipRead]:
    """Full catalogue for reviewers, including rejected records."""

    _ = admin
    scholarships = await db.scalars(
        select(Scholarship).order_by(Scholarship.created_at.desc(), Scholarship.title)
    )
    return [await build_read(db, scholarship) for scholarship in scholarships]


@admin_router.post(
    "", response_model=ScholarshipRead, status_code=status.HTTP_201_CREATED
)
async def create_scholarship(
    payload: ScholarshipCreate, db: DbSession, admin: AdminUser
) -> ScholarshipRead:
    """Create a sourced record. Never seeds fabricated scholarship data."""

    duplicate = await db.scalar(
        select(Scholarship.id).where(
            or_(
                Scholarship.slug == payload.slug,
                Scholarship.official_url == payload.official_url,
            )
        )
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Scholarship slug or official URL already registered",
        )

    active_categories = await db.scalars(
        select(ClassificationCategory).where(ClassificationCategory.is_active.is_(True))
    )
    known = {
        (category.dimension, category.code): category for category in active_categories
    }
    unknown = [
        f"{ref.dimension}/{ref.code}"
        for ref in payload.categories
        if (ref.dimension, ref.code) not in known
    ]
    if unknown:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Unknown or inactive categories: {', '.join(unknown)}",
        )

    scholarship = Scholarship(
        id=uuid4(), **payload.model_dump(exclude={"categories", "rules"})
    )
    db.add(scholarship)
    for ref in payload.categories:
        db.add(
            ScholarshipClassification(
                scholarship_id=scholarship.id,
                category_id=known[(ref.dimension, ref.code)].id,
            )
        )
    for rule in payload.rules:
        db.add(
            ScholarshipRule(
                scholarship_id=scholarship.id,
                field=rule.field,
                operator=rule.operator.value,
                value_json=rule.value,
                required=rule.required,
                source=rule.source,
            )
        )
    try:
        await db.flush()
        record_audit(
            db,
            actor=admin,
            action="scholarship.create",
            entity_type="scholarship",
            entity_id=scholarship.id,
            detail={"slug": scholarship.slug},
        )
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Scholarship slug or official URL already registered",
        ) from error
    await db.refresh(scholarship)
    return await build_read(db, scholarship)


@admin_router.post("/{scholarship_id}/verify", response_model=ScholarshipRead)
async def verify_scholarship(
    scholarship_id: UUID,
    payload: ScholarshipReview,
    db: DbSession,
    admin: AdminUser,
) -> ScholarshipRead:
    """Mark a record verified only after a human checked the official source."""

    scholarship = await db.get(Scholarship, scholarship_id)
    if scholarship is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found"
        )
    rule_count = await db.scalar(
        select(func.count())
        .select_from(ScholarshipRule)
        .where(ScholarshipRule.scholarship_id == scholarship.id)
    )
    if not rule_count:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Add at least one published rule before verifying this record.",
        )

    scholarship.verification_status = "verified"
    scholarship.verified_at = datetime.now(UTC)
    scholarship.verified_by = admin.full_name or admin.email
    scholarship.verification_notes = payload.notes
    record_audit(
        db,
        actor=admin,
        action="scholarship.verify",
        entity_type="scholarship",
        entity_id=scholarship.id,
        detail={"status": "verified"},
    )
    await db.commit()
    await db.refresh(scholarship)
    return await build_read(db, scholarship)


@admin_router.post("/{scholarship_id}/reject", response_model=ScholarshipRead)
async def reject_scholarship(
    scholarship_id: UUID,
    payload: ScholarshipReview,
    db: DbSession,
    admin: AdminUser,
) -> ScholarshipRead:
    """Withdraw trust from a record, with a reason kept for review."""

    reason = (payload.notes or "").strip()
    if len(reason) < 3:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="A rejection reason is required.",
        )
    scholarship = await db.get(Scholarship, scholarship_id)
    if scholarship is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found"
        )

    scholarship.verification_status = "rejected"
    scholarship.verified_at = None
    scholarship.verified_by = admin.full_name or admin.email
    scholarship.verification_notes = reason
    record_audit(
        db,
        actor=admin,
        action="scholarship.reject",
        entity_type="scholarship",
        entity_id=scholarship.id,
        detail={"status": "rejected"},
    )
    await db.commit()
    await db.refresh(scholarship)
    return await build_read(db, scholarship)
