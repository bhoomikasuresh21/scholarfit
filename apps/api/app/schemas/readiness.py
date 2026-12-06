from uuid import UUID

from pydantic import BaseModel


class ReadinessRequest(BaseModel):
    """Inputs the student controls when asking for a readiness score."""

    # "me" resolves to the caller's own profile; a real UUID still works.
    profile_id: str
    deadline_acknowledged: bool = False
    application_prepared: bool = False


class ReadinessComponentRead(BaseModel):
    name: str
    score: float
    weight: float
    contribution: float


class ReadinessResponse(BaseModel):
    """Explainable ScholarFit readiness guidance, never an official score."""

    profile_id: UUID
    score: int
    components: list[ReadinessComponentRead]
    blockers: list[str]
    profile_completion: int
    information_complete: bool
    missing_documents: list[str]
    unverified_documents: list[str]
    disclaimer: str
