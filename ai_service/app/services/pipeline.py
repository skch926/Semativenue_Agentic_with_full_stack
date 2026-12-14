"""Thin adapter around the existing Python/LangGraph pipeline."""

from typing import Any


def to_builtin(value: Any) -> Any:
    """Recursively convert NumPy scalars/arrays into plain Python values.

    The existing pipeline returns NumPy types (for example the reranker's
    float32 fusion scores and metrics rounded from them). Pydantic cannot
    serialize those inside ``dict[str, Any]`` fields, so convert them here
    without changing any pipeline values.
    """
    if isinstance(value, dict):
        return {key: to_builtin(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [to_builtin(item) for item in value]
    if type(value).__module__ == "numpy" and hasattr(value, "tolist"):
        # .tolist() turns NumPy scalars into Python scalars and arrays into lists.
        return to_builtin(value.tolist())
    return value


def run_analysis(input_path: str, is_arxiv: bool) -> dict:
    """Run the current pipeline without changing its processing logic."""
    # Import lazily so health checks and API validation do not load ML models.
    from src.pipeline import run_pipeline

    return to_builtin(run_pipeline(input_path, is_arxiv=is_arxiv))
