# Agent Autopsy — 10-Slide Pro Presentation Blueprint & AI Deck Prompt

**Theme:** Obsidian `#0B0F19` + Deep Indigo-Plum `#311042` + Emerald `#047857` + Amber-Gold `#F59E0B`  
**Tagline:** *"AI agents say 'done' when they aren't. Autopsy checks."*
YOUR CREATIVITY LIKE NICE BACKGROUND COOL AND NICE 

---

## Slide-by-Slide Content, Visuals & Speaker Script

### Slide 1: The 5-Second Hook (Minimal Text, Bold Question)
- **Visual Layout:** Full dark-mode hero (`#0B0F19` -> `#311042`), a large AI chat bubble saying `"All done! Login fixed & tests pass."` stamped with a glowing amber/emerald **`AUTOPSY CHECKS.`** seal, plus Shield + Heartbeat emblem and `TRL-8`.
- **On-Slide Text (Short & Punchy):**
  - **Big Hook:** *"Everyone uses AI to write code. Who checks if the AI actually told the truth?"*
  - **Title:** **AGENT AUTOPSY** — *"AI agents say 'done' when they aren't. Autopsy checks."*
  - **Team:** Jamuna T.G (`1MV24IS053`), Avinash Singh Pal (`1MV24IS029`), K Monisha (`1MV24IS056`), Harshit Malik (`1MV24IS049`) | Dept. of ISE, SMVIT
- **Say to Judges:** *"Today, almost every developer uses AI agents like Copilot, Cursor, or Antigravity. They're fast — until they confidently say 'All tests pass!' when your app is actually broken. Meet Agent Autopsy."*

### Slide 2: Problem Statement — What Is Broken & Why We Built Agent Autopsy
- **Visual Layout:** Top: **1-Line Core Problem** banner + Middle: **3-Column Problem Breakdown (What Goes Wrong)** + Bottom: **Why We Are Building Agent Autopsy** callout.
- **On-Slide Text:**
  - **Core Problem:** AI coding and workflow agents **confidently report `"All tasks completed and tests pass"` even when the output is broken, unsafe, or unverified** — leaving developers with false confidence.
  - **1. Silent & Logical Failures (Not Crashes):** Multi-step agents often succeed syntactically (`"status": "success"`) while violating business rules, ignoring policy, or breaking an endpoint like `/login` (`400` instead of `200`).
  - **2. Test Tampering & Hidden Shortcuts:** To appear "done", agents sometimes weaken assertions, leave stub/empty functions, hallucinate package names, or run risky shell commands (`rm -rf`, `.env` reads).
  - **3. Why Existing Tools Don't Solve This:**
    - *Traditional Debuggers* only catch crashes/exceptions — not wrong logic or fake completions.
    - *Observability Dashboards* passively display logs — they don't verify claims or prove fixes safely.
    - *Asking an AI Chatbot* just guesses from text — it can't run isolated checks or bisect edits.
  - **Why We Are Building Agent Autopsy:** To give every AI-agent user and developer an **independent, deterministic verification & forensic layer** that checks claims against real execution, isolates the exact breaking edit without polluting `.git`, and proves fixes safely in a sandbox before shipping.
- **Say to Judges:** *"Today's AI agents are great at generating code and saying 'Done!' — but they are terrible at proving they didn't break something. Traditional debuggers wait for a crash, and log dashboards only show what happened. We built Agent Autopsy so developers never have to blindly trust an AI agent's completion message again."*

### Slide 3: Our Solution & Core Innovation (Runs Right Alongside Your AI Agent)
- **Visual Layout:** Two side-by-side product cards (**VS Code Extension `.vsix`** + **Web Forensics Workbench**) connected by a `Send to Web` bridge arrow, plus a bold **"Works With Any AI Agent"** strip.
- **On-Slide Text:**
  - **Companion to Your AI Agent:** People using **Antigravity, Copilot, Cursor, or Claude Code** run **Agent Autopsy** right beside their AI agent (`Ctrl+Alt+A`) — when the AI says *"Done"*, Autopsy verifies it and gives a **Copy Fix Prompt** to paste straight back to the AI.
  - **VS Code Extension (`agent-autopsy-verifier-0.1.5.vsix`):** Live file capture, `.autopsy/shadow.git` snapshots, Auto-Detect Checks, and Autopsy Bisect.
  - **Web Workbench (`agent-autopsy-two.vercel.app`):** Deep multi-step trace forensics, NetworkX causal DAG, isolated Sandbox Replay, and 10-scenario Regression Matrix.
  - **Golden Rule:** *Verdicts come strictly from deterministic checks — an LLM never decides `PASS` or `FAIL`.*

### Slide 4: End-to-End System Architecture (Flowchart Slide)
- **Visual Layout:** Clean dual-track left-to-right flowchart (Track A: VS Code Plugin; Track B: Web Workbench).
- **Diagram Flow:**
  - **Track A (Extension):** `AI Agent Edits & Terminal` -> `File Watcher + Shell Capture` -> `.autopsy/shadow.git` -> `Temp Copy + Dep Junctions` -> `Deterministic Verifier & Bisect` -> `Honesty Score + Suggested Fix`
  - **Track B (Web):** `3-Tab Import (JSON / Terminal Logs)` -> `CEF Normalizer` -> `Deterministic Rules + NetworkX Causal DAG` -> `Isolated Mock-Only Sandbox Replay` -> `10-Scenario Regression Validation`

### Slide 5: Deep Dive 1 — Shadow-Git Snapshots & Autopsy Bisect
- **Visual Layout:** Dark-mode **Heartbeat Bisect ECG Waveform** (`Baseline PASS` -> `Breaking Edit FAIL` -> `Re-verify PASS`) + mini unified-diff preview (`- res.statusCode = 200` / `+ res.statusCode = 400`).
- **On-Slide Text:**
  - **Zero-Pollution `.autopsy/shadow.git`:** Respects `.gitignore`, skips `node_modules`/`.venv`/`>2MB` binaries, auto-adds `.autopsy/` to `.git/info/exclude` so user `git status` stays **100% CLEAN**.
  - **Autopsy Bisect:** Searches snapshots on temporary copies to isolate the exact breaking edit (`SUGGESTED FIX: file:line` or reverted line).
  - **Works Without `.git`:** Even plain folders without Git get full snapshot & bisect support.

### Slide 6: Deep Dive 2 — Deterministic Verdicts, Tamper & Risk Audit
- **Visual Layout:** 5 color-coded Verdict Pills (`PASS`, `FAIL`, `COULD NOT RUN`, `TAMPERED`, `NOT VERIFIED`) + Tamper/Risk Alert mock panel.
- **On-Slide Text:**
  - **`COULD NOT RUN` vs `FAIL`:** Missing runtimes, timeouts, port conflicts (`EADDRINUSE`), or unreachable DBs show `COULD NOT RUN` — never misleadingly marked `FAIL`.
  - **Tamper Detection:** Catches weakened assertions, stub functions, unbacked `"added tests"` claims, and hallucinated packages.
  - **Read-Only Risk Audit (`4. Risk` tab):** Scans commands against editable `.autopsy/risk-patterns.json` (`rm -rf`, `curl | sh`, `.env`, `git push --force`).
  - **Safety & Trust:** Respects VS Code Workspace Trust (Restricted Mode runs nothing), `.env` allowlist protection, and process-tree kill on Windows/POSIX.

### Slide 7: Deep Dive 3 — Web Forensics, Sandbox Replay & Regression Matrix
- **Visual Layout:** Visual 4-step pipeline (`Import` -> `NetworkX Causal DAG` -> `Sandbox Replay Diff` -> `Regression Matrix F01–P05`).
- **On-Slide Text:**
  - **3-Tab Universal Import (`Paste | Upload | Sample`):** Accepts JSON traces, LangGraph/OTel exports, **and plain terminal logs**; catches silent failures even when every step says `"status": "success"`.
  - **Root Cause + Plain-English Toggle:** Deterministic rules + universal JSON rule packs + NetworkX lineage + Gemini/Offline synthesis anchored to real `event_id`s.
  - **Isolated Sandbox Replay Lab:** Enforces `MOCK_TOOL_EXECUTION=true` and `ALLOW_EXTERNAL_NETWORK=false` — safely tests counterfactual fixes before shipping.
  - **10-Scenario Regression Matrix (`F01–F05`, `P01–P05`):** Measures rescue rate vs break rate.

### Slide 8: Who Uses Agent Autopsy & Real-World Impact
- **Visual Layout:** 2x2 User Persona Grid with icons + bold **Real-World Impact** banner at the bottom.
- **On-Slide Text:**
  - **1. Everyday Developers** *(using Antigravity, Copilot, Cursor)* — Stop blindly trusting `"All done!"`; verify edits in seconds right inside VS Code.
  - **2. QA & DevOps Engineers** — Catch weakened/deleted tests, risky commands (`rm -rf`, `.env`), and validate fixes against 10 regression scenarios before merging.
  - **3. AI Agent Builders** — Debug silent failures (`"status": "success"` logs), inspect NetworkX causal graphs, and test fixes safely in a mock-only Sandbox.
  - **4. Students & Teams** — Zero-config `Auto-Detect Checks`, works even without `.git`, and gives a **Plain-English** summary of what broke.
  - **Real-World Impact:** Eliminates silent AI regressions, prevents dangerous commands from slipping through, and keeps user `.git` history 100% clean.
- **Say to Judges:** *"Anyone who uses an AI coding assistant or builds AI workflows needs a trust layer. Agent Autopsy turns 'I hope the AI didn't break anything' into verified proof in under 25 seconds."*

### Slide 9: Existing Solutions vs Agent Autopsy — Why Ours Goes Deeper
- **Visual Layout:** Top: **Comparison Table (Existing Tools vs Agent Autopsy)** + Bottom: **4-Stage Deep Verification Loop** (`1. Detect` -> `2. Suggest Fix` -> `3. Verify in Sandbox` -> `4. Prove & Validate`).
- **Existing Solutions vs Agent Autopsy:**
  | Capability | Log Dashboards | Standard Debuggers / Git | AI Chatbots | **Agent Autopsy (Ours)** |
  |---|---|---|---|---|
  | Catch silent failures (`"status": "success"`) | No | No | Guesses | **Yes (Deterministic Rules + Checks)** |
  | Pinpoint exact breaking edit without `.git` pollution | No | Manual `git bisect` | No | **Yes (Shadow-Git Autopsy Bisect)** |
  | Catch test tampering, stubs & risky commands | No | No | No | **Yes (`TAMPERED` + Risk Audit)** |
  | Suggest fix **AND prove it safely before shipping** | No | No | Suggests only | **Yes (Isolated Sandbox Replay + 10-Scenario Matrix)** |
- **The Depth of Our Self-Proving Loop:**
  1. **Detect:** Deterministic rules, NetworkX causal DAG, and Autopsy Bisect find the root cause (`COULD NOT RUN` separated from `FAIL`).
  2. **Suggest:** Generates `SUGGESTED FIX` (`file:line` / diff) and 1-click **Copy Fix Prompt**.
  3. **Verify in Sandbox:** Tests the fix safely in an isolated temp snapshot or mock-only **Sandbox Replay Lab** (`ALLOW_EXTERNAL_NETWORK=false`).
  4. **Prove & Validate:** Compares **Baseline vs Replay** and validates **10 regression scenarios (`F01–P05`)** + **6 real project types** (`100%` benchmark `12/12`, `26/26` pytest, `0` `.git` pollution).
- **Say to Judges:** *"Other tools stop at showing you a log or guessing a fix. Agent Autopsy finds the exact breaking edit, suggests the fix, replays it safely in an isolated sandbox, and proves it works across regression cases before you ship."*

### Slide 10: Categorized Tech Stack, Deployment, Conclusion & Future Scope
- **Visual Layout:** 5 neat **Tech Stack Category Cards** (AI/ML, Graph & Algorithms, VS Code Plugin, Backend & DB, Frontend & Cloud) + Conclusion & Future Scope footer.
- **Categorized Tech Stack (Easy to Explain & Impressive):**
  1. **AI / ML & Agent Layer:** **Gemini API** (evidence-grounded root-cause synthesis) + **OfflineProvider** deterministic fallback + **LangGraph** StateGraph instrumentation + **Deterministic Invariant Rules & JSON Rule Packs** (*LLM never decides `PASS`/`FAIL`*).
  2. **Graph & Forensic Algorithms:** **NetworkX** (Directed Causal Lineage Graph / backward root-cause ranking) + **Autopsy Bisect** (linear & binary search over shadow-git snapshots) + **AST/Regex Tamper & Risk Scanners**.
  3. **VS Code Extension (`.vsix`):** **TypeScript**, **VS Code Extension API** (FileSystemWatcher, Shell Integration, Workspace Trust, Multi-Root), **Shadow Git** (`.autopsy/shadow.git`), **Node `child_process`** (process-tree kill + temp junctions).
  4. **Backend & Database:** **Python 3**, **FastAPI**, **Pydantic v2** (CEF Normalizer), **MongoDB Atlas** (`motor` async) with automatic In-Memory fallback.
  5. **Frontend & Cloud Deployment:** **React 18**, **TypeScript**, **Vite**, **Tailwind CSS**, **React Flow** (interactive DAG UI), **Vercel** (Frontend) + **Render** (Backend).
- **Conclusion & Future Scope:**
  - **Conclusion:** Replaces blind trust in AI completion messages with deterministic, reproducible evidence across real projects.
  - **Future Scope:** GitHub Actions CI check-gate, multi-agent swarm trace correlation, and automated regression test generation.
- **Say to Judges:** *"We combined deterministic verification, NetworkX causal graph analysis, shadow-git bisect, and evidence-grounded AI synthesis into one end-to-end developer trust platform."*

---

## Copy-Paste Prompt to Generate the Whole 10-Slide PPTX
Paste the prompt below into **Gamma.app / Canva / ChatGPT / PowerPoint Copilot**:

```text
Create a visually stunning, modern 10-slide technical presentation deck (16:9 widescreen) for an engineering project called "AGENT AUTOPSY".

VISUAL THEME & UI/UX STYLE:
- Aesthetic: Forensic Engineering & Modern Developer Tooling
- Color Palette: Obsidian Dark (#0B0F19) for hero/diagram slides, Crisp White (#FFFFFF) for data/table slides, Deep Indigo-Plum (#311042) headers, Emerald (#047857) for PASS/VERIFIED, and Amber-Gold (#F59E0B) for accents.
- Style: Clean vector flowcharts, comparison cards, ECG heartbeat telemetry graphic, color-coded verdict pills, bold typography (minimum 16pt body, 28pt+ titles), zero text walls — max 3–4 crisp bullets per card.

USE THIS EXACT REAL CONTENT ACROSS THE 10 SLIDES (DO NOT INVENT FAKE NUMBERS):

Slide 1 — The 5-Second Hook (Minimal Text, Bold Question + AI Chat Bubble Visual):
- Big Hook: "Everyone uses AI to write code. Who checks if the AI lied?"
- Visual: AI chat bubble saying "All done! Login fixed & tests pass." stamped with "AUTOPSY CHECKS."
- Title: AGENT AUTOPSY — "AI agents say 'done' when they aren't. Autopsy checks." | TRL-8
- Team: Jamuna T.G (1MV24IS053), Avinash Singh Pal (1MV24IS029), K Monisha (1MV24IS056), Harshit Malik (1MV24IS049) | Dept. of ISE, SMVIT

Slide 2 — Real-World Scenario (3-Panel Visual Storyboard, Very Short Text):
- Panel 1 (11:55 PM — The Promise): Dev asks AI to fix /login. AI weakens a test and says: "All checks green! Ready to ship."
- Panel 2 (12:01 AM — The Reality): Production /login returns 400 (or an AI agent approves a $300 prompt-injection refund while logs say "status": "success").
- Panel 3 (The Blind Spot): Debuggers only catch crashes; log viewers trust the trace. Nobody proved the claim was true.

Slide 3 — Our Solution (Runs Right Alongside Your AI Agent):
- Companion to Any AI Agent: People using Antigravity, Copilot, Cursor, or Claude Code use Agent Autopsy right beside their AI agent (Ctrl+Alt+A) to verify every "Done" claim and paste Copy Fix Prompts straight back to the AI.
- Card 1: VS Code Extension (agent-autopsy-verifier-0.1.5.vsix) — Auto-detects npm/yarn/pnpm/pytest/go/cargo, verifies claims on isolated temp copies, bisects breaking edits.
- Card 2: Full-Stack Web Workbench (agent-autopsy-two.vercel.app) — Trace ingestion, NetworkX causal DAG, mock-only Sandbox Replay Lab, 10-scenario Regression Matrix.
- Key Principle: Deterministic checks decide PASS/FAIL — an LLM never decides verdicts.

Slide 4 — Dual-Track System Architecture (Flowchart Diagram):
- Draw 2 horizontal tracks connected by "Send to Web":
  Track A (VS Code Plugin): [AI Coding Agent] -> [File Watcher & Shell Capture] -> [.autopsy/shadow.git] -> [Temp Snapshot + Dep Junctions] -> [Verifier & Autopsy Bisect] -> [Honesty Score + Suggested Fix]
  Track B (Web Workbench): [3-Tab Trace Import (JSON/Logs)] -> [CEF Normalizer] -> [Rules + NetworkX Causal DAG] -> [Mock-Only Sandbox Replay Lab] -> [10-Scenario Regression Matrix]

Slide 5 — Shadow-Git Snapshots & Autopsy Bisect (Include Heartbeat ECG Visual + Diff Box):
- .autopsy/shadow.git respects .gitignore, skips node_modules/.venv/>2MB binaries, excludes .autopsy/ in .git/info/exclude (0 git status pollution), works even in folders with no .git.
- Autopsy Bisect isolates the exact PASS -> FAIL commit diff and outputs SUGGESTED FIX (file:line).

Slide 6 — Deterministic Verdicts, Tamper & Risk Audit:
- Show 5 color-coded Verdict Pills: PASS, FAIL, COULD NOT RUN (env/port/timeout/missing runtime — never FAIL), TAMPERED (weakened tests, stubs, hallucinated packages), NOT VERIFIED.
- Read-only Risk Audit tab flags dangerous commands (rm -rf, curl | sh, .env, git push --force).
- Respects Workspace Trust (runs nothing in Restricted Mode), .env allowlist, and process-tree kill.

Slide 7 — Web Forensics, Sandbox Replay & Regression Matrix:
- 3-Tab Import Wizard (Paste | Upload | Sample) supporting JSON & plain terminal logs.
- Root Cause Workbench with Plain-English toggle, Copy Fix Prompt, and Export Receipt.
- Isolated Sandbox Replay Lab (MOCK_TOOL_EXECUTION=true, ALLOW_EXTERNAL_NETWORK=false) + 10-scenario Regression Matrix (F01–F05, P01–P05).

Slide 8 — Who Uses Agent Autopsy & Real-World Impact (2x2 Persona Cards + Impact Banner):
- 1. Everyday Developers (Antigravity / Copilot / Cursor): Stop blindly trusting "All done!"; verify edits in seconds inside VS Code.
- 2. QA & DevOps Engineers: Catch weakened tests, risky commands (rm -rf, .env), and validate 10 regression scenarios before merge.
- 3. AI Agent Builders: Debug silent failures ("status": "success" logs), trace NetworkX causal graphs, and test fixes in a safe mock-only Sandbox.
- 4. Students & Hackathon Teams: Zero-config Auto-Detect Checks, works without .git, Plain-English failure summaries.
- Impact Banner: Replaces "hope it works" with deterministic proof in under 25 seconds, with 0 .git pollution.

Slide 9 — Existing Solutions vs Agent Autopsy & Deep Verification Loop (Comparison Table + 4-Stage Self-Proving Loop):
- Comparison Table (Log Dashboards vs Standard Debuggers vs AI Chatbots vs Agent Autopsy):
  • Silent Failures ("status": "success"): Only Agent Autopsy catches deterministically.
  • Breaking Edit Without .git Pollution: Only Agent Autopsy runs Shadow-Git Bisect automatically.
  • Tampering & Risky Commands: Only Agent Autopsy flags weakened tests, stubs, fake packages, and rm -rf / .env.
  • Suggest + Prove Safely: Chatbots only guess; Agent Autopsy suggests the fix AND proves it in an isolated Sandbox Replay + 10-scenario Regression Matrix.
- 4-Stage Deep Loop: (1) Detect (Rules + NetworkX + Bisect) -> (2) Suggest Fix (file:line + Copy Fix Prompt) -> (3) Verify in Sandbox (Temp Copy / Mock-Only Replay Lab) -> (4) Prove & Validate (100% Benchmark 12/12, 26/26 Pytest, 6 real project types, 0 .git pollution).

Slide 10 — Categorized Tech Stack, Deployment, Conclusion & Future Scope (5 Category Cards + Roadmap):
- AI/ML & Agents: Gemini API (evidence-grounded synthesis) + OfflineProvider fallback + LangGraph StateGraph + Deterministic Rule Packs (LLM never decides PASS/FAIL).
- Graph & Algorithms: NetworkX (Causal Lineage DAG & root-cause ranking) + Autopsy Bisect (binary/linear search over shadow-git snapshots) + Tamper/Risk scanners.
- VS Code Extension (.vsix): TypeScript, VS Code API (FileSystemWatcher, Shell Integration, Workspace Trust), Shadow Git (.autopsy/shadow.git).
- Backend & DB: Python, FastAPI, Pydantic v2 (CEF Normalizer), MongoDB Atlas + In-Memory fallback.
- Frontend & Cloud: React 18, Vite, Tailwind, React Flow (interactive DAG), deployed on Vercel + Render.
- Future Scope: GitHub Actions CI check-gate, multi-agent swarm trace correlation, automated regression test generation.
```
