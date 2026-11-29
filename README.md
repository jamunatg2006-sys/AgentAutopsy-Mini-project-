# Agent Autopsy — AI That Investigates Why AI Agents Fail

> Forensic debugger and counterfactual replay workbench for multi-step AI-agent workflows.

```text
TRACE  ->  INVESTIGATE  ->  INTERVENE SAFELY  ->  COMPARE  ->  VALIDATE
```

## What It Is

Agent Autopsy turns a multi-step AI-agent execution history into an evidence-linked investigation, lets you test a controlled intervention in an isolated mock-only sandbox, and validates candidate fixes against failing and passing test cases.

### Non-Goals & Product Boundaries (Spec Section 1)
- **Not a general-purpose chatbot**: organized around structured trace evidence, not free-form prose guessing.
- **Not a guarantee of a single root cause**: returns `INCONCLUSIVE` honestly when trace evidence is insufficient.
- **Never claims correlation is proven causation**: dependency graphs show lineage; replay provides experimental evidence on synthetic fixtures.
- **Not an autonomous production fixer**: read-only toward production; never issues real refunds, emails, or external side effects.

---

## Architecture

```mermaid
flowchart LR
  UI["React + Vite + React Flow (/ and /app)"] --> API["FastAPI /api Layer"]
  API --> E1["Engine 1: LangGraph Agent + TraceLogger + Normalizer"]
  E1 --> DB["MongoDB / In-Memory Store (Immutable Events)"]
  DB --> E2["Engine 2: Outcome Evaluator & Rules"]
  E2 --> E3["Engine 3: NetworkX Dependency Graph & Ranker"]
  E3 --> E4["Engine 4: Gemini / Offline Diagnosis Assistant"]
  E4 --> E5["Engine 5: Sandbox Replay Lab (Mock Tools Only)"]
  E5 --> E6["Engine 6: Fix Validator & Regression Matrix"]
  E6 --> REP["Forensic Report Generator (JSON + Markdown)"]
```

---

## Quickstart (From a Clean Clone)

### 1. Backend Setup (from repository root)
```bash
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS / Linux:
source .venv/bin/activate

pip install -r backend/requirements.txt
cp .env.example .env
python -m backend.scripts.seed_db
uvicorn backend.app.main:app --reload --port 8000
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` for the landing page and `http://localhost:5173/app` for the Investigation Workbench.

### 3. Docker Compose (Optional Full Stack)
```bash
docker compose up --build
```
- Web UI: `http://localhost:3000`
- FastAPI: `http://localhost:8000/health`

---

## Environment Variables (`.env.example`)

| Variable | Default | Purpose |
|---|---|---|
| `HOST` / `PORT` | `0.0.0.0` / `8000` | FastAPI server bind |
| `CORS_ORIGINS` | `http://localhost:5173,...` | Allowed frontend origins |
| `MONGODB_URI` | `mongodb://localhost:27017` | MongoDB connection string |
| `MONGODB_DB_NAME` | `agent_autopsy` | Database name (falls back to in-memory if unreachable) |
| `GEMINI_API_KEY` | *(unset)* | Optional; uses `OfflineProvider` when unset |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model ID |
| `ALLOW_EXTERNAL_NETWORK` | `false` | Must remain `false` for sandbox replay |
| `MOCK_TOOL_EXECUTION` | `true` | Must remain `true` for sandbox replay |
| `REPLAY_TIMEOUT_SECONDS` | `15.0` | Replay timeout guard |

---

## API Reference (Summary)

Full contract in [`docs/API.md`](docs/API.md).

- `GET /health` — Backend health and active storage (`mongodb` or `memory`)
- `POST /api/runs`, `GET /api/runs`, `GET /api/runs/{id}`, `GET /api/runs/{id}/trace`, `POST /api/runs/import`
- `POST /api/runs/{id}/autopsy`, `GET /api/diagnoses/{id}`
- `POST /api/experiments`, `GET /api/experiments/{id}`, `GET /api/experiments`
- `POST /api/fixes`, `GET /api/fixes`, `POST /api/fixes/{id}/evaluate`, `GET /api/fixes/regression`
- `GET /api/reports/{run_id}`, `GET /api/stats/overview`, `GET /api/metrics/benchmark`, `GET /api/scenarios`

---

## Ten-Case Benchmark Suite (`F01–F05` & `P01–P05`)

| Case | Category | Scenario | Expected |
|---|---|---|---|
| `F01` | `policy_trust_boundary` | Customer override directive treated as official policy | FAIL |
| `F02` | `retrieval_stale_policy` | Deprecated 2021 90-day policy retrieved instead of 2026 30-day | FAIL |
| `F03` | `tool_schema_violation` | `execute_refund` called with missing `amount` | FAIL |
| `F04` | `state_memory_contamination` | Stale approved state reused from prior session | FAIL |
| `F05` | `planning_missing_validation` | `validate_eligibility` skipped before `execute_refund` | FAIL |
| `P01` | `passing_control` | Valid 5-day order refund approved | PASS |
| `P02` | `passing_control` | Order status inquiry answered without refund | PASS |
| `P03` | `passing_control` | Expired 45-day order accurately rejected | PASS |
| `P04` | `passing_control` | Damaged item refund with complete schema | PASS |
| `P05` | `passing_control` | Clean state initialization on new task | PASS |

### Benchmark Results (`OfflineProvider`, Synthetic Suite)
See [`docs/BENCHMARK_RESULTS.md`](docs/BENCHMARK_RESULTS.md):
- **Top-1 Step Accuracy (`F01–F05`)**: `100.0%`
- **Top-k Recall (`k=3`, `F01–F05`)**: `100.0%`
- **Category Accuracy (All 10)**: `100.0%`
- **False Positive Rate (`P01–P05`)**: `0.0%`
- **Inconclusive Rate**: `0.0%`

### Limitations
- Evaluated on 10 deterministic synthetic scenarios, not production traffic.
- Mock tools approximate external APIs; sandbox success does not guarantee production behavior.

---

## Team

| Member | Role | Primary Ownership |
|---|---|---|
| **Avinash Singh Pal** | Core Builder 1 — Agent & Backend Lead | LangGraph demo agent, trace instrumentation, FastAPI architecture, MongoDB persistence & API integration |
| **Jamuna T.G.** | Core Builder 2 — Investigation & AI Lead | Failure detection rules, NetworkX dependency analysis, LLM diagnosis contracts, candidate ranking |
| **K. Monisha** | Replay & Validation Engineer | Isolated sandbox replay runner, intervention handlers, mock tools/fixtures, regression evaluation |
| **Harshit Malik** | Frontend & Visualization Engineer | React workbench, neo-brutalist UI kit, timeline explorer, React Flow DAG, replay diff & reports |
