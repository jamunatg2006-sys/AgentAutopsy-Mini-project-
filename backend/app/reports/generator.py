"""
Autopsy Report Generator
Formats complete investigation findings into structured JSON and Markdown reports,
explicitly separating Observed / Detected / Hypothesis / Replay-supported findings,
replay conditions, limitations, and metrics.
"""

from typing import Dict, Any, Optional, List
from backend.app.schemas.run import AgentRun
from backend.app.schemas.diagnosis import AutopsyDiagnosis
from backend.app.schemas.experiment import ReplayExperiment
from backend.app.schemas.evaluation import RegressionEvaluationReport


class ReportGenerator:
    """Generates structured JSON and Markdown Autopsy reports."""

    @staticmethod
    def generate_json_report(
        run: AgentRun,
        diagnosis: Optional[AutopsyDiagnosis] = None,
        experiment: Optional[ReplayExperiment] = None,
        evaluation: Optional[RegressionEvaluationReport] = None,
    ) -> Dict[str, Any]:
        """Build structured JSON report separating evidence tiers."""
        top_candidate = diagnosis.candidates[0] if (diagnosis and diagnosis.candidates) else None

        observed_facts = {
            "run_id": run.run_id,
            "agent_name": run.agent_name,
            "scenario_id": run.scenario_id,
            "status": run.status.value,
            "input_summary": run.input_summary,
            "total_events": run.total_events,
            "start_time": run.start_time.isoformat() if run.start_time else None,
            "end_time": run.end_time.isoformat() if run.end_time else None,
        }

        detected_findings = {
            "verdict": diagnosis.verdict if diagnosis else ("FAIL" if run.failure_detected else "PASS"),
            "failure_symptoms": diagnosis.failure_symptoms if diagnosis else [],
        }

        hypotheses: List[Dict[str, Any]] = []
        if diagnosis and diagnosis.candidates:
            for c in diagnosis.candidates:
                hypotheses.append({
                    "rank": c.rank,
                    "candidate_step_id": c.candidate_step_id,
                    "category": c.category,
                    "confidence": c.confidence,
                    "causal_hypothesis": c.causal_hypothesis,
                    "evidence_event_ids": c.evidence_event_ids,
                    "downstream_impact_step_ids": c.downstream_impact_step_ids,
                    "unsupported_claims": c.unsupported_claims,
                })

        replay_supported = None
        if experiment:
            replay_supported = {
                "experiment_id": experiment.experiment_id,
                "intervention": experiment.intervention.model_dump(),
                "baseline_verdict": experiment.baseline_verdict,
                "replay_verdict": experiment.replay_verdict,
                "repetitions": experiment.repetitions,
                "success_count": experiment.success_count,
                "success_proportion": experiment.success_proportion,
                "changed_events_count": experiment.changed_events_count,
                "hypothesis_supported": experiment.hypothesis_supported,
                "sandbox_conditions": {
                    "mock_tools_only": experiment.sandbox_verified,
                    "external_network_allowed": False,
                },
            }

        metrics = None
        if evaluation:
            metrics = {
                "evaluation_id": evaluation.evaluation_id,
                "fix_id": evaluation.fix_id,
                "rescue_rate": evaluation.rescue_rate,
                "break_rate": evaluation.break_rate,
                "rescued_count": evaluation.rescued_count,
                "broken_count": evaluation.broken_count,
                "verdict": evaluation.verdict,
            }

        return {
            "run_id": run.run_id,
            "observed": observed_facts,
            "detected": detected_findings,
            "hypothesis": hypotheses,
            "replay_supported": replay_supported,
            "metrics": metrics,
            "limitations": [
                "Evaluated against synthetic fixtures and mock tools; production behavior may differ.",
                "Correlation in dependency graphs does not constitute universal causal proof.",
                "Inconclusive results are reported whenever trace evidence is insufficient.",
            ],
            "top_candidate_step_id": top_candidate.candidate_step_id if top_candidate else None,
        }

    @staticmethod
    def generate_markdown_report(
        run: AgentRun,
        diagnosis: Optional[AutopsyDiagnosis] = None,
        experiment: Optional[ReplayExperiment] = None,
        evaluation: Optional[RegressionEvaluationReport] = None,
    ) -> str:
        """Create an executive markdown autopsy report."""
        top_candidate = diagnosis.candidates[0] if (diagnosis and diagnosis.candidates) else None
        verdict = diagnosis.verdict if diagnosis else ("FAIL" if run.failure_detected else "PASS")
        summary = diagnosis.summary if diagnosis else "No autopsy diagnosis has been generated yet."

        report = f"""# Agent Autopsy Investigation Report

**Run ID:** `{run.run_id}`  
**Agent:** `{run.agent_name}`  
**Verdict:** **{verdict}**  
**Scenario:** `{run.scenario_id or 'Custom Query'}`  

---

## 1. Executive Summary
{summary}

---

## 2. [Observed] Execution Facts
- **Input Goal:** {run.input_summary}
- **Total Trace Events:** {run.total_events}
- **Run Status:** `{run.status.value}`

## 3. [Detected] Outcome & Rule Findings
"""
        if diagnosis and diagnosis.failure_symptoms:
            for s in diagnosis.failure_symptoms:
                report += f"- {s}\n"
        else:
            report += "- No deterministic failure symptoms detected.\n"

        report += "\n## 4. [Hypothesis] Root Cause Candidates & Evidence\n"
        if top_candidate:
            report += f"""- **Candidate Mistake Event:** `{top_candidate.candidate_step_id}`
- **Category:** `{top_candidate.category}`
- **Confidence:** `{top_candidate.confidence.upper()}`
- **Causal Hypothesis:** {top_candidate.causal_hypothesis}
- **Supporting Trace Evidence IDs:** {', '.join(f'`{eid}`' for eid in top_candidate.evidence_event_ids)}
"""
        else:
            report += "- No decisive candidate step isolated.\n"

        if experiment:
            report += f"""
## 5. [Replay-Supported] Sandbox Counterfactual Verification
- **Experiment ID:** `{experiment.experiment_id}`
- **Intervention:** `{experiment.intervention.type}` on `{experiment.intervention.target_event_id}`
- **Baseline -> Replay:** `{experiment.baseline_verdict}` -> `{experiment.replay_verdict}`
- **Repetitions:** {experiment.success_count}/{experiment.repetitions} passed ({experiment.success_proportion * 100:.1f}%)
- **Downstream Events Changed:** {experiment.changed_events_count}
- **Sandbox Conditions:** Mock tools only (`sandbox_verified={experiment.sandbox_verified}`), external network disabled.
"""

        if evaluation:
            report += f"""
## 6. Fix Validation & Regression Metrics
- **Fix Tested:** {evaluation.fix_description}
- **Rescue Rate:** **{evaluation.rescue_rate}%** ({evaluation.rescued_count}/5 failing cases fixed)
- **Break Rate:** **{evaluation.break_rate}%** ({evaluation.broken_count}/5 passing controls broken)
- **Verdict:** **{evaluation.verdict}**
"""

        report += """
## 7. Limitations & Uncertainty
- Synthetic orders, policies, and mock tools are used; results do not guarantee production behavior.
- Graph dependency proximity indicates correlation, not universal causal proof.
"""
        return report
