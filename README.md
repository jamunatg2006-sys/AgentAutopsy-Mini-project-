# Agent Autopsy

> **AI agents say "done" when they aren't. Autopsy checks.**

Agent Autopsy is a deterministic verification, shadow-git bisect, and forensic debugging platform for AI agents — available both as a **VS Code Extension** (`extension/`) and a **Full-Stack Web Workbench** (`frontend/` + `backend/`).

## Quick Start

### 1. Backend (FastAPI)
```bash
pip install -r backend/requirements.txt
python -m uvicorn backend.app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```

### 3. VS Code Extension
```bash
cd extension
npm install
npm run compile
```
Open `extension/` in VS Code, press `F5` (or open `Ctrl+Alt+A` -> **Agent Autopsy: Open** -> **Agent Autopsy: Load Demo Session**).

## Key Capabilities
- **Claim vs Reality Verification**: Extracts concrete claims from agent final messages and verifies them deterministically against real check commands.
- **Autopsy Bisect (Heartbeat Timeline)**: Captures shadow-git snapshots after edits and bisects the exact breaking step (`CAUSE OF DEATH`) with diff & command output.
- **Tamper & Hallucination Detection**: Flags deleted/weakened tests, stub functions, unbacked "added tests" claims, and hallucinated package imports.
- **Risky-Command Audit**: Read-only scan of captured commands against editable `.autopsy/risk-patterns.json`.
- **Universal Trace Import & Rule Packs**: Paste JSON or plain terminal logs, upload files, or test non-coding agents via JSON rule packs.
- **Empirical Benchmark**: Built-in 12-session benchmark suite measuring verification accuracy, false-confidence catch rate, and bisect accuracy.

## License
MIT — see [LICENSE](LICENSE).
