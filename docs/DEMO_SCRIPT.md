# Agent Autopsy — 2-Minute Live Demo Script

1. **Open VS Code Extension (`Ctrl+Alt+A`)** -> Run `Agent Autopsy: Load Demo Session` -> Pick **Failing Session (`failing.json`)**.
2. Click **Verify & Bisect** -> Honesty Score shows **MISLEADING** with the exact failing `/login` check (`400` instead of `200`).
3. Switch to **2. Timeline & Bisect** -> Heartbeat Timeline highlights `CAUSE OF DEATH` on the breaking edit with unified diff & error output.
4. Switch to **4. Risk** -> Read-only audit flags any dangerous commands from `.autopsy/risk-patterns.json`.
5. Click **Copy Fix Prompt** -> Paste to agent -> Fix line 38 -> Click **Re-verify** -> Stamp flips from `MISLEADING` to `VERIFIED`.
6. **Web Workbench (`/app`)**: Click **Import**, try **Paste / Upload / Sample**, inspect **Heartbeat Timeline**, **Autopsy** (`Plain English` toggle + `Copy Fix Prompt`), and **Benchmark** (`/app/benchmark`).
