"""Data models for application readiness scoring."""

from dataclasses import dataclass


@dataclass(frozen=True)
class DocumentRequirement:
    """A document a scholarship requires (or optionally prefers)."""

    doc_type: str
    required: bool = True


@dataclass(frozen=True)
class StudentDocument:
    """What the student currently has for a document type.

    `available` alone is a student's claim. `verified` means the claim was
    checked through a legitimate process. Readiness deliberately distinguishes
    the two so a claim is never silently treated as proof.
    """

    doc_type: str
    available: bool = False
    verified: bool = False


@dataclass(frozen=True)
class ReadinessInput:
    profile_completion: int
    required_documents: tuple[DocumentRequirement, ...]
    student_documents: tuple[StudentDocument, ...] = ()
    deadline_acknowledged: bool = False
    information_complete: bool = True
    application_prepared: bool = False


@dataclass(frozen=True)
class ReadinessComponent:
    name: str
    score: float
    weight: float
    contribution: float


@dataclass(frozen=True)
class ReadinessResult:
    score: int
    components: tuple[ReadinessComponent, ...]
    blockers: tuple[str, ...]
