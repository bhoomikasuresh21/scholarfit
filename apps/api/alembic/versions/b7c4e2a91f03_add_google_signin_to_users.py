"""add Google sign-in fields to users

Adds OAuth support to the accounts table: ``password_hash`` becomes
nullable (Google accounts have no password), ``auth_provider`` records
how the account was created ("password" or "google"), and ``google_sub``
stores the linked Google subject identifier, unique per Google account.

Downgrade note: downgrading makes ``password_hash`` non-nullable again.
That only succeeds while no Google-only account (password_hash NULL)
exists; deleting such accounts first is the operator's call and is
deliberately not done automatically here.

Revision ID: b7c4e2a91f03
Revises: d30379e558fa
Create Date: 2026-12-07

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b7c4e2a91f03"
down_revision: str | Sequence[str] | None = "d30379e558fa"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "users",
        sa.Column(
            "auth_provider",
            sa.String(length=20),
            server_default="password",
            nullable=False,
        ),
    )
    op.add_column(
        "users",
        sa.Column("google_sub", sa.String(length=255), nullable=True),
    )
    op.create_unique_constraint("uq_users_google_sub", "users", ["google_sub"])
    op.alter_column(
        "users", "password_hash", existing_type=sa.String(255), nullable=True
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.alter_column(
        "users", "password_hash", existing_type=sa.String(255), nullable=False
    )
    op.drop_constraint("uq_users_google_sub", "users", type_="unique")
    op.drop_column("users", "google_sub")
    op.drop_column("users", "auth_provider")
