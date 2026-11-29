"""
Diagnosis Schema
Defines the structured output for an Agent Autopsy diagnosis report (Spec Section 5.4 & 5.5).
"""

from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field
from datetime import datetime, timezone


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class DiagnosisCandidateModel(BaseModel):
    """A single candidate cause identified during investigation."""
    candidate_step_id: str = Field(..., description="The event ID identified as candidate cause")
    rank: int = Field(default=1, description="Priority rank (1 is top candidate)")
    category: str = Field(..., description="Fault taxonomy category")
    confidence: str = Field(..., description="'high', 'medium', 'low', or 'inconclusive'")
    causal_hypothesis: str = Field(..., description="Plain-English explanation of why this step caused the failure")
    evidence_event_ids: List[str] = Field(default_factory=list, description="IDs of trace events supporting this claim")
    downstream_impact_step_ids: List[str] = Field(default_factory=list, description="IDs of subsequent steps affected")
    recommended_intervention: Dict[str, Any] = Field(
        default_factory=dict,
        description="Suggested fix intervention to test in Replay Lab"
    )
    unsupported_claims: List[str] = Field(
        default_factory=list,
        description="Any LLM claims flagged for lacking valid trace evidence IDs"
    )


class AutopsyDiagnosis(BaseModel):
    """Full autopsy report for an agent run (Spec 5.4 fields + ranked candidates)."""
    diagnosis_id: str = Field(..., description="Unique diagnosis ID (e.g. diag_001)")
    run_id: str = Field(..., description="Target run ID")
    verdict: str = Field(..., description="'PASS', 'FAIL', or 'INCONCLUSIVE'")
    candidate_step_id: Optional[str] = Field(None, description="Top-ranked candidate event ID")
    category: Optional[str] = Field(None, description="Top-ranked fault category")
    confidence: str = Field(default="inconclusive", description="'high', 'medium', 'low', or 'inconclusive'")
    evidence_event_ids: List[str] = Field(default_factory=list, description="Trace evidence event IDs")
    causal_hypothesis: Optional[str] = Field(None, description="Top-ranked causal hypothesis")
    downstream_steps: List[str] = Field(default_factory=list, description="Downstream impacted step IDs")
    recommended_fix: Dict[str, Any] = Field(default_factory=dict, description="Recommended intervention or fix")
    replay_experiment_ids: List[str] = Field(default_factory=list, description="Linked replay experiment IDs")
    result_summary: str = Field(default="", description="Concise summary of diagnosis result")
    failure_symptoms: List[str] = Field(default_factory=list, description="Visible error symptoms")
    candidates: List[DiagnosisCandidateModel] = Field(default_factory=list, description="Ranked candidate root causes")
    summary: str = Field(..., description="Executive summary of the investigation")
    provider: str = Field(default="offline", description="LLM provider used (gemini or offline)")
    created_at: datetime = Field(default_factory=_utc_now, description="Timestamp of diagnosis")
