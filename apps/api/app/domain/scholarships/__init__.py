"""Official-source and import helpers for scholarship records."""

from .sources import (
    OFFICIAL_SOURCE_DOMAINS,
    is_official_source,
    official_source_error,
)

__all__ = ["OFFICIAL_SOURCE_DOMAINS", "is_official_source", "official_source_error"]
