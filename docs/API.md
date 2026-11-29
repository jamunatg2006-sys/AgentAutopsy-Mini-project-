# Agent Autopsy — REST API Reference

Base URL: `http://localhost:8000` (API routes prefixed with `/api`).

## Health
- `GET /health` — Returns `{"status": "ok", "version": "1.0.0", "storage": "memory" | "mongodb"}`.

## Runs & Traces
- `POST /api/runs` — Launch LangGraph agent (`{"scenario_id": "F01"}` or `{"customer_message": "...", "order_id": "SYN-1042"}`).
- `GET /api/runs?status=&agent=&scenario=&limit=50&offset=0` — Paginated, filterable run list (`{"items": [...], "total": N, "limit": ..., "offset": ...}`).
- `GET /api/runs/{run_id}` — Fetch run summary.
- `GET /api/runs/{run_id}/trace` — Fetch ordered immutable `TraceEvent[]`.
- `POST /api/runs/import` — Normalize and persist an external JSON trace (`{"agent_name": "...", "trace_data": [...]}`).
- `GET /api/scenarios` — List all 10 benchmark scenarios (`F01–F05`, `P01–P05`).
- `GET /api/stats/overview` — Aggregate run counts, failure rate, categories, tools, and agents.

## Autopsy & Diagnosis
- `POST /api/runs/{run_id}/autopsy` — Execute Engines 2–4 and persist `AutopsyDiagnosis`.
- `GET /api/diagnoses/{diagnosis_id}` — Fetch diagnosis by `diagnosis_id` or `run_id`.

## Replay Lab & Experiments
- `POST /api/experiments` — Run isolated sandbox replay (`run_id`, `intervention`, `repetitions`, optional `run_async: true`).
- `GET /api/experiments/{experiment_id}` — Fetch experiment status (`queued`/`running`/`done`/`failed`), metrics, and baseline vs replay events.
- `GET /api/experiments?run_id=` — List replay experiments.

## Fixes, Regression & Benchmark
- `POST /api/fixes` — Save a `FixVersion`.
- `GET /api/fixes` — List saved `FixVersion`s.
- `POST /api/fixes/{fix_id}/evaluate` — Evaluate fix across `F01–F05` and `P01–P05`.
- `GET /api/fixes/regression` — Fetch latest regression evaluation report.
- `GET /api/metrics/benchmark` — Compute Spec Section 11 benchmark metrics and baseline comparisons.

## Reports
- `GET /api/reports/{run_id}` — Return `{"run_id": ..., "json_report": ..., "markdown": ...}` separating `Observed`, `Detected`, `Hypothesis`, and `Replay-supported` findings.
