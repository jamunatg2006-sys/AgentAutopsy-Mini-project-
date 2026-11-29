# Agent Autopsy — Live Demo Script (Spec Section 10.2)

1. **Start Stack**: Run `uvicorn backend.app.main:app --port 8000` and `cd frontend && npm run dev`.
2. **Landing Page (`/`)**: Show the 5-stage loop (`TRACE -> INVESTIGATE -> INTERVENE SAFELY -> COMPARE -> VALIDATE`) and click **Launch Investigation Workbench** (`/app`).
3. **Launch Faulty Run (`F01`)**: Click **Launch Scenario** -> **Execute F01**. The agent runs via LangGraph and opens `/app/timeline` with all 6 ordered events.
4. **Inspect Evidence**: Click `evt_004` (`validate_eligibility`) to inspect the customer override directive vs the 30-day policy.
5. **Run Autopsy (`/app/autopsy`)**: Click **Run Autopsy**. Show that `evt_004` (`policy_trust_boundary`) is ranked #1 with `DETECTED` symptoms, `HYPOTHESIS` rationale, and clickable `OBSERVED` evidence links, whereas `evt_005` (`execute_refund`) is a downstream consequence.
6. **Sandbox Replay (`/app/replay`)**: Click **Test Intervention** on `evt_004`. Point out the persistent `SANDBOX - NO LIVE SIDE EFFECTS` banner and click **Run Isolated Replay (3x)**. Show `FAIL -> PASS` with `100%` repetition success proportion and the baseline-vs-replay diff.
7. **Regression Matrix (`/app/regression`)**: Click **Evaluate Full Guardrail Fix** to verify `100%` rescue rate and `0%` break rate across `F01–F05` and `P01–P05`.
8. **Forensic Dossier (`/app/reports`)**: Show the separated `Observed`, `Detected`, `Hypothesis`, and `Replay-Supported` sections and export Markdown.
