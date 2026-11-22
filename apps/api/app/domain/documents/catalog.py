"""Common application documents and profile-aware requirements.

This catalog is ScholarFit guidance, not a scholarship's official checklist.
It never participates in an eligibility decision: eligibility rules live with
each scholarship record.
"""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from app.domain.readiness.models import DocumentRequirement

DOCUMENT_DISCLAIMER = (
    "ScholarFit readiness guidance, not an official assessment. "
    "Confirm the exact document list on the official portal for your scholarship."
)


@dataclass(frozen=True)
class DocumentDefinition:
    """Human-readable metadata for one document type."""

    code: str
    label: str
    description: str


_BASE_DOCUMENTS = (
    DocumentDefinition(
        code="sslc_marks_card",
        label="SSLC / 10th marks card",
        description="Class 10 marks card or equivalent certificate.",
    ),
    DocumentDefinition(
        code="puc_or_diploma_marks_card",
        label="PUC / 12th or diploma marks card",
        description="Class 12, PUC or diploma marks card.",
    ),
    DocumentDefinition(
        code="income_certificate",
        label="Income certificate",
        description=(
            "Proof of annual family income. Check the validity period on the "
            "official portal."
        ),
    ),
    DocumentDefinition(
        code="domicile_certificate",
        label="Domicile certificate",
        description="Proof of residence in the state where you are applying.",
    ),
    DocumentDefinition(
        code="study_certificate",
        label="Study / bonafide certificate",
        description="Certificate from your institution confirming current study.",
    ),
    DocumentDefinition(
        code="bank_account",
        label="Bank account in the student's name",
        description=(
            "Only mark that an account exists. ScholarFit never asks for or "
            "stores account numbers."
        ),
    ),
    DocumentDefinition(
        code="passport_photo",
        label="Passport-size photograph",
        description="A recent passport-size photograph for the application.",
    ),
    DocumentDefinition(
        code="signature",
        label="Scanned signature",
        description="A scanned signature image for online forms.",
    ),
)

_CONDITIONAL_DOCUMENTS = (
    DocumentDefinition(
        code="caste_certificate",
        label="Caste / community certificate",
        description="Required for SC, ST and OBC category applications.",
    ),
    DocumentDefinition(
        code="ews_certificate",
        label="EWS certificate",
        description="Economically Weaker Section certificate, where applicable.",
    ),
    DocumentDefinition(
        code="minority_certificate",
        label="Minority certificate",
        description="Minority community certificate, where applicable.",
    ),
    DocumentDefinition(
        code="disability_certificate",
        label="Disability / UDID certificate",
        description="Disability certificate or UDID card, where applicable.",
    ),
    DocumentDefinition(
        code="orphan_certificate",
        label="Orphan certificate",
        description="Orphan certificate or supporting parent death certificate.",
    ),
    DocumentDefinition(
        code="single_parent_document",
        label="Single-parent supporting document",
        description="Document supporting the single-parent family situation.",
    ),
    DocumentDefinition(
        code="ex_serviceman_certificate",
        label="Ex-servicemen certificate",
        description="Service certificate for an ex-servicemen family claim.",
    ),
)

DOCUMENTS = {item.code: item for item in (*_BASE_DOCUMENTS, *_CONDITIONAL_DOCUMENTS)}

_CASTE_CATEGORIES = {"sc", "st", "obc"}

# A published rule that mentions one of these profile fields usually needs
# documentary support. This is guidance only; the official portal decides the
# exact checklist. No rule field ever maps to a bank account number.
_RULE_FIELD_DOCUMENTS: dict[str, tuple[str, ...]] = {
    "annual_family_income": ("income_certificate",),
    "state": ("domicile_certificate",),
    "domicile_state": ("domicile_certificate",),
    "category": ("caste_certificate", "ews_certificate"),
    "minority_status": ("minority_certificate",),
    "pwd_status": ("disability_certificate",),
    "disability_percentage": ("disability_certificate",),
    "is_orphan": ("orphan_certificate",),
    "is_single_parent": ("single_parent_document",),
    "single_parent_situation": ("single_parent_document",),
    "ex_servicemen_family": ("ex_serviceman_certificate",),
    "education_level": ("study_certificate",),
    "course": ("study_certificate",),
    "branch": ("study_certificate",),
    "institution": ("study_certificate",),
    "graduation_year": ("study_certificate",),
    "marks_cgpa": ("sslc_marks_card", "puc_or_diploma_marks_card"),
}


def document_label(code: str) -> str:
    """Return a human-readable label, falling back to the raw code."""
    definition = DOCUMENTS.get(code)
    return definition.label if definition is not None else code


def _wants(profile: Mapping[str, Any], key: str) -> bool:
    return profile.get(key) is True


def _is_required(code: str, profile: Mapping[str, Any]) -> bool:
    if code == "caste_certificate":
        category = profile.get("category")
        return isinstance(category, str) and category.strip().casefold() in (
            _CASTE_CATEGORIES
        )
    if code == "ews_certificate":
        category = profile.get("category")
        return (
            isinstance(category, str) and category.strip().casefold() == "ews"
        ) or _wants(profile, "ews_status")
    if code == "minority_certificate":
        return _wants(profile, "minority_status")
    if code == "disability_certificate":
        return _wants(profile, "pwd_status")
    if code == "orphan_certificate":
        return _wants(profile, "is_orphan")
    if code == "single_parent_document":
        return _wants(profile, "is_single_parent")
    if code == "ex_serviceman_certificate":
        return _wants(profile, "ex_servicemen_family")
    return False


def requirements_for_profile(
    profile: Mapping[str, Any],
) -> tuple[DocumentRequirement, ...]:
    """Return the documents a profile's typical application should prepare.

    Conditional documents follow explicit profile answers only. Unanswered
    optional questions simply do not add documents.
    """
    selected = [item for item in _BASE_DOCUMENTS]
    selected.extend(
        item for item in _CONDITIONAL_DOCUMENTS if _is_required(item.code, profile)
    )
    return tuple(DocumentRequirement(doc_type=item.code) for item in selected)


def documents_for_rules(
    fields: Iterable[str],
) -> tuple[DocumentRequirement, ...]:
    """Documents suggested by the fields a scholarship's rules mention."""

    codes: list[str] = []
    for field in fields:
        for code in _RULE_FIELD_DOCUMENTS.get(field, ()):
            if code not in codes:
                codes.append(code)
    return tuple(DocumentRequirement(doc_type=code) for code in codes)
