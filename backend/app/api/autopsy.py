"""
Autopsy & Investigation REST API endpoints.
POST /api/runs/{run_id}/autopsy     -> Run full investigation pipeline
GET  /api/diagnoses/{diagnosis_id}   -> Retrieve saved diagnosis (by diagnosis_id or run_id)
"""

from fastapi import APIRouter, HTTPException

from backend.app.db.repositories import RunRepository, EventRepository, DiagnosisRepository
from backend.app.dependency.graph_builder import ExecutionGraph
from backend.app.diagnosis.llm_assistant import GeminiDiagnosisAssistant
from backend.app.diagnosis.outcome_evaluator import evaluate_run_outcome
from backend.app.diagnosis.ranker import rank_candidate_steps
from backend.app.schemas.event import TraceEvent
from backend.app.schemas.run import AgentRun

router = APIRouter(tags=["Autopsy & Investigation"])


@router.post("/runs/{run_id}/autopsy")
async def analyze_run(run_id: str):
    """
    Run the 4-stage investigation pipeline (evaluate -> graph -> rank -> LLM)
    and persist an AutopsyDiagnosis.
    """
    run_doc = await RunRepository.get_run(run_id)
    if not run_doc:
        raise HTTPException(status_code=404, detail=f"Run '{run_id}' not found.")

    events_docs = await EventRepository.get_events_by_run_id(run_id)
    trace = [TraceEvent(**e) for e in events_docs]
    run_obj = AgentRun(**run_doc)

    evaluation = evaluate_run_outcome(run_obj, trace)
    graph = ExecutionGraph(trace)
    candidates = rank_candidate_steps(trace, evaluation, graph)

    assistant = GeminiDiagnosisAssistant()
    diagnosis = await assistant.generate_diagnosis(
        run=run_obj,
        eval_result=evaluation,
        ranked_candidates=candidates,
        events=trace,
    )

    payload = diagnosis.model_dump(mode="json")
    await DiagnosisRepository.save_diagnosis(payload)
    return payload


@router.get("/diagnoses/{diagnosis_id}")
async def get_diagnosis(diagnosis_id: str):
    """Retrieve saved diagnosis by diagnosis_id or run_id."""
    diagnosis = await DiagnosisRepository.get_diagnosis(diagnosis_id)
    if not diagnosis:
        raise HTTPException(
            status_code=404,
            detail=f"No diagnosis found for '{diagnosis_id}'. Run POST /api/runs/{{run_id}}/autopsy first.",
        )
    return diagnosis
