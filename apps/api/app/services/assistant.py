"""Grounded answer generation with a deterministic fallback.

The language model is optional. It receives only verified scholarship records
and an explicit instruction that it must not decide eligibility. If Ollama is
unavailable, the service returns an extractive answer built from the same
verified records, so the user still gets cited, non-fabricated guidance.
"""

import json
from collections.abc import Callable
from urllib.error import URLError
from urllib.request import Request, urlopen

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.domain.assistant import SourceRecord, verified_sources
from app.domain.assistant.retrieval import rank_sources
from app.schemas.assistant import AssistantAnswer, Citation

Generator = Callable[[str, str], tuple[str, str]]

SYSTEM_PROMPT = (
    "You are the ScholarFit study assistant. Answer only from the verified "
    "scholarship records in the context. Never decide eligibility, never output "
    "an eligible/not eligible verdict, and never invent a scheme, rule, date or "
    "URL. If the context is empty, say that no verified records are available. "
    "Always point the student to the official source for the final decision."
)

ASSISTANT_DISCLAIMER = (
    "ScholarFit AI guidance is not an official decision. It explains published "
    "rules from verified records only; confirm everything on the official portal."
)


def build_context(sources: tuple[SourceRecord, ...]) -> str:
    """Render verified records as a compact, citation-ready context block."""

    lines = [
        "Verified scholarship records (these are the ONLY facts you may use):",
    ]
    for index, source in enumerate(sources, start=1):
        lines.append(
            f"[{index}] {source.title} | Source: {source.source_name} | "
            f"Official URL: {source.official_url}"
        )
        if source.description:
            lines.append(f"    Description: {source.description}")
        if source.rules:
            for rule in source.rules:
                value = rule.value_json if rule.value_json is not None else ""
                origin = f" | Published source: {rule.source}" if rule.source else ""
                lines.append(f"    Rule: {rule.field} {rule.operator} {value}{origin}")
        else:
            lines.append("    No published rules are recorded for this scheme.")
    lines.append(
        "Remember: explain rules only. Do not decide eligibility or add facts."
    )
    return "\n".join(lines)


def generate_with_ollama(question: str, context: str) -> tuple[str, str]:
    """Ask a locally running Ollama model for a grounded answer."""

    url = f"{settings.ollama_base_url.rstrip('/')}/api/chat"
    payload = {
        "model": settings.ollama_model,
        "stream": False,
        "system": SYSTEM_PROMPT,
        "prompt": f"Student question: {question}\n\n{context}",
    }
    request = Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urlopen(request, timeout=settings.ollama_timeout_seconds) as response:
        body = json.loads(response.read().decode("utf-8"))
    text = str(body.get("message", {}).get("content", "")).strip()
    if not text:
        raise RuntimeError("Ollama returned an empty answer")
    return text, settings.ollama_model


def extractive_answer(question: str, sources: tuple[SourceRecord, ...]) -> str:
    """Build a deterministic answer when no language model is available."""

    if not sources:
        return (
            "I could not find any verified scholarship records yet. Once an "
            "administrator verifies sourced records, I can explain their published "
            "rules with links to the official portals."
        )

    lines = [
        (
            "I can only describe rules published in verified records. "
            "I cannot decide your eligibility."
        )
    ]
    for source in sources[:3]:
        lines.append(f"- {source.title}:")
        if source.rules:
            for rule in source.rules[:3]:
                value = rule.value_json if rule.value_json is not None else ""
                lines.append(f"    {rule.field} {rule.operator} {value}".strip())
        else:
            lines.append("    No published rules are recorded for this scheme.")
        lines.append(f"    Official source: {source.official_url}")
    lines.append("Check the official portal for the current rules and deadlines.")
    return "\n".join(lines)


async def answer_question(
    db: AsyncSession, question: str, *, generator: Generator | None = None
) -> AssistantAnswer:
    """Retrieve verified context, then generate or fall back safely."""

    sources = rank_sources(
        await verified_sources(db), question, settings.assistant_context_limit
    )
    citations = [
        Citation(
            scholarship_id=source.id,
            slug=source.slug,
            title=source.title,
            official_url=source.official_url,
            source_name=source.source_name,
        )
        for source in sources
    ]

    if not sources:
        return AssistantAnswer(
            answer=extractive_answer(question, sources),
            citations=[],
            model="offline-no-context",
            grounded=False,
            disclaimer=ASSISTANT_DISCLAIMER,
        )

    generate = generator if generator is not None else generate_with_ollama
    try:
        answer, model = generate(question, build_context(sources))
    except (OSError, URLError, ValueError, RuntimeError, TimeoutError):
        answer = extractive_answer(question, sources)
        model = "offline-extractive"

    return AssistantAnswer(
        answer=answer,
        citations=citations,
        model=model,
        grounded=True,
        disclaimer=ASSISTANT_DISCLAIMER,
    )
