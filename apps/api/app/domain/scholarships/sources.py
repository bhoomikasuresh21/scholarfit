"""Official-source rules for scholarship records.

A scholarship record must point at a source a human can check. Government and
academic domains are accepted by default; deployments can add other trusted
domains through ``EXTRA_OFFICIAL_DOMAINS``.
"""

from urllib.parse import urlsplit

OFFICIAL_SOURCE_DOMAINS = (
    "gov.in",
    "nic.in",
    "ac.in",
    "edu.in",
    "aicte-india.org",
)


def official_source_error(url: str, extra_domains: tuple[str, ...] = ()) -> str | None:
    """Return a human-readable problem, or None when the URL is acceptable."""
    parsed = urlsplit(url)
    if parsed.scheme not in {"http", "https"}:
        return "official_url must use http:// or https://"
    host = (parsed.hostname or "").lower().rstrip(".")
    if not host:
        return "official_url must include a domain name"

    domains = tuple(
        dict.fromkeys(
            [
                *OFFICIAL_SOURCE_DOMAINS,
                *(domain.strip().lower().rstrip(".") for domain in extra_domains),
            ]
        )
    )
    if any(host == domain or host.endswith(f".{domain}") for domain in domains):
        return None
    return (
        "official_url must be on an official government or academic domain "
        "(for example .gov.in or .nic.in)"
    )


def is_official_source(url: str, extra_domains: tuple[str, ...] = ()) -> bool:
    return official_source_error(url, extra_domains) is None


__all__ = ["OFFICIAL_SOURCE_DOMAINS", "is_official_source", "official_source_error"]
