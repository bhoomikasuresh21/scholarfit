"""Classification taxonomy endpoints, including admin management."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import ClassificationCategory
from app.db.session import get_db
from app.schemas.classification import (
    ClassificationCategoryCreate,
    ClassificationCategoryRead,
)

router = APIRouter(prefix="/classifications", tags=["classifications"])
admin_router = APIRouter(prefix="/admin/classifications", tags=["admin"])

DbSession = Annotated[AsyncSession, Depends(get_db)]


@router.get("", response_model=list[ClassificationCategoryRead])
async def list_classifications(
    db: DbSession, dimension: str | None = None
) -> list[ClassificationCategory]:
    """List active taxonomy values, optionally limited to one dimension."""

    statement = select(ClassificationCategory).where(
        ClassificationCategory.is_active.is_(True)
    )
    if dimension:
        statement = statement.where(ClassificationCategory.dimension == dimension)
    statement = statement.order_by(
        ClassificationCategory.dimension, ClassificationCategory.sort_order
    )
    return list(await db.scalars(statement))


@admin_router.post(
    "", response_model=ClassificationCategoryRead, status_code=status.HTTP_201_CREATED
)
async def create_classification(
    payload: ClassificationCategoryCreate, db: DbSession
) -> ClassificationCategory:
    """Add a taxonomy value. Duplicate dimension+code pairs are rejected."""

    category = ClassificationCategory(**payload.model_dump())
    db.add(category)
    try:
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Category already exists"
        ) from error
    await db.refresh(category)
    return category


@admin_router.post(
    "/{category_id}/deactivate", response_model=ClassificationCategoryRead
)
async def deactivate_classification(
    category_id: UUID, db: DbSession
) -> ClassificationCategory:
    """Hide a category from discovery without deleting historical links."""

    category = await db.get(ClassificationCategory, category_id)
    if category is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Category not found"
        )
    category.is_active = False
    await db.commit()
    await db.refresh(category)
    return category
