# 03 – Frontend Deep Dive

---

## 1. Entry Point, Routing & Global State
- **Entry Point:** `frontend/src/main.tsx` mounts `<App />` (`frontend/src/App.tsx`).
- **Routing (`BrowserRouter`):**
  - `/` → `LandingPage.tsx` (product overview + "Launch Workbench" button)
  - `/app/*` → `WorkbenchShell` inside `App.tsx`, which renders `Header`, `Sidebar`, and nested routes:
    - `/app` → `CommandCenterPage`
    - `/app/runs` → `RunsExplorerPage`
    - `/app/timeline` → `BlackBoxTimeline`
    - `/app/graph` → `ForensicFlowGraph`
    - `/app/autopsy` → `AutopsyWorkspace`
    - `/app/replay` → `ReplayLabDiff`
    - `/app/regression` → `RegressionMatrix`
    - `/app/reports` → `ForensicReportPage`
- **State & Hooks in `App.tsx`:** Uses `useState` for `runs`, `activeRunId`, `activeEvents`, `activeDiagnosis`, `pendingIntervention`, and `useEffect` to call `fetchRuns()` on mount and `fetchRunTrace(activeRunId)` + `fetchDiagnosis(activeRunId)` whenever `activeRunId` changes.

---

## 2. Every Major Page & Component Explained

| Component / File | What It Displays & Purpose | Data Source & API Called | User Interaction |
|---|---|---|---|
| **`Header.tsx`** | Top telemetry bar, active `run_id`, `/health` status pill, **Import Trace**, **Launch Scenario** | `fetchHealth()` (`GET /health`) | Opens `TraceUploadModal` or `ScenarioLauncherModal` |
| **`Sidebar.tsx`** | Navigation links for all 8 workbench views | Static `NAV_ITEMS` + `NavLink` | Switches active route under `/app/*` |
| **`CommandCenterPage.tsx`** | Workspace overview: KPI counters, failure taxonomy breakdown, recent runs, quick-launch | `runs` prop + `fetchOverviewStats()` (`GET /api/stats/overview`) | Click run → jump to Timeline; click Launch/Import |
| **`RunsExplorerPage.tsx`** | Searchable, filterable table of all agent runs (including `Agent` column) | `runs` prop from `GET /api/runs` | Filter by status/text; click row → `setActiveRunId` & navigate to `/app/timeline` |
| **`TraceUploadModal.tsx`** | Modal to paste external raw JSON + enter `agent_name` | Calls `importTraceRun()` (`POST /api/runs/import`) | Parses JSON, posts to backend, adds returned `run` to state |
| **`ScenarioLauncherModal.tsx`** | Modal listing `F01–F05` & `P01–P05` scenarios | `fetchScenarios()` (`GET /api/scenarios`) | Click Launch → `POST /api/runs` → opens Timeline |
| **`BlackBoxTimeline.tsx`** | Step-by-step trace list + right-hand JSON `input`/`output`/`error_details` inspector | `activeEvents` from `GET /api/runs/{id}/trace` | Click step to inspect payloads; click **Test Intervention** → pre-fills `pendingIntervention` and opens Replay Lab |
| **`ForensicFlowGraph.tsx`** & **`CustomNode.tsx`** | Interactive `@xyflow/react` DAG highlighting decisive & failed nodes | `activeEvents` + `decisiveEventId` | Click node to inspect; click **Test Intervention** |
| **`AutopsyWorkspace.tsx`** | 3-column workbench: Observed Facts \| Causal Hypotheses \| Conclusion & Fix | `activeDiagnosis` from `POST /api/runs/{id}/autopsy` | Click **Run Autopsy** or **Test Fix in Replay Lab** |
| **`ReplayLabDiff.tsx`** | Intervention form (`type`, `target_event_id`, `replacement_payload`, `repetitions`) + before/after diff | `executeReplayExperiment()` (`POST /api/experiments`) | Click **Run Isolated Replay** → displays `FAIL -> PASS` verdict & `event_diff` |
| **`RegressionMatrix.tsx`** | 10-scenario matrix (`F01–P05`) with **Rescue Rate** and **Break Rate** gauges | `fetchLatestRegression()` (`GET /api/fixes/regression`) & `createAndEvaluateFix()` (`POST /api/fixes` + `/evaluate`) | Submit/evaluate fix → updates matrix table |
| **`ForensicReportPage.tsx`** | Formatted audit report separating Observed / Detected / Hypothesis / Replay-supported + `.md` download | `fetchForensicReport(run_id)` (`GET /api/reports/{id}`) | Copy Markdown or Download `.md` |

---

## 3. React Concepts Used in This Project
- **Props & Lifting State Up:** `App.tsx` owns `activeRunId` and `pendingIntervention` so clicking "Test Intervention" in `BlackBoxTimeline` or `AutopsyWorkspace` automatically pre-populates `ReplayLabDiff`.
- **Hooks (`useState`, `useEffect`, `useMemo`, `useCallback`):** Used for async loading states (`runsLoading`, `diagLoading`), memoized graph node/edge building (`ForensicFlowGraph`), and search filtering (`RunsExplorerPage`).
- **Mock vs. Live Toggle (`frontend/src/services/api.ts`):** Controlled by `VITE_USE_MOCKS === 'true'` (defaults to `false`, calling live FastAPI at `VITE_API_BASE_URL || 'http://localhost:8000/api'`).
