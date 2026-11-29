"""
Centralized configuration for Agent Autopsy using pydantic-settings.
Loads from environment variables and .env file.
"""

from functools import lru_cache
from typing import List
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    # Server
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    ENVIRONMENT: str = "development"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000"

    # Database
    MONGODB_URI: str = "mongodb://localhost:27017"
    MONGODB_DB_NAME: str = Field(default="agent_autopsy", validation_alias="MONGODB_DB_NAME")
    DATABASE_NAME: str = ""

    # LLM Provider
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"

    # Sandbox / Replay safety
    ALLOW_EXTERNAL_NETWORK: bool = False
    MOCK_TOOL_EXECUTION: bool = True
    REPLAY_TIMEOUT_SECONDS: float = 15.0

    @property
    def db_name(self) -> str:
        """Return configured database name, preferring MONGODB_DB_NAME."""
        return self.MONGODB_DB_NAME or self.DATABASE_NAME or "agent_autopsy"

    @property
    def cors_origins_list(self) -> List[str]:
        """Parse comma-separated CORS origins, never allowing wildcard with credentials."""
        origins = [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip() and o.strip() != "*"]
        return origins or ["http://localhost:5173"]


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
