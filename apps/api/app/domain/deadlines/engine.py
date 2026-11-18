"""Pure deadline evaluation. The caller supplies today so tests stay stable."""

from datetime import date

from app.domain.deadlines.models import DeadlineInfo, DeadlineStatus

DUE_SOON_DAYS = 14


def _plural(days: int, singular: str, plural: str) -> str:
    return singular if days == 1 else plural


def evaluate_deadline(deadline: date | None, today: date | None = None) -> DeadlineInfo:
    """Describe a deadline without inventing urgency it does not have."""
    if deadline is None:
        return DeadlineInfo(
            deadline=None,
            status=DeadlineStatus.UNKNOWN,
            days_remaining=None,
            label="No application deadline recorded",
        )

    reference = today or date.today()
    days = (deadline - reference).days

    if days < 0:
        elapsed = abs(days)
        return DeadlineInfo(
            deadline=deadline,
            status=DeadlineStatus.EXPIRED,
            days_remaining=days,
            label=f"Closed {elapsed} {_plural(elapsed, 'day', 'days')} ago",
        )

    if days == 0:
        label = "Closes today"
    elif days == 1:
        label = "Closes tomorrow"
    elif days <= DUE_SOON_DAYS:
        label = f"Closes in {days} days"
    else:
        label = f"{days} days left"

    status = DeadlineStatus.DUE_SOON if days <= DUE_SOON_DAYS else DeadlineStatus.OPEN
    return DeadlineInfo(
        deadline=deadline,
        status=status,
        days_remaining=days,
        label=label,
    )


__all__ = ["DUE_SOON_DAYS", "DeadlineInfo", "DeadlineStatus", "evaluate_deadline"]
