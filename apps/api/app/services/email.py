"""Small email adapter with a safe no-op default.

ScholarFit works without an email provider: reminders stay in the private
inbox. When a provider is configured, only the administrator can trigger a
delivery attempt and every attempt is logged. No API key is ever logged.
"""

import json
from dataclasses import dataclass
from typing import Literal
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from app.core.config import settings

RESEND_URL = "https://api.resend.com/emails"


@dataclass(frozen=True)
class EmailResult:
    """Outcome of one delivery attempt, safe to store and display."""

    status: Literal["sent", "failed", "skipped"]
    provider: str
    message_id: str | None = None
    error: str | None = None


def _error_text(raw: bytes) -> str:
    """Keep provider errors short and free of request headers."""
    try:
        payload = json.loads(raw.decode("utf-8", errors="replace"))
    except (ValueError, TypeError):
        payload = None
    if isinstance(payload, dict):
        message = payload.get("message") or payload.get("error")
        if isinstance(message, str):
            return message[:300]
    return raw.decode("utf-8", errors="replace")[:300] or "Provider returned an error"


def _send_with_resend(recipient: str, subject: str, body: str) -> EmailResult:
    if not settings.resend_api_key:
        return EmailResult(
            status="failed",
            provider="resend",
            error="RESEND_API_KEY is not configured",
        )
    request = Request(
        RESEND_URL,
        data=json.dumps(
            {
                "from": settings.email_from,
                "to": [recipient],
                "subject": subject,
                "text": body,
            }
        ).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {settings.resend_api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=15) as response:
            raw = response.read()
    except HTTPError as exc:
        return EmailResult(
            status="failed",
            provider="resend",
            error=_error_text(exc.read()),
        )
    except (URLError, TimeoutError, OSError) as exc:
        return EmailResult(status="failed", provider="resend", error=str(exc)[:300])
    try:
        payload = json.loads(raw.decode("utf-8", errors="replace"))
    except ValueError:
        payload = {}
    message_id = payload.get("id") if isinstance(payload, dict) else None
    return EmailResult(
        status="sent",
        provider="resend",
        message_id=str(message_id) if message_id else None,
    )


def send_email(recipient: str, subject: str, body: str) -> EmailResult:
    """Send one message, or skip/fail safely without raising."""
    provider = (settings.email_provider or "none").strip().lower()
    if provider in {"", "none", "off"}:
        return EmailResult(
            status="skipped",
            provider="none",
            error="Email provider is not configured; saved in the private inbox only",
        )
    if provider == "resend":
        return _send_with_resend(recipient, subject, body)
    return EmailResult(
        status="failed",
        provider=provider,
        error=f"Unsupported email provider: {provider}",
    )
