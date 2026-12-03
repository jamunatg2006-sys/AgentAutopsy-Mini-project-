# 06 – Three-Agent Architecture (Actual vs. Conceptual)

> **Important Distinction for Judges:** In our codebase, the "Three-Agent Architecture" is implemented as a **deterministic + LLM-assisted 4-stage pipeline** (Python modules orchestrated by FastAPI), **not** 3 autonomous chat agents looping with each other. That is intentional: deterministic rules and graph algorithms are faster, cheaper, and 100% reproducible, while Gemini is used only where natural-language synthesis is needed.

---

## 1. Conceptual Mapping to Actual Code

| Conceptual Role | Actual Implementation | LLM Involved? | Inputs & Outputs |
|---|---|---|---|
| **1. Failure Detection** | `evaluate_run_outcome()` (`outcome_evaluator.py`) + `run_all_rules()` (`rules.py`) | **No (100% Deterministic)** | **In:** `AgentRun`, `List[TraceEvent]` → **Out:** `EvaluationResult` (`PASS`/`FAIL`/`INCONCLUSIVE`, `symptoms`, `rule_violations`, `suspicious_event_ids`) |
| **2. Causal Analysis** | `ExecutionGraph` (`graph_builder.py`) + `rank_candidate_steps()` (`ranker.py`) + `GeminiDiagnosisAssistant` (`llm_assistant.py`) | **Optional (`GeminiProvider` or `OfflineProvider`)** | **In:** `EvaluationResult`, `ExecutionGraph`, `TraceEvent[]` → **Out:** `AutopsyDiagnosis` with ranked candidates & cited `evidence_event_ids` |
| **3. Intervention & Validation** | `apply_intervention()` (`interventions.py`) + `ReplayRunner` (`runner.py`) + `SandboxSafetyGuard` (`sandbox.py`) + `RegressionRunner` (`regression_runner.py`) | **No (100% Deterministic Sandbox)** | **In:** `InterventionSpec`, baseline events → **Out:** `ReplayExperiment` (`baseline_verdict` vs `replay_verdict`, `event_diff`, `hypothesis_supported`) |

---

## 2. How Each Stage Works Internally

### Stage 1 — Failure Detection (`outcome_evaluator.py`, `rules.py`)
- Returns `INCONCLUSIVE` if `events` is empty.
- Flags explicit failures (`status == "failure"` or `event_type == "error"`).
- Runs 5 refund-domain rules (`TrustBoundaryViolationRule`, `StalePolicyRetrievalRule`, `ToolSchemaViolationRule`, `MissingValidationPreconditionRule`, `StaleStateContaminationRule`) **plus** 4 domain-agnostic rules (`LoopDetectionRule`, `GenericTrustBoundaryRule`, `SilentErrorOutputRule`, `ToolArgGroundingRule`) and optional `custom_rules`.
- Distinguishes **silent logical failures** (e.g., `status: "success"` with an ungrounded ID, loop, or `output.error`) from explicit crashes.

### Stage 2 — Causal Analysis (`graph_builder.py`, `ranker.py`, `llm_assistant.py`)
- Builds a directed graph (`nx.DiGraph`) from `parent_event_id` and sequential flow.
- Scores each event: `+50` direct rule violation, `+20` causal ancestor of a symptom (`get_downstream_impact`), `+10` failure status.
- Maps score to confidence (`>=60` `high`, `>=30` `medium`, `<30` `low`).
- Passes trace + rule violations to `GeminiDiagnosisAssistant`, which strictly verifies that every `evidence_event_id` returned by the LLM exists in the real trace.

### Stage 3 — Intervention & Validation (`runner.py`, `regression_runner.py`)
- Clones baseline events (never mutates original events), applies one of 5 intervention types, checks `SandboxSafetyGuard`, propagates downstream effects, re-runs `evaluate_run_outcome()`, and checks if `FAIL` flipped to `PASS`.
- `RegressionRunner` evaluates a `ProposedFix` across `F01–F05`, `P01–P05`, and any `extra_scenarios` to compute **Rescue Rate** and **Break Rate**.
