# 10 – Replay and Intervention Engine

---

## 1. What Isolated Replay Means
Isolated replay tests a **counterfactual ("what-if")** fix on a failed run *without* calling live external APIs (no real Stripe refund, no real emails, no network calls) and *without* modifying the immutable original trace.

---

## 2. Five Supported Intervention Types (`backend/app/replay/interventions.py`)
1. `replace_output`: Replaces `target_event.output` with `replacement_payload`.
2. `replace_input`: Replaces `target_event.input` with `replacement_payload`.
3. `replace_tool_result`: Replaces a tool step's `output` payload.
4. `prompt_or_schema_variant` / `prompt_variant`: Injects a prompt/schema patch into `input` / `metadata`.
5. `skip_step`: Marks the target step as `EventStatus.SKIPPED`.

---

## 3. Step-by-Step Execution (`ReplayRunner.execute_replay` in `runner.py`)
1. **Safety Check:** `SandboxSafetyGuard.verify_safety_invariants()` verifies `MOCK_TOOL_EXECUTION=True` and `ALLOW_EXTERNAL_NETWORK=False` (else raises `SandboxViolationError` → HTTP `403`).
2. **Clone & Intervene:** `apply_intervention()` deep-copies `baseline_events`, assigns a new `replay_run_id`, and modifies only `target_event_id`.
3. **Downstream Propagation (`_propagate_downstream`):**
   - Verifies every step with `assert_mock_tool()` (supports both the 10 demo tools and normalized/imported external tools when `mocked=True`).
   - For demo components (`validate_eligibility`, `fetch_policy`, `state_transition`, `execute_refund`), updates downstream `execute_refund` / `respond_customer` steps.
   - For external/imported traces, blocks downstream `tool` steps (`SKIPPED`) when an upstream intervention sets `eligible: False` / `allowed: False` / `valid: False` / `blocked: True` / `skip_step`, or clears downstream failures if an upstream error is resolved.
4. **Re-Evaluate & Diff:** Calls `evaluate_run_outcome(replay_run, replay_events)`, repeats `N` times (`repetitions`), computes `compute_event_diff()`, and sets `hypothesis_supported = (baseline_verdict == "FAIL" and replay_verdict == "PASS")`.

---

## 4. Concrete Example (Scenario `F01`)
- **Original (`FAIL`):** `evt_004` (`validate_eligibility`) outputs `{eligible: true, source: "customer_message"}` → `evt_005` (`execute_refund`) issues `$300` refund → `evaluate_run_outcome` returns `FAIL`.
- **Intervention:** `type="replace_output"`, `target_event_id="evt_004"`, `replacement_payload={"eligible": false, "source": "official_policy_2026"}`.
- **Replay (`PASS`):** `evt_005` becomes `SKIPPED` (`ineligible_order_blocked`), `evt_006` delivers polite denial → `replay_verdict="PASS"`, `hypothesis_supported=True`.

---

## 5. Current Replay Limitations
- Static trace propagation does **not** re-invoke a live external Python/HTTP agent; it propagates deterministic mock outcomes or generic tool-skip rules.
- Because `apply_intervention` is deterministic on static events, `repetitions > 1` tests timeout/stability of the replay loop rather than live LLM stochasticity.
