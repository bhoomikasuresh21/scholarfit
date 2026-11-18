"""Deadline domain models: status, remaining time and a human label."""

from dataclasses import dataclass
from datetime import date
from enum import Enum


class DeadlineStatus(str, Enum):
    """How urgent a published application deadline is."""

    OPEN = "open"
    DUE_SOON = "due_soon"
    EXPIRED = "expired"
    UNKNOWN = "unknown"


@dataclass(frozen=True)
class DeadlineInfo:
    """Evaluated deadline for display. Never an official notice."""

    deadline: date | None
    status: DeadlineStatus
    days_remaining: int | None
    label: str
