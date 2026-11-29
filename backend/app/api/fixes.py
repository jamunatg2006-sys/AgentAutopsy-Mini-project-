"""
Fixes, Regression & Benchmark REST API endpoints.
POST /api/fixes                  -> Save a FixVersion
GET  /api/fixes                  -> List saved FixVersions
POST /api/fixes/{fix_id}/evaluate -> Evaluate fix across F01-F05 and P01-P05
GET  /api/fixes/regression       -> Get latest regression evaluation report
GET  /api/metrics/benchmark      -> Compute Spec Section 11 benchmark metrics
"""

import uuid
from fastapi import APIRouter, HTTPException

from backend.app.db.repositories import FixVersionRepository, EvaluationRepository
from backend.app.evaluation.benchmark import run_benchmark_suite
from backend.app.evaluation.regression_runner import RegressionRunner
from backend.app.schemas.evaluation import CreateFixRequest, ProposedFix

router = APIRouter(tags=["Fixes & Evaluation"])


@router.post("/fixes", status_code=201)
async def create_fix(request: CreateFixRequest):
    """Save a proposed FixVersion."""
    fix = ProposedFix(
        fix_id=request.fix_id or f"fix_{uuid.uuid4().hex[:8]}",
        project_id=request.project_id,
        name=request.name,
        description=request.description,
        category=request.category,
        change_type=request.change_type,
        version=request.version,
        patch_details=request.patch_details,
    )
    payload = fix.model_dump(mode="json")
    await FixVersionRepository.save_fix(payload)
    return payload


@router.get("/fixes")
async def list_fixes():
    """List all saved FixVersions."""
    return await FixVersionRepository.list_fixes()


@router.post("/fixes/{fix_id}/evaluate")
async def evaluate_fix(fix_id: str):
    """Run a saved FixVersion across F01-F05 and P01-P05 and persist the evaluation."""
    fix_doc = await FixVersionRepository.get_fix(fix_id)
    if not fix_doc:
        raise HTTPException(status_code=404, detail=f"FixVersion '{fix_id}' not found.")

    fix = ProposedFix(**fix_doc)
    report = RegressionRunner().evaluate_fix(fix)
    payload = report.model_dump(mode="json")
    await EvaluationRepository.save_evaluation(payload)
    return payload


@router.get("/fixes/regression")
async def get_latest_regression():
    """Return the latest regression evaluation, or run the baseline trust-boundary fix evaluation."""
    evals = await EvaluationRepository.list_evaluations()
    if evals:
        return evals[0]

    default_fix = ProposedFix(
        fix_id="fix_trust_boundary_v1",
        name="Enforce Authoritative Policy Trust Boundary",
        description="Ignore customer override directives during refund eligibility validation.",
        category="policy_trust_boundary",
        change_type="guardrail",
        version="1.0.0",
    )
    await FixVersionRepository.save_fix(default_fix.model_dump(mode="json"))
    report = RegressionRunner().evaluate_fix(default_fix)
    payload = report.model_dump(mode="json")
    await EvaluationRepository.save_evaluation(payload)
    return payload


@router.get("/metrics/benchmark")
async def get_benchmark_metrics():
    """Run and return Spec Section 11 benchmark metrics and baseline comparisons."""
    return await run_benchmark_suite(write_doc=True)
