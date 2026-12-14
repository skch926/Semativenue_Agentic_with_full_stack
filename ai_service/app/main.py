"""FastAPI entry point for paper analysis requests."""

import logging
import os
import re
import sys
import tempfile
from pathlib import Path
from typing import Annotated

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

# Prefer service-specific settings; retain the existing repository .env as a
# fallback so the current pipeline continues to work during migration.
PROJECT_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(PROJECT_ROOT / "ai_service" / ".env")
load_dotenv(PROJECT_ROOT / ".env")

# The existing pipeline lives in the repository-level `src` package and uses a
# relative CHROMA_DB_PATH. Anchor both to the repository root so the service
# works whether uvicorn is started from the root or from `ai_service/`.
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))
_chroma_db_path = Path(os.getenv("CHROMA_DB_PATH", "chroma_db"))
if not _chroma_db_path.is_absolute():
    os.environ["CHROMA_DB_PATH"] = str(PROJECT_ROOT / _chroma_db_path)

from .schemas import AnalysisResponse, ErrorResponse, HealthResponse  # noqa: E402
from .services.pipeline import run_analysis  # noqa: E402

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("semantivenue.ai_service")

MAX_UPLOAD_SIZE_BYTES = int(os.getenv("MAX_UPLOAD_SIZE_BYTES", 20 * 1024 * 1024))
ARXIV_ID_PATTERN = re.compile(
    r"^(?:\d{4}\.\d{4,5}|[A-Za-z][A-Za-z.-]*/\d{7})(?:v\d+)?$"
)

app = FastAPI(
    title="SemantiVenue AI Service",
    description="HTTP interface for the existing SemantiVenue paper analysis pipeline.",
    version="1.0.0",
)


def error_response(status_code: int, code: str, message: str) -> JSONResponse:
    payload = ErrorResponse(error={"code": code, "message": message})
    return JSONResponse(status_code=status_code, content=payload.model_dump())


@app.exception_handler(HTTPException)
async def handle_http_error(_request: Request, exc: HTTPException) -> JSONResponse:
    detail = exc.detail
    if isinstance(detail, dict):
        code = str(detail.get("code", "request_error"))
        message = str(detail.get("message", "The request could not be processed."))
    else:
        code, message = "request_error", str(detail)
    return error_response(exc.status_code, code, message)


@app.exception_handler(RequestValidationError)
async def handle_validation_error(
    _request: Request, _exc: RequestValidationError
) -> JSONResponse:
    return error_response(
        422,
        "validation_error",
        "Provide exactly one valid arXiv ID or PDF file.",
    )


@app.exception_handler(Exception)
async def handle_unexpected_error(
    _request: Request, exc: Exception
) -> JSONResponse:
    logger.exception("Unhandled AI service request error", exc_info=exc)
    return error_response(
        500,
        "internal_error",
        "The AI service could not complete the request. Check the service logs.",
    )


@app.get("/health", response_model=HealthResponse, tags=["service"])
async def health_check() -> HealthResponse:
    """Liveness check; it does not load models or claim external dependencies are ready."""
    return HealthResponse(status="ok", service="semantivenue-ai")


@app.post(
    "/analyze",
    response_model=AnalysisResponse,
    responses={
        400: {"model": ErrorResponse},
        413: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
        500: {"model": ErrorResponse},
        502: {"model": ErrorResponse},
    },
    tags=["analysis"],
)
async def analyze_paper(
    arxiv_id: Annotated[str | None, Form()] = None,
    file: Annotated[UploadFile | None, File()] = None,
) -> AnalysisResponse:
    """Analyze one arXiv paper or uploaded PDF using the existing pipeline."""
    normalized_arxiv_id = arxiv_id.strip() if arxiv_id else ""
    has_arxiv_id = bool(normalized_arxiv_id)

    if bool(file) == has_arxiv_id:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "invalid_input",
                "message": "Provide exactly one of 'arxiv_id' or 'file'.",
            },
        )

    if has_arxiv_id:
        if not ARXIV_ID_PATTERN.fullmatch(normalized_arxiv_id):
            raise HTTPException(
                status_code=422,
                detail={
                    "code": "invalid_arxiv_id",
                    "message": "The arXiv ID format is invalid.",
                },
            )
        logger.info("Starting arXiv analysis for %s", normalized_arxiv_id)
        try:
            result = await run_in_threadpool(run_analysis, normalized_arxiv_id, True)
        except Exception as exc:
            logger.exception("Pipeline failed for arXiv ID %s", normalized_arxiv_id)
            raise HTTPException(
                status_code=502,
                detail={
                    "code": "analysis_failed",
                    "message": "Paper analysis failed. Check Ollama, ChromaDB, arXiv connectivity, and service logs.",
                },
            ) from exc
        return AnalysisResponse(input_type="arxiv", **result)

    assert file is not None
    filename = Path(file.filename or "").name
    if Path(filename).suffix.lower() != ".pdf":
        raise HTTPException(
            status_code=422,
            detail={"code": "invalid_file_type", "message": "Upload a PDF file."},
        )
    if file.content_type not in (None, "", "application/pdf", "application/octet-stream"):
        raise HTTPException(
            status_code=422,
            detail={"code": "invalid_file_type", "message": "Upload a PDF file."},
        )

    temp_path: str | None = None
    total_bytes = 0
    first_chunk = True
    logger.info("Starting PDF analysis for uploaded file %s", filename)
    try:
        with tempfile.NamedTemporaryFile(prefix="semantivenue-", suffix=".pdf", delete=False) as temp_file:
            temp_path = temp_file.name
            while chunk := await file.read(1024 * 1024):
                total_bytes += len(chunk)
                if total_bytes > MAX_UPLOAD_SIZE_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail={"code": "file_too_large", "message": "The PDF exceeds the configured upload size limit."},
                    )
                if first_chunk:
                    first_chunk = False
                    if not chunk.startswith(b"%PDF-"):
                        raise HTTPException(
                            status_code=422,
                            detail={"code": "invalid_pdf", "message": "The uploaded file does not have a valid PDF signature."},
                        )
                temp_file.write(chunk)

        if total_bytes == 0:
            raise HTTPException(
                status_code=422,
                detail={"code": "empty_file", "message": "The uploaded PDF is empty."},
            )

        result = await run_in_threadpool(run_analysis, temp_path, False)
        return AnalysisResponse(input_type="pdf", **result)
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Pipeline failed for uploaded PDF %s", filename)
        raise HTTPException(
            status_code=502,
            detail={
                "code": "analysis_failed",
                "message": "Paper analysis failed. Check Ollama, ChromaDB, and service logs.",
            },
        ) from exc
    finally:
        await file.close()
        if temp_path:
            try:
                os.unlink(temp_path)
            except FileNotFoundError:
                pass
            except OSError:
                logger.exception("Could not remove temporary PDF file %s", temp_path)
