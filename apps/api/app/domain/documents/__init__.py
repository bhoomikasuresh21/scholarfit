"""Profile-aware document guidance for application readiness."""

from .catalog import (
    DOCUMENT_DISCLAIMER,
    DOCUMENTS,
    DocumentDefinition,
    document_label,
    documents_for_rules,
    requirements_for_profile,
)

__all__ = [
    "DOCUMENTS",
    "DOCUMENT_DISCLAIMER",
    "DocumentDefinition",
    "document_label",
    "documents_for_rules",
    "requirements_for_profile",
]
