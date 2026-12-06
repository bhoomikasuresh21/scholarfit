from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import (
    get_current_user,
    record_audit,
    require_admin,
    resolve_profile,
)
from app.db.models import StudentDocument as StudentDocumentRecord
from app.db.models import StudentProfile, User
from app.db.session import get_db
from app.domain.documents import DOCUMENTS
from app.schemas.admin import AdminProfileSummary
from app.schemas.document import (
    ChecklistItem,
    DocumentChecklist,
    DocumentClaim,
    DocumentVerification,
)
from app.services.readiness import documents_for_profile

router = APIRouter(prefix="/profiles", tags=["documents"])
admin_router = APIRouter(prefix="/admin/profiles", tags=["admin"])

DbSession = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]
AdminUser = Annotated[User, Depends(require_admin)]


def _document_type_or_422(doc_type: str) -> None:
    if doc_type not in DOCUMENTS:
        raise HTTPException(status_code=422, detail="Unknown document type")


async def _checklist_item(
    db: AsyncSession, profile: StudentProfile, doc_type: str
) -> ChecklistItem:
    checklist = await documents_for_profile(db, profile)
    for item in checklist.checklist:
        if item.doc_type == doc_type:
            return item
    raise HTTPException(
        status_code=422,
        detail="Document is not part of this profile's checklist",
    )


@admin_router.get("", response_model=list[AdminProfileSummary])
async def list_profiles_for_review(
    db: DbSession, admin: AdminUser
) -> list[AdminProfileSummary]:
    """Admins need a way to find profiles before they can verify documents."""

    rows = await db.scalars(
        select(StudentProfile).order_by(StudentProfile.created_at.desc()).limit(200)
    )
    return list(rows)


@router.get("/{profile_id}/documents", response_model=DocumentChecklist)
async def get_documents(
    profile_id: str, db: DbSession, user: CurrentUser
) -> DocumentChecklist:
    profile = await resolve_profile(db, user, profile_id)
    return await documents_for_profile(db, profile)


@router.put("/{profile_id}/documents/{doc_type}", response_model=ChecklistItem)
async def update_document(
    profile_id: str,
    doc_type: str,
    payload: DocumentClaim,
    db: DbSession,
    user: CurrentUser,
) -> ChecklistItem:
    _document_type_or_422(doc_type)
    profile = await resolve_profile(db, user, profile_id)
    await _checklist_item(db, profile, doc_type)

    row = await db.scalar(
        select(StudentDocumentRecord).where(
            StudentDocumentRecord.profile_id == profile.id,
            StudentDocumentRecord.doc_type == doc_type,
        )
    )
    if row is None:
        row = StudentDocumentRecord(
            profile_id=profile.id,
            doc_type=doc_type,
            claimed_available=payload.claimed_available,
        )
        db.add(row)
    else:
        row.claimed_available = payload.claimed_available

    if "notes" in payload.model_fields_set:
        row.notes = payload.notes
    if not payload.claimed_available:
        # A withdrawn claim cannot leave an earlier verification standing.
        row.verified = False
        row.verified_at = None
        row.verified_by = None

    record_audit(
        db,
        actor=user,
        action="document.claim",
        entity_type="student_document",
        entity_id=row.id,
        detail={"doc_type": doc_type, "claimed": payload.claimed_available},
    )
    await db.commit()
    await db.refresh(row)
    return await _checklist_item(db, profile, doc_type)


@admin_router.post(
    "/{profile_id}/documents/{doc_type}/verify",
    response_model=ChecklistItem,
    status_code=status.HTTP_200_OK,
)
async def verify_document(
    profile_id: str,
    doc_type: str,
    payload: DocumentVerification,
    db: DbSession,
    admin: AdminUser,
) -> ChecklistItem:
    """Admin-only verification of a document the student already claims.

    Accepts a full UUID or a short ID (e.g. "SF3F9A2B1C") like every other
    profile reference; a short ID no longer fails UUID validation.
    """
    _document_type_or_422(doc_type)
    profile = await resolve_profile(db, admin, profile_id)
    await _checklist_item(db, profile, doc_type)

    row = await db.scalar(
        select(StudentDocumentRecord).where(
            StudentDocumentRecord.profile_id == profile.id,
            StudentDocumentRecord.doc_type == doc_type,
        )
    )
    if row is None or not row.claimed_available:
        raise HTTPException(
            status_code=409,
            detail="Document is not claimed by the student",
        )

    row.verified = True
    row.verified_at = datetime.now(UTC)
    row.verified_by = payload.verified_by
    record_audit(
        db,
        actor=admin,
        action="document.verify",
        entity_type="student_document",
        entity_id=row.id,
        detail={"doc_type": doc_type, "verified_by": payload.verified_by},
    )
    await db.commit()
    await db.refresh(row)
    return await _checklist_item(db, profile, doc_type)
