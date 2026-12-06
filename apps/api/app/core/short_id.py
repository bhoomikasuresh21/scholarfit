"""Short student-facing profile IDs.

Profiles are stored by UUID, but a UUID is not something a student can be
expected to type. Every profile therefore also has a short ID derived
deterministically from its UUID — no migration, no stored column:

    short ID = "SF" + first 8 hex characters of the UUID, uppercase
    e.g. UUID 3f9a2b1c-... -> "SF3F9A2B1C"

The short ID is accepted case-insensitively wherever a profile reference is
accepted ("me", a full UUID, or a short ID). Resolution matches the UUID
prefix in the database; an ambiguous prefix (two profiles sharing the first
8 hex characters) is treated as not found rather than guessing.

Everything in this module is pure Python with no database access, so it can
be unit-checked without a live Postgres.
"""

import re
from collections.abc import Iterable
from uuid import UUID

SHORT_ID_PREFIX = "SF"
SHORT_ID_HEX_LENGTH = 8

_SHORT_ID_RE = re.compile(r"^SF([0-9a-f]{8})$", re.IGNORECASE)
_BARE_HEX_RE = re.compile(r"^([0-9a-f]{8})$", re.IGNORECASE)


def short_id_for_profile(profile_id: UUID) -> str:
    """Derive the short ID for a profile UUID. Deterministic, no storage."""
    return f"{SHORT_ID_PREFIX}{profile_id.hex[:SHORT_ID_HEX_LENGTH].upper()}"


def parse_short_id(raw: str) -> str | None:
    """Return the lowercase 8-hex prefix for a short ID, or None.

    Accepts "SF" + 8 hex characters case-insensitively, and also a bare
    8-hex string for students who type only the characters after "SF".
    Anything else (including a full UUID, which has dashes) returns None.
    """
    if not isinstance(raw, str):
        return None
    text = raw.strip()
    match = _SHORT_ID_RE.match(text) or _BARE_HEX_RE.match(text)
    return match.group(1).lower() if match else None


def match_short_id(candidates: Iterable[UUID], raw: str) -> UUID | None:
    """Pure prefix match used by the resolver and the unit check.

    Returns the single candidate whose hex starts with the short ID's
    8 characters, or None when there are zero matches or more than one
    (ambiguous prefix). Never raises for malformed input.
    """
    prefix = parse_short_id(raw)
    if prefix is None:
        return None
    matches = [
        candidate for candidate in candidates if candidate.hex.startswith(prefix)
    ]
    if len(matches) != 1:
        return None
    return matches[0]
