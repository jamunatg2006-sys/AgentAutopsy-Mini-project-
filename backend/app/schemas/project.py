"""
Project and Agent Schemas (Spec Section 8.1)
"""

from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, Field


def utc_now() -> datetime:
    """Return timezone-aware UTC datetime."""
    return datetime.now(timezone.utc)


class Project(BaseModel):
    """Groups agents and forensic investigations."""
    project_id: str = Field(..., description="Unique project identifier")
    name: str = Field(..., description="Project display name")
    description: str = Field(default="", description="Project description")
    created_at: datetime = Field(default_factory=utc_now, description="Creation timestamp (UTC)")


class AgentRecord(BaseModel):
    """Identifies an instrumented AI agent."""
    agent_id: str = Field(..., description="Unique agent identifier")
    project_id: str = Field(default="proj_default", description="Parent project ID")
    name: str = Field(..., description="Agent name")
    framework: str = Field(default="langgraph", description="Agent framework")
    version: str = Field(default="2.0.0", description="Agent version")
    description: Optional[str] = Field(None, description="Agent summary")
