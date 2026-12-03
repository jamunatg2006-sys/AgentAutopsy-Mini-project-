# 00 – Start Here and Project Overview

> **Simple Summary:** Agent Autopsy is a "flight recorder and crime lab" for AI agents. When an AI agent makes a mistake in a multi-step workflow, Agent Autopsy records every step, isolates the earliest bad decision (not just the final crash), tests a fix safely in a sandbox, and proves whether the fix works without breaking anything else.

---

## 1. What Exactly Is Agent Autopsy?
Agent Autopsy is a full-stack AI-agent debugging, root-cause localization, and counterfactual validation platform built with **React + TypeScript** (frontend), **FastAPI + Python** (backend), **LangGraph** (demo agent), **NetworkX** (dependency graph), **Google Gemini** (diagnosis explanation), and **MongoDB** (storage).

---

## 2. What Real-World Problem Does It Solve?
Multi-step AI agents fail differently from normal code:
- An early mistake (e.g., accepting a prompt override at Step 4 or reading an old 2021 policy at Step 3) often looks fine at that step, and only causes a visible disaster later (e.g., issuing an unauthorized \$300 refund at Step 5).
- Developers normally only see the final wrong answer and waste hours guessing which step caused it.

**Agent Autopsy separates:**
1. **Observed facts** (raw trace payloads)
2. **Detected failures** (deterministic invariant breaches)
3. **Causal hypothesis** (earliest decisive mistake + LLM explanation)
4. **Replay proof** (sandbox counterfactual before/after verification)

---

## 3. Why Is AI-Agent Debugging Different from Traditional Debugging?
| Traditional Software | AI Agents |
|---|---|
| Crashes with a stack trace at a line of code | Often returns `200 OK` / `success` with a logically wrong action |
| Deterministic control flow | Multi-step LLM + tool + state decisions |
| Re-running locally is usually safe | Re-running may trigger live side effects (payments, emails, DB writes) |

---

## 4. Why Can't an Ordinary AI Chatbot Replace This Platform?
Pasting logs into ChatGPT only gives a **guess** (text). It cannot:
- Enforce deterministic business invariants (`rules.py`),
- Build and query a formal `NetworkX` causal graph (`graph_builder.py`),
- Validate that every cited `event_id` actually exists in the trace (`llm_assistant.py`),
- Execute an isolated counterfactual replay (`ReplayRunner` + `SandboxSafetyGuard`), or
- Measure **Rescue Rate** and **Break Rate** across a 10-scenario regression suite (`RegressionRunner`).

---

## 5. Intended Users, Core Innovation & Inputs/Outputs
- **Intended Users:** AI/ML Engineers, Backend/Agent Developers, QA/Safety Evaluators.
- **Core Innovation:** Evidence-grounded diagnosis + **safe counterfactual replay** (`FAIL -> PASS` proof) + **regression verification** (`Rescue Rate` vs `Break Rate`).
- **Inputs:**
  1. Benchmark scenario launch (`F01–F05`, `P01–P05`) or live prompt + `order_id`, OR
  2. External raw JSON trace uploaded via `POST /api/runs/import`.
- **Outputs:** Normalized CEF trace events, dependency graph, ranked root-cause diagnosis, before/after replay diff, 10-scenario regression report, and JSON/Markdown forensic report.

---

## 6. Complete Lifecycle (Upload → Report)
```text
Upload JSON / Launch Scenario
  → Normalize into CEF TraceEvents (normalizer.py / logger.py)
  → Persist Run + Events (RunRepository / EventRepository)
  → Evaluate Outcome & Rules (outcome_evaluator.py + rules.py)
  → Build Graph & Rank Causes (graph_builder.py + ranker.py)
  → Generate Grounded Explanation (llm_assistant.py)
  → Test Fix in Isolated Sandbox (ReplayRunner + SandboxSafetyGuard)
  → Run 10-Scenario Regression (RegressionRunner)
  → Export Audit Report (ReportGenerator)
```

---

## 7. Documentation Map
- `01 - Technology Stack.md` — Verified libraries, versions, and why each exists
- `02 - System Architecture.md` — End-to-end Mermaid architecture & data flow
- `03 - Frontend Deep Dive.md` — Every React page, hook, and API call
- `04 - Backend and API Documentation.md` — Every FastAPI endpoint & function
- `05 - JSON Ingestion and Trace Processing.md` — CEF schema, normalizer, sample JSON
- `06 - Three Agent Architecture.md` — Honest breakdown of pipeline vs. agentic design
- `07 - AI Models and API Integration.md` — Gemini integration, prompts, offline fallback
- `08 - Algorithms and Computer Science Concepts.md` — Graphs, ranking, diffing, regression
- `09 - Dependency Graph.md` — NetworkX + `@xyflow/react` visualization
- `10 - Replay and Intervention Engine.md` — Sandbox safety + counterfactual replay
- `11 - Regression Testing.md` — `F01–F05` & `P01–P05` matrix & metrics
- `12 - Database and Data Flow.md` — 8 MongoDB collections + in-memory fallback
- `13 - Complete Demo Walkthrough.md` — Step-by-step live demo script for judges
- `14 - Security and Error Handling.md` — Secret redaction, CORS, sandbox guards
- `15 - Limitations and Future Scope.md` — Honest gaps & next-level roadmap
- `16 - Judge Questions and Technical Viva.md` — 70+ technical Q&As
- `17 - Developer Cheat Sheet.md` — 1-page memorization sheet before evaluation
