"""Command-line entry point for seeding the taxonomy into the dev database.

Run from ``apps/api`` with: ``python -m app.db.seed``.
"""

import asyncio

from sqlalchemy import func, select

from app.db.models import ClassificationCategory
from app.db.seed_taxonomy import seed_taxonomy
from app.db.session import SessionLocal


async def main_async() -> None:
    async with SessionLocal() as session:
        async with session.begin():
            added = await seed_taxonomy(session)
        total = await session.scalar(
            select(func.count()).select_from(ClassificationCategory)
        )
    print(f"Seeded {added} new categories; taxonomy now has {total} categories.")


def main() -> None:
    asyncio.run(main_async())


if __name__ == "__main__":
    main()
