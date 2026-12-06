"""Standalone unit check for short student IDs and the assistant's
conversational layer. Pure Python — no live Postgres, no network.

Run from apps/api:  python tests/test_short_id_unit.py
Exit code 0 means every check passed.

Covers:
  1. short-ID derivation format ("SF" + first 8 hex chars, uppercase)
  2. case-insensitive short-ID resolution, including a bare 8-hex string
  3. invalid / ambiguous short IDs resolve to None (the resolver turns
     that into a clean 404, never a 500 or a UUID validation error)
  4. resolve_profile itself, against a fake async session: valid short ID
     resolves, invalid short ID raises HTTP 404, full UUID still works
  5. the short_id field on the profile response schemas
  6. the assistant's greeting / how-to / troubleshooting answers and its
     honest image acknowledgement (no vision model is configured)
"""

import asyncio
import sys
from datetime import date, datetime
from pathlib import Path
from types import SimpleNamespace
from uuid import UUID

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi import HTTPException

from app.core.short_id import (
    match_short_id,
    parse_short_id,
    short_id_for_profile,
)
from app.schemas.assistant import AssistantQuestion
from app.schemas.student import StudentProfileRead
from app.services.assistant import (
    conversational_answer,
    image_acknowledgement,
)

PASSED = 0


def check(name: str, condition: bool) -> None:
    global PASSED
    assert condition, f"FAILED: {name}"
    PASSED += 1
    print(f"  ok - {name}")


# --- Fake async session / user / profile for resolve_profile -------------
class FakeScalars:
    def __init__(self, rows: list) -> None:
        self._rows = rows

    def __iter__(self):
        return iter(self._rows)


class FakeSession:
    """Only implements what resolve_profile / get_profile_for_user use."""

    def __init__(self, profiles: list) -> None:
        self._by_id = {profile.id: profile for profile in profiles}
        self.scalar_rows: list = []

    async def scalars(self, _statement):
        return FakeScalars(self.scalar_rows)

    async def get(self, _model, profile_id):
        return self._by_id.get(profile_id)


def fake_profile(profile_id: UUID, user_id: UUID):
    return SimpleNamespace(id=profile_id, user_id=user_id)


async def run_async_checks() -> None:
    from app.core.auth import resolve_profile

    owner_id = UUID("11111111-2222-3333-4444-555555555555")
    other_id = UUID("66666666-7777-8888-9999-000000000000")
    profile_uuid = UUID("3f9a2b1c-aaaa-bbbb-cccc-dddddddddddd")
    profile = fake_profile(profile_uuid, owner_id)
    other = fake_profile(UUID("3f9a2b1c-1111-2222-3333-444444444444"), other_id)
    user = SimpleNamespace(id=owner_id, role="student")
    db = FakeSession([profile, other])

    # Valid short ID resolves to the caller's own profile.
    db.scalar_rows = [profile]
    resolved = await resolve_profile(db, user, "SF3F9A2B1C")
    check("resolve_profile accepts short ID", resolved is profile)
    db.scalar_rows = [profile]
    resolved = await resolve_profile(db, user, "sf3f9a2b1c")
    check("resolve_profile accepts lowercase short ID", resolved is profile)

    # Someone else's profile behind a short ID is a 404, not a leak.
    db.scalar_rows = [other]
    try:
        await resolve_profile(db, user, "SF3F9A2B1C")
    except HTTPException as exc:
        check("short ID of another user's profile -> 404", exc.status_code == 404)
    else:
        raise AssertionError("FAILED: other user's short ID did not 404")

    # Ambiguous prefix (two profiles share it) is a 404, never a guess.
    db.scalar_rows = [profile, other]
    try:
        await resolve_profile(db, user, "SF3F9A2B1C")
    except HTTPException as exc:
        check("ambiguous short-ID prefix -> 404", exc.status_code == 404)
    else:
        raise AssertionError("FAILED: ambiguous prefix did not 404")

    # Invalid short ID: clean 404, not a 500 and not a UUID validation error.
    for bad in ("SFZZZZZZZZ", "SF123", "hello", "SF3F9A2B1", "SF3F9A2B1CC"):
        db.scalar_rows = []
        try:
            await resolve_profile(db, user, bad)
        except HTTPException as exc:
            check(f"invalid short ID {bad!r} -> 404", exc.status_code == 404)
        else:
            raise AssertionError(f"FAILED: {bad!r} did not 404")

    # Full UUID still works, and "me" is untouched (via get_my_profile path
    # is covered by the existing test suite; here just confirm no regression
    # in the UUID branch).
    resolved = await resolve_profile(db, user, str(profile_uuid))
    check("resolve_profile still accepts a full UUID", resolved is profile)


def main() -> None:
    print("short-id derivation")
    uuid_a = UUID("3f9a2b1c-aaaa-bbbb-cccc-dddddddddddd")
    check(
        "format is SF + first 8 hex, uppercase",
        short_id_for_profile(uuid_a) == "SF3F9A2B1C",
    )
    check(
        "derivation is deterministic",
        short_id_for_profile(uuid_a) == short_id_for_profile(UUID(str(uuid_a))),
    )
    check(
        "different UUIDs give different short IDs",
        short_id_for_profile(uuid_a)
        != short_id_for_profile(UUID("9e8d7c6b-aaaa-bbbb-cccc-dddddddddddd")),
    )

    print("short-id parsing (case-insensitive)")
    check("uppercase parses", parse_short_id("SF3F9A2B1C") == "3f9a2b1c")
    check("lowercase parses", parse_short_id("sf3f9a2b1c") == "3f9a2b1c")
    check("mixed case parses", parse_short_id("Sf3F9a2B1c") == "3f9a2b1c")
    check("bare 8 hex parses", parse_short_id("3f9a2b1c") == "3f9a2b1c")
    check("full UUID is not a short ID", parse_short_id(str(uuid_a)) is None)
    check("non-hex is not a short ID", parse_short_id("SFZZZZZZZZ") is None)
    check("too short is not a short ID", parse_short_id("SF123") is None)
    check("too long is not a short ID", parse_short_id("SF3F9A2B1CC") is None)
    check("random text is not a short ID", parse_short_id("hello") is None)

    print("pure prefix matching")
    uuid_b = UUID("3f9a2b1c-1111-2222-3333-444444444444")
    uuid_c = UUID("9e8d7c6b-aaaa-bbbb-cccc-dddddddddddd")
    check(
        "unique prefix matches",
        match_short_id([uuid_a, uuid_c], "SF3F9A2B1C") == uuid_a,
    )
    check("lowercase matches", match_short_id([uuid_a, uuid_c], "sf3f9a2b1c") == uuid_a)
    check("no match -> None", match_short_id([uuid_a, uuid_c], "SF00000000") is None)
    check(
        "ambiguous prefix -> None",
        match_short_id([uuid_a, uuid_b], "SF3F9A2B1C") is None,
    )
    check(
        "invalid input -> None, never raises",
        match_short_id([uuid_a], "not-an-id") is None,
    )

    print("resolve_profile with a fake session")
    asyncio.run(run_async_checks())

    print("profile response schemas carry short_id")
    orm_profile = SimpleNamespace(
        id=uuid_a,
        full_name="Test Student",
        email="test@example.com",
        date_of_birth=date(2005, 1, 1),
        state="Karnataka",
        district=None,
        category=None,
        gender=None,
        annual_family_income=None,
        education_level=None,
        graduation_year=None,
        created_at=datetime(2026, 12, 6, 12, 0, 0),
    )
    read = StudentProfileRead.model_validate(orm_profile)
    check("StudentProfileRead.short_id derived", read.short_id == "SF3F9A2B1C")
    check(
        "short_id appears in dumped output",
        read.model_dump(mode="json")["short_id"] == "SF3F9A2B1C",
    )
    from app.schemas.admin import AdminProfileSummary

    summary = AdminProfileSummary.model_validate(orm_profile)
    check("AdminProfileSummary.short_id derived", summary.short_id == "SF3F9A2B1C")

    print("assistant request stays backward compatible")
    plain = AssistantQuestion(question="What scholarships match my profile?")
    check(
        "plain {question} still works",
        plain.image_data is None and plain.image_name is None,
    )
    with_image = AssistantQuestion(
        question="The page shows an error, see screenshot",
        image_data="aGVsbG8=",
        image_name="error.png",
    )
    check("image fields accepted", with_image.image_name == "error.png")

    print("assistant conversational answers")
    check(
        "greeting answered",
        conversational_answer("hi") is not None
        and "Hello" in conversational_answer("hi"),
    )
    check("hello answered", conversational_answer("Hello, good morning") is not None)
    check(
        "about ScholarFit answered",
        "ScholarFit helps students"
        in (conversational_answer("What is ScholarFit?") or ""),
    )
    check(
        "sign-up answered",
        "To sign up" in (conversational_answer("How do I sign up?") or ""),
    )
    check(
        "how-to-use answered",
        "Here's how to use ScholarFit"
        in (conversational_answer("How do I use ScholarFit?") or ""),
    )
    check(
        "eligibility-how answered without a verdict",
        (ans := conversational_answer("How does eligibility work?")) is not None
        and "never makes the official" in ans,
    )
    check(
        "login troubleshooting is step-by-step",
        (ans := conversational_answer("I can't log in")) is not None
        and "step by step" in ans,
    )
    check(
        "profile-save troubleshooting offered",
        conversational_answer("My profile is not saving") is not None,
    )
    check(
        "eligibility-looks-wrong troubleshooting offered",
        conversational_answer("My eligibility looks wrong") is not None,
    )
    check(
        "scholarship-specific question falls through to RAG",
        conversational_answer("What is the income limit for the SSP scholarship?")
        is None,
    )
    ack = image_acknowledgement("error.png", "aGVsbG8=" * 100)
    check(
        "image ack is honest about not seeing the image",
        "can't actually view images" in ack and "error.png" in ack,
    )

    print(f"\nAll {PASSED} checks passed.")


if __name__ == "__main__":
    main()
