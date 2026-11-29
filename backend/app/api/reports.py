"""
Forensic Reports REST API endpoint.
GET /api/reports/{run_id} -> Return structured JSON + Markdown autopsy report
"""

from fastapi import APIRouter, HTTPException

from backend.app.db.repositories import (
    RunRepository,
    DiagnosisRepository,
    ExperimentRepository,
    EvaluationRepository,
)
from backend.app.reports.generator import ReportGenerator
from backend.app.schemas.diagnosis import AutopsyDiagnosis
from backend.app.schemas.evaluation import RegressionEvaluationReport
from backend.app.schemas.experiment import ReplayExperiment
from backend.app.schemas.run import AgentRun

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/{run_id}")
async def get_report(run_id: str):
    """
    Generate and return JSON + Markdown Forensic Report for the given run_id,
    separating Observed / Detected / Hypothesis / Replay-supported findings.
    """
    run_doc = await RunRepository.get_run(run_id)
    if not run_doc:
        raise HTTPException(status_code=404, detail=f"Run '{run_id}' not found.")

    run_obj = AgentRun(**run_doc)

    diag_doc = await DiagnosisRepository.get_diagnosis(run_id)
    diagnosis = AutopsyDiagnosis(**diag_doc) if diag_doc else None

    exps = await ExperimentRepository.list_experiments(baseline_run_id=run_id)
    experiment = ReplayExperiment(**exps[0]) if exps else None

    evals = await EvaluationRepository.list_evaluations()
    evaluation = RegressionEvaluationReport(**evals[0]) if evals else None

    json_report = ReportGenerator.generate_json_report(
        run=run_obj,
        diagnosis=diagnosis,
        experiment=experiment,
        evaluation=evaluation,
    )
    markdown = ReportGenerator.generate_markdown_report(
        run=run_obj,
        diagnosis=diagnosis,
        experiment=experiment,
        evaluation=evaluation,
    )

    return {
        "run_id": run_id,
        "json_report": json_report,
        "markdown": markdown,
    }
