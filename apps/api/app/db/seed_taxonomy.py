"""Idempotent seeding of the product-owned classification taxonomy.

Only category metadata is inserted here — never scholarship records. Every
value is a navigation label supplied by the product, not a claim about a real
scheme.
"""

from collections.abc import Sequence
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import ClassificationCategory


@dataclass(frozen=True)
class TaxonomyValue:
    dimension: str
    code: str
    label: str


TAXONOMY: tuple[TaxonomyValue, ...] = tuple(
    TaxonomyValue(dimension, code, label)
    for dimension, values in (
        (
            "education_level",
            (
                ("pre_matric", "Pre-Matric"),
                ("post_matric", "Post-Matric"),
                ("diploma", "Diploma"),
                ("iti_vocational", "ITI / Vocational"),
                ("undergraduate", "Undergraduate"),
                ("postgraduate", "Postgraduate"),
                ("phd_research", "PhD / Research"),
            ),
        ),
        (
            "scholarship_type",
            (
                ("merit_based", "Merit-Based"),
                ("means_based", "Means-Based"),
                ("merit_cum_means", "Merit-Cum-Means"),
                ("welfare_based", "Welfare-Based"),
                ("fee_reimbursement", "Fee Reimbursement"),
                ("incentive", "Incentive"),
                ("fellowship", "Fellowship"),
                ("financial_assistance", "Financial Assistance"),
            ),
        ),
        (
            "student_group",
            (
                ("sc", "SC"),
                ("st", "ST"),
                ("obc_backward_classes", "OBC / Backward Classes"),
                ("minority", "Minority"),
                ("ews", "EWS"),
                ("pwd", "PwD"),
                ("girl_students", "Girl Students"),
                ("orphan_students", "Orphan Students"),
                ("single_parent_family", "Single-Parent Family"),
                ("other_scheme_specific", "Other scheme-specific groups"),
            ),
        ),
        (
            "geographic_coverage",
            (
                ("karnataka_state", "Karnataka State"),
                ("other_state", "Other State"),
                ("all_india", "All India"),
                ("district_specific", "District-Specific"),
            ),
        ),
        (
            "provider",
            (
                ("karnataka_government", "Karnataka Government"),
                ("central_government", "Central Government"),
                ("aicte", "AICTE"),
                ("ugc", "UGC"),
                ("universities", "Universities"),
                ("private_organizations", "Private Organizations"),
                ("corporate", "Corporate"),
                ("foundations", "Foundations"),
            ),
        ),
        (
            "course_field",
            (
                ("engineering", "Engineering"),
                ("computer_science", "Computer Science"),
                ("medical", "Medical"),
                ("management", "Management"),
                ("arts", "Arts"),
                ("science", "Science"),
                ("commerce", "Commerce"),
                ("agriculture", "Agriculture"),
                ("law", "Law"),
                ("other", "Other"),
            ),
        ),
    )
    for code, label in values
)


async def seed_taxonomy(session: AsyncSession) -> int:
    """Insert missing taxonomy values; return how many rows were added.

    The caller owns the transaction and should call ``commit()``. Re-running
    this function is safe and inserts nothing on the second run.
    """

    added = 0
    grouped: dict[str, list[TaxonomyValue]] = {}
    for value in TAXONOMY:
        grouped.setdefault(value.dimension, []).append(value)

    for dimension, values in grouped.items():
        existing_rows = await session.scalars(
            select(ClassificationCategory).where(
                ClassificationCategory.dimension == dimension
            )
        )
        existing = {row.code for row in existing_rows}
        for order, value in enumerate(values):
            if value.code in existing:
                continue
            session.add(
                ClassificationCategory(
                    dimension=dimension,
                    code=value.code,
                    label=value.label,
                    sort_order=order,
                )
            )
            added += 1
    await session.flush()
    return added


__all__: Sequence[str] = ("TAXONOMY", "seed_taxonomy")
