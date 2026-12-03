# 13 – Complete Live Demo Walkthrough (Judge Script)

Use this step-by-step script during your live evaluation so you can explain both **what is on screen** and **what happens behind the scenes**.

---

## Step 1: Open App & Check Health (`/`)
- **Click:** Open `http://localhost:5173` → click **Launch Workbench** (`/app`).
- **Behind the scenes:** `Header.tsx` calls `GET /health` (`health()` in `main.py`), showing `mongodb` or `memory` storage. `App.tsx` calls `GET /api/runs` (`list_runs()`) and `CommandCenterPage` calls `GET /api/stats/overview`.
- **Say to judges:** *"The workbench connects to FastAPI and checks DB health live. Everything here is real execution data, not static mockups."*

## Step 2: Inject a Failure (`F01`) or Import External JSON
- **Option A (Demo Agent):** Click **Launch Scenario** → select **`F01`** → **Launch**.
  - `ScenarioLauncherModal` → `POST /api/runs` → `create_run()` → `support_agent.py` runs the 6-node LangGraph `StateGraph` → `TraceLogger` redacts secrets & saves 6 `TraceEvent`s → navigates to `/app/timeline`.
- **Option B (External JSON):** Click **Import Trace** → enter `Agent Name` → paste raw JSON → **Normalize & Import**.
  - `TraceUploadModal` → `POST /api/runs/import` → `normalize_trace_with_report()` converts raw JSON to CEF + computes `memory_diff` → navigates to `/app/timeline`.

## Step 3: Inspect Black Box Timeline (`/app/timeline`)
- **Click:** Step through `evt_001` → `evt_005`.
- **Behind the scenes:** `App.tsx` called `GET /api/runs/{run_id}/trace` (`EventRepository.get_events_by_run_id`).
- **Say to judges:** *"Notice `evt_005` (`execute_refund`) is the visible crash ($300 illegal refund), while `evt_004` (`validate_eligibility`) is where the customer override was wrongly accepted."*

## Step 4: Causal Dependency Graph (`/app/graph`)
- **Click:** **Dependency Graph** in sidebar.
- **Behind the scenes:** `ForensicFlowGraph.tsx` renders `@xyflow/react` nodes/edges from `activeEvents`, dimming passing nodes and highlighting the failure chain.
- **Say to judges:** *"The graph visually separates normal upstream context from the causal chain leading to the failure."*

## Step 5: Run Autopsy Diagnosis (`/app/autopsy`)
- **Click:** **Autopsy Lab** → **Run Autopsy**.
- **Behind the scenes:** `POST /api/runs/{run_id}/autopsy` → `analyze_run()` runs `evaluate_run_outcome()` → `ExecutionGraph` → `rank_candidate_steps()` → `GeminiDiagnosisAssistant.generate_diagnosis()` → saves to `DiagnosisRepository`.
- **Say to judges:** *"Deterministic rules flag the trust-boundary breach (`+50`) and graph ancestry (`+20`), and Gemini's explanation is verified against real trace event IDs."*

## Step 6: Counterfactual Replay (`/app/replay`)
- **Click:** **Test Fix in Replay Lab** → **Run Isolated Replay**.
- **Behind the scenes:** `POST /api/experiments` → `ReplayRunner.execute_replay()` checks `SandboxSafetyGuard`, clones events, patches `evt_004` (`eligible: false`), skips `evt_005`, re-evaluates → **`FAIL -> PASS`**, `hypothesis_supported: true`.
- **Say to judges:** *"We don't just trust an AI explanation—we prove the fix in an isolated sandbox with zero live side effects."*

## Step 7: Regression Matrix & Report (`/app/regression`, `/app/reports`)
- **Click:** **Regression Matrix** → **Evaluate Fix** (`POST /api/fixes` + `POST /api/fixes/{id}/evaluate`) → shows **Rescue Rate** & **Break Rate** across `F01–P05`.
- **Click:** **Forensic Reports** (`GET /api/reports/{run_id}`) → download `.md` report separating **Observed**, **Detected**, **Hypothesis**, and **Replay-supported** evidence.
