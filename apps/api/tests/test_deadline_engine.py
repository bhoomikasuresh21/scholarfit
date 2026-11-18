"""Pure deadline evaluation: no I/O, no clock hidden inside the caller."""

from datetime import date

from app.domain.deadlines import DeadlineStatus, evaluate_deadline


def test_missing_deadline_is_unknown() -> None:
    info = evaluate_deadline(None, date(2026, 11, 19))

    assert info.status is DeadlineStatus.UNKNOWN
    assert info.days_remaining is None
    assert "No application deadline" in info.label


def test_deadline_today_is_due_soon_not_expired() -> None:
    info = evaluate_deadline(date(2026, 11, 19), date(2026, 11, 19))

    assert info.status is DeadlineStatus.DUE_SOON
    assert info.days_remaining == 0
    assert info.label == "Closes today"


def test_deadline_within_two_weeks_is_due_soon() -> None:
    info = evaluate_deadline(date(2026, 11, 26), date(2026, 11, 19))

    assert info.status is DeadlineStatus.DUE_SOON
    assert info.days_remaining == 7
    assert info.label == "Closes in 7 days"


def test_fourteen_day_boundary_still_due_soon() -> None:
    info = evaluate_deadline(date(2026, 12, 3), date(2026, 11, 19))

    assert info.status is DeadlineStatus.DUE_SOON
    assert info.days_remaining == 14


def test_fifteen_days_is_open() -> None:
    info = evaluate_deadline(date(2026, 12, 4), date(2026, 11, 19))

    assert info.status is DeadlineStatus.OPEN
    assert info.days_remaining == 15
    assert info.label == "15 days left"


def test_past_deadline_is_expired() -> None:
    info = evaluate_deadline(date(2026, 11, 16), date(2026, 11, 19))

    assert info.status is DeadlineStatus.EXPIRED
    assert info.days_remaining == -3
    assert info.label == "Closed 3 days ago"


def test_tomorrow_has_a_friendly_label() -> None:
    info = evaluate_deadline(date(2026, 11, 20), date(2026, 11, 19))

    assert info.days_remaining == 1
    assert info.label == "Closes tomorrow"
