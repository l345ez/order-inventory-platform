"""Application configuration for KeyDesk Retail Order & Inventory Platform.

Author: Leo Zheng
"""

from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def normalize_database_url(raw_url: str) -> str:
    """Normalize hosted PostgreSQL URLs (e.g., Render/Neon/Supabase) for SQLAlchemy + psycopg v3."""
    url = raw_url.strip()
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://") and "+psycopg" not in url and "+psycopg2" not in url:
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


class Config:
    """Runtime configuration resolved from environment variables."""

    DATABASE_URL: str = normalize_database_url(
        os.getenv(
            "DATABASE_URL",
            f"sqlite:///{(BASE_DIR / 'keydesk_local.db').as_posix()}",
        )
    )
    JWT_SECRET_KEY: str = os.getenv(
        "JWT_SECRET_KEY", "keydesk-dev-jwt-secret-change-in-production-2026"
    )
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRES_HOURS: int = int(
        os.getenv("JWT_ACCESS_TOKEN_EXPIRES_HOURS", "24")
    )
    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://localhost:8080",
        ).split(",")
        if origin.strip()
    ]
    AUTO_SEED_DEMO_DATA: bool = (
        os.getenv("AUTO_SEED_DEMO_DATA", "true").lower() in {"1", "true", "yes"}
    )
    LOW_STOCK_THRESHOLD: int = int(os.getenv("LOW_STOCK_THRESHOLD", "5"))
    TESTING: bool = False
