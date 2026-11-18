"""Scholarship discovery and admin creation endpoints."""

from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import exists, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    ClassificationCategory,
    Scholarship,
    ScholarshipClassification,
    ScholarshipRule,
)
from app.db.session import get_db
from app.schemas.scholarship import ScholarshipCreate, ScholarshipRead

router = APIRouter(prefix="/scholarships", tags=["scholarships"])
admin_router = APIRouter(prefix="/admin/scholarships", tags=["admin"])

DbSession = Annotated[AsyncSession, Depends(get_db)]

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
    return ScholarshipRead.model_validate(
        {
            "id": scholarship.id,
            "title": scholarship.title,
            "slug": scholarship.slug,
            "description": scholarship.description,
            "official_url": scholarship.official_url,
            "source_name": scholarship.source_name,
            "source_reference": scholarship.source_reference,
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
    statement = select(Scholarship)
    for dimension, values in filters.items():
        if not values:
            continue
        codes = {
            code.strip()
            for value in values
            for code in value.split(",")
            if code.strip()
        }
        if not codes:
            continue
        statement = statement.where(
            exists().where(
                ScholarshipClassification.scholarship_id == Scholarship.id,
                ScholarshipClassification.category_id == ClassificationCategory.id,
                ClassificationCategory.dimension == dimension,
                ClassificationCategory.code.in_(codes),
            )
        )
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        statement = statement.where(
            or_(
                Scholarship.title.ilike(pattern),
                Scholarship.description.ilike(pattern),
            )
        )
    statement = statement.order_by(Scholarship.created_at.desc(), Scholarship.title)
    scholarships = await db.scalars(statement)
    return [await build_read(db, scholarship) for scholarship in scholarships]


@router.get("/{slug}", response_model=ScholarshipRead)
async def get_scholarship(slug: str, db: DbSession) -> ScholarshipRead:
    scholarship = await db.scalar(select(Scholarship).where(Scholarship.slug == slug))
    if scholarship is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found"
        )
    return await build_read(db, scholarship)


@admin_router.post(
    "", response_model=ScholarshipRead, status_code=status.HTTP_201_CREATED
)
async def create_scholarship(
    payload: ScholarshipCreate, db: DbSession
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
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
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
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Scholarship slug or official URL already registered",
        ) from error
    await db.refresh(scholarship)
    return await build_read(db, scholarship)
