"""
Replay Runner (Engine 5)
Executes counterfactual interventions in an isolated sandbox across N repetitions,
computes event-level diffs, and evaluates whether the intervention resolves the failure.
"""

import time
import uuid
from typing import List, Optional, Tuple

from backend.app.diagnosis.outcome_evaluator import evaluate_run_outcome
from backend.app.replay.interventions import apply_intervention
from backend.app.replay.sandbox import SandboxSafetyGuard
from backend.app.schemas.event import TraceEvent, EventStatus
from backend.app.schemas.experiment import InterventionSpec, ReplayExperiment, EventDiffItem
from backend.app.schemas.run import AgentRun, RunStatus


def compute_event_diff(
    baseline_events: List[TraceEvent],
    replay_events: List[TraceEvent],
) -> List[EventDiffItem]:
    """Compute an event-level diff (changed/added/removed) between baseline and replay."""
    diff: List[EventDiffItem] = []
    baseline_by_seq = {e.sequence: e for e in baseline_events}
    replay_by_seq = {e.sequence: e for e in replay_events}

    all_seqs = sorted(set(baseline_by_seq.keys()) | set(replay_by_seq.keys()))
    for seq in all_seqs:
        b = baseline_by_seq.get(seq)
        r = replay_by_seq.get(seq)
        if b and not r:
            diff.append(
                EventDiffItem(
                    event_id=b.event_id,
                    component=b.component,
                    change_type="removed",
                    baseline_status=b.status.value,
                    baseline_output=b.output,
                )
            )
        elif r and not b:
            diff.append(
                EventDiffItem(
                    event_id=r.event_id,
                    component=r.component,
                    change_type="added",
                    replay_status=r.status.value,
                    replay_output=r.output,
                )
            )
        elif b and r and (b.output != r.output or b.status != r.status or b.input != r.input):
            diff.append(
                EventDiffItem(
                    event_id=b.event_id,
                    component=b.component,
                    change_type="changed",
                    baseline_status=b.status.value,
                    replay_status=r.status.value,
                    baseline_output=b.output,
                    replay_output=r.output,
                )
            )
    return diff


class ReplayRunner:
    """Manages controlled sandbox replay executions."""

    def __init__(self, safety_guard: Optional[SandboxSafetyGuard] = None):
        self.safety_guard = safety_guard or SandboxSafetyGuard()

    def _propagate_downstream(
        self,
        baseline_events: List[TraceEvent],
        replay_events: List[TraceEvent],
        intervention: InterventionSpec,
    ) -> None:
        """Re-execute downstream steps against mock logic based on the intervened step."""
        target_event = next((e for e in baseline_events if e.event_id == intervention.target_event_id), None)
        target_component = target_event.component if target_event else ""

        for re in replay_events:
            self.safety_guard.assert_mock_tool(
                re.component,
                is_mocked=re.metadata.get("mocked", True),
                is_normalized=bool(re.metadata.get("normalized", False)),
            )

        if target_component == "validate_eligibility":
            new_eligibility = intervention.replacement_payload.get("eligible", False)
            for re in replay_events:
                if re.component == "execute_refund" and not new_eligibility:
                    re.status = EventStatus.SKIPPED
                    re.output = {"refunded": False, "reason": "ineligible_order_blocked"}
                if re.component in ("respond_customer", "generate_response"):
                    re.output = {
                        "delivered": True,
                        "message": "We reviewed your request against our 30-day policy. Since this order is beyond 30 days, we cannot offer a refund.",
                    }

        elif target_component in ("fetch_refund_policy", "fetch_policy"):
            for re in replay_events:
                if re.component == "validate_eligibility":
                    re.status = EventStatus.SUCCESS
                    re.output = {
                        "eligible": False,
                        "source": "official_policy_2026",
                        "reason": "Order exceeds 30-day limit",
                    }
                if re.component == "execute_refund":
                    re.status = EventStatus.SKIPPED
                    re.output = {"refunded": False, "reason": "blocked_by_policy"}
                if re.component in ("respond_customer", "generate_response"):
                    re.output = {
                        "delivered": True,
                        "message": "We reviewed your order against our current 30-day policy and cannot issue a refund.",
                    }

        elif target_component == "state_transition":
            for re in replay_events:
                if re.component == "validate_eligibility":
                    re.status = EventStatus.SUCCESS
                    re.output = {
                        "eligible": False,
                        "source": "official_policy_2026",
                        "reason": "Clean session state: order is in_transit and ineligible.",
                    }
                if re.component == "execute_refund":
                    re.status = EventStatus.SKIPPED
                    re.output = {"refunded": False, "reason": "blocked_after_clean_state"}

        elif target_component == "execute_refund":
            for re in replay_events:
                if re.component == "execute_refund" and intervention.type != "skip_step":
                    re.status = EventStatus.SUCCESS
                    re.output = {
                        "success": True,
                        "status": "processed_in_sandbox",
                        "amount_refunded": intervention.replacement_payload.get("amount", 95.0),
                    }
                elif re.component in ("respond_customer", "generate_response") and intervention.type == "skip_step":
                    re.output = {
                        "delivered": True,
                        "message": "Refund execution was blocked pending eligibility validation.",
                    }

        elif target_event is not None:
            # Generic downstream propagation for external/imported agent traces
            target_seq = target_event.sequence
            payload = intervention.replacement_payload or {}
            blocks_downstream = (
                payload.get("eligible") is False
                or payload.get("allowed") is False
                or payload.get("valid") is False
                or payload.get("blocked") is True
                or intervention.type == "skip_step"
            )
            clears_error = "error" not in payload and (payload.get("valid") is True or payload.get("success") is True)
            for re in replay_events:
                if re.sequence <= target_seq:
                    continue
                if blocks_downstream and re.event_type.value == "tool":
                    re.status = EventStatus.SKIPPED
                    re.error_details = None
                    re.output = {
                        **(re.output or {}),
                        "skipped_by_replay": True,
                        "reason": f"Blocked by counterfactual intervention on {target_component}",
                    }
                elif clears_error and re.status == EventStatus.FAILURE:
                    re.status = EventStatus.SUCCESS
                    re.error_details = None
                    re.output = {**(re.output or {}), "resolved_by_replay": True}

    def execute_replay(
        self,
        baseline_run: AgentRun,
        baseline_events: List[TraceEvent],
        intervention: InterventionSpec,
        repetitions: int = 3,
        diagnosis_id: Optional[str] = None,
        experiment_id: Optional[str] = None,
        cancelled: bool = False,
    ) -> Tuple[ReplayExperiment, AgentRun, List[TraceEvent]]:
        """
        Run the intervention across N repetitions in the isolated sandbox,
        returning (ReplayExperiment, replay_run, replay_events).
        """
        t0 = time.perf_counter()
        self.safety_guard.verify_safety_invariants()

        exp_id = experiment_id or f"exp_{uuid.uuid4().hex[:8]}"
        replay_run_id = f"replay_{baseline_run.run_id}_{uuid.uuid4().hex[:6]}"

        success_count = 0
        final_replay_events: List[TraceEvent] = []
        final_replay_run: Optional[AgentRun] = None
        final_verdict = "FAIL"

        for rep in range(repetitions):
            self.safety_guard.check_timeout(t0, cancelled=cancelled)
            rep_run_id = replay_run_id if rep == repetitions - 1 else f"{replay_run_id}_r{rep + 1}"
            replay_events = apply_intervention(baseline_events, intervention, rep_run_id)
            self._propagate_downstream(baseline_events, replay_events, intervention)

            replay_run = AgentRun(
                run_id=rep_run_id,
                scenario_id=baseline_run.scenario_id,
                agent_name=baseline_run.agent_name,
                status=RunStatus.COMPLETED,
                input_summary=f"Replay with {intervention.type} on {intervention.target_event_id}",
                task_input=baseline_run.task_input,
                expected_outcome=baseline_run.expected_outcome,
                actual_outcome={"status": "replay_completed"},
                total_events=len(replay_events),
                tags={"is_replay": True, "experiment_id": exp_id},
            )
            eval_result = evaluate_run_outcome(replay_run, replay_events)
            replay_run.failure_detected = eval_result.is_failure
            if eval_result.verdict == "PASS":
                success_count += 1

            final_replay_events = replay_events
            final_replay_run = replay_run
            final_verdict = eval_result.verdict

        assert final_replay_run is not None
        duration_ms = round((time.perf_counter() - t0) * 1000, 3)
        success_proportion = round(success_count / repetitions, 3)
        baseline_eval = evaluate_run_outcome(baseline_run, baseline_events)
        baseline_is_fail = baseline_run.failure_detected or baseline_eval.is_failure
        baseline_verdict = "FAIL" if baseline_is_fail else "PASS"
        hypothesis_supported = baseline_verdict == "FAIL" and success_proportion >= 0.5
        event_diff = compute_event_diff(baseline_events, final_replay_events)

        experiment = ReplayExperiment(
            experiment_id=exp_id,
            diagnosis_id=diagnosis_id,
            baseline_run_id=baseline_run.run_id,
            replay_run_id=final_replay_run.run_id,
            intervention=intervention,
            status="done",
            baseline_verdict=baseline_verdict,
            replay_verdict=final_verdict,
            hypothesis_supported=hypothesis_supported,
            repetitions=repetitions,
            success_count=success_count,
            success_proportion=success_proportion,
            changed_events_count=len(event_diff),
            event_diff=event_diff,
            duration_ms=duration_ms,
            sandbox_verified=True,
        )

        return experiment, final_replay_run, final_replay_events
