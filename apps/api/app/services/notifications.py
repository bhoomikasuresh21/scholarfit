"""Derive private in-app reminders from stored applications and readiness gaps."""

from dataclasses import dataclass
from datetime import UTC, datetime, time
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Notification, Scholarship, StudentApplication, StudentProfile
from app.domain.deadlines import DeadlineStatus, evaluate_deadline
from app.services.readiness import documents_for_profile


@dataclass(frozen=True)
class ReminderCandidate:
    """A reminder that may be stored unless an identical one already exists."""

    kind: str
    reference: str
    title: str
    body: str
    link: str
    due_at: datetime | None = None


async def _candidates(
    db: AsyncSession, profile: StudentProfile
) -> list[ReminderCandidate]:
    candidates: list[ReminderCandidate] = []

    applications = list(
        await db.scalars(
            select(StudentApplication).where(
                StudentApplication.profile_id == profile.id
            )
        )
    )
    if applications:
        scholarship_ids = {item.scholarship_id for item in applications}
        scholarships = {
            row.id: row
            for row in await db.scalars(
                select(Scholarship).where(Scholarship.id.in_(scholarship_ids))
            )
        }
        for application in applications:
            scholarship = scholarships.get(application.scholarship_id)
            if scholarship is None or scholarship.application_deadline is None:
                continue
            info = evaluate_deadline(scholarship.application_deadline)
            if info.status == DeadlineStatus.DUE_SOON:
                kind = "deadline_soon"
            elif info.status == DeadlineStatus.EXPIRED:
                kind = "deadline_expired"
            else:
                continue
            due_at = datetime.combine(
                scholarship.application_deadline, time.min, tzinfo=UTC
            )
            candidates.append(
                ReminderCandidate(
                    kind=kind,
                    reference=str(scholarship.id),
                    title=f"Deadline reminder: {scholarship.title}",
                    body=(
                        f"{info.label}. Confirm the date on the official portal. "
                        "ScholarFit is not an official notice."
                    ),
                    link="/applications",
                    due_at=due_at,
                )
            )

    checklist = await documents_for_profile(db, profile)
    if checklist.missing:
        count = len(checklist.missing)
        noun = "document" if count == 1 else "documents"
        candidates.append(
            ReminderCandidate(
                kind="documents_missing",
                reference="documents",
                title="Prepare your scholarship documents",
                body=(
                    f"{count} required {noun} are still marked as missing. "
                    "A claim is not proof; check the official list before applying."
                ),
                link=f"/readiness?profile={profile.id}",
            )
        )

    return candidates


async def list_notifications(db: AsyncSession, profile_id: UUID) -> list[Notification]:
    """Return stored reminders for one profile, newest first."""
    return list(
        await db.scalars(
            select(Notification)
            .where(Notification.profile_id == profile_id)
            .order_by(Notification.created_at.desc(), Notification.id)
        )
    )


async def refresh_notifications(
    db: AsyncSession, profile: StudentProfile
) -> tuple[int, list[Notification]]:
    """Store any new reminders and return the count created plus the full list."""
    existing = {
        (row.kind, row.reference) for row in await list_notifications(db, profile.id)
    }
    created = 0
    for candidate in await _candidates(db, profile):
        if (candidate.kind, candidate.reference) in existing:
            continue
        db.add(
            Notification(
                profile_id=profile.id,
                kind=candidate.kind,
                reference=candidate.reference,
                title=candidate.title,
                body=candidate.body,
                link=candidate.link,
                due_at=candidate.due_at,
            )
        )
        existing.add((candidate.kind, candidate.reference))
        created += 1
    if created:
        await db.commit()
    return created, await list_notifications(db, profile.id)
