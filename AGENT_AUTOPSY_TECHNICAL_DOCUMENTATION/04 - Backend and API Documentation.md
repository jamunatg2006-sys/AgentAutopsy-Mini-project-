# 04 – Backend and API Documentation

All API routers are mounted in `backend/app/main.py` under `/api` (except `/health` at root).

---

## 1. Complete API Reference Table

| Method | Endpoint | Purpose | Request Body | Response | Backend File & Function | DB Interaction | Frontend Caller |
|---|---|---|---|---|---|---|---|
| `GET` | `/health` | Health & DB status | — | `{status, version, storage}` | `main.py` → `health()` | Checks `is_memory_fallback()` | `Header.tsx` (`fetchHealth`) |
| `GET` | `/api/runs` | Paginated run list | Query: `status`, `agent`, `scenario`, `limit`, `offset` | `{items, total, limit, offset}` | `runs.py` → `list_runs()` | `RunRepository.list_runs`, `count_runs` | `App.tsx` (`fetchRuns`) |
| `POST` | `/api/runs` | Run LangGraph agent | `{scenario_id}` or `{customer_message, order_id}` | `AgentRun` JSON (`201`) | `runs.py` → `create_run()` | `RunRepository.create_run`, `EventRepository.create_events` | `ScenarioLauncherModal.tsx` |
| `POST` | `/api/runs/import` | Import & normalize raw JSON | `{run_id?, agent_name?, input_summary?, trace_data}` | `{run, normalization_report}` (`201`) | `runs.py` → `import_trace()` | `RunRepository.create_run`, `EventRepository.create_events` | `TraceUploadModal.tsx` |
| `GET` | `/api/runs/{run_id}` | Get single run | — | `AgentRun` JSON | `runs.py` → `get_run()` | `RunRepository.get_run` | `runService.ts` |
| `GET` | `/api/runs/{run_id}/trace` | Get ordered trace events | Query: `limit`, `offset` | `TraceEvent[]` | `runs.py` → `get_trace()` | `EventRepository.get_events_by_run_id` | `App.tsx` (`fetchRunTrace`) |
| `GET` | `/api/scenarios` | List 10 benchmark scenarios | — | `BenchmarkScenario[]` | `runs.py` → `list_scenarios()` | Reads `BENCHMARK_SCENARIOS` | `ScenarioLauncherModal.tsx` |
| `GET` | `/api/stats/overview` | Aggregate dashboard KPIs | — | `{total_runs, failed_runs, ...}` | `runs.py` → `get_overview_stats()` | `RunRepository`, `DiagnosisRepository`, `EventRepository` | `CommandCenterPage.tsx` |
| `POST` | `/api/runs/{run_id}/autopsy` | Run 4-stage diagnosis | — | `AutopsyDiagnosis` JSON | `autopsy.py` → `analyze_run()` | Reads Run/Events; saves via `DiagnosisRepository` | `AutopsyWorkspace.tsx` (`runAutopsy`) |
| `GET` | `/api/diagnoses/{id}` | Fetch saved diagnosis | — | `AutopsyDiagnosis` JSON | `autopsy.py` → `get_diagnosis()` | `DiagnosisRepository.get_diagnosis` | `App.tsx` (`fetchDiagnosis`) |
| `POST` | `/api/experiments` | Run isolated sandbox replay | `CreateExperimentRequest` | `ReplayExperiment` JSON | `experiments.py` → `create_experiment()` | Saves experiment, replay run & events | `ReplayLabDiff.tsx` |
| `GET` | `/api/experiments/{id}` | Fetch experiment & diff | — | `ReplayExperiment` JSON | `experiments.py` → `get_experiment()` | `ExperimentRepository.get_experiment` | `replayService.ts` |
| `GET` | `/api/experiments` | List experiments | Query: `baseline_run_id?` | `ReplayExperiment[]` | `experiments.py` → `list_experiments()` | `ExperimentRepository.list_experiments` | — |
| `POST` | `/api/fixes` | Save a `ProposedFix` | `CreateFixRequest` | `ProposedFix` JSON (`201`) | `fixes.py` → `create_fix()` | `FixVersionRepository.save_fix` | `RegressionMatrix.tsx` |
| `GET` | `/api/fixes` | List saved fixes | — | `ProposedFix[]` | `fixes.py` → `list_fixes()` | `FixVersionRepository.list_fixes` | — |
| `POST` | `/api/fixes/{fix_id}/evaluate` | Run 10-scenario regression | — | `RegressionEvaluationReport` | `fixes.py` → `evaluate_fix()` | `EvaluationRepository.save_evaluation` | `RegressionMatrix.tsx` |
| `GET` | `/api/fixes/regression` | Get latest regression report | — | `RegressionEvaluationReport` | `fixes.py` → `get_latest_regression()` | `EvaluationRepository.list_evaluations` | `RegressionMatrix.tsx` |
| `GET` | `/api/metrics/benchmark` | Compute benchmark accuracy | — | Benchmark metrics dict | `fixes.py` → `get_benchmark_metrics()` | Runs `run_benchmark_suite()` | — |
| `GET` | `/api/reports/{run_id}` | Generate JSON + MD report | — | `{run_id, json_report, markdown}` | `reports.py` → `get_report()` | Reads Run, Diagnosis, Experiment, Evaluation | `ForensicReportPage.tsx` |

---

## 2. Core Backend Functions Explained

- **`lifespan(app)` (`backend/app/main.py`):** Runs `connect_db()` on server startup and `close_db()` on shutdown; configures `CORSMiddleware` from `settings.cors_origins_list`.
- **`create_run(request)` (`backend/app/api/runs.py`):** Calls `run_benchmark_scenario` or `run_support_agent` (LangGraph `StateGraph`), builds the `AgentRun` dict, and persists both run and events. Raises `HTTPException(400)` if neither `scenario_id` nor `customer_message + order_id` is supplied.
- **`import_trace(request)` (`backend/app/api/runs.py`):** Calls `normalize_trace_with_report(request.trace_data, run_id)`, detects `failure_detected`, persists run + immutable events, and returns both `run` and `normalization_report`.
- **`analyze_run(run_id)` (`backend/app/api/autopsy.py`):** Executes the 4-stage pipeline: `evaluate_run_outcome` → `ExecutionGraph` → `rank_candidate_steps` → `GeminiDiagnosisAssistant.generate_diagnosis`, then saves to `DiagnosisRepository`.
- **`create_experiment(request)` (`backend/app/api/experiments.py`):** Validates `baseline_run` + `baseline_events`, invokes `ReplayRunner.execute_replay`, catches `SandboxViolationError` (HTTP `403`), and persists `ReplayExperiment` + `replay_run` + `replay_events`.
