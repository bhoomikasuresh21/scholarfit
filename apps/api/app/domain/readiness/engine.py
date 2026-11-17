"""Deterministic application-readiness scoring.

Eligibility answers "can I apply?"; readiness answers "am I prepared to apply?".
The two are intentionally separate. Scores are explanatory, not official.
"""

from .models import (
    DocumentRequirement,
    ReadinessComponent,
    ReadinessInput,
    ReadinessResult,
    StudentDocument,
)

WEIGHTS = {
    "profile_completion": 0.25,
    "documents": 0.35,
    "deadline_awareness": 0.10,
    "information_complete": 0.10,
    "application_prepared": 0.20,
}


def _clamp(value: int) -> float:
    return float(max(0, min(100, value)))


def _component(name: str, score: float) -> ReadinessComponent:
    weight = WEIGHTS[name]
    return ReadinessComponent(
        name=name,
        score=round(score, 2),
        weight=weight,
        contribution=round(score * weight, 2),
    )


def _document_score(
    requirements: tuple[DocumentRequirement, ...],
    student_documents: tuple[StudentDocument, ...],
) -> tuple[float, list[str], list[str]]:
    required = [item for item in requirements if item.required]
    if not required:
        return 100.0, [], []

    by_type = {doc.doc_type: doc for doc in student_documents}
    missing: list[str] = []
    unverified: list[str] = []
    earned = 0.0

    for item in required:
        held = by_type.get(item.doc_type)
        if held is not None and held.verified:
            earned += 1.0
        elif held is not None and held.available:
            earned += 0.5
            unverified.append(item.doc_type)
        else:
            missing.append(item.doc_type)

    return 100.0 * earned / len(required), missing, unverified


def compute_readiness(data: ReadinessInput) -> ReadinessResult:
    """Compute a 0-100 readiness score with a breakdown and clear blockers."""
    document_score, missing_docs, unverified_docs = _document_score(
        data.required_documents, data.student_documents
    )

    component_scores = {
        "profile_completion": _clamp(data.profile_completion),
        "documents": document_score,
        "deadline_awareness": 100.0 if data.deadline_acknowledged else 0.0,
        "information_complete": 100.0 if data.information_complete else 0.0,
        "application_prepared": 100.0 if data.application_prepared else 0.0,
    }

    components = tuple(
        _component(name, component_scores[name]) for name in WEIGHTS
    )

    blockers: list[str] = []
    if data.profile_completion < 100:
        blockers.append(f"Profile is {data.profile_completion}% complete")
    for doc_type in missing_docs:
        blockers.append(f"Required document missing: {doc_type}")
    for doc_type in unverified_docs:
        blockers.append(f"Document not verified: {doc_type}")
    if not data.deadline_acknowledged:
        blockers.append("Deadline has not been acknowledged")
    if not data.information_complete:
        blockers.append("Some eligibility information is still missing")
    if not data.application_prepared:
        blockers.append("Application has not been prepared")

    score = round(sum(component.contribution for component in components))
    return ReadinessResult(
        score=score,
        components=components,
        blockers=tuple(blockers),
    )
