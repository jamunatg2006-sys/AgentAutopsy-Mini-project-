"""
Agent Autopsy - FastAPI Application Entry Point.
Uses lifespan handler, centralized pydantic-settings, restricted CORS,
and mounts all /api routers plus /health.
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.config import get_settings
from backend.app.db.mongodb import connect_db, close_db, is_memory_fallback
from backend.app.api.runs import router as runs_router
from backend.app.api.autopsy import router as autopsy_router
from backend.app.api.experiments import router as experiments_router
from backend.app.api.fixes import router as fixes_router
from backend.app.api.reports import router as reports_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Connect to MongoDB on startup and close cleanly on shutdown."""
    await connect_db()
    yield
    await close_db()


settings = get_settings()

app = FastAPI(
    title="Agent Autopsy API",
    description="Forensic investigation backend for multi-step AI agent failure analysis.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
@app.get("/api")
async def root():
    """Root endpoint providing API service info and quick links."""
    return {
        "service": "Agent Autopsy API",
        "status": "ok",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health")
async def health():
    """
    Health check endpoint.
    Returns OK with storage mode: 'mongodb' if connected, 'memory' if in fallback.
    """
    return {
        "status": "ok",
        "version": "1.0.0",
        "storage": "memory" if is_memory_fallback() else "mongodb",
    }


app.include_router(runs_router, prefix="/api")
app.include_router(autopsy_router, prefix="/api")
app.include_router(experiments_router, prefix="/api")
app.include_router(fixes_router, prefix="/api")
app.include_router(reports_router, prefix="/api")
