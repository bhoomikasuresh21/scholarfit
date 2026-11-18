from app.domain.documents import (
    DOCUMENT_DISCLAIMER,
    document_label,
    requirements_for_profile,
)
from app.domain.readiness.models import DocumentRequirement

BASE_DOCUMENTS = {
    "sslc_marks_card",
    "puc_or_diploma_marks_card",
    "income_certificate",
    "domicile_certificate",
    "study_certificate",
    "bank_account",
    "passport_photo",
    "signature",
}


def test_general_profile_gets_only_base_documents():
    requirements = requirements_for_profile({"category": "General"})

    codes = {item.doc_type for item in requirements}

    assert BASE_DOCUMENTS <= codes
    assert "caste_certificate" not in codes
    assert "disability_certificate" not in codes
    assert all(isinstance(item, DocumentRequirement) for item in requirements)
    assert all(item.required for item in requirements)


def test_caste_certificate_follows_reserved_category_case_insensitively():
    for category in ("SC", "st", "ObC"):
        codes = {
            item.doc_type for item in requirements_for_profile({"category": category})
        }
        assert "caste_certificate" in codes


def test_conditional_documents_follow_profile_answers():
    profile = {
        "category": "General",
        "ews_status": True,
        "minority_status": True,
        "pwd_status": True,
        "is_orphan": True,
        "is_single_parent": True,
        "ex_servicemen_family": True,
    }

    codes = {item.doc_type for item in requirements_for_profile(profile)}

    assert {
        "ews_certificate",
        "minority_certificate",
        "disability_certificate",
        "orphan_certificate",
        "single_parent_document",
        "ex_serviceman_certificate",
    } <= codes


def test_document_metadata_is_human_readable():
    assert document_label("income_certificate") == "Income certificate"
    assert "not an official assessment" in DOCUMENT_DISCLAIMER.lower()
