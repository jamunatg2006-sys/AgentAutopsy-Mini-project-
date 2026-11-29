"""
Experiment & Replay Schema
Defines the structure for counterfactual replay experiments in the sandbox.
"""

from typing import Dict, Any, List, Optional
from pydantic import BaseModel, Field
from datetime import datetime, timezone


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class EventDiffItem(BaseModel):
    """Event-level diff entry between baseline and replay."""
    event_id: str
    component: str
    change_type: str  # 'changed', 'added', 'removed'
    baseline_status: Optional[str] = None
    replay_status: Optional[str] = None
    baseline_output: Optional[Dict[str, Any]] = None
    replay_output: Optional[Dict[str, Any]] = None


class InterventionSpec(BaseModel):
    """Specification of what to change during replay."""
    type: str = Field(
        ...,
        description="'replace_output', 'replace_input', 'replace_tool_result', 'prompt_or_schema_variant', 'prompt_variant', or 'skip_step'",
    )
    target_event_id: str = Field(..., description="ID of the event to modify")
    replacement_payload: Dict[str, Any] = Field(default_factory=dict, description="The new data to inject")


class ReplayExperiment(BaseModel):
    """A single counterfactual replay experiment."""
    experiment_id: str = Field(..., description="Unique experiment ID (e.g. exp_001)")
    diagnosis_id: Optional[str] = Field(None, description="Linked diagnosis ID if triggered from autopsy")
    baseline_run_id: str = Field(..., description="Original failed run ID")
    replay_run_id: str = Field(..., description="New run ID produced by sandbox replay")
    intervention: InterventionSpec = Field(..., description="Intervention applied")
    status: str = Field(default="done", description="'queued', 'running', 'done', or 'failed'")
    baseline_verdict: str = Field(default="FAIL", description="Baseline run result")
    replay_verdict: str = Field(default="PENDING", description="Replay run result ('PASS', 'FAIL', or 'PENDING')")
    hypothesis_supported: bool = Field(default=False, description="True if replay turned failure into success")
    repetitions: int = Field(default=3, description="Number of replay repetitions executed")
    success_count: int = Field(default=0, description="Number of repetitions that passed")
    success_proportion: float = Field(default=0.0, description="Observed pass proportion across repetitions (0.0-1.0)")
    changed_events_count: int = Field(default=0, description="How many downstream steps changed")
    event_diff: List[EventDiffItem] = Field(default_factory=list, description="Event-level diff")
    duration_ms: float = Field(default=0.0, description="Total replay duration in milliseconds")
    error: Optional[str] = Field(None, description="Error message if experiment failed")
    sandbox_verified: bool = Field(default=True, description="True if SandboxSafetyGuard verified zero live side effects")
    created_at: datetime = Field(default_factory=_utc_now, description="Experiment timestamp")


class CreateExperimentRequest(BaseModel):
    """Request model to trigger a replay experiment."""
    run_id: str = Field(..., description="Target run to replay")
    diagnosis_id: Optional[str] = Field(None, description="Optional diagnosis ID")
    intervention: InterventionSpec = Field(..., description="Intervention to test")
    repetitions: int = Field(default=3, ge=1, le=10, description="Number of sandbox repetitions (default 3)")
    run_async: bool = Field(default=False, description="If true, execute in background task and return queued status")
