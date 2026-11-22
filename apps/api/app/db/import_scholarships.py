"""Import sourced scholarship records from a JSON file.

Usage (from ``apps/api``, with the venv Python)::

    python -m app.db.import_scholarships --file ..\\..\\data\\scholarships\\records.json ^
        --admin-email admin@example.com --dry-run

Every row is validated, duplicates are skipped, and imported records stay
``unverified`` until an administrator checks the official source and verifies
them through ``POST /api/v1/admin/scholarships/{id}/verify``.
"""

import argparse
import asyncio
import json
from pathlib import Path

from sqlalchemy import select

from app.db.models import User
from app.db.session import SessionLocal
from app.services.scholarship_import import ImportReport, import_scholarships


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--file", type=Path, required=True, help="JSON array of records"
    )
    parser.add_argument(
        "--admin-email",
        required=True,
        help="Existing administrator who is accountable for this import",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate everything but write nothing",
    )
    return parser.parse_args()


def load_rows(path: Path) -> list[object]:
    try:
        rows = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as error:
        raise SystemExit(f"File not found: {path}") from error
    except json.JSONDecodeError as error:
        raise SystemExit(f"Invalid JSON in {path}: {error}") from error
    if not isinstance(rows, list):
        raise SystemExit("The import file must contain a JSON array of records.")
    return rows


def print_report(report: ImportReport) -> None:
    prefix = "Dry run: " if report.dry_run else ""
    print(
        f"{prefix}created={report.created} skipped={report.skipped} "
        f"failed={report.failed}"
    )
    for issue in report.issues:
        slug = f" ({issue.slug})" if issue.slug else ""
        print(f"  row {issue.row}{slug}: {issue.message}")


async def main_async() -> int:
    args = parse_args()
    rows = load_rows(args.file)

    async with SessionLocal() as session:
        email = args.admin_email.strip().lower()
        admin = await session.scalar(select(User).where(User.email == email))
        if admin is None or admin.role != "admin" or not admin.is_active:
            raise SystemExit(
                "No active administrator with that email. Run app.db.seed_users first."
            )

        report = await import_scholarships(
            session, rows, actor=admin, dry_run=args.dry_run
        )
        if not args.dry_run:
            await session.commit()
    print_report(report)
    return 1 if report.failed else 0


def main() -> None:
    raise SystemExit(asyncio.run(main_async()))


if __name__ == "__main__":
    main()
