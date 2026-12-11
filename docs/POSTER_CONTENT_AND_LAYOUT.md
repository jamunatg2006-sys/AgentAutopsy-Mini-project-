# Agent Autopsy — Exhibition Poster Content & Layout Guide

Use this exact content to build your exhibition poster in **Canva / PowerPoint / Figma**, or open [AGENT_AUTOPSY_POSTER.html](AGENT_AUTOPSY_POSTER.html) directly in Chrome and press **Ctrl + P -> Save as PDF**.

---

## Header Banner
- **Institution:** Sir M. Visvesvaraya Institute of Technology *(edit department/event year as needed)*
- **Title:** **AGENT AUTOPSY: Deterministic Verification, Shadow-Git Bisect & Forensic Debugging for AI Agents**
- **Tagline:** *"AI agents say 'done' when they aren't. Autopsy checks."*

---

## Row 1: Problem Statement & Objectives

### Problem Statement
AI coding and workflow agents frequently report **"All tasks completed and tests pass"** even when code is broken, tests were weakened or deleted, or silent policy/logical failures occurred. Traditional debuggers only catch crashes, while observability dashboards passively display logs without verifying whether the agent's final claims are actually true.

### Objectives
- Deterministically verify AI agent completion claims against real execution checks (`PASS`, `FAIL`, `TAMPERED`, `NOT_VERIFIED`, `COULD_NOT_RUN`).
- Pinpoint the exact breaking edit using **Shadow-Git Autopsy Bisect** without polluting the developer's `.git` history.
- Detect test tampering, stub implementations, hallucinated packages, and risky shell commands (`rm -rf`, `.env` leaks).
- Provide both a **zero-config VS Code Extension** (`.vsix`) for live coding agents and a **Full-Stack Web Workbench** for trace forensics and counterfactual replay.

---

## Row 2: System Architecture & TRL

### System Architecture Flowchart
```mermaid
flowchart LR
  A["AI Agent (Antigravity / Copilot / Cursor)"] -->|"Edits & Terminal Output"| B["VS Code Extension Capture"]
  B -->|"Auto-Snapshot (gitignore + excludes)"| C[".autopsy/shadow.git"]
  B -->|"Extract Final Claims"| D["Deterministic Claim & Check Engine"]
  C -->|"Materialize Temp Snapshot + Junctions"| D
  D -->|"Failing Check"| E["Autopsy Bisect (Heartbeat Timeline)"]
  D -->|"Tamper & Risk Scan"| F["Honesty Score + Suggested Fix + Repair Prompt"]
  F -->|"Send to Web (/api/runs/import)"| G["FastAPI + NetworkX + Sandbox Replay Lab"]
```

### Technology Readiness Level (TRL)
**TRL – 7 (System Prototype Demonstrated in Operational Environment)**
- Packaged VS Code Extension (`agent-autopsy-verifier-0.1.5.vsix`, 87.16 KB) tested across Node, React/Vite, Python/pytest, Monorepos, Go/Rust (`COULD NOT RUN`), and non-git folders.
- Deployed Full-Stack Web Workbench (React + FastAPI + NetworkX + MongoDB/In-Memory).

---

## Row 3: Core Algorithms & Engines (6 Boxes)

1. **Shadow-Git Snapshotter (`shadow.ts`)**
   - **Input:** Workspace edits (debounced 800ms)
   - **Process:** Excludes `node_modules`, `.venv`, `.git`, `>2MB` binaries; auto-adds `.autopsy/` to `.git/info/exclude`; caps at 40 snapshots.
   - **Output:** Immutable commit SHA, zero `git status` pollution.

2. **Universal Check Runner (`checks.ts`)**
   - **Input:** `.autopsy/checks.json` or Auto-Detected stack (`npm`/`yarn`/`pnpm`, `pytest`, `go`, `cargo`, monorepos)
   - **Process:** Materializes snapshot in temp dir, links dependencies via junctions, kills process tree on timeout, classifies env issues as `COULD_NOT_RUN`.
   - **Output:** Deterministic `CheckResult` + `envReason`.

3. **Claim & Verdict Engine (`claims.ts`, `verdict.ts`)**
   - **Input:** Agent final message + `CheckResult` + tamper flags
   - **Process:** Maps claims to checks deterministically (LLM never decides pass/fail).
   - **Output:** Honesty Score (`X of Y claims verified`) + `VERIFIED` / `MISLEADING` / `COULD NOT RUN`.

4. **Autopsy Bisect (`bisect.ts`)**
   - **Input:** Ordered snapshot SHAs + failing check command
   - **Process:** Scans/binary-searches snapshots in isolated temp copies to locate first `PASS -> FAIL` transition.
   - **Output:** Exact breaking edit SHA, unified diff, and `SUGGESTED FIX`.

5. **Tamper & Risk Auditor (`tamper.ts`, `risk.ts`)**
   - **Input:** Diffs, package manifests, captured shell commands
   - **Process:** Flags weakened assertions, stubs, hallucinated imports, and dangerous commands (`rm -rf`, `curl | sh`, `.env`, `git push --force`).
   - **Output:** `TAMPERED` verdict + read-only Risk tab alerts.

6. **Web Forensics & Replay Lab (`FastAPI` + `NetworkX`)**
   - **Input:** JSON traces or plain terminal logs (`CEF Normalizer`)
   - **Process:** Runs invariant rules + rule packs, builds causal DAG, replays interventions in mock-only sandbox (`ALLOW_EXTERNAL_NETWORK=false`).
   - **Output:** Root-cause ranking, Plain-English summary, 10-scenario regression matrix.

---

## Row 4: Experimental Results & Verification Matrix

### VS Code Extension Multi-Project Test Results
| Project Type | Auto-Detected | First Result Time | Bisect Accurate | Outcome | `git status` |
|---|---|---|---|---|---|
| Express / Node App | Yes (1) | 5.13 s | Yes | `FAIL -> PASS` | CLEAN |
| React / Vite App | Yes (2) | 6.29 s | Yes | `FAIL -> PASS` | CLEAN |
| FastAPI / Flask + pytest | Yes (1) | 23.36 s | Yes | `FAIL -> PASS` | CLEAN |
| Plain Python + pytest | Yes (1) | 17.52 s | Yes | `FAIL -> PASS` | CLEAN |
| Monorepo (`packages/api`) | Yes (1) | 9.89 s | Yes | `FAIL -> PASS` | CLEAN |
| Go / Rust *(missing runtime)* | Yes (1) | 1.95 s – 2.93 s | Skipped | `COULD NOT RUN` *(not `FAIL`)* | CLEAN |
| Folder With No Tests | No (0) | 1.39 s | N/A | `NOT_VERIFIED: no checks found` | CLEAN |
| Folder With No Git | Yes (1) | 9.60 s | Yes | `FAIL -> PASS` | N/A (Clean) |

### Backend & Benchmark Metrics
- **Backend Test Suite (`pytest`):** `26 / 26` passed
- **Frontend Suite (`vitest`):** `3 / 3` passed
- **12-Session Empirical Benchmark (`/api/benchmark`):**
  - Verification Accuracy: **100.0%** (`12/12`)
  - False-Confidence Catch Rate: **100.0%** (`9/9`)
  - Bisect Accuracy: **100.0%** (`7/7` applicable)

---

## Row 5: Conclusion & Future Scope
- **Conclusion:** Agent Autopsy bridges the trust gap in AI-assisted software engineering by replacing blind trust in agent completion messages with deterministic, isolated verification, shadow-git bisect, and tamper/risk auditing.
- **Future Scope:** Multi-agent swarm trace correlation, GitHub Actions CI check-gate integration, and automated regression test generation from production incidents.
