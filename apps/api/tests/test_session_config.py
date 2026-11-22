"""Regression test for the hosted database connection settings."""

from app.db.session import asyncpg_connect_args


def test_asyncpg_connect_args_disable_prepared_statements() -> None:
    """Supabase/Supavisor transaction pooling rejects prepared statements."""
    assert asyncpg_connect_args() == {"statement_cache_size": 0}
