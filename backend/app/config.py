"""Application configuration settings for NetPulse."""
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from app.services.platform_utils import get_storage_dir

BASE_DIR = Path(__file__).resolve().parent.parent
STORAGE_DIR = get_storage_dir(dev_default=BASE_DIR)
CAPTURES_DIR = STORAGE_DIR / "captures"
REPORTS_DIR = STORAGE_DIR / "reports"

CAPTURES_DIR.mkdir(parents=True, exist_ok=True)
REPORTS_DIR.mkdir(parents=True, exist_ok=True)


class Settings(BaseSettings):
    """Centralized settings with sensible offline-first defaults."""

    app_name: str = "NetPulse — Network Monitoring & Performance Analysis System"
    app_version: str = "1.0.0"
    api_prefix: str = "/api/v1"

    # Restricted local/desktop CORS origins (override via CORS_ORIGINS env var if needed)
    cors_origins: list[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "tauri://localhost",
        "http://tauri.localhost",
        "https://tauri.localhost",
    ]

    # Database Configuration (Local SQLite WAL default + Optional Cloud PostgreSQL)
    database_url: str = f"sqlite:///{(STORAGE_DIR / 'netpulse.db').as_posix()}"
    cloud_database_url: str = ""
    active_db_mode: str = "SQLITE_LOCAL"  # "SQLITE_LOCAL" or "CLOUD_POSTGRESQL"

    # Network Discovery & Ping Defaults
    default_ping_count: int = 4
    default_ping_timeout_ms: int = 1500
    default_packet_size: int = 32
    port_scan_concurrency: int = 100
    port_scan_timeout_s: float = 0.75

    # Real-Time Monitoring Interval
    telemetry_interval_s: float = 2.0
    realtime_monitoring_enabled: bool = True

    # Optional SMTP Settings for Bonus Feature 4 (Email Notification)
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    smtp_sender: str = ""
    smtp_default_recipient: str = ""
    smtp_use_tls: bool = True

    # ISP / Network Admin Control & Authentication Defaults
    default_admin_username: str = "admin"
    default_admin_password: str = "netpulse-admin"
    admin_secret_key: str = ""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
