"""
Replay & Experiments REST API endpoints.
POST /api/experiments                  -> Launch isolated sandbox replay (sync or background task)
GET  /api/experiments/{experiment_id}  -> Fetch replay result, status, and event-level diff
GET  /api/experiments                  -> List recorded experiments
"""

import uuid
from typing import Optional
from fastapi import APIRouter, BackgroundTasks, HTTPException, Query

from backend.app.db.repositories import (
    RunRepository,
    EventRepository,
    ExperimentRepository,
    DiagnosisRepository,
)
from backend.app.replay.runner import ReplayRunner
from backend.app.replay.sandbox import SandboxViolationError
from backend.app.schemas.event import TraceEvent
from backend.app.schemas.experiment import CreateExperimentRequest, ReplayExperiment
from backend.app.schemas.run import AgentRun

router = APIRouter(prefix="/experiments", tags=["Replay & Experiments"])


async def _execute_and_persist_replay(
    exp_id: str,
    request: CreateExperimentRequest,
    baseline_run: AgentRun,
    baseline_events: list[TraceEvent],
) -> ReplayExperiment:
    """Execute replay in sandbox and persist experiment, replay run, and replay events."""
    runner = ReplayRunner()
    try:
        experiment, replay_run, replay_events = runner.execute_replay(
            baseline_run=baseline_run,
            baseline_events=baseline_events,
            intervention=request.intervention,
            repetitions=request.repetitions,
            diagnosis_id=request.diagnosis_id,
            experiment_id=exp_id,
        )
        await RunRepository.create_run(replay_run.model_dump(mode="json"))
        await EventRepository.create_events([e.model_dump(mode="json") for e in replay_events])

        exp_dict = experiment.model_dump(mode="json")
        await ExperimentRepository.save_experiment(exp_dict)

        diag = await DiagnosisRepository.get_diagnosis(request.diagnosis_id or request.run_id)
        if diag:
            exp_ids = list(diag.get("replay_experiment_ids") or [])
            if exp_id not in exp_ids:
                exp_ids.append(exp_id)
                diag["replay_experiment_ids"] = exp_ids
                await DiagnosisRepository.save_diagnosis(diag)

        return experiment
    except SandboxViolationError as exc:
        failed_exp = ReplayExperiment(
            experiment_id=exp_id,
            diagnosis_id=request.diagnosis_id,
            baseline_run_id=request.run_id,
            replay_run_id=f"failed_{exp_id}",
            intervention=request.intervention,
            status="failed",
            baseline_verdict="FAIL" if baseline_run.failure_detected else "PASS",
            replay_verdict="FAIL",
            hypothesis_supported=False,
            repetitions=request.repetitions,
            error=str(exc),
            sandbox_verified=False,
        )
        await ExperimentRepository.save_experiment(failed_exp.model_dump(mode="json"))
        raise


@router.post("")
async def create_experiment(request: CreateExperimentRequest, background_tasks: BackgroundTasks):
    """Launch a counterfactual sandbox replay experiment."""
    run_doc = await RunRepository.get_run(request.run_id)
    if not run_doc:
        raise HTTPException(status_code=404, detail=f"Run '{request.run_id}' not found.")

    events_docs = await EventRepository.get_events_by_run_id(request.run_id)
    if not events_docs:
        raise HTTPException(status_code=404, detail=f"No trace events found for run '{request.run_id}'.")

    baseline_events = [TraceEvent(**e) for e in events_docs]
    target_event = next((e for e in baseline_events if e.event_id == request.intervention.target_event_id), None)
    if not target_event:
        raise HTTPException(
            status_code=404,
            detail=f"Target event '{request.intervention.target_event_id}' not found in run '{request.run_id}'.",
        )

    baseline_run = AgentRun(**run_doc)
    exp_id = f"exp_{uuid.uuid4().hex[:8]}"

    if request.run_async:
        queued = ReplayExperiment(
            experiment_id=exp_id,
            diagnosis_id=request.diagnosis_id,
            baseline_run_id=request.run_id,
            replay_run_id=f"pending_{exp_id}",
            intervention=request.intervention,
            status="queued",
            baseline_verdict="FAIL" if baseline_run.failure_detected else "PASS",
            replay_verdict="PENDING",
            repetitions=request.repetitions,
        )
        await ExperimentRepository.save_experiment(queued.model_dump(mode="json"))
        background_tasks.add_task(_execute_and_persist_replay, exp_id, request, baseline_run, baseline_events)
        return queued.model_dump(mode="json")

    try:
        experiment = await _execute_and_persist_replay(exp_id, request, baseline_run, baseline_events)
        replay_events = await EventRepository.get_events_by_run_id(experiment.replay_run_id)
        return {
            **experiment.model_dump(mode="json"),
            "replay_events": replay_events,
        }
    except SandboxViolationError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("")
async def list_experiments(run_id: Optional[str] = Query(None)):
    """List replay experiments, optionally filtered by baseline_run_id."""
    return await ExperimentRepository.list_experiments(baseline_run_id=run_id)


@router.get("/{experiment_id}")
async def get_experiment(experiment_id: str):
    """Fetch replay experiment status, summary, and baseline vs replay events."""
    exp = await ExperimentRepository.get_experiment(experiment_id)
    if not exp:
        raise HTTPException(status_code=404, detail=f"Experiment '{experiment_id}' not found.")

    baseline_events = await EventRepository.get_events_by_run_id(exp["baseline_run_id"])
    replay_events = await EventRepository.get_events_by_run_id(exp["replay_run_id"])
    return {
        **exp,
        "baseline_events": baseline_events,
        "replay_events": replay_events,
    }
