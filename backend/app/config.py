"""Environment-driven application configuration.

Database credentials and JWT secrets are never hardcoded. Copy `.env.example`
to `.env` (or export environment variables) before starting the server.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")


def _require_env(name: str, forbidden_substrings: tuple[str, ...] = ()) -> str:
    value = os.getenv(name, "").strip()
    if not value or any(tok in value for tok in forbidden_substrings):
        raise RuntimeError(
            f"Missing or placeholder environment variable '{name}'. "
            "Copy backend/.env.example to backend/.env and configure real values."
        )
    return value


def _parse_bool(name: str, default: bool = False) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _parse_origins(raw: str) -> list[str]:
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return origins or [
        "http://localhost:5500",
        "http://127.0.0.1:5500",
        "http://localhost:3000",
        "http://127.0.0.1:8000",
    ]


@dataclass(frozen=True)
class Settings:
    database_url: str
    secret_key: str
    jwt_algorithm: str
    access_token_expire_minutes: int
    remember_me_expire_days: int
    cors_origins: list[str]
    auto_create_tables: bool


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings(
        database_url=_require_env("DATABASE_URL", ("YOUR_PASSWORD",)),
        secret_key=_require_env("SECRET_KEY", ("replace-with-a-strong-random-secret-key",)),
        jwt_algorithm=os.getenv("JWT_ALGORITHM", "HS256").strip() or "HS256",
        access_token_expire_minutes=int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60")),
        remember_me_expire_days=int(os.getenv("REMEMBER_ME_EXPIRE_DAYS", "7")),
        cors_origins=_parse_origins(os.getenv("CORS_ORIGINS", "")),
        auto_create_tables=_parse_bool("AUTO_CREATE_TABLES", default=False),
    )
