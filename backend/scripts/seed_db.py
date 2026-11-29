"""
Seed script for Agent Autopsy.
Generates deterministic sample_traces/ JSON files for all 10 scenarios (F01-F05, P01-P05)
and optionally seeds MongoDB (or in-memory store).

Usage:
  python -m backend.scripts.seed_db
"""

import asyncio
import json
from pathlib import Path
from typing import Dict, Any

from backend.app.agents.fixtures import BENCHMARK_SCENARIOS
from backend.app.agents.support_agent import run_benchmark_scenario
from backend.app.db.mongodb import connect_db, close_db, get_db
from backend.app.db.repositories import RunRepository, EventRepository

SAMPLE_TRACES_DIR = Path(__file__).resolve().parents[2] / "sample_traces"


def generate_sample_traces() -> Dict[str, Dict[str, Any]]:
    """Run all 10 scenarios and write deterministic JSON trace files to sample_traces/."""
    SAMPLE_TRACES_DIR.mkdir(parents=True, exist_ok=True)
    generated: Dict[str, Dict[str, Any]] = {}

    for scenario_id, meta in BENCHMARK_SCENARIOS.items():
        result = run_benchmark_scenario(scenario_id)
        payload = {
            "run_id": f"run_{scenario_id.lower()}_seed",
            "scenario_id": scenario_id,
            "agent_id": "agent_support_v2",
            "agent_name": "CustomerSupportAgent-v2",
            "status": "failed" if result["failure_detected"] else "completed",
            "failure_detected": result["failure_detected"],
            "verdict": result["verdict"],
            "input_summary": meta["customer_message"],
            "task_input": {
                "order_id": meta["order_id"],
                "customer_message": meta["customer_message"],
            },
            "expected_outcome": {
                "expected_verdict": meta["expected_verdict"],
                "should_refund": scenario_id in ("P01", "P04"),
            },
            "actual_outcome": {"verdict": result["verdict"]},
            "total_events": result["total_events"],
            "start_time": result["start_time"],
            "end_time": result["end_time"],
            "tags": {"fault_type": meta["fault_type"]},
            "events": [
                {**evt, "run_id": f"run_{scenario_id.lower()}_seed"}
                for evt in result["events"]
            ],
        }
        out_path = SAMPLE_TRACES_DIR / f"{scenario_id}.json"
        out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
        generated[scenario_id] = payload

    return generated


async def seed_database() -> None:
    """Connect to DB and seed all 10 sample traces if not already present."""
    generated = generate_sample_traces()
    await connect_db()
    try:
        for scenario_id, payload in generated.items():
            run_id = payload["run_id"]
            existing = await RunRepository.get_run(run_id)
            if existing:
                continue
            events = payload["events"]
            run_doc = {k: v for k, v in payload.items() if k != "events"}
            await RunRepository.create_run(run_doc)
            await EventRepository.create_events(events)
        storage = "mongodb" if get_db() is not None else "memory"
        print(f"Seeded {len(generated)} scenario traces into {storage} and {SAMPLE_TRACES_DIR}.")
    finally:
        await close_db()


if __name__ == "__main__":
    asyncio.run(seed_database())
