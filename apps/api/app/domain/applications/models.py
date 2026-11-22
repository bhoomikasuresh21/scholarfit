"""Application journey states tracked by the student.

These states record what the student reports. They never change an
eligibility result and are not an official application status.
"""

from enum import Enum


class ApplicationStatus(str, Enum):
    INTERESTED = "interested"
    PREPARING = "preparing"
    APPLIED = "applied"
    UNDER_REVIEW = "under_review"
    APPROVED = "approved"
    REJECTED = "rejected"
    DISBURSED = "disbursed"
    WITHDRAWN = "withdrawn"


APPLICATION_STATUS_LABELS: dict[ApplicationStatus, str] = {
    ApplicationStatus.INTERESTED: "Interested",
    ApplicationStatus.PREPARING: "Preparing documents",
    ApplicationStatus.APPLIED: "Applied",
    ApplicationStatus.UNDER_REVIEW: "Under review",
    ApplicationStatus.APPROVED: "Approved",
    ApplicationStatus.REJECTED: "Rejected",
    ApplicationStatus.DISBURSED: "Amount disbursed",
    ApplicationStatus.WITHDRAWN: "Withdrawn",
}


def status_label(status: ApplicationStatus) -> str:
    """Human label for an application state."""
    return APPLICATION_STATUS_LABELS[status]
