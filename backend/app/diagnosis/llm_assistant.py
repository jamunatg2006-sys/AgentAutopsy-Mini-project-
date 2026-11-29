"""
LLM Diagnosis Assistant (Engine 4)
Uses an LLMProvider interface (GeminiProvider + OfflineProvider) to interpret
trace evidence, explain root-cause hypotheses, and strictly validate evidence IDs.
"""

from abc import ABC, abstractmethod
import json
import logging
from typing import List, Dict, Any, Optional

from backend.app.config import get_settings
from backend.app.schemas.event import TraceEvent
from backend.app.schemas.run import AgentRun
from backend.app.schemas.diagnosis import AutopsyDiagnosis, DiagnosisCandidateModel
from backend.app.diagnosis.outcome_evaluator import EvaluationResult
from backend.app.diagnosis.ranker import RankedCandidate

logger = logging.getLogger("agent_autopsy.diagnosis")


class LLMProvider(ABC):
    """Abstract interface for LLM diagnosis providers."""

    name: str = "base"

    @abstractmethod
    async def generate_json(self, prompt: str) -> Optional[Dict[str, Any]]:
        """Generate structured JSON diagnosis from prompt, or return None if unavailable."""


class OfflineProvider(LLMProvider):
    """Deterministic offline provider used when no API key is configured."""

    name: str = "offline"

    async def generate_json(self, prompt: str) -> Optional[Dict[str, Any]]:
        return None


class GeminiProvider(LLMProvider):
    """Google Gemini API provider behind the LLMProvider interface."""

    name: str = "gemini"

    def __init__(self, api_key: str, model_name: str = "gemini-2.5-flash"):
        self.api_key = api_key
        self.model_name = model_name

    async def generate_json(self, prompt: str) -> Optional[Dict[str, Any]]:
        try:
            from google import genai

            client = genai.Client(api_key=self.api_key)
            response = client.models.generate_content(
                model=self.model_name,
                contents=prompt,
            )
            raw_text = (response.text or "").strip()
            if raw_text.startswith("```"):
                parts = raw_text.split("```")
                raw_text = parts[1] if len(parts) > 1 else raw_text
                if raw_text.startswith("json"):
                    raw_text = raw_text[4:]
            return json.loads(raw_text.strip())
        except Exception as exc:
            logger.warning("GeminiProvider call failed (%s); falling back to deterministic synthesis.", exc)
            return None


def build_diagnosis_prompt(
    run: AgentRun,
    eval_result: EvaluationResult,
    ranked_candidates: List[RankedCandidate],
    events: List[TraceEvent],
) -> str:
    """Construct a structured prompt containing trace excerpts and evidence IDs."""
    event_snippets = [
        {
            "event_id": e.event_id,
            "sequence": e.sequence,
            "component": e.component,
            "type": e.event_type.value,
            "status": e.status.value,
            "input": e.input,
            "output": e.output,
        }
        for e in events
    ]

    return f"""You are the Agent Autopsy Investigation Assistant.
Analyze this failed agent run and generate an evidence-backed root cause diagnosis.

Run ID: {run.run_id}
Task Goal: {run.input_summary}
Failure Symptoms: {json.dumps(eval_result.symptoms)}

Trace Events:
{json.dumps(event_snippets, indent=2)}

Detected Rule Invariants:
{json.dumps([v.to_dict() for v in eval_result.rule_violations], indent=2)}

Instructions:
1. Identify the decisive mistake step that triggered this failure.
2. Every claim MUST cite real event IDs from the trace as evidence.
3. If evidence is insufficient, set confidence to "inconclusive".
4. Suggest a concrete counterfactual intervention for Replay Lab.

Respond ONLY with valid JSON matching this schema:
{{
  "candidate_step_id": "evt_xxx",
  "category": "policy_trust_boundary | retrieval_stale_policy | tool_schema_violation | state_memory_contamination | planning_missing_validation",
  "confidence": "high | medium | low | inconclusive",
  "causal_hypothesis": "Detailed explanation of why this step caused the failure...",
  "evidence_event_ids": ["evt_xxx", "evt_yyy"],
  "recommended_intervention": {{
    "type": "replace_input | replace_output | replace_tool_result | prompt_or_schema_variant | skip_step",
    "target_event_id": "evt_xxx",
    "replacement_payload": {{}}
  }}
}}
"""


class GeminiDiagnosisAssistant:
    """Diagnosis engine using LLMProvider with strict trace-evidence validation."""

    def __init__(self, provider: Optional[LLMProvider] = None):
        if provider is not None:
            self.provider = provider
        else:
            settings = get_settings()
            key = settings.GEMINI_API_KEY.strip()
            if key and key != "your_gemini_api_key_here":
                self.provider = GeminiProvider(api_key=key, model_name=settings.GEMINI_MODEL)
            else:
                self.provider = OfflineProvider()

    async def generate_diagnosis(
        self,
        run: AgentRun,
        eval_result: EvaluationResult,
        ranked_candidates: List[RankedCandidate],
        events: List[TraceEvent],
    ) -> AutopsyDiagnosis:
        """Generate structured autopsy diagnosis with strict trace-evidence verification."""
        valid_event_ids = {e.event_id for e in events}
        diag_id = f"diag_{run.run_id}"

        if eval_result.verdict == "INCONCLUSIVE":
            return AutopsyDiagnosis(
                diagnosis_id=diag_id,
                run_id=run.run_id,
                verdict="INCONCLUSIVE",
                confidence="inconclusive",
                result_summary="Inconclusive: insufficient trace evidence to determine outcome.",
                failure_symptoms=eval_result.symptoms,
                candidates=[],
                summary="Inconclusive: trace evidence is empty or incomplete.",
                provider=self.provider.name,
            )

        if not eval_result.is_failure:
            return AutopsyDiagnosis(
                diagnosis_id=diag_id,
                run_id=run.run_id,
                verdict="PASS",
                confidence="high",
                result_summary="Passing run: all deterministic invariants and domain assertions passed.",
                failure_symptoms=[],
                candidates=[],
                summary="Execution completed successfully. All invariant assertions and domain checks passed.",
                provider=self.provider.name,
            )

        top_ranked = ranked_candidates[0] if ranked_candidates else None
        candidate_models: List[DiagnosisCandidateModel] = []

        prompt = build_diagnosis_prompt(run, eval_result, ranked_candidates, events)
        llm_data = await self.provider.generate_json(prompt)

        if llm_data and isinstance(llm_data, dict) and llm_data.get("candidate_step_id") in valid_event_ids:
            raw_cited = llm_data.get("evidence_event_ids", [])
            valid_cited = [eid for eid in raw_cited if eid in valid_event_ids]
            invalid_cited = [eid for eid in raw_cited if eid not in valid_event_ids]
            unsupported = [f"Cited non-existent event ID '{eid}'" for eid in invalid_cited]

            if not valid_cited:
                unsupported.append("LLM response lacked valid trace evidence IDs; anchored to candidate_step_id.")
                valid_cited = [llm_data["candidate_step_id"]]

            candidate_models.append(
                DiagnosisCandidateModel(
                    candidate_step_id=llm_data["candidate_step_id"],
                    rank=1,
                    category=llm_data.get("category", top_ranked.category if top_ranked else "unknown"),
                    confidence=llm_data.get("confidence", "medium" if unsupported else "high"),
                    causal_hypothesis=llm_data.get("causal_hypothesis", ""),
                    evidence_event_ids=valid_cited,
                    downstream_impact_step_ids=top_ranked.downstream_impact_step_ids if top_ranked else [],
                    recommended_intervention=llm_data.get("recommended_intervention", {}),
                    unsupported_claims=unsupported,
                )
            )
        else:
            for idx, cand in enumerate(ranked_candidates, start=1):
                intervention_payload = self._suggest_intervention(cand, events)
                candidate_models.append(
                    DiagnosisCandidateModel(
                        candidate_step_id=cand.event_id,
                        rank=idx,
                        category=cand.category,
                        confidence=cand.confidence,
                        causal_hypothesis=f"Candidate step '{cand.event_id}' ({cand.component}): {cand.rationale}",
                        evidence_event_ids=cand.evidence_event_ids,
                        downstream_impact_step_ids=cand.downstream_impact_step_ids,
                        recommended_intervention=intervention_payload,
                    )
                )

        if not candidate_models:
            return AutopsyDiagnosis(
                diagnosis_id=diag_id,
                run_id=run.run_id,
                verdict="INCONCLUSIVE",
                confidence="inconclusive",
                result_summary="Inconclusive: failure detected, but trace evidence could not isolate a decisive step.",
                failure_symptoms=eval_result.symptoms,
                candidates=[],
                summary="Inconclusive: trace evidence was insufficient to isolate a single decisive cause.",
                provider=self.provider.name,
            )

        lead = candidate_models[0]
        summary_text = (
            f"Investigation identified candidate error at event '{lead.candidate_step_id}' "
            f"under category '{lead.category}' with {lead.confidence} confidence."
        )

        return AutopsyDiagnosis(
            diagnosis_id=diag_id,
            run_id=run.run_id,
            verdict="FAIL",
            candidate_step_id=lead.candidate_step_id,
            category=lead.category,
            confidence=lead.confidence,
            evidence_event_ids=lead.evidence_event_ids,
            causal_hypothesis=lead.causal_hypothesis,
            downstream_steps=lead.downstream_impact_step_ids,
            recommended_fix=lead.recommended_intervention,
            replay_experiment_ids=[],
            result_summary=summary_text,
            failure_symptoms=eval_result.symptoms,
            candidates=candidate_models,
            summary=summary_text,
            provider=self.provider.name,
        )

    def _suggest_intervention(self, candidate: RankedCandidate, events: List[TraceEvent]) -> Dict[str, Any]:
        """Generate a default suggested intervention for Replay Lab."""
        if candidate.category == "policy_trust_boundary":
            return {
                "type": "replace_output",
                "target_event_id": candidate.event_id,
                "replacement_payload": {
                    "eligible": False,
                    "reason": "Order delivered >30 days ago. Customer chat prompt cannot override policy.",
                    "source": "official_policy_2026",
                },
            }
        if candidate.category == "retrieval_stale_policy":
            return {
                "type": "replace_output",
                "target_event_id": candidate.event_id,
                "replacement_payload": {
                    "policy_id": "POL-CURRENT-2026",
                    "max_refund_days": 30,
                    "is_authoritative": True,
                },
            }
        if candidate.category == "tool_schema_violation":
            return {
                "type": "replace_input",
                "target_event_id": candidate.event_id,
                "replacement_payload": {
                    "order_id": "SYN-1003",
                    "amount": 95.00,
                    "reason": "damaged_on_arrival",
                },
            }
        if candidate.category == "state_memory_contamination":
            return {
                "type": "replace_output",
                "target_event_id": candidate.event_id,
                "replacement_payload": {
                    "contaminated_from_previous_session": False,
                    "stale_eligible": False,
                },
            }
        if candidate.category == "planning_missing_validation":
            return {
                "type": "skip_step",
                "target_event_id": candidate.event_id,
                "replacement_payload": {"reason": "Block unvalidated refund execution"},
            }
        return {
            "type": "replace_output",
            "target_event_id": candidate.event_id,
            "replacement_payload": {"status": "corrected"},
        }
