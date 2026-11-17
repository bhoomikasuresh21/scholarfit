"""Pure, deterministic eligibility evaluation.

No I/O, no database, no HTTP, no LLM. Given a set of structured rules and a
student profile, this module produces an explainable result. Every criterion
carries a human-readable reason so the UI can show *why* a match happened.
"""

from collections.abc import Iterable, Mapping
from typing import Any

from .models import (
    CriterionEvaluation,
    CriterionResult,
    EligibilityResult,
    EligibilityRule,
    EligibilityStatus,
    RuleOperator,
)

_PRESENCE_OPERATORS = (RuleOperator.EXISTS, RuleOperator.NOT_EXISTS)
_NUMERIC_OPERATORS = (
    RuleOperator.LESS_THAN,
    RuleOperator.LESS_THAN_OR_EQUAL,
    RuleOperator.GREATER_THAN,
    RuleOperator.GREATER_THAN_OR_EQUAL,
)


def _is_missing(value: Any) -> bool:
    if value is None:
        return True
    return isinstance(value, str) and not value.strip()


def _as_number(value: Any) -> float | None:
    if isinstance(value, bool):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _equal(a: Any, b: Any) -> bool:
    if isinstance(a, str) and isinstance(b, str):
        return a.strip().casefold() == b.strip().casefold()
    return a == b


def _reason(
    rule: EligibilityRule, student_value: Any, passed: bool, detail: str = ""
) -> str:
    verb = "matches" if passed else "does not match"
    text = (
        f"'{rule.field}': your value {student_value!r} {verb} the requirement "
        f"({rule.operator.value} {rule.value!r})"
    )
    return f"{text} - {detail}." if detail else f"{text}."


def _evaluate_presence(
    rule: EligibilityRule, student_value: Any
) -> tuple[CriterionResult, str]:
    present = not _is_missing(student_value)
    passed = present if rule.operator is RuleOperator.EXISTS else not present
    state = "present" if present else "absent"
    detail = f"the value is {state}"
    result = CriterionResult.MATCHED if passed else CriterionResult.NOT_MATCHED
    return result, _reason(rule, student_value, passed, detail)


def _evaluate_rule(
    rule: EligibilityRule, profile: Mapping[str, Any]
) -> tuple[CriterionResult, str]:
    student_value = profile.get(rule.field)

    if rule.operator in _PRESENCE_OPERATORS:
        return _evaluate_presence(rule, student_value)

    if _is_missing(student_value):
        return CriterionResult.MISSING_INFO, f"'{rule.field}' was not provided."

    expected = rule.value
    operator = rule.operator

    if operator is RuleOperator.EQUALS:
        passed = _equal(student_value, expected)
    elif operator is RuleOperator.NOT_EQUALS:
        passed = not _equal(student_value, expected)
    elif operator in (RuleOperator.IN, RuleOperator.NOT_IN):
        members = (
            expected
            if isinstance(expected, (list, tuple, set, frozenset))
            else [expected]
        )
        contained = any(_equal(student_value, member) for member in members)
        passed = contained if operator is RuleOperator.IN else not contained
    elif operator is RuleOperator.CONTAINS:
        if isinstance(student_value, str) and isinstance(expected, str):
            passed = expected.strip().casefold() in student_value.casefold()
        else:
            try:
                passed = expected in student_value
            except TypeError:
                passed = False
    elif operator in _NUMERIC_OPERATORS:
        actual_number = _as_number(student_value)
        required_number = _as_number(expected)
        if actual_number is None or required_number is None:
            return (
                CriterionResult.NOT_MATCHED,
                _reason(rule, student_value, False, "a non-numeric value was supplied"),
            )
        if operator is RuleOperator.LESS_THAN:
            passed = actual_number < required_number
        elif operator is RuleOperator.LESS_THAN_OR_EQUAL:
            passed = actual_number <= required_number
        elif operator is RuleOperator.GREATER_THAN:
            passed = actual_number > required_number
        else:
            passed = actual_number >= required_number
    else:
        return (
            CriterionResult.NOT_MATCHED,
            f"Unsupported operator '{operator}' for '{rule.field}'.",
        )

    result = CriterionResult.MATCHED if passed else CriterionResult.NOT_MATCHED
    return result, _reason(rule, student_value, passed)


def evaluate(
    rules: Iterable[EligibilityRule], profile: Mapping[str, Any]
) -> EligibilityResult:
    """Evaluate every rule against the profile and return an explainable result."""
    evaluations: list[CriterionEvaluation] = []

    for rule in rules:
        student_value = profile.get(rule.field)

        if rule.operator not in _PRESENCE_OPERATORS and _is_missing(student_value):
            if rule.required:
                result = CriterionResult.MISSING_INFO
                reason = f"'{rule.field}' was not provided."
            else:
                result = CriterionResult.NOT_APPLICABLE
                reason = f"'{rule.field}' was not provided; optional criterion skipped."
        else:
            result, reason = _evaluate_rule(rule, profile)

        evaluations.append(
            CriterionEvaluation(
                field=rule.field,
                student_value=student_value,
                required_value=rule.value,
                operator=rule.operator,
                required=rule.required,
                result=result,
                reason=reason,
            )
        )

    criteria = tuple(evaluations)
    required = [c for c in criteria if c.required]
    optional = [c for c in criteria if not c.required]

    if any(c.result is CriterionResult.NOT_MATCHED for c in required):
        status = EligibilityStatus.NOT_ELIGIBLE
    elif any(c.result is CriterionResult.MISSING_INFO for c in required):
        status = EligibilityStatus.MISSING_INFORMATION
    elif any(c.result is CriterionResult.NOT_MATCHED for c in optional):
        status = EligibilityStatus.POSSIBLY_ELIGIBLE
    else:
        status = EligibilityStatus.ELIGIBLE

    return EligibilityResult(status=status, criteria=criteria)
