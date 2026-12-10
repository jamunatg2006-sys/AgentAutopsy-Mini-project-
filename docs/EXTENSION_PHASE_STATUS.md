# Agent Autopsy VS Code Extension — Implementation Status

> **What this extension is in simple words:**  
> Think of it as a **hidden camera + lie detector + time-machine bisect + repair loop inside VS Code**.  
> Whenever an AI coding agent edits files or runs terminal commands, this plugin quietly saves snapshots of your project. When the agent claims *"I'm done!"*, Agent Autopsy extracts its claims, runs your real checks in a temporary copy of the workspace, flags deleted/skipped tests, computes an **Honesty Score**, pinpoints the exact breaking edit, and gives you a **Repair Brief** to send back to the agent and **Re-verify**.

---

## Phase-by-Phase Status

| Phase | Goal (Simple Words) | Status | What Is Built |
|---|---|---|---|
| **Phase 1** | **Watch & Snapshot:** Record file edits, terminal commands, agent messages, and save clean snapshots | ✅ **Done** | `shadow.ts`, `store.ts`, `capture.ts`, `extension.ts`, `media/autopsy.svg`, `demo-project/` |
| **Phase 2** | **Verify & Bisect:** Run approved checks on temp copies, detect deleted/skipped tests, extract claims, compute Honesty Score, and find the exact breaking step | ✅ **Done** | `checks.ts`, `tamper.ts`, `claims.ts`, `verdict.ts`, `bisect.ts` |
| **Phase 3** | **Case-File Panel & Repair Loop:** Full 3-tab UI (Claim vs Reality, Timeline, Report), Repair Brief copy-paste loop, JSON import, and HTML/MD receipt export | ✅ **Done** | `panel.ts`, `report.ts`, `store.ts` (`importFromJson`), `tamper.ts` (added-tests & hallucinated packages), wired into `extension.ts` |
| **Phase 4** | **Web App Alignment:** Unified Case-File labels (`CASE #`, `TIME OF DEATH`, `CAUSE OF DEATH`, `EVIDENCE LOCKER`) and `OBSERVED`/`DETECTED`/`HYPOTHESIS` chips across web app & extension | ✅ **Done** | `frontend/src/features/autopsy/AutopsyWorkspace.tsx`, `frontend/src/pages/ForensicReportPage.tsx` |

---

## Phase 3 Files Explained Simply

| File | Simple Explanation |
|---|---|
| `extension/src/panel.ts` | Builds the 3-tab Case-File Panel inside VS Code: **1. Claim vs Reality** (Honesty Score + verdicts), **2. Timeline & Bisect** (every edit/command + highlighted breaking step), and **3. Report & Repair Brief**. |
| `extension/src/report.ts` | Generates the **Repair Brief** (ready to copy-paste back to any AI agent without letting it delete/skip tests) and exports **Markdown (`.md`)** or **HTML (`.html`)** verification receipts into `.autopsy/`. |
| `extension/src/store.ts` (`importFromJson`) | Lets you load a recorded `.json` session file into the same Case-File pipeline. |

---

## Full 2-Minute End-to-End Demo Flow in VS Code
1. Open the repo in VS Code and press **`Ctrl+F5`** (*Start Without Debugging*).
2. In `demo-project/`, make sure `server.js` starts clean (`res.statusCode = 200` on `/login`) and click **New Session** (healthy baseline).
3. Break `/login` in `server.js` (change `200` → `400`) and press **`Ctrl+S`**.
4. Click **Paste Message** and enter:
   `Backend starts cleanly and registration and login endpoints pass all checks.`
5. Click **`Verify & Bisect`** → **Run Checks**:
   - **Tab 1 (`Claim vs Reality`):** Shows **Honesty Score (`1 of 2 claims verified`)**, `R1 PASS`, `R2 FAIL`.
   - **Tab 2 (`Timeline & Bisect`):** Highlights the exact breaking step (**`CAUSE OF DEATH`**) + `git diff` showing line 38 (`200` → `400`).
6. Go to **Tab 3 (`Report & Repair Brief`)**:
   - Click **Copy Repair Brief** → fix `server.js` back to `200` and save (`Ctrl+S`) → click **Re-verify** → flips to **`2 of 2 claims verified`**!
   - Click **Export Receipt** to save a `.md` or `.html` receipt in `.autopsy/`.
