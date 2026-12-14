"""Run the FastAPI service using its configured host and port."""

import os
from pathlib import Path

import uvicorn
from dotenv import dotenv_values, load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parents[1]
SERVICE_DIR = Path(__file__).resolve().parent

service_settings = dotenv_values(SERVICE_DIR / ".env")
process_host = os.getenv("FASTAPI_HOST")
process_port = os.getenv("FASTAPI_PORT")
load_dotenv(SERVICE_DIR / ".env")
load_dotenv(PROJECT_ROOT / ".env")


if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        app_dir=str(SERVICE_DIR),
        # The service's local config or shell may opt into a wider bind. Ignore
        # legacy root .env host settings and default this internal API to loopback.
        host=process_host or service_settings.get("FASTAPI_HOST") or "127.0.0.1",
        port=int(process_port or service_settings.get("FASTAPI_PORT") or "8000"),
    )
