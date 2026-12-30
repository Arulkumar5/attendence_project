"""FastAPI entry point for the AttendFlow Student Attendance Management System."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import create_all_tables
from app.routers import attendance, auth, classes, students, teachers


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    if settings.auto_create_tables:
        create_all_tables()
    yield


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title="AttendFlow API",
        description="Backend REST API for the Student Attendance Management System.",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health", tags=["Health"])
    def health_check() -> dict[str, str]:
        return {"status": "ok", "service": "attendflow-api"}

    api_prefix = "/api/v1"
    app.include_router(auth.router, prefix=api_prefix)
    app.include_router(students.router, prefix=api_prefix)
    app.include_router(teachers.router, prefix=api_prefix)
    app.include_router(classes.router, prefix=api_prefix)
    app.include_router(attendance.router, prefix=api_prefix)

    return app


app = create_app()
