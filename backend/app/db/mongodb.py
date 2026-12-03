"""
MongoDB connection and client lifecycle management.
Supports live async Motor client with graceful in-memory fallback and index initialization.
"""

import logging
from backend.app.config import get_settings

logger = logging.getLogger("agent_autopsy.db")

_client = None
_db = None
_use_memory_fallback = False


async def _ensure_indexes(db) -> None:
    """Create required indexes for all collections."""
    await db.projects.create_index("project_id", unique=True)
    await db.agents.create_index("agent_id", unique=True)
    await db.runs.create_index("run_id", unique=True)
    await db.runs.create_index([("start_time", -1)])
    await db.events.create_index([("run_id", 1), ("sequence", 1)], unique=True)
    await db.diagnoses.create_index("diagnosis_id", unique=True)
    await db.diagnoses.create_index("run_id")
    await db.experiments.create_index("experiment_id", unique=True)
    await db.experiments.create_index("baseline_run_id")
    await db.fix_versions.create_index("fix_id", unique=True)
    await db.evaluations.create_index("evaluation_id", unique=True)
    await db.evaluations.create_index("fix_id")


async def connect_db() -> None:
    """
    Connect to MongoDB. If MongoDB is not running, falls back safely to in-memory mode.
    """
    global _client, _db, _use_memory_fallback
    settings = get_settings()
    try:
        from motor.motor_asyncio import AsyncIOMotorClient

        client_kwargs = {"serverSelectionTimeoutMS": 5000 if settings.MONGODB_URI.startswith("mongodb+srv://") else 1500}
        if settings.MONGODB_URI.startswith("mongodb+srv://"):
            try:
                import certifi
                client_kwargs["tlsCAFile"] = certifi.where()
            except ImportError:
                pass

        _client = AsyncIOMotorClient(settings.MONGODB_URI, **client_kwargs)
        await _client.admin.command("ping")
        _db = _client[settings.db_name]
        await _ensure_indexes(_db)
        _use_memory_fallback = False
        logger.info("Connected to MongoDB at %s (DB: %s)", settings.MONGODB_URI, settings.db_name)
    except Exception as exc:
        logger.warning("MongoDB not available (%s). Falling back to in-memory repository storage.", exc)
        _use_memory_fallback = True
        _client = None
        _db = None


async def close_db() -> None:
    """Close MongoDB connection on server shutdown."""
    global _client, _db
    if _client is not None:
        _client.close()
        _client = None
        _db = None
        logger.info("Closed MongoDB connection.")


def get_db():
    """Returns database instance or None if using in-memory mode."""
    return _db


def is_memory_fallback() -> bool:
    """Returns True if the backend is operating in in-memory fallback mode."""
    return _use_memory_fallback
