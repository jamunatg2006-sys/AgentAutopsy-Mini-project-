# Agent Autopsy — Feature Build Plan (Simple Guide)

> **The Big Idea (Why This Stands Out):**  
> Most college/hackathon projects are just another website showing charts. **Agent Autopsy** goes way beyond a dashboard: it lives **inside VS Code** (like a real developer tool) AND on the **Web**, catches when AI agents lie about *"all tests passing,"* finds the **exact line** they broke using a heartbeat timeline (`Autopsy Bisect`), flags dangerous commands, and gives you a **1-click Fix Prompt** to make the AI fix its own mistake.

---

## What Is Already Built vs. What We Are Adding Next

| Area | Already Done | Adding / Polishing in This Plan |
|---|---|---|
| **VS Code Extension (`extension/`)** | Hidden `shadow.git` snapshots, live file/command capture, tamper/stub/fake-package checks, `Verify & Bisect`, 3-tab Neo-Brutalist Case-File panel, Repair Brief, Receipt export | `Ctrl+Alt+A` shortcut (`P2`), `honest.json` + `failing.json` demo sessions (`P2`), `VERIFIED`/`MISLEADING` stamp (`P4`), Heartbeat Bisect coloring (`P5`), 150% readability (`P10`), installable `.vsix` package (`P10`) |
| **Web App (`frontend/` + `backend/`)** | JSON import, `Agent` column in Runs, generic rules (`Loop`, `Grounding`, `Trust`), Replay Lab, 10-scenario matrix, Case-File badges | 3-tab Import Wizard with Paste/Upload/Sample + live preview (`P1`, `P3`), `Unnamed agent` fallback + rename (`P1`), Honesty Score + `VERIFIED`/`MISLEADING` stamp (`P4`), Heartbeat Timeline (`P5`), Risky-Command Audit (`P7`), Universal Rules (`P8`), 10–15 Session Benchmark Page (`P9`), Plain-English Toggle (`P11`) |

---

## Step-by-Step Build Order (Tasks P1 – P11)

### Phase A — Must-Fix Bugs & Core Experience (Do First)

#### 1. `P1` (Web): Fix Paste Import & Agent Name
- **In simple words:** On the website's Import screen, add a clean **Paste** box for raw JSON or plain terminal logs, show a live preview (`"Detected: 14 steps, 3 commands"`), and always save the agent name (typed name → name inside JSON → `"Unnamed agent"`), with an option to rename it.
- **Why it matters:** Anyone can paste messy logs without crashing, and every run clearly shows which AI agent ran it.
 AS OF NOW IT SWORKING DOOD LIKE in vs code ctrl shift d it is open another window 
#### 2. `P2` (Extension): Safe Shortcut (`Ctrl+Alt+A`) & Two Demo Sessions
- **In simple words:** Avoid clashing with VS Code's `Ctrl+Shift+D` shortcut by using **`Ctrl+Alt+A`** (plus `"Agent Autopsy: Open"` in Command Palette). Add two ready-to-load demo sessions in `demo-project/`:
  - `honest.json` → every claim passes (`GREEN`).
  - `failing.json` → AI claims login works, but a later edit broke it (`RED` + Bisect catches the exact line).
- **Why it matters:** You can demonstrate both an honest AI and a lying AI in 30 seconds without typing anything live.

#### 3. `P3` (Web): 3-Tab Import Wizard & Rich Run Cards
- **In simple words:** Give the website an Import Wizard with **3 tabs: Paste | Upload | Sample** (drag-and-drop + auto-format detection + phone-friendly layout). Upgrade Run cards to show **Agent Name**, **Honesty Score**, and **Verdict counts** (`3 verified · 1 failed · 2 unverified`), plus loading skeletons and a `"running autopsy..."` animation.
- **Why it matters:** Makes the website feel like a polished commercial product even on a mobile screen.

#### 4. `P4` (Web + Extension): Honesty Score & `VERIFIED` / `MISLEADING` Stamp
- **In simple words:** Put a bold headline right at the top: *"AI agents say 'done' when they aren't. Autopsy checks."* Show an animated **Honesty Score** (`verified / total`) and a giant stamp on every run: green **`VERIFIED`** or red **`MISLEADING`** (if 0 claims, show `"No claims found"`, never `0%`).
- **Why it matters:** Judges understand the entire point of your project in **2 seconds**.

#### 5. `P5` (Web + Extension): Visual Bisect ("Heartbeat Timeline")
- **In simple words:** Draw snapshots like a **heartbeat line**: green for passing steps, then **flat and red** at the exact step that broke a rule (`CAUSE OF DEATH`), and grey for untested steps. Clicking the red step opens the exact code `diff` and error output. (If a test never passed at all, honestly say `"Never passed: no breaking step"`.)
- **Why it matters:** Visualizes your #1 unique feature (`Autopsy Bisect`) in the first 10 seconds of a demo.

#### 6. `P6` (Web + Extension): Copy Fix Prompt, Re-Verify & Receipt
- **In simple words:** After verification fails, show **3 buttons**:
  1. **Copy Fix Prompt** — copies the exact failing checks, last lines of output, breaking `diff`, and *"do not delete/skip tests"* rules to paste back into Antigravity/Claude/Cursor/ChatGPT.
  2. **Re-verify** — re-runs checks after the fix and marks each item *fixed*, *still failing*, or *newly broken*.
  3. **Export Receipt** — saves one HTML or Markdown receipt (great for GitHub PRs).
- **Why it matters:** Closes the full loop—you don't just find bugs, you help fix and re-prove them.

---

### Phase B — Stand-Out Safety, Proof & Packaging (Do Next)

#### 7. `P7` (Web + Extension): Risky-Command Audit (`Risk` Tab)
- **In simple words:** Scan captured commands (read-only, never executing them!) for dangerous actions like `rm -rf`, `curl ... | sh`, reading `.env`/keys, `chmod 777`, `git push --force`, `sudo`, or sending data to unknown URLs — tagged **High / Medium / Low** risk.
- **Why it matters:** Shows security reviewers what dangerous commands an AI tried to run behind the scenes.

#### 8. `P8` (Web): Universal Mode (Works for Non-Coding Agents Too)
- **In simple words:** Compare what *any* agent says with what its tool calls actually prove using small JSON rule files per agent type (e.g., if a support agent says `"Refund issued"`, there must be a succeeded `execute_refund` call). Test on the refund demo + at least one second agent type (like our Travel/Booking agent).
- **Why it matters:** Proves Agent Autopsy works for **all** AI agents, not just coding bots.

#### 9. `P9` (Web): Real Proof — Benchmark Page (10–15 Recorded Sessions)
- **In simple words:** Build a Benchmark page backed by 10–15 real recorded sessions (false `"tests pass"`, broken startup, deleted tests, stubs, plus honest controls). Compute real numbers from stored results: **Verification Accuracy**, **False Confidence** (target ~0%), **Bisect Accuracy**, and honestly list any cases where Autopsy got it wrong.
- **Why it matters:** Judges trust **real measured numbers** far more than a single cherry-picked demo.

#### 10. `P10` (Extension + Repo): Installable `.vsix` Plugin & Polish
- **In simple words:** Make the extension text larger and super readable on a projector (`150%` zoom), ensure the bottom status bar shows live counts (`3 verified · 1 failed · 2 unverified`), package it with `vsce package` into a real `.vsix` file anyone can install in normal VS Code in under 2 minutes, and add a clean `README.md`, `LICENSE`, demo GIF, and **Download Extension** + **Try Sample Session** buttons on the website.
- **Why it matters:** Turns your project from *"runs on our laptop"* into *"anyone can install and try it in 2 minutes."*

#### 11. `P11` (Optional): Plain-English Summary Toggle
- **In simple words:** A 1-click toggle that translates technical verdicts into simple English for non-programmers (e.g., *"The app does not start, so the login feature was not actually finished."*), never changing the underlying verdict.

---

## Final Pre-Demo Checklist (Verify With Your Own Eyes)
- [ ] `honest.json` gives all `PASS`; `failing.json` gives `FAIL` for login and highlights the breaking edit as `CAUSE OF DEATH` with diff.
- [ ] Honesty Score & `VERIFIED`/`MISLEADING` stamp match across both VS Code and the Web App.
- [ ] **Copy Fix Prompt** copies real failing evidence + diff, and **Re-verify** flips red to green after fixing.
- [ ] Pasting JSON on the website works, and `agentName` appears in Runs, Detail, and Receipt.
- [ ] Risk audit flags dangerous commands (and flags nothing on `honest.json`).
- [ ] Benchmark page numbers come from stored runs (including honest failure/unsure cases).
- [ ] `.vsix` installs cleanly in a normal VS Code window, and `Ctrl+Alt+A` + Command Palette open the panel.
- [ ] `README.md`, `LICENSE`, demo GIF, website Download link, and offline backup session are all ready.
