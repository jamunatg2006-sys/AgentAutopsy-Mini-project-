# 17 – Developer Cheat Sheet (1-Page Quick Reference)

## 1. One-Line Pitch
**Agent Autopsy** is a forensic debugging and counterfactual validation platform for AI agents: it turns raw execution traces into causal dependency graphs, isolates the earliest decisive mistake, proves a fix in an isolated sandbox, and verifies zero regressions.

---

## 2. Stack at a Glance
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router v6, `@xyflow/react`, Vitest
- **Backend:** FastAPI, Python 3.13, Pydantic v2, `pydantic-settings`, Motor (MongoDB async + in-memory fallback)
- **AI & Graph:** LangGraph (`StateGraph` + `MemorySaver`), NetworkX (`DiGraph`), Google Gemini (`gemini-2.5-flash` via `google-genai` + `OfflineProvider` fallback)
- **Testing:** `pytest` (26 tests) + `vitest` (3 tests)

---

## 3. Key Files & Responsibilities
| File | Purpose |
|---|---|
| `backend/app/main.py` | FastAPI app, `lifespan` DB hook, CORS, `/health`, `/api` routers |
| `backend/app/schemas/event.py` | CEF `TraceEvent` model (+ tokens, cost, code location, memory diff) |
| `backend/app/agents/support_agent.py` | 6-node LangGraph demo agent (`F01–F05`, `P01–P05`) |
| `backend/app/tracing/normalizer.py` | Converts arbitrary external JSON → CEF + secret redaction |
| `backend/app/diagnosis/rules.py` | 5 domain rules + 4 generic rules (`Loop`, `Trust`, `SilentError`, `Grounding`) |
| `backend/app/diagnosis/outcome_evaluator.py` | Deterministic `PASS` / `FAIL` / `INCONCLUSIVE` verdict |
| `backend/app/dependency/graph_builder.py` | `NetworkX` `DiGraph` + `ancestors`/`descendants` + React Flow export |
| `backend/app/diagnosis/ranker.py` | Scores candidates (`+50` rule, `+20` ancestor, `+10` failure) |
| `backend/app/diagnosis/llm_assistant.py` | Gemini / Offline diagnosis + strict `evidence_event_ids` validation |
| `backend/app/replay/sandbox.py` | `SandboxSafetyGuard` (blocks non-mocked tools & external network) |
| `backend/app/replay/runner.py` | `ReplayRunner` + `compute_event_diff()` |
| `backend/app/evaluation/regression_runner.py` | 10-scenario + custom regression (`Rescue Rate` & `Break Rate`) |
| `backend/app/reports/generator.py` | JSON + Markdown report separating Observed / Detected / Hypothesis / Replay |
| `frontend/src/App.tsx` | Router (`/`, `/app/*`), state management, API orchestration |

---

## 4. Essential Commands
```powershell
# Run Backend (from repo root)
python -m uvicorn backend.app.main:app --port 8000

# Run Frontend
cd frontend; npm run dev

# Run All Tests
python -m pytest tests/ -v
cd frontend; npm run build; npm test -- --run
```

---

## 5. Must-Memorize Numbers & Rules
- **10 Benchmark Scenarios:** 5 failures (`F01–F05`) + 5 passing controls (`P01–P05`).
- **9 Built-in Rules:** 5 refund-domain + 4 generic (`LoopDetection`, `GenericTrustBoundary`, `SilentErrorOutput`, `ToolArgGrounding`).
- **5 Intervention Types:** `replace_output`, `replace_input`, `replace_tool_result`, `prompt_or_schema_variant`, `skip_step`.
- **Accept Criteria:** `broken_count == 0 and rescued_count > 0`.
- **4 Evidence Tiers in Reports:** `Observed` → `Detected` → `Hypothesis` → `Replay-supported`.
