# 14 – Security and Error Handling

---

## 1. Security Controls Actually Implemented
- **Secret Redaction (`backend/app/tracing/logger.py`):** `redact_secrets()` recursively scrubs `api_key`, `token`, `secret`, `password`, `authorization` keys and regex matches (`sk-...`, `Bearer ...`) before saving events.
- **Immutable Raw Events (`backend/app/db/repositories.py`):** `EventRepository` intentionally omits `update_event` and `delete_events` and raises `ValueError` on duplicate `(run_id, sequence)` inserts — verified by `test_raw_events_are_immutable`.
- **Replay Sandbox Isolation (`backend/app/replay/sandbox.py`):** `SandboxSafetyGuard` blocks execution (`SandboxViolationError` → HTTP `403`) if `ALLOW_EXTERNAL_NETWORK=True`, `MOCK_TOOL_EXECUTION=False`, a tool has `mocked=False`, or replay exceeds `REPLAY_TIMEOUT_SECONDS`.
- **Restricted CORS (`backend/app/main.py` & `config.py`):** `cors_origins_list` rejects wildcard `"*"` when `allow_credentials=True`.
- **API Key Protection:** `GEMINI_API_KEY` and `MONGODB_URI` live in `.env` (excluded by `.gitignore`) and are never sent to the frontend.

---

## 2. Input Validation & Error Handling
- **Pydantic v2 Validation:** Malformed requests automatically return `422 Unprocessable Entity`.
- **Custom HTTP Errors:** Empty/invalid JSON imports return `400`; missing runs/diagnoses/experiments return `404`; sandbox violations return `403`.
- **Frontend Error States:** `App.tsx` + `ToastProvider` catch network errors and `EmptyState` renders retry buttons.

---

## 3. Security Gaps / Future Hardening
- **No User Authentication / RBAC:** All `/api/*` endpoints are currently open (no JWT/API key auth).
- **No Rate Limiting:** `POST /api/runs/{id}/autopsy` (which calls Gemini) has no per-IP rate limit.
- **No Payload Size Limit:** Extremely large JSON uploads to `/api/runs/import` are not size-capped at middleware level.
