"""Pure, deterministic eligibility engine. No database, no HTTP, no LLM."""

from .engine import evaluate
from .models import (
    CriterionEvaluation,
    CriterionResult,
    EligibilityResult,
    EligibilityRule,
    EligibilityStatus,
    RuleOperator,
)

__all__ = [
    "evaluate",
    "CriterionEvaluation",
    "CriterionResult",
    "EligibilityResult",
    "EligibilityRule",
    "EligibilityStatus",
    "RuleOperator",
]
