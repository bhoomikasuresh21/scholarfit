"""Renewal states for scholarships a student has already been awarded."""

from enum import Enum


class RenewalStatus(str, Enum):
    """Student-reported planning state; never an official renewal outcome."""

    DUE = "due"
    IN_PROGRESS = "in_progress"
    SUBMITTED = "submitted"
    APPROVED = "approved"
    CLOSED = "closed"


RENEWAL_STATUS_LABELS: dict[RenewalStatus, str] = {
    RenewalStatus.DUE: "Due",
    RenewalStatus.IN_PROGRESS: "In progress",
    RenewalStatus.SUBMITTED: "Submitted",
    RenewalStatus.APPROVED: "Approved",
    RenewalStatus.CLOSED: "Closed",
}


def renewal_status_label(status: RenewalStatus) -> str:
    """Return a human-readable label for a renewal planning state."""
    return RENEWAL_STATUS_LABELS[status]
