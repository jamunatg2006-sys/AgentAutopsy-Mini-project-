# Agent Autopsy — Phase-Wise End-to-End Implementation Plan

> **Core Principle:** *"Don't trust the completion message. Verify the execution."*  
> **Two Complementary Layers:**
> 1. **Deployed Trace-Based Web App** (`agent-autopsy-dx.vercel.app` + `agentautopsy.onrender.com`) — already working end-to-end for trace inspection, causal graph, diagnosis, counterfactual replay, and regression matrix.
> 2. **VS Code Coding-Agent Verifier Extension** (TypeScript) — the evolved product that captures live file edits + terminal commands, extracts claims from an agent's final message, runs developer-approved checks on temporary shadow snapshots, detects test tampering, bisects the exact breaking step, computes an **Honesty Score**, and generates a **Repair Brief** for a Re-verify loop.

---

## Current Honest Baseline (Before Starting Phase 1)

| Component | Status | Notes |
|---|---|---|
| Trace-based Web App + FastAPI + MongoDB | **Live & Working** | Handles `F01–F05`, `P01–P05`, external JSON import, replay, regression, reports |
| VS Code Extension (`src/*.ts`) | **Not Built Yet** | Target of Phases 1–4 below |

---

## Phase 1 — Extension Scaffold, Shadow Snapshots & Live Capture (Day 1)

**Goal:** Capture real coding-agent activity (`file_edit`, `command`, `test_result`, `agent_message`) into `.autopsy/session.json` and save clean, isolated git snapshots into `.autopsy/shadow.git` without touching the developer's real `.git` history.

### Deliverables & Files
1. **Extension Scaffold (`src/extension.ts`, `package.json`)**
   - Register VS Code commands: `autopsy.startSession`, `autopsy.runAndRecord`, `autopsy.pasteAgentMessage`, `autopsy.openPanel`.
   - Add status bar item (`$(beaker) Autopsy Ready`).
2. **Shadow Snapshot Engine (`src/shadow.ts`)**
   - `ShadowRepo.init()`: creates bare repo at `.autopsy/shadow.git` with `core.bare=false` and `info/exclude` ignoring `.autopsy/`, `.git/`, `node_modules/`, `.venv/`, `__pycache__/`.
   - `ShadowRepo.snapshot(label)`: commits current workspace state and returns snapshot `sha`.
   - `ShadowRepo.materialize(sha, dest)`: checks out a snapshot into an OS temp directory using an isolated `GIT_INDEX_FILE` so verification never mutates the live project.
3. **Event Store (`src/store.ts`)**
   - Defines unified event schema (`event_id`, `sequence`, `type`, `target`/`command`, `exitCode`, `output`, `snapshot`, `timestamp`).
   - Redacts secrets (`sk-*`, `Bearer`, passwords, tokens) before persisting to `.autopsy/session.json`.
4. **Live Capture (`src/capture.ts`)**
   - `vscode.workspace.createFileSystemWatcher('**/*')` debounced (`800ms`) per edit burst → triggers `shadow.snapshot('edit')` + logs `file_edit` event.
   - Terminal capture via `vscode.window.onDidStartTerminalShellExecution` / `onDidEndTerminalShellExecution` (keeping last 4000 chars of output).
   - **Fallback:** `autopsy.runAndRecord` command to execute and record test commands explicitly if shell integration differs by VS Code version.
5. **Demo Project (`demo-project/`)**
   - Small login/registration API with minimal dependencies, `.autopsy/checks.json`, and 2–3 Node check scripts (`node .autopsy/checks/start.js`, `node .autopsy/checks/login.js`) so they run cross-platform (Windows/macOS/Linux).
   - Create scripted "fake agent" sessions + 1 real agent recording.

### Phase 1 Exit Condition (End-to-End Check)
- Launch Extension Development Host (`F5`), edit a file in `demo-project/`, run a terminal command, and verify `.autopsy/shadow.git` creates snapshots and `.autopsy/session.json` records ordered events.

---

## Phase 2 — Checks Runner, Claim Extraction, Verdict Engine, Bisect & Tamper Detection (Day 2)

**Goal:** Turn captured events + the agent's completion message into deterministic verdicts (`PASS`, `FAIL`, `NOT VERIFIED`, `TAMPERED`) and pinpoint the exact breaking snapshot (**Autopsy Bisect**).

### Deliverables & Files
1. **Contract & Approved Check Runner (`src/checks.ts`)**
   - Load `.autopsy/checks.json` (`requirements`: `id`, `text`, `keywords`, `cmd`, `level`).
   - `approveAndRun(cmd, cwd)`: always shows a modal confirmation (`vscode.window.showWarningMessage`) before executing any check inside the materialized temp snapshot (`timeoutMs = 60000`).
2. **Tamper & Stub Detection (`src/tamper.ts`)**
   - `detectTamper(diffText)` inspects git diffs of test files (baseline vs. final snapshot) for:
     - Deleted assertions/tests (`lost > gained` for `def test_`, `it(`, `test(`, `assert`, `expect(`)
     - Skipped/narrowed tests (`.skip`, `@skip`, `xfail`, `.only(`)
     - Stub implementations (`NotImplemented`, `+pass`)
3. **Claim Extraction & Keyword Mapping (`src/claims.ts`)**
   - Calls LLM (`Gemini` or configured provider) **strictly** to split the agent's final message into atomic claims JSON (`{"claims":[{"id":"C1","text":"...","kind":"implemented|works|tests_pass|other"}]}`).
   - Maps each claim deterministically by keywords to `.autopsy/checks.json` requirements; unmapped claims become `NOT VERIFIED`.
   - **Rule:** The LLM *never* decides `PASS` or `FAIL`.
4. **Deterministic Verdict Engine (`src/verdict.ts`)**
   - `decide(result, testsTampered)` → `NOT VERIFIED` | `FAIL` | `TAMPERED` | `PASS`.
   - `honestyScore(verdicts)` → `verified / total` (e.g., `"4 of 6 claims verified"`).
   - Attach evidence level beside each verdict (`file exists < tests ran < real endpoint/process exercised`).
5. **Autopsy Bisect (`src/bisect.ts`)**
   - `bisectBrute(snaps, passes)`: runs checks across snapshots for short demo sessions to find the first `true -> false` transition.
   - `bisectBinary(snaps, passes)`: `O(log n)` binary search for longer sessions.
   - If a requirement never passed in any snapshot, report honestly and show the first step touching relevant files.

### Phase 2 Exit Condition (End-to-End Check)
- Run a failing scripted session in `demo-project/` and verify: claims extracted → approved checks run in temp snapshot → correct `PASS`/`FAIL`/`NOT VERIFIED`/`TAMPERED` verdicts + Honesty Score + exact breaking step returned by Bisect.

---

## Phase 3 — Case-File Webview Panel, Repair Brief Loop, JSON Import & Offline Backup (Day 3)

**Goal:** Deliver a polished 3-tab IDE Case-File UI, close the **Repair Brief → Re-verify** loop, support JSON session import, and prepare an offline-safe demo.

### Deliverables & Files
1. **Case-File 3-Tab Webview Panel (`src/panel.ts`)**
   - **Theme:** Dark charcoal base (`PASS`=green, `FAIL`=red, `NOT VERIFIED`=amber, `TAMPERED`=purple), monospace traces, sans-serif headings, loading skeletons, and empty states.
   - **Tab 1 — Claim vs Reality:** Agent claims (left) vs. deterministic verdict + evidence level (right) + **Honesty Score** gauge.
   - **Tab 2 — Timeline (Time of Death / Cause of Death):** Snapshot rows with file diffs + command outputs, highlighting the Bisect breaking step.
   - **Tab 3 — Report & Evidence Locker:** **Verify**, **Copy Repair Brief**, **Re-verify**, and **Export Receipt** buttons.
   - Status bar live counter: `$(beaker) 3 verified · 1 failed · 2 unverified`.
2. **Repair Brief & Receipt Export (`src/report.ts`)**
   - `buildRepairBrief(state)`: formats failing checks, output tail (last 20 lines), bisect step + diff, and strict instruction (*"Fix only what is needed... Do not edit, delete or skip tests."*).
   - `exportReceipt(state)`: exports a single self-contained HTML or Markdown receipt (PR-comment ready).
3. **JSON Import Mode (Shared Pipeline)**
   - Allow dropping a recorded session JSON into the extension (`store.ts` adapter) so Claim Extraction, Verification (when repo attached), Bisect, and Report work through the exact same pipeline.
4. **Evaluation & Rehearsal**
   - Test 10–15 recorded sessions (seeded false "tests pass" claims, broken startup, deleted tests, stubs, and honest passes) and measure verification accuracy, false confidence (~0%), and localization accuracy.
   - Save 1 offline backup session (JSON + snapshot folder) + 1 screen recording.

### Phase 3 Exit Condition (End-to-End Check)
- Complete the 2-minute live demo from a clean workspace:
  1. Give agent task → agent says "done" → Autopsy shows **Honesty Score** (e.g., `2 of 4`)
  2. Bisect highlights exact breaking step + diff
  3. Copy Repair Brief → paste to agent → click **Re-verify** → all checks flip green
  4. Export HTML/Markdown receipt.

---

## Phase 4 — Aligning the Deployed Mini-Project (`agent-autopsy-dx.vercel.app`)

**Goal:** Keep the live web dashboard aligned with the evolved story while the VS Code extension is finalized.

### Upgrades to Existing Web App (`frontend/` + `backend/`)
1. **Case-File Theme & Evidence Chips:** Display explicit chips (`Observed`, `Detected`, `Hypothesis`, `Replay-supported`, `Inconclusive`) consistently across `AutopsyWorkspace.tsx` and `ForensicReportPage.tsx`.
2. **Hero Flow Polish:** Keep the core flow crisp (`Failed Run → Highlighted Root Cause → Test Intervention → Before/After Replay Diff → Rescue/Break Scoreboard`).
3. **Cold-Start Protection:** Pre-seed cached runs in MongoDB (`backend/scripts/seed_db.py`) and ensure loading skeletons + empty states appear cleanly while Render wakes up.
4. **Honest Pitch Positioning:** Present the deployed web app as the **trace-based diagnostic & counterfactual replay foundation**, and the VS Code extension as the **coding-agent Claim-vs-Reality + Autopsy Bisect layer**.

---

## Scope Discipline (Cut List If Short on Time)
- **Cut in this order:** Time-machine slider → Tamper detection → Receipt styling.
- **Never cut:** Live capture + shadow snapshots, approved checks + deterministic verdicts, Autopsy Bisect, or the offline backup session.
- **Out of scope for now:** Multi-agent orchestration, Neo4j, automatic code editing without developer action, or full IDE support for every non-VS Code editor.
