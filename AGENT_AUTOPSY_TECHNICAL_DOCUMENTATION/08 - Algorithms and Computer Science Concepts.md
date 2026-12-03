# 08 – Algorithms and Computer Science Concepts

| Concept | Simple Definition | How Agent Autopsy Uses It | File & Function |
|---|---|---|---|
| **Directed Graph (DiGraph)** | Nodes connected by one-way arrows `A -> B` | Models execution steps and parent/sequence dependencies | `graph_builder.py` → `ExecutionGraph._build_graph()` |
| **Causal Ancestor / Descendant Traversal** | Walking backward (`ancestors`) or forward (`descendants`) along edges | Finds which early step (`evt_004`) leads to downstream failure (`evt_005`) | `graph_builder.py` → `get_upstream_ancestors()`, `get_downstream_impact()` |
| **Heuristic Multi-Factor Scoring** | Assigning weighted points to rank suspects | `+50` rule breach, `+20` upstream of symptom, `+10` failure status | `ranker.py` → `rank_candidate_steps()` |
| **Event Sequencing** | Strict integer ordering (`1, 2, 3...`) | Preserves chronological order in MongoDB (`(run_id, sequence)` unique index) and UI timeline | `event.py`, `repositories.py` |
| **Deterministic Invariant Checking** | Boolean business/safety rules that must always hold | Evaluates 5 domain rules + 4 generic rules (`LoopDetection`, `ToolArgGrounding`, etc.) | `rules.py` → `run_all_rules()` |
| **Counterfactual Replay** | Changing one past step and re-evaluating downstream outcome | Applies `InterventionSpec` to cloned events and checks if `FAIL` becomes `PASS` | `runner.py` → `ReplayRunner.execute_replay()` |
| **State / Event Diffing** | Comparing before vs. after dictionaries by key/sequence | Produces `changed` / `added` / `removed` diff items + step `memory_diff` | `runner.py` → `compute_event_diff()`, `normalizer.py` |
| **Execution Isolation (Sandboxing)** | Blocking network/live side effects during testing | `SandboxSafetyGuard` enforces `MOCK_TOOL_EXECUTION=True` and `ALLOW_EXTERNAL_NETWORK=False` | `sandbox.py` → `SandboxSafetyGuard` |
| **Regression Testing (Rescue / Break Rate)** | Verifying a fix fixes failures without breaking passing cases | `Rescue Rate = rescued / total_failing * 100`, `Break Rate = broken / total_passing * 100` | `metrics.py`, `regression_runner.py` |
| **Schema Validation** | Enforcing strict types on JSON payloads | Pydantic v2 models validate every API request, `TraceEvent`, and LLM output | `backend/app/schemas/*.py` |
| **Topological Sort / Cycle Detection** | Formal DAG ordering | **NOT VERIFIED IN CURRENT IMPLEMENTATION** as an explicit `nx.topological_sort()` call (graph is built in `sequence` order). | Future improvement |
