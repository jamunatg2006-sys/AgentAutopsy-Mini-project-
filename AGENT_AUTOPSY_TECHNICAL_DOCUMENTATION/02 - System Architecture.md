# 02 – System Architecture

---

## 1. High-Level Architecture Diagram

```mermaid
flowchart LR
    User["Developer / Judge"] --> UI["React Workbench (/app/*)"]
    UI -->|"fetch() JSON"| API["FastAPI /api/* (main.py)"]

    subgraph Ingestion["Ingestion & Agent Execution"]
        API -->|"POST /api/runs"| Agent["LangGraph StateGraph (support_agent.py)"]
        API -->|"POST /api/runs/import"| Norm["CEF Normalizer (normalizer.py)"]
        Agent --> Logger["TraceLogger + Secret Redaction (logger.py)"]
    end

    Logger --> DB[("MongoDB / In-Memory Store")]
    Norm --> DB

    subgraph Analysis["4-Stage Investigation Pipeline"]
        API -->|"POST /api/runs/{id}/autopsy"| Eval["Outcome Evaluator + Rules (rules.py)"]
        Eval --> Graph["NetworkX DiGraph (graph_builder.py)"]
        Graph --> Rank["Candidate Ranker (ranker.py)"]
        Rank --> LLM["GeminiDiagnosisAssistant (llm_assistant.py)"]
        LLM -->|"If GEMINI_API_KEY set"| Gemini["Google Gemini API"]
        LLM -->|"Fallback"| Offline["OfflineProvider"]
    end

    subgraph Validation["Isolated Counterfactual Validation"]
        API -->|"POST /api/experiments"| Replay["ReplayRunner + SandboxSafetyGuard"]
        API -->|"POST /api/fixes/{id}/evaluate"| Reg["RegressionRunner (F01-P05 + Custom)"]
        API -->|"GET /api/reports/{id}"| Rep["ReportGenerator (JSON + MD)"]
    end

    LLM --> DB
    Replay --> DB
    Reg --> DB
```

---

## 2. How Data Moves Step-by-Step

1. **User Action → Frontend → API:** React components call typed functions in `frontend/src/services/` (`runService.ts`, `autopsyService.ts`, `replayService.ts`), which send HTTP JSON requests via `request()` in `api.ts` to `http://localhost:8000/api/...`.
2. **Backend Routing:** `backend/app/main.py` mounts 5 FastAPI routers under the `/api` prefix (`runs.py`, `autopsy.py`, `experiments.py`, `fixes.py`, `reports.py`) and attaches CORS middleware.
3. **Ingestion & Storage:** Either `support_agent.py` runs a LangGraph `StateGraph` emitting `TraceEvent`s via `TraceLogger`, or `normalizer.py` converts external JSON into CEF `TraceEvent`s. Both save to MongoDB (or in-memory dicts if DB is offline) via `repositories.py`.
4. **Diagnosis:** `autopsy.py` loads the run + events, runs `evaluate_run_outcome` → `ExecutionGraph` → `rank_candidate_steps` → `GeminiDiagnosisAssistant.generate_diagnosis`, and saves the resulting `AutopsyDiagnosis`.
5. **Replay & Regression:** `ReplayRunner` clones events, applies an `InterventionSpec` (`interventions.py`), enforces `SandboxSafetyGuard` (`sandbox.py`), propagates downstream changes, computes `EventDiffItem`s, and `RegressionRunner` measures Rescue Rate & Break Rate.

---

## 3. Actual Implementation vs. Planned Architecture

| Concept | Actual Implementation in Code | Planned / Future |
|---|---|---|
| **"3-Agent Architecture"** | Implemented as a **4-stage deterministic + LLM pipeline** (`outcome_evaluator` → `ExecutionGraph` + `ranker` → `GeminiDiagnosisAssistant` → `ReplayRunner`) | Autonomous multi-agent tool-calling loop |
| **Replay Execution** | Replays against `MockTool` rules / generic downstream propagation | Re-executing live arbitrary Python/HTTP user agents |
| **Trace Ingestion** | Accepts CEF, `{events\|steps\|trace}`, or arrays via `normalizer.py` | Native OTel OTLP, LangChain callbacks, IDE plugin |
