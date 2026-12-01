"""Unified FastAPI + Uvicorn Sidecar Entry Point for NetPulse Desktop (Tauri v2).

Replaces the legacy duplicated Flask server so both Web and Desktop runtimes
share the exact same FastAPI routers, Pydantic validation, and WebSocket hub (/ws/monitor).
"""
from __future__ import annotations

import logging
import os

import uvicorn

from app.config import STORAGE_DIR, settings
from app.main import app

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("netpulse_sidecar")


def main() -> None:
    host = os.environ.get("NETPULSE_HOST", "127.0.0.1")
    port = int(os.environ.get("NETPULSE_PORT", "8000"))
    logger.info("Starting NetPulse FastAPI sidecar on %s:%s", host, port)
    logger.info("Storage directory: %s (Database: %s)", STORAGE_DIR, settings.database_url)
    uvicorn.run(
        app,
        host=host,
        port=port,
        log_level="info",
        ws="websockets",
    )


if __name__ == "__main__":
    main()
