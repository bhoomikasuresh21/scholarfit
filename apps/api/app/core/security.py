"""Password hashing helpers.

ScholarFit uses the standard-library scrypt construction so there is no extra
native dependency. Password hashes are one-way and salted per user. Session
tokens are random, and only their SHA-256 hash is stored in the database.
"""

import hashlib
import hmac
import secrets

SCRYPT_N = 2**14
SCRYPT_R = 8
SCRYPT_P = 1
SCRYPT_DKLEN = 32
SESSION_TTL_SECONDS = 60 * 60 * 24 * 7
SESSION_COOKIE_NAME = "scholarfit_session"


def hash_password(password: str) -> str:
    """Return a salted scrypt hash in a self-describing string format."""
    salt = secrets.token_bytes(16)
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=SCRYPT_N,
        r=SCRYPT_R,
        p=SCRYPT_P,
        dklen=SCRYPT_DKLEN,
    )
    return f"scrypt${SCRYPT_N}${SCRYPT_R}${SCRYPT_P}${salt.hex()}${derived.hex()}"


def verify_password(password: str, stored: str | None) -> bool:
    """Check a password against a stored hash without leaking timing.

    A None hash (a Google/OAuth account, which has no password) never
    matches, instead of raising.
    """
    if stored is None:
        return False
    try:
        algorithm, n, r, p, salt_hex, expected_hex = stored.split("$")
        if algorithm != "scrypt":
            return False
        derived = hashlib.scrypt(
            password.encode("utf-8"),
            salt=bytes.fromhex(salt_hex),
            n=int(n),
            r=int(r),
            p=int(p),
            dklen=len(bytes.fromhex(expected_hex)),
        )
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(derived.hex(), expected_hex)


def generate_session_token() -> str:
    """Create an opaque bearer/cookie token. Only its hash is persisted."""
    return secrets.token_urlsafe(32)


def hash_session_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()
