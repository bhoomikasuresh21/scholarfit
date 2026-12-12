"""Grounded answer generation with a deterministic fallback.

The language model is optional. It receives only verified scholarship records
and an explicit instruction that it must not decide eligibility. If Ollama is
unavailable, the service returns an extractive answer built from the same
verified records, so the user still gets cited, non-fabricated guidance.

No hosted LLM API key is configured anywhere in this repo (see
app/core/config.py — only a local Ollama URL/model). Greetings, questions
about ScholarFit itself and troubleshooting are therefore answered by a
rule-based conversational layer in this module, and attached screenshots
are acknowledged but cannot be viewed. A real general-purpose model (and
true screenshot analysis) needs the owner to add one hosted-LLM key; until
then nothing here calls any external AI API.
"""

import json
import re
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


# ---------------------------------------------------------------------------
# Conversational handling (no LLM key needed).
#
# The RAG path below answers scholarship-specific questions from verified
# records. These rule-based answers cover everything else a student is
# likely to ask the assistant: greetings, what ScholarFit is and how to use
# it, and troubleshooting. They never decide eligibility and never invent a
# scheme, date or URL. A real general-purpose model still needs an API key
# (see the module docstring note in answer_question); until then this is
# the conversational layer.
# ---------------------------------------------------------------------------

_GREETING_WORDS = {
    "hi",
    "hii",
    "hai",
    "hello",
    "hey",
    "namaste",
    "namaskara",
    "vanakkam",
}
_GREETING_PHRASES = {"good morning", "good afternoon", "good evening"}

_GREETING_ANSWER = (
    "Hello! I'm the ScholarFit assistant. I can help you:\n"
    "- Explain a scholarship's published rules and what documents it needs.\n"
    "- Check which schemes match your saved profile.\n"
    "- Walk you through signing up, saving your profile, or fixing a problem on the site.\n"
    'What would you like to know? For example, try "What scholarships match my profile?" '
    'or "How do I sign up?"'
)

_ABOUT_ANSWER = (
    "ScholarFit helps students find government scholarships and schemes they may be "
    "eligible for. You save your details once in your profile (education, income, "
    "category and so on), and ScholarFit matches them against the published rules of "
    "verified schemes, shows you the documents each one needs, and tracks deadlines "
    "and renewals. It never decides eligibility for you — the official portal always "
    "has the final say."
)

_HOW_TO_USE_ANSWER = (
    "Here's how to use ScholarFit:\n"
    "1. Sign up on the login page, then fill in your profile with your education, "
    "income, category and other details.\n"
    "2. Open Matches to see schemes that fit your profile, with the published rule "
    "behind each match.\n"
    "3. Open a scheme to see its documents checklist and Apply link, and use "
    "Readiness to check what is still missing.\n"
    "4. Watch Deadlines and Renewals so you don't miss a date.\n"
    "Ask me about any scheme by name and I'll explain its published rules."
)

_SIGNUP_ANSWER = (
    "To sign up:\n"
    "1. Open the login page and choose the sign-up option.\n"
    "2. Create your account with your email address.\n"
    "3. Fill in the profile form that follows — your education level, income, "
    "category and other details. These are what matching uses, so keep them accurate.\n"
    "4. Once your profile is saved, open Matches to see schemes that fit you.\n"
    "Your details stay private to your account; other students never see them."
)

_ELIGIBILITY_HOW_ANSWER = (
    "Eligibility on ScholarFit works like this: each scheme has published rules "
    "(for example, an income limit or an education level), taken from its official "
    "source and verified by an administrator. ScholarFit compares the details in "
    "your saved profile against those rules and shows you which schemes match, with "
    "the rule behind each match. It is a guide only — it never makes the official "
    "decision, so always confirm the current rules on the official portal before "
    "you apply."
)


def _is_greeting(text: str) -> bool:
    cleaned = re.sub(r"[^a-z ]", "", text.lower()).strip()
    if not cleaned:
        return False
    if cleaned in _GREETING_PHRASES:
        return True
    words = cleaned.split()
    return len(words) <= 5 and words[0] in _GREETING_WORDS


def _troubleshooting_steps(text: str) -> str | None:
    """Step-by-step guidance for common problems, or None if not a problem."""
    if any(
        word in text
        for word in (
            "log in",
            "login",
            "log-in",
            "sign in",
            "password",
            "can't log",
            "cannot log",
        )
    ):
        return (
            "Let's fix the login problem step by step:\n"
            "1. Check you are on the ScholarFit login page and using the same email "
            "address you signed up with.\n"
            "2. Re-type your password carefully — passwords are case-sensitive, so "
            "check Caps Lock is off.\n"
            "3. If the page says your email or password is wrong, try signing up again "
            "with the same email: if the account already exists you'll be told so.\n"
            "4. Try a hard refresh (Ctrl+Shift+R) or a different browser, in case a "
            "stale page is cached.\n"
            "5. If it still fails, note the exact message on the screen and share it "
            "with the ScholarFit team — the message tells us what went wrong."
        )
    if any(word in text for word in ("profile", "save")) and any(
        word in text
        for word in (
            "not saving",
            "won't save",
            "wont save",
            "cannot save",
            "can't save",
            "save",
            "error",
            "failed",
        )
    ):
        return (
            "If your profile won't save, work through this:\n"
            "1. Look for a red message next to a field — a required field is usually "
            "empty or in the wrong format (for example, marks must be a number from "
            "0 to 100).\n"
            "2. Check your email address is complete and your date of birth is filled in.\n"
            "3. Try saving again after a hard refresh (Ctrl+Shift+R).\n"
            "4. If the same error appears, copy the exact error message and the field "
            "you were filling in, and share both with the ScholarFit team."
        )
    if "eligib" in text and any(
        word in text
        for word in (
            "wrong",
            "incorrect",
            "not showing",
            "should be",
            "missing",
            "says i'm not",
            "says i am not",
            "says im not",
        )
    ):
        return (
            "If your eligibility result looks wrong, check this first:\n"
            "1. Open your profile and confirm the details matching uses are correct — "
            "especially education level, marks, annual family income and category. "
            "One wrong value changes the result.\n"
            "2. Save the profile again, then re-open Matches so it re-checks with the "
            "corrected details.\n"
            "3. Open the scheme and read the published rule shown next to it — the "
            "result follows that rule exactly.\n"
            "4. Remember ScholarFit only explains published rules; the official portal "
            "has the final say, and its rules may have changed since the record was "
            "verified.\n"
            "5. If the rule shown is out of date, tell the ScholarFit team which scheme "
            "and what the official portal says now."
        )
    if any(
        word in text
        for word in (
            "page not loading",
            "not loading",
            "blank page",
            "white screen",
            "error",
            "something went wrong",
            "500",
            "404",
            "crash",
            "broken",
            "not working",
        )
    ):
        return (
            "For a page that won't load or shows an error, try this in order:\n"
            "1. Hard-refresh the page (Ctrl+Shift+R) — a stale cached page is the most "
            "common cause.\n"
            "2. Try the same page in a different browser, or in a private/incognito window.\n"
            "3. Check your internet connection and try again after a minute.\n"
            "4. If it still fails, copy the exact error message (or take a screenshot) "
            "and share it with the ScholarFit team, along with which page you were on."
        )
    return None


def conversational_answer(question: str) -> str | None:
    """Rule-based answer for non-scholarship questions, or None to use RAG.

    Greetings, questions about ScholarFit itself, and troubleshooting are
    answered here without any model. Scholarship-specific questions return
    None so the verified-records path below handles them.
    """
    text = question.strip().lower()
    if _is_greeting(text):
        return _GREETING_ANSWER
    if any(
        phrase in text
        for phrase in (
            "sign up",
            "signup",
            "sign-up",
            "register",
            "create an account",
            "create account",
            "how do i join",
        )
    ):
        return _SIGNUP_ANSWER
    if any(
        phrase in text
        for phrase in (
            "what is scholarfit",
            "what is scholar fit",
            "about scholarfit",
            "what does scholarfit do",
            "how does scholarfit work",
        )
    ):
        return _ABOUT_ANSWER
    if any(
        phrase in text
        for phrase in (
            "how do i use",
            "how to use",
            "how do you use",
            "how to get started",
            "getting started",
            "how does this work",
        )
    ):
        return _HOW_TO_USE_ANSWER
    if "eligib" in text and any(
        phrase in text
        for phrase in (
            "how does eligibility work",
            "how is eligibility",
            "how do you decide",
            "how is it decided",
            "how does matching work",
            "how do matches work",
            "how do i check",
            "how to check",
            "check if i am eligible",
            "check my eligibility",
        )
    ):
        return _ELIGIBILITY_HOW_ANSWER
    return _troubleshooting_steps(text)


def image_acknowledgement(image_name: str | None, image_data: str) -> str:
    """Acknowledge an attached screenshot honestly.

    There is no vision model configured, so the assistant cannot actually
    see the image. The reply says so plainly instead of pretending, and
    gives troubleshooting from the question text.
    """
    approx_kb = max(1, len(image_data) * 3 // 4 // 1024)
    name = f" ({image_name})" if image_name else ""
    return (
        f"I received your screenshot{name} (about {approx_kb} KB), but I can't "
        "actually view images yet — ScholarFit has no vision model connected, so "
        "I can only work from what you typed. The steps below are based on your "
        "question; if they don't match what the screenshot shows, describe the "
        "error message in words and I'll narrow it down."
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
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": f"Student question: {question}\n\n{context}",
            },
        ],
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


_FIELD_LABELS = {
    "annual_family_income": "Annual family income",
    "pwd_status": "Person with disability (PwD) status",
    "education_level": "Education level",
    "caste_category": "Category",
    "state": "State",
    "gender": "Gender",
    "minority_status": "Minority status",
    "percentage": "Academic percentage",
    "cgpa": "CGPA",
}

_OPERATOR_LABELS = {
    "equals": "is",
    "not_equals": "is not",
    "less_than_or_equal": "is at most",
    "less_than": "is less than",
    "greater_than_or_equal": "is at least",
    "greater_than": "is more than",
    "in": "is one of",
    "not_in": "is not one of",
}


def _format_rule_value(value: object) -> str:
    if value is None:
        return ""
    if isinstance(value, bool):
        return "Yes" if value else "No"
    if isinstance(value, list):
        return ", ".join(str(v).replace("_", " ") for v in value)
    if isinstance(value, int):
        return f"{value:,}"
    return str(value).replace("_", " ")


def _format_rule_plain_english(rule: object) -> str:
    field_raw = getattr(rule, "field", "")
    op_raw = getattr(rule, "operator", "")
    val_raw = getattr(rule, "value_json", None)

    field = _FIELD_LABELS.get(field_raw, field_raw.replace("_", " ").capitalize())
    op = _OPERATOR_LABELS.get(op_raw, op_raw.replace("_", " "))
    val = _format_rule_value(val_raw)
    return f"{field} {op} {val}".strip()


def extractive_answer(question: str, sources: tuple[SourceRecord, ...]) -> str:
    """Build a deterministic answer when no language model is available."""

    if not sources:
        return (
            "I could not find any verified scholarship records yet. Once an "
            "administrator verifies sourced records, I can explain their published "
            "rules with links to the official portals."
        )

    lines = ["Here is what the verified records say. I cannot decide your eligibility."]
    for source in sources[:3]:
        lines.append(f"- {source.title}:")
        if source.rules:
            for rule in source.rules[:3]:
                lines.append(f"    • {_format_rule_plain_english(rule)}")
        else:
            lines.append("    No published rules are recorded for this scheme.")
        lines.append(f"    Official source: {source.official_url}")
    lines.append("Check the official portal for the current rules and deadlines.")
    return "\n".join(lines)


async def answer_question(
    db: AsyncSession,
    question: str,
    *,
    generator: Generator | None = None,
    image_data: str | None = None,
    image_name: str | None = None,
) -> AssistantAnswer:
    """Retrieve verified context, then generate or fall back safely.

    Greetings, questions about ScholarFit itself and troubleshooting are
    answered by the rule-based conversational layer (no model needed).
    Scholarship-specific questions go through the verified-records path
    below. An attached screenshot is acknowledged honestly — no vision
    model is configured, so the image itself cannot be seen — and the
    reply troubleshoots from the question text instead.
    """
    conversational = conversational_answer(question)

    if image_data:
        steps = _troubleshooting_steps(question.strip().lower())
        if steps is None:
            steps = (
                "Since the screenshot is about a problem, here are the first steps:\n"
                "1. Hard-refresh the page (Ctrl+Shift+R) and try again.\n"
                "2. Try the same page in a different browser or a private window.\n"
                "3. If the error stays, describe the exact error message in words — "
                "I can't see the screenshot yet, so the message text is what I need."
            )
        answer = f"{image_acknowledgement(image_name, image_data)}\n\n{steps}"
        return AssistantAnswer(
            answer=answer,
            citations=[],
            model="offline-with-image",
            grounded=False,
            disclaimer=ASSISTANT_DISCLAIMER,
        )

    if conversational is not None:
        return AssistantAnswer(
            answer=conversational,
            citations=[],
            model="offline-conversational",
            grounded=False,
            disclaimer=ASSISTANT_DISCLAIMER,
        )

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
