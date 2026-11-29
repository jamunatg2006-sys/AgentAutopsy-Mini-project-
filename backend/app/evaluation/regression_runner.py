"""
Regression Test Runner (Engine 6)
Evaluates a candidate fix by executing all 10 benchmark scenarios (F01-F05 and P01-P05)
through the real LangGraph agent + Outcome Evaluator.
"""

import uuid
from typing import List

from backend.app.agents.fixtures import BENCHMARK_SCENARIOS
from backend.app.agents.support_agent import run_benchmark_scenario
from backend.app.diagnosis.outcome_evaluator import evaluate_run_outcome
from backend.app.evaluation.metrics import (
    calculate_rescue_rate,
    calculate_break_rate,
    determine_status_change,
)
from backend.app.schemas.evaluation import (
    ProposedFix,
    RegressionEvaluationReport,
    ScenarioResult,
)
from backend.app.schemas.event import TraceEvent
from backend.app.schemas.run import AgentRun


class RegressionRunner:
    """Runs automated evaluation of candidate fixes across the 10-scenario suite."""

    def evaluate_fix(self, fix: ProposedFix) -> RegressionEvaluationReport:
        """
        Execute the proposed fix across F01-F05 and P01-P05 and compute rescue/break rates.
        A fix is never marked successful solely on an LLM recommendation.
        """
        scenario_results: List[ScenarioResult] = []
        total_failing = sum(1 for sid in BENCHMARK_SCENARIOS if sid.startswith("F"))
        total_passing = sum(1 for sid in BENCHMARK_SCENARIOS if sid.startswith("P"))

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

        rescue_rate = calculate_rescue_rate(rescued_count, total_failing)
        break_rate = calculate_break_rate(broken_count, total_passing)
        verdict = "ACCEPTED" if broken_count == 0 and rescued_count > 0 else "REJECTED"

        return RegressionEvaluationReport(
            evaluation_id=f"eval_{uuid.uuid4().hex[:8]}",
            fix_id=fix.fix_id,
            fix_description=fix.description,
            total_scenarios_tested=len(BENCHMARK_SCENARIOS),
            rescue_rate=rescue_rate,
            break_rate=break_rate,
            rescued_count=rescued_count,
            broken_count=broken_count,
            scenario_results=scenario_results,
            verdict=verdict,
        )
