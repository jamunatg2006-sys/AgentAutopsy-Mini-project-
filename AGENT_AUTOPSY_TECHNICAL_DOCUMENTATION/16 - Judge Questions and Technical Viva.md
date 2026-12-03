# 16 – Judge Questions and Technical Viva (72 Q&As)

### Architecture & Concept (1–12)
1. **What is Agent Autopsy?** An AI-agent debugging, root-cause localization, and counterfactual validation platform.
2. **Why can't we just paste logs into ChatGPT?** ChatGPT guesses in prose; Agent Autopsy enforces deterministic invariant rules, builds a `NetworkX` dependency graph, validates cited event IDs, proves fixes in an isolated sandbox, and computes Regression Rescue/Break Rates.
3. **What makes Agent Autopsy different from LangSmith/Phoenix?** Observability tools show *what happened*; Agent Autopsy isolates the *earliest decisive mistake* and proves a fix via *counterfactual sandbox replay* and *regression testing*.
4. **How do you distinguish a crash from a logical failure?** `rules.py` checks semantic/business invariants (`TrustBoundaryViolationRule`, `LoopDetectionRule`, `SilentErrorOutputRule`, `ToolArgGroundingRule`) even when `status == "success"`.
5. **What is the core innovation?** Separating Observed facts, Detected breaches, Grounded LLM hypotheses, and Sandbox Replay proof (`FAIL -> PASS`).
6. **Are your "3 agents" autonomous LLM loops?** No — honestly, they are implemented as a 4-stage deterministic + LLM pipeline for speed, determinism, and zero hallucinated control flow.
7. **What are the system inputs?** Either benchmark/live LangGraph runs (`POST /api/runs`) or raw external JSON traces (`POST /api/runs/import`).
8. **What are the outputs?** CEF traces, dependency DAG, ranked `AutopsyDiagnosis`, `ReplayExperiment` diff, `RegressionEvaluationReport`, and Markdown/JSON audit reports.
9. **Does the platform work without an internet/Gemini key?** Yes — `OfflineProvider` synthesizes structured diagnoses deterministically from `rank_candidate_steps()`.
10. **Does it work without MongoDB running?** Yes — `mongodb.py` falls back cleanly to in-memory dictionaries.
11. **What happens if an uploaded trace is empty?** `outcome_evaluator.py` returns `INCONCLUSIVE` instead of guessing `PASS` or `FAIL`.
12. **Why separate `Observed` from `Hypothesis` in reports?** So engineers never confuse raw recorded telemetry with AI-inferred explanations.

### Frontend & UI (13–22)
13. **What frontend stack is used?** React 18, TypeScript, Vite, Tailwind CSS, React Router v6, `@xyflow/react`, Vitest.
14. **How does the frontend switch between mock and live API?** `USE_MOCKS` in `frontend/src/services/api.ts` reads `VITE_USE_MOCKS` (defaults to `false`, calling `http://localhost:8000/api`).
15. **How does clicking "Test Intervention" pre-fill Replay Lab?** `App.tsx` lifts `pendingIntervention` state and passes it from `BlackBoxTimeline` / `AutopsyWorkspace` to `ReplayLabDiff`.
16. **How is the Dependency Graph rendered?** `ForensicFlowGraph.tsx` converts `activeEvents` into `@xyflow/react` nodes/edges and highlights `decisiveEventId`.
17. **Is the graph hardcoded?** No — it builds dynamically from `activeEvents` of the selected run.
18. **How does `TraceUploadModal` work?** Accepts `agent_name` + raw JSON, calls `POST /api/runs/import`, and navigates to `/app/timeline`.
19. **Where is the agent name displayed?** In `RunsExplorerPage.tsx` (`Agent` column) and `ForensicReportPage.tsx`.
20. **How is the frontend tested?** `vitest run` in `frontend/src/__tests__/app.test.tsx` tests the Timeline → Test Intervention → Replay flow.
21. **How is `/health` monitored in UI?** `Header.tsx` calls `fetchHealth()` (`GET /health`) and displays storage status (`mongodb` or `memory`).
22. **Why React + TypeScript?** Static type safety matching backend Pydantic schemas (`frontend/src/types/*.ts`).

### Backend, FastAPI & Database (23–34)
23. **Why FastAPI?** Native async support, Pydantic v2 validation, and auto-generated Swagger docs at `/docs`.
24. **How is configuration managed?** `pydantic-settings` in `backend/app/config.py` loading `.env`.
25. **Why `lifespan` instead of `@app.on_event`?** Modern FastAPI lifecycle hook cleanly runs `connect_db()` and `close_db()`.
26. **What MongoDB driver is used?** `motor` (`AsyncIOMotorClient`) for non-blocking async I/O.
27. **Which collections exist?** `projects`, `agents`, `runs`, `events`, `diagnoses`, `experiments`, `fix_versions`, `evaluations`.
28. **How are trace events ordered?** By integer `sequence` with a unique compound index `(run_id, sequence)`.
29. **How do you prevent trace tampering?** `EventRepository` has no update/delete methods and raises `ValueError` on duplicate `(run_id, sequence)`.
30. **Are reports stored in a collection?** No, `ReportGenerator` builds them dynamically from existing run/diagnosis/experiment/evaluation documents.
31. **What does `POST /api/runs` do?** Executes `support_agent.py` (LangGraph `StateGraph`) and persists the run + events.
32. **What does `GET /api/stats/overview` compute?** Total runs, pass/fail counts, failure rate, and breakdowns by category/agent/tool.
33. **How is CORS configured?** `CORSMiddleware` using `settings.cors_origins_list` (disallowing `*` with credentials).
34. **Why did `uvicorn` need `python -m` or `PYTHONPATH` on Windows?** `--reload` spawns a child process that needs the repo root on `sys.path` to import `backend`.

### JSON Ingestion & CEF (35–42)
35. **What is CEF?** Common Event Format (`TraceEvent` in `backend/app/schemas/event.py`) — our unified schema for all agent steps.
36. **What raw JSON shapes does `normalizer.py` accept?** Arrays `[...]`, objects with `events`, `steps`, or `trace`, or a single event dict.
37. **How does `normalizer.py` handle missing fields?** Auto-generates `event_id`/`sequence`/`timestamp`, infers `event_type`, and records missing fields in `metadata["missing_fields"]`.
38. **What happens if an external agent outputs `"error": "some string"`?** `normalizer.py` wraps non-dict errors into `{"message": "..."}` so `TraceEvent` validation succeeds.
39. **How are tokens, code location, and memory tracked?** Optional `model_name`, `tokens_in`, `tokens_out`, `cost_usd`, `source_file`, `line_number`, and auto-computed `memory_diff` on `TraceEvent`.
40. **How are secrets protected during ingestion?** `redact_secrets()` masks `sk-*`, `Bearer`, `password`, `token`, and `api_key` values.
41. **What if invalid JSON is uploaded?** `TraceUploadModal` catches parse errors client-side; `/api/runs/import` returns HTTP `400` on invalid/empty payloads.
42. **What are the ingestion limitations?** Nested OTel `resourceSpans` / LangGraph `astream_events` trees need dedicated adapters in future scope.

### Diagnosis, Graph & AI (43–56)
43. **How does `ExecutionGraph` build edges?** From `parent_event_id` (`parent_child`) and sequential order (`sequence_flow`) using `networkx.DiGraph`.
44. **How do you trace backward from a crash?** `nx.ancestors(self.graph, event_id)` in `get_upstream_ancestors()`.
45. **How does `rank_candidate_steps()` score suspects?** `+50` direct rule violation, `+20` causal ancestor of a symptom, `+10` failure status.
46. **How do you prevent LLM hallucination in diagnosis?** `llm_assistant.py` checks every `evidence_event_id` against `valid_event_ids` and moves invalid citations to `unsupported_claims`.
47. **Which Gemini model is used?** `gemini-2.5-flash` via `google-genai` SDK.
48. **What if Gemini returns malformed JSON or times out?** `GeminiProvider.generate_json()` catches the error, returns `None`, and falls back to deterministic synthesis.
49. **Which rules catch failures on *any* external agent?** `LoopDetectionRule`, `GenericTrustBoundaryRule`, `SilentErrorOutputRule`, and `ToolArgGroundingRule`.
50. **What does `ToolArgGroundingRule` catch?** Structured IDs (like `BK-9999`) passed to a tool that never appeared in prior user input or tool outputs.
51. **What does `LoopDetectionRule` catch?** Repeated identical `(component, input)` calls (`>= 3` times).
52. **What does `SilentErrorOutputRule` catch?** Steps marked `success` whose output contains `error`, `exception`, or `valid: false`.
53. **Can users pass custom invariant rules?** Yes, `run_all_rules(events, custom_rules=...)` supports `forbidden_output_key` and `required_input_key`.
54. **How is the demo agent built?** A 6-node LangGraph `StateGraph` (`intake -> lookup_order -> fetch_policy -> validate_eligibility -> execute_refund -> respond`) with `MemorySaver`.

### Replay, Regression & Testing (57–72)
55. **How is replay isolated?** `SandboxSafetyGuard` enforces `MOCK_TOOL_EXECUTION=True`, `ALLOW_EXTERNAL_NETWORK=False`, `is_mocked=True`, and `REPLAY_TIMEOUT_SECONDS`.
56. **What happens if a non-mocked tool runs in replay?** `assert_mock_tool()` raises `SandboxViolationError` (HTTP `403`).
57. **How is `event_diff` computed?** `compute_event_diff()` compares baseline vs. replay events by `sequence` and emits `changed`, `added`, or `removed`.
58. **What proves a hypothesis in Replay Lab?** `hypothesis_supported = (baseline_verdict == "FAIL" and replay_verdict == "PASS")`.
59. **Can external imported traces be replayed?** Yes — `SandboxSafetyGuard` allows normalized mocked tools and `ReplayRunner` applies generic downstream tool-blocking/error-clearing propagation.
60. **What are the 5 intervention types?** `replace_output`, `replace_input`, `replace_tool_result`, `prompt_or_schema_variant`, `skip_step`.
61. **What is Rescue Rate?** Percentage of failing scenarios (`F01–F05` + custom fails) that flip from `FAIL` to `PASS` after a fix.
62. **What is Break Rate?** Percentage of passing controls (`P01–P05` + custom passes) that regress from `PASS` to `FAIL`.
63. **When is a fix `ACCEPTED`?** Only when `broken_count == 0 and rescued_count > 0`.
64. **Can `RegressionRunner` test custom scenarios?** Yes, via `extra_scenarios` in `evaluate_fix()`.
65. **How do you test the backend?** `python -m pytest tests/ -v` (26 passing tests across unit, scenario, and API integration suites).
66. **How do you test the frontend?** `npm run build` (`tsc && vite build`) and `npm test -- --run` (3 Vitest tests).
67. **What happens if a developer uploads a very large trace?** `/trace` paginates (`limit` max 2000); memory/streaming ingestion is a future improvement.
68. **How does the system handle nondeterministic LLM outputs?** Replay uses deterministic counterfactual patching; live multi-seed LLM reproduction (`N=10` clustering) is in future scope.
69. **Is the system framework-independent?** Internally yes (via CEF `normalizer.py` + generic rules); native OTel/LangChain adapters are next.
70. **How do you deploy it?** Frontend on Vercel (`frontend/`), FastAPI backend on Render (`backend/`), MongoDB on Atlas.
71. **Why didn't you put the backend on Vercel?** Vercel serverless functions don't suit persistent MongoDB connection pools or background tasks; Render Web Service fits FastAPI cleanly.
72. **What is the #1 thing to remember?** Agent Autopsy doesn't just explain errors with an LLM—it **localizes** the earliest decisive mistake via rules + graph ancestry and **proves** the fix via isolated counterfactual replay + regression testing.
