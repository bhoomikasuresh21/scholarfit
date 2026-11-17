from app.domain.eligibility.engine import evaluate
from app.domain.eligibility.models import (
    CriterionResult,
    EligibilityRule,
    EligibilityStatus,
    RuleOperator,
)


def test_all_required_rules_match_returns_eligible_with_explanations() -> None:
    rules = [
        EligibilityRule(field="state", operator=RuleOperator.EQUALS, value="Karnataka"),
        EligibilityRule(field="course", operator=RuleOperator.EQUALS, value="BCA"),
        EligibilityRule(field="income", operator=RuleOperator.LESS_THAN, value=250000),
    ]
    profile = {"state": "Karnataka", "course": "BCA", "income": 200000}

    result = evaluate(rules, profile)

    assert result.status is EligibilityStatus.ELIGIBLE
    assert all(c.result is CriterionResult.MATCHED for c in result.criteria)
    assert result.matched == ("state", "course", "income")
    assert result.not_matched == ()
    assert result.missing == ()
    assert all(c.reason for c in result.criteria)


def test_required_rule_failure_returns_not_eligible() -> None:
    rules = [
        EligibilityRule(field="state", operator=RuleOperator.EQUALS, value="Karnataka"),
        EligibilityRule(field="income", operator=RuleOperator.LESS_THAN, value=250000),
    ]
    profile = {"state": "Kerala", "income": 200000}

    result = evaluate(rules, profile)

    assert result.status is EligibilityStatus.NOT_ELIGIBLE
    assert result.not_matched == ("state",)
    assert "state" not in result.matched


def test_missing_required_value_returns_missing_information() -> None:
    rules = [
        EligibilityRule(field="state", operator=RuleOperator.EQUALS, value="Karnataka"),
        EligibilityRule(field="income", operator=RuleOperator.LESS_THAN, value=250000),
    ]
    profile = {"state": "Karnataka"}

    result = evaluate(rules, profile)

    assert result.status is EligibilityStatus.MISSING_INFORMATION
    assert result.missing == ("income",)


def test_optional_rule_failure_returns_possibly_eligible() -> None:
    rules = [
        EligibilityRule(field="course", operator=RuleOperator.EQUALS, value="BCA"),
        EligibilityRule(
            field="category",
            operator=RuleOperator.EQUALS,
            value="OBC",
            required=False,
        ),
    ]
    profile = {"course": "BCA", "category": "General"}

    result = evaluate(rules, profile)

    assert result.status is EligibilityStatus.POSSIBLY_ELIGIBLE
    assert result.not_matched == ("category",)


def test_in_operator_matches_year_from_allowed_set() -> None:
    rules = [EligibilityRule(field="year", operator=RuleOperator.IN, value=[1, 2, 3])]

    result = evaluate(rules, {"year": 2})

    assert result.status is EligibilityStatus.ELIGIBLE


def test_contains_operator_is_case_insensitive() -> None:
    rules = [
        EligibilityRule(field="course", operator=RuleOperator.CONTAINS, value="bca")
    ]

    result = evaluate(rules, {"course": "Bachelor of Computer Applications (BCA)"})

    assert result.status is EligibilityStatus.ELIGIBLE


def test_exists_operator_treats_absence_as_failure_not_missing_info() -> None:
    rules = [
        EligibilityRule(
            field="domicile_certificate", operator=RuleOperator.EXISTS, value=None
        )
    ]

    result = evaluate(rules, {})

    assert result.status is EligibilityStatus.NOT_ELIGIBLE
    assert result.criteria[0].result is CriterionResult.NOT_MATCHED
