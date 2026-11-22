"""Create the first administrator account for a local or hosted environment.

Usage (from apps/api, with the venv Python):

    set ADMIN_EMAIL=you@example.com
    set ADMIN_PASSWORD=choose-a-strong-password
    python -m app.db.seed_users

The password is never printed and never stored in source control.
"""

import asyncio
import os

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_password
from app.db.models import User
from app.db.session import SessionLocal


async def ensure_admin(
    session: AsyncSession,
    *,
    email: str,
    password: str,
    full_name: str = "ScholarFit Admin",
) -> tuple[User, bool]:
    """Create the admin once. An existing account is promoted, not overwritten."""
    normalised = email.strip().lower()
    user = await session.scalar(select(User).where(User.email == normalised))
    created = user is None
    if user is None:
        user = User(
            email=normalised,
            full_name=full_name,
            password_hash=hash_password(password),
            role="admin",
        )
        session.add(user)
    else:
        user.role = "admin"
        user.is_active = True
    await session.commit()
    await session.refresh(user)
    return user, created


async def main_async() -> None:
    email = os.environ.get("ADMIN_EMAIL", "").strip()
    password = os.environ.get("ADMIN_PASSWORD", "")
    full_name = os.environ.get("ADMIN_NAME", "ScholarFit Admin").strip()
    if not email or len(password) < 8:
        raise SystemExit(
            "Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 8 characters) first."
        )

    async with SessionLocal() as session:
        user, created = await ensure_admin(
            session, email=email, password=password, full_name=full_name
        )
    action = "created" if created else "promoted"
    print(f"Admin {action}: {user.email}")


if __name__ == "__main__":
    asyncio.run(main_async())
