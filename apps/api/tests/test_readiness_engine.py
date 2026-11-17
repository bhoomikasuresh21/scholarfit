from app.domain.readiness.engine import compute_readiness
from app.domain.readiness.models import (
    DocumentRequirement,
    ReadinessInput,
    StudentDocument,
)


def _fully_ready() -> ReadinessInput:
    return ReadinessInput(
        profile_completion=100,
        required_documents=(DocumentRequirement(doc_type="income_certificate"),),
        student_documents=(
            StudentDocument(
                doc_type="income_certificate", available=True, verified=True
            ),
        ),
        deadline_acknowledged=True,
        information_complete=True,
        application_prepared=True,
    )


def test_fully_ready_scores_100_with_no_blockers() -> None:
    result = compute_readiness(_fully_ready())

    assert result.score == 100
    assert result.blockers == ()


def test_missing_required_document_lowers_score_and_is_a_blocker() -> None:
    data = ReadinessInput(
        profile_completion=100,
        required_documents=(DocumentRequirement(doc_type="income_certificate"),),
        student_documents=(),
        deadline_acknowledged=True,
        information_complete=True,
        application_prepared=True,
    )

    result = compute_readiness(data)

    assert result.score < 100
    assert "Required document missing: income_certificate" in result.blockers


def test_available_but_unverified_document_counts_half_and_is_a_blocker() -> None:
    data = ReadinessInput(
        profile_completion=100,
        required_documents=(DocumentRequirement(doc_type="marks_card"),),
        student_documents=(
            StudentDocument(doc_type="marks_card", available=True, verified=False),
        ),
        deadline_acknowledged=True,
        information_complete=True,
        application_prepared=True,
    )

    result = compute_readiness(data)

    assert 0 < result.score < 100
    assert "Document not verified: marks_card" in result.blockers


def test_incomplete_profile_and_unacknowledged_deadline_are_blockers() -> None:
    data = ReadinessInput(
        profile_completion=65,
        required_documents=(),
        student_documents=(),
        deadline_acknowledged=False,
        information_complete=False,
        application_prepared=False,
    )

    result = compute_readiness(data)

    assert "Profile is 65% complete" in result.blockers
    assert "Deadline has not been acknowledged" in result.blockers
    assert "Some eligibility information is still missing" in result.blockers
    assert "Application has not been prepared" in result.blockers


def test_optional_document_missing_does_not_reduce_readiness() -> None:
    data = ReadinessInput(
        profile_completion=100,
        required_documents=(
            DocumentRequirement(doc_type="income_certificate"),
            DocumentRequirement(doc_type="disability_certificate", required=False),
        ),
        student_documents=(
            StudentDocument(
                doc_type="income_certificate", available=True, verified=True
            ),
        ),
        deadline_acknowledged=True,
        information_complete=True,
        application_prepared=True,
    )

    result = compute_readiness(data)

    assert result.score == 100
