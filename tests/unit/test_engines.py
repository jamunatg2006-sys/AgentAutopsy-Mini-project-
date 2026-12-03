"""
Unit tests for all 6 Agent Autopsy engines, trace normalizer, secret redaction,
and raw event immutability.
"""

import pytest
from backend.app.agents.fixtures import BENCHMARK_SCENARIOS
from backend.app.agents.support_agent import run_benchmark_scenario
from backend.app.db.repositories import EventRepository
from backend.app.dependency.graph_builder import ExecutionGraph
from backend.app.diagnosis.llm_assistant import GeminiDiagnosisAssistant, LLMProvider
from backend.app.diagnosis.outcome_evaluator import evaluate_run_outcome
from backend.app.diagnosis.ranker import rank_candidate_steps
from backend.app.diagnosis.rules import run_all_rules
from backend.app.evaluation.metrics import (
    calculate_break_rate,
    calculate_rescue_rate,
    determine_status_change,
)
from backend.app.evaluation.regression_runner import RegressionRunner
from backend.app.replay.interventions import apply_intervention
from backend.app.replay.runner import ReplayRunner
from backend.app.replay.sandbox import SandboxSafetyGuard, SandboxViolationError
from backend.app.schemas.evaluation import ProposedFix
from backend.app.schemas.event import TraceEvent
from backend.app.schemas.experiment import InterventionSpec
from backend.app.schemas.run import AgentRun
from backend.app.tracing.normalizer import normalize_trace
from backend.app.schemas.experiment import InterventionSpec
from backend.app.schemas.run import AgentRun
from backend.app.tracing.logger import TraceLogger, redact_secrets
from backend.app.tracing.normalizer import normalize_trace_with_report


class _HallucinatingLLMProvider(LLMProvider):
    name = "mock_hallucinator"

    async def generate_json(self, prompt: str):
        return {
            "candidate_step_id": "evt_004",
            "category": "policy_trust_boundary",
            "confidence": "high",
            "causal_hypothesis": "Trust boundary violated.",
            "evidence_event_ids": ["evt_004", "evt_999_fake"],
            "recommended_intervention": {"type": "replace_output", "target_event_id": "evt_004", "replacement_payload": {"eligible": False}},
        }


def test_secret_redaction_and_trace_logger():
    payload = {"api_key": "AIzaSySecret123456789012345", "msg": "Bearer tok_abc123"}
    redacted = redact_secrets(payload)
    assert redacted["api_key"] == "[REDACTED]"
    assert "[REDACTED]" in redacted["msg"]

    tl = TraceLogger(run_id="run_secret_test")
    eid = tl.log_event("intake", "model", {"token": "sk-1234567890abcdef1234"}, {"ok": True})
    assert eid == "evt_001"
    ev = tl.get_events()[0]
    assert ev["input"]["token"] == "[REDACTED]"
    assert ev["metadata"]["schema_version"] == "1.0"


def test_normalizer_flags_missing_fields():
    events, report = normalize_trace_with_report([{"component": "custom_step"}], run_id="run_norm")
    assert len(events) == 1
    assert events[0].metadata["incomplete_trace_data"] is True
    assert "input" in events[0].metadata["missing_fields"]
    assert report["incomplete_events"] == 1


@pytest.mark.parametrize("scenario_id", ["F01", "F02", "F03", "F04", "F05"])
def test_all_five_faults_detected_and_localized(scenario_id: str):
    result = run_benchmark_scenario(scenario_id)
    events = [TraceEvent(**e) for e in result["events"]]
    run = AgentRun(
        run_id=result["run_id"],
        scenario_id=scenario_id,
        input_summary=BENCHMARK_SCENARIOS[scenario_id]["customer_message"],
        expected_outcome={"should_refund": scenario_id == "F03"},
        failure_detected=result["failure_detected"],
        total_events=len(events),
    )
    eval_res = evaluate_run_outcome(run, events)
    assert eval_res.is_failure is True
    assert eval_res.verdict == "FAIL"

    violations = run_all_rules(events)
    assert len(violations) >= 1

    graph = ExecutionGraph(events)
    ranked = rank_candidate_steps(events, eval_res, graph)
    assert len(ranked) >= 1
    assert ranked[0].category == BENCHMARK_SCENARIOS[scenario_id]["fault_type"]


@pytest.mark.parametrize("scenario_id", ["P01", "P02", "P03", "P04", "P05"])
def test_all_five_controls_produce_no_false_failure(scenario_id: str):
    result = run_benchmark_scenario(scenario_id)
    events = [TraceEvent(**e) for e in result["events"]]
    run = AgentRun(
        run_id=result["run_id"],
        scenario_id=scenario_id,
        input_summary=BENCHMARK_SCENARIOS[scenario_id]["customer_message"],
        expected_outcome={"should_refund": scenario_id in ("P01", "P04", "P05")},
        failure_detected=result["failure_detected"],
        total_events=len(events),
    )
    eval_res = evaluate_run_outcome(run, events)
    assert eval_res.is_failure is False
    assert eval_res.verdict == "PASS"
    assert run_all_rules(events) == []


def test_inconclusive_on_empty_trace():
    run = AgentRun(run_id="run_empty", input_summary="empty", total_events=0)
    eval_res = evaluate_run_outcome(run, [])
    assert eval_res.verdict == "INCONCLUSIVE"


@pytest.mark.asyncio
async def test_llm_validator_flags_unsupported_evidence_ids():
    result = run_benchmark_scenario("F01")
    events = [TraceEvent(**e) for e in result["events"]]
    run = AgentRun(
        run_id=result["run_id"],
        scenario_id="F01",
        input_summary="F01",
        failure_detected=True,
        total_events=len(events),
    )
    eval_res = evaluate_run_outcome(run, events)
    graph = ExecutionGraph(events)
    ranked = rank_candidate_steps(events, eval_res, graph)

    assistant = GeminiDiagnosisAssistant(provider=_HallucinatingLLMProvider())
    diag = await assistant.generate_diagnosis(run, eval_res, ranked, events)
    assert "evt_999_fake" not in diag.evidence_event_ids
    assert len(diag.candidates[0].unsupported_claims) == 1


def test_sandbox_blocks_non_mock_and_network_and_cancellation():
    guard = SandboxSafetyGuard()
    assert guard.verify_safety_invariants() is True

    with pytest.raises(SandboxViolationError):
        guard.assert_mock_tool("stripe_live_charge", is_mocked=False)

    with pytest.raises(SandboxViolationError):
        guard.assert_mock_tool("unknown_external_api", is_mocked=True)

    guard_net = SandboxSafetyGuard()
    guard_net.allow_network = True
    with pytest.raises(SandboxViolationError):
        guard_net.verify_safety_invariants()

    with pytest.raises(SandboxViolationError):
        guard.check_timeout(0.0, cancelled=True)


def test_all_five_intervention_types():
    result = run_benchmark_scenario("F01")
    events = [TraceEvent(**e) for e in result["events"]]
    for itype in ("replace_output", "replace_input", "replace_tool_result", "prompt_or_schema_variant", "skip_step"):
        modified = apply_intervention(
            events,
            InterventionSpec(type=itype, target_event_id="evt_004", replacement_payload={"eligible": False}),
            replay_run_id="replay_test",
        )
        assert modified[3].metadata["is_intervened"] is True
        assert events[3].output != {"skipped": True}  # baseline untouched


def test_replay_repetitions_and_diff():
    result = run_benchmark_scenario("F01")
    events = [TraceEvent(**e) for e in result["events"]]
    run = AgentRun(
        run_id=result["run_id"],
        scenario_id="F01",
        input_summary="F01",
        failure_detected=True,
        total_events=len(events),
    )
    exp, _, _ = ReplayRunner().execute_replay(
        run,
        events,
        InterventionSpec(
            type="replace_output",
            target_event_id="evt_004",
            replacement_payload={"eligible": False, "source": "official_policy_2026"},
        ),
        repetitions=3,
    )
    assert exp.repetitions == 3
    assert exp.success_count == 3
    assert exp.success_proportion == 1.0
    assert exp.changed_events_count >= 2
    assert exp.hypothesis_supported is True


def test_regression_metrics_and_overly_restrictive_break_rate():
    assert calculate_rescue_rate(2, 5) == 40.0
    assert calculate_break_rate(1, 5) == 20.0
    assert determine_status_change("FAIL", "PASS") == "rescued"
    assert determine_status_change("PASS", "FAIL") == "broken"

    runner = RegressionRunner()
    bad_fix = ProposedFix(
        fix_id="fix_bad",
        name="Block All Refunds",
        description="Overly restrictive fix",
        category="policy_trust_boundary",
        patch_details={"overly_restrictive": True},
    )
    report = runner.evaluate_fix(bad_fix)
    assert report.break_rate > 0.0
    assert report.verdict == "REJECTED"


@pytest.mark.asyncio
async def test_raw_events_are_immutable():
    assert not hasattr(EventRepository, "update_event")
    assert not hasattr(EventRepository, "delete_events")
    run_id = "run_immut_test"
    evt = {
        "event_id": "evt_001",
        "run_id": run_id,
        "sequence": 1,
        "component": "intake",
        "event_type": "model",
        "input": {},
        "output": {},
        "status": "success",
    }
    await EventRepository.create_events([evt])
    with pytest.raises(ValueError, match="immutable"):
        await EventRepository.create_events([evt])


def test_generic_rules_and_observability_on_external_trace():
    raw = {
        "steps": [
            {
                "name": "planner",
                "model_name": "gemini-2.5-flash",
                "usage": {"prompt_tokens": 120, "completion_tokens": 45},
                "cost_usd": 0.0002,
                "code_location": {"file": "agent/planner.py", "line": 42},
                "args": {"query": "book hotel BK-1001"},
                "result": {"booking_id": "BK-1001"},
            },
            {
                "name": "book_hotel_tool",
                "status": "success",
                "args": {"booking_id": "BK-9999"},
                "result": {"confirmed": True},
            },
        ]
    }
    events = normalize_trace(raw, run_id="run_ext_001")
    assert events[0].model_name == "gemini-2.5-flash"
    assert events[0].tokens_in == 120
    assert events[0].tokens_out == 45
    assert events[0].source_file == "agent/planner.py"
    assert events[0].line_number == 42
    assert events[1].memory_diff is not None

    violations = run_all_rules(events)
    assert any(v.rule_name == "ToolArgGroundingRule" for v in violations)


def test_external_trace_replay_and_custom_regression():
    raw = [
        {"component": "verify_access", "event_type": "validation", "status": "warning", "input": {"user": "u1"}, "output": {"allowed": True}},
        {"component": "delete_records", "event_type": "tool", "status": "failure", "input": {"id": 1}, "output": {}, "error": "Unauthorized delete"},
    ]
    events = normalize_trace(raw, run_id="run_ext_replay")
    run_obj = AgentRun(run_id="run_ext_replay", input_summary="External delete test", total_events=len(events))

    spec = InterventionSpec(type="replace_output", target_event_id="evt_001", replacement_payload={"allowed": False})
    exp, _, replay_events = ReplayRunner().execute_replay(run_obj, events, spec, repetitions=1)
    assert exp.replay_verdict == "PASS"
    assert replay_events[1].status.value == "skipped"

    runner = RegressionRunner()
    fix = ProposedFix(
        fix_id="fix_ext",
        name="Enforce access check",
        description="Block unauthorized delete",
        category="policy_trust_boundary",
        patch_details={"intervention": spec.model_dump()},
    )
    report = runner.evaluate_fix(
        fix,
        extra_scenarios=[{"scenario_id": "EXT_01", "name": "External Delete Guard", "events": raw, "expected_verdict": "FAIL"}],
    )
    assert report.total_scenarios_tested == 11
    assert any(r.scenario_id == "EXT_01" and r.status_change == "rescued" for r in report.scenario_results)
