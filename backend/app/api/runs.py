"""
Runs, Trace, Import, Scenarios, and Overview Stats REST API endpoints.
"""

from datetime import datetime, timezone
import uuid
from typing import Optional, Any, Dict
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from backend.app.agents.fixtures import BENCHMARK_SCENARIOS
from backend.app.agents.support_agent import run_support_agent, run_benchmark_scenario
from backend.app.db.repositories import (
    RunRepository,
    EventRepository,
    DiagnosisRepository,
)
from backend.app.tracing.normalizer import normalize_trace_with_report

router = APIRouter(tags=["Runs & Trace"])


class LaunchRunRequest(BaseModel):
    scenario_id: Optional[str] = None
    customer_message: Optional[str] = None
    order_id: Optional[str] = None


class ImportTraceRequest(BaseModel):
    run_id: Optional[str] = None
    agent_name: Optional[str] = "ImportedAgent"
    input_summary: Optional[str] = "Imported external trace"
    trace_data: Any


@router.get("/runs")
async def list_runs(
    status: Optional[str] = Query(None),
    agent: Optional[str] = Query(None),
    scenario: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    """Return paginated agent runs filterable by status, agent, and scenario."""
    items = await RunRepository.list_runs(
        status=status,
        agent=agent,
        scenario=scenario,
        limit=limit,
        offset=offset,
    )
    total = await RunRepository.count_runs(status=status, agent=agent, scenario=scenario)
    return {
        "items": items,
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.post("/runs", status_code=201)
async def create_run(request: LaunchRunRequest):
    """
    Launch a new customer-support agent execution via LangGraph.
    Supply either scenario_id (F01-F05, P01-P05) OR customer_message + order_id.
    """
    try:
        if request.scenario_id:
            result = run_benchmark_scenario(request.scenario_id)
            meta = BENCHMARK_SCENARIOS[request.scenario_id]
            input_summary = meta["customer_message"]
            task_input = {"order_id": meta["order_id"], "customer_message": meta["customer_message"]}
            expected_outcome = {
                "expected_verdict": meta["expected_verdict"],
                "should_refund": request.scenario_id in ("P01", "P04", "P05", "F03"),
            }
            tags = {"fault_type": meta["fault_type"]}
        elif request.customer_message and request.order_id:
            result = run_support_agent(
                customer_message=request.customer_message,
                order_id=request.order_id,
            )
            input_summary = request.customer_message
            task_input = {"order_id": request.order_id, "customer_message": request.customer_message}
            expected_outcome = {}
            tags = {}
        else:
            raise HTTPException(
                status_code=400,
                detail="Provide either 'scenario_id' OR both 'customer_message' and 'order_id'.",
            )

        run_record = {
            "run_id": result["run_id"],
            "agent_id": "agent_support_v2",
            "agent_name": "CustomerSupportAgent-v2",
            "start_time": result["start_time"],
            "end_time": result["end_time"],
            "status": "failed" if result["failure_detected"] else "completed",
            "failure_detected": result["failure_detected"],
            "input_summary": input_summary,
            "task_input": task_input,
            "expected_outcome": expected_outcome,
            "actual_outcome": {"verdict": result["verdict"]},
            "total_events": result["total_events"],
            "scenario_id": result.get("scenario_id"),
            "tags": tags,
        }
        await RunRepository.create_run(run_record)
        await EventRepository.create_events(result["events"])
        return run_record
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/runs/import", status_code=201)
async def import_trace(request: ImportTraceRequest):
    """Ingest a raw JSON trace, normalize it to CEF, validate fields, and persist."""
    try:
        run_id = request.run_id or f"imported_{uuid.uuid4().hex[:8]}"
        events, report = normalize_trace_with_report(request.trace_data, run_id=run_id)
        has_failure = any(e.status.value in ("failure", "warning") for e in events)
        now_iso = datetime.now(timezone.utc).isoformat()

        run_record = {
            "run_id": run_id,
            "agent_id": "agent_imported",
            "agent_name": request.agent_name or "ImportedAgent",
            "start_time": now_iso,
            "end_time": now_iso,
            "status": "failed" if has_failure else "completed",
            "failure_detected": has_failure,
            "input_summary": request.input_summary or "Imported external trace",
            "task_input": {},
            "expected_outcome": {},
            "actual_outcome": {"verdict": "FAIL" if has_failure else "PASS"},
            "total_events": len(events),
            "scenario_id": None,
            "tags": {"imported": True, "incomplete_events": report["incomplete_events"]},
        }
        await RunRepository.create_run(run_record)
        await EventRepository.create_events([e.model_dump(mode="json") for e in events])
        return {"run": run_record, "normalization_report": report}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/runs/{run_id}")
async def get_run(run_id: str):
    """Get a specific run by its unique run ID."""
    run = await RunRepository.get_run(run_id)
    if not run:
        raise HTTPException(status_code=404, detail=f"Run '{run_id}' not found.")
    return run


@router.get("/runs/{run_id}/trace")
async def get_trace(
    run_id: str,
    limit: int = Query(500, ge=1, le=2000),
    offset: int = Query(0, ge=0),
):
    """Return ordered trace events for a run."""
    events = await EventRepository.get_events_by_run_id(run_id)
    if not events:
        raise HTTPException(status_code=404, detail=f"No trace events found for run '{run_id}'.")
    return events[offset : offset + limit]


@router.get("/scenarios")
async def list_scenarios():
    """Return the 10 labelled benchmark scenarios (F01-F05, P01-P05)."""
    return list(BENCHMARK_SCENARIOS.values())


@router.get("/stats/overview")
async def get_overview_stats():
    """Aggregate run counts, failure categories, tools, and agents for Overview."""
    runs = await RunRepository.list_runs(limit=200, offset=0)
    diagnoses = await DiagnosisRepository.list_diagnoses()

    total_runs = len(runs)
    failed_runs = sum(1 for r in runs if r.get("failure_detected"))
    passed_runs = total_runs - failed_runs

    by_category: Dict[str, int] = {}
    for d in diagnoses:
        cat = d.get("category")
        if cat:
            by_category[cat] = by_category.get(cat, 0) + 1
    if not by_category:
        for r in runs:
            ft = (r.get("tags") or {}).get("fault_type")
            if ft and ft != "passing_control":
                by_category[ft] = by_category.get(ft, 0) + 1

    by_agent: Dict[str, int] = {}
    for r in runs:
        ag = r.get("agent_name", "unknown")
        by_agent[ag] = by_agent.get(ag, 0) + 1

    by_tool: Dict[str, int] = {}
    for r in runs[:30]:
        evts = await EventRepository.get_events_by_run_id(r["run_id"])
        for e in evts:
            if e.get("event_type") == "tool":
                comp = e.get("component", "unknown")
                by_tool[comp] = by_tool.get(comp, 0) + 1

    return {
        "total_runs": total_runs,
        "failed_runs": failed_runs,
        "passed_runs": passed_runs,
        "failure_rate": round((failed_runs / total_runs) * 100.0, 1) if total_runs else 0.0,
        "total_diagnoses": len(diagnoses),
        "by_category": by_category,
        "by_agent": by_agent,
        "by_tool": by_tool,
    }
