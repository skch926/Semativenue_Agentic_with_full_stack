"""Public request and response shapes for the AI service."""

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict


class AnalysisResponse(BaseModel):
    """Stable JSON response built from the existing pipeline output."""

    model_config = ConfigDict(extra="forbid")

    input_type: Literal["pdf", "arxiv"]
    paper_title: str
    ranked_conferences: list[str]
    scores: list[float]
    explanation: str
    metrics: dict[str, Any]


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: str


class ErrorDetail(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    error: ErrorDetail
