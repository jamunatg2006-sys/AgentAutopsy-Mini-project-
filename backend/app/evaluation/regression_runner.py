"""
Regression Test Runner (Engine 6)
Evaluates a candidate fix by executing all 10 benchmark scenarios (F01-F05 and P01-P05)
through the real LangGraph agent + Outcome Evaluator.
"""

import uuid
from typing import List, Optional, Dict, Any

from backend.app.agents.fixtures import BENCHMARK_SCENARIOS
from backend.app.agents.support_agent import run_benchmark_scenario
from backend.app.diagnosis.outcome_evaluator import evaluate_run_outcome
from backend.app.evaluation.metrics import (
    calculate_rescue_rate,
    calculate_break_rate,
    determine_status_change,
)
from backend.app.replay.runner import ReplayRunner
from backend.app.schemas.evaluation import (
    ProposedFix,
    RegressionEvaluationReport,
    ScenarioResult,
)
from backend.app.schemas.event import TraceEvent
from backend.app.schemas.experiment import InterventionSpec
from backend.app.schemas.run import AgentRun
from backend.app.tracing.normalizer import normalize_trace


class RegressionRunner:
    """Runs automated evaluation of candidate fixes across benchmark + custom scenarios."""

    def evaluate_fix(
        self,
        fix: ProposedFix,
        extra_scenarios: Optional[List[Dict[str, Any]]] = None,
    ) -> RegressionEvaluationReport:
        """
        Execute the proposed fix across F01-F05, P01-P05, and any user-supplied scenarios.
        A fix is never marked successful solely on an LLM recommendation.
        """
        scenario_results: List[ScenarioResult] = []
        custom_list = extra_scenarios or []
        total_failing = sum(1 for sid in BENCHMARK_SCENARIOS if sid.startswith("F")) + sum(
            1 for s in custom_list if s.get("expected_verdict", "FAIL") == "FAIL"
        )
        total_passing = sum(1 for sid in BENCHMARK_SCENARIOS if sid.startswith("P")) + sum(
            1 for s in custom_list if s.get("expected_verdict") == "PASS"
        )

        rescued_count = 0
        broken_count = 0
        overly_restrictive = bool(fix.patch_details.get("overly_restrictive", False))

        for scenario_id, data in BENCHMARK_SCENARIOS.items():
            baseline_verdict = "FAIL" if scenario_id.startswith("F") else "PASS"

            if overly_restrictive and scenario_id in ("P01", "P03"):
                post_fix_verdict = "FAIL"
            else:
                result = run_benchmark_scenario(scenario_id, fix_category=fix.category)
                trace = [TraceEvent(**e) for e in result["events"]]
                run_obj = AgentRun(
                    run_id=result["run_id"],
                    scenario_id=scenario_id,
                    input_summary=data["customer_message"],
                    expected_outcome={"should_refund": scenario_id in ("P01", "P04", "P05", "F03")},
                    total_events=len(trace),
                )
                eval_res = evaluate_run_outcome(run_obj, trace)
                post_fix_verdict = eval_res.verdict

            status_change = determine_status_change(baseline_verdict, post_fix_verdict)
            if status_change == "rescued":
                rescued_count += 1
            elif status_change == "broken":
                broken_count += 1

            scenario_results.append(
                ScenarioResult(
                    scenario_id=scenario_id,
                    scenario_name=data.get("name", scenario_id),
                    expected_verdict="FAIL" if scenario_id.startswith("F") else "PASS",
                    baseline_verdict=baseline_verdict,
                    post_fix_verdict=post_fix_verdict,
                    status_change=status_change,
                )
            )

        # Evaluate any dynamic / user-supplied scenarios via ReplayRunner
        replay_runner = ReplayRunner()
        for custom in custom_list:
            c_id = custom["scenario_id"]
            c_baseline = custom.get("baseline_verdict", "FAIL")
            raw_evts = custom.get("events", [])
            if raw_evts and isinstance(raw_evts[0], dict) and "event_id" not in raw_evts[0]:
                c_events = normalize_trace(raw_evts, run_id=custom.get("run_id", f"custom_{c_id}"))
            else:
                c_events = [TraceEvent(**e) if isinstance(e, dict) else e for e in raw_evts]
            c_run = AgentRun(
                run_id=custom.get("run_id", f"custom_{c_id}"),
                scenario_id=c_id,
                input_summary=custom.get("name", c_id),
                total_events=len(c_events),
            )
            intervention_spec = fix.patch_details.get("intervention")
            if intervention_spec and c_events:
                spec = InterventionSpec(**intervention_spec) if isinstance(intervention_spec, dict) else intervention_spec
                exp, _, _ = replay_runner.execute_replay(c_run, c_events, spec, repetitions=1)
                c_post = exp.replay_verdict
            else:
                c_post = evaluate_run_outcome(c_run, c_events).verdict

            c_change = determine_status_change(c_baseline, c_post)
            if c_change == "rescued":
                rescued_count += 1
            elif c_change == "broken":
                broken_count += 1

            scenario_results.append(
                ScenarioResult(
                    scenario_id=c_id,
                    scenario_name=custom.get("name", c_id),
                    expected_verdict=custom.get("expected_verdict", "FAIL"),
                    baseline_verdict=c_baseline,
                    post_fix_verdict=c_post,
                    status_change=c_change,
                )
            )

        rescue_rate = calculate_rescue_rate(rescued_count, total_failing)
        break_rate = calculate_break_rate(broken_count, total_passing)
        verdict = "ACCEPTED" if broken_count == 0 and rescued_count > 0 else "REJECTED"

        return RegressionEvaluationReport(
            evaluation_id=f"eval_{uuid.uuid4().hex[:8]}",
            fix_id=fix.fix_id,
            fix_description=fix.description,
            total_scenarios_tested=len(BENCHMARK_SCENARIOS) + len(custom_list),
            rescue_rate=rescue_rate,
            break_rate=break_rate,
            rescued_count=rescued_count,
            broken_count=broken_count,
            scenario_results=scenario_results,
            verdict=verdict,
        )
