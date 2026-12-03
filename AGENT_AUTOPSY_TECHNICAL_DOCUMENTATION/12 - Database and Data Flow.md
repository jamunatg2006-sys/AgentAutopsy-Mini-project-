# 12 – Database and Data Flow

---

## 1. Database Technology & Fallback (`backend/app/db/mongodb.py`)
- **Primary DB:** MongoDB via async `motor` (`AsyncIOMotorClient`).
- **Automatic Fallback:** If MongoDB is unreachable at startup (`connect_db()`), `_use_memory_fallback = True` switches all repositories seamlessly to thread-safe in-memory Python dictionaries so tests and local demos never crash.

---

## 2. Exact Collections & Indexes (`_ensure_indexes` in `mongodb.py` & `repositories.py`)

| Collection | Repository Class | Unique / Query Indexes | What Is Stored |
|---|---|---|---|
| `projects` | `ProjectRepository` | `project_id` (unique) | Project metadata |
| `agents` | `AgentRepository` | `agent_id` (unique) | Registered agent metadata |
| `runs` | `RunRepository` | `run_id` (unique), `start_time` (-1) | `AgentRun` summary, status, `failure_detected`, `tags` |
| `events` | `EventRepository` | `(run_id, sequence)` (unique) | **Immutable** CEF `TraceEvent`s (no update/delete methods exist) |
| `diagnoses` | `DiagnosisRepository` | `diagnosis_id` (unique), `run_id` | `AutopsyDiagnosis` + ranked candidates |
| `experiments` | `ExperimentRepository` | `experiment_id` (unique), `baseline_run_id` | `ReplayExperiment` + `event_diff` + verdicts |
| `fix_versions` | `FixVersionRepository` | `fix_id` (unique) | `ProposedFix` definitions & `patch_details` |
| `evaluations` | `EvaluationRepository` | `evaluation_id` (unique), `fix_id` | `RegressionEvaluationReport` (Rescue/Break rates) |

*(Note: Forensic reports are **generated dynamically** on `GET /api/reports/{run_id}` by `ReportGenerator` from `runs`, `diagnoses`, `experiments`, and `evaluations` — there is no separate `reports` collection.)*

---

## 3. Entity Relationship Diagram

```mermaid
erDiagram
    RUNS ||--o{ EVENTS : "has ordered steps (run_id, sequence)"
    RUNS ||--o| DIAGNOSES : "analyzed into (run_id)"
    RUNS ||--o{ EXPERIMENTS : "replayed as (baseline_run_id)"
    EXPERIMENTS }o--|| RUNS : "creates replay_run_id"
    FIX_VERSIONS ||--o{ EVALUATIONS : "evaluated in (fix_id)"
```
