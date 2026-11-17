"""Data models for the deterministic eligibility rule engine."""

from dataclasses import dataclass
from enum import Enum
from typing import Any


class RuleOperator(str, Enum):
    """Supported comparisons between a student value and a rule value."""

    EQUALS = "equals"
    NOT_EQUALS = "not_equals"
    IN = "in"
    NOT_IN = "not_in"
    CONTAINS = "contains"
    LESS_THAN = "less_than"
    LESS_THAN_OR_EQUAL = "less_than_or_equal"
    GREATER_THAN = "greater_than"
    GREATER_THAN_OR_EQUAL = "greater_than_or_equal"
    EXISTS = "exists"
    NOT_EXISTS = "not_exists"


class CriterionResult(str, Enum):
    """Outcome of a single criterion."""

    MATCHED = "matched"
    NOT_MATCHED = "not_matched"
    MISSING_INFO = "missing_info"
    NOT_APPLICABLE = "not_applicable"


class EligibilityStatus(str, Enum):
    """Overall, explainable eligibility outcome."""

    ELIGIBLE = "eligible"
    POSSIBLY_ELIGIBLE = "possibly_eligible"
    NOT_ELIGIBLE = "not_eligible"
    MISSING_INFORMATION = "missing_information"


@dataclass(frozen=True)
class EligibilityRule:
    """One structured requirement, as stored against a scholarship."""

    field: str
    operator: RuleOperator
    value: Any = None
    required: bool = True
    source: str | None = None


@dataclass(frozen=True)
class CriterionEvaluation:
    """A single evaluated criterion, including its explanation."""

    field: str
    student_value: Any
    required_value: Any
    operator: RuleOperator
    required: bool
    result: CriterionResult
    reason: str


@dataclass(frozen=True)
class EligibilityResult:
    """Overall result plus every criterion, for full explainability."""

    status: EligibilityStatus
    criteria: tuple[CriterionEvaluation, ...]

    @property
    def matched(self) -> tuple[str, ...]:
        return tuple(
            c.field for c in self.criteria if c.result is CriterionResult.MATCHED
        )

    @property
    def not_matched(self) -> tuple[str, ...]:
        return tuple(
            c.field for c in self.criteria if c.result is CriterionResult.NOT_MATCHED
        )

    @property
    def missing(self) -> tuple[str, ...]:
        return tuple(
            c.field for c in self.criteria if c.result is CriterionResult.MISSING_INFO
        )
