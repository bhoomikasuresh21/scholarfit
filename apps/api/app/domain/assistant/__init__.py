"""Grounded retrieval helpers for the AI assistant.

This package never calls a language model and never decides eligibility.
"""

from app.domain.assistant.retrieval import SourceRecord, SourceRule, verified_sources

__all__ = ["SourceRecord", "SourceRule", "verified_sources"]
