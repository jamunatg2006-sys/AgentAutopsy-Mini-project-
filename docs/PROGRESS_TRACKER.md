# Agent Autopsy — Project Progress Tracker

## Backend & Core Engines
- [x] Centralized `pydantic-settings` config, `lifespan` handler, restricted CORS, UTC timestamps, Pydantic v2 `.model_dump()`
- [x] MongoDB + In-Memory repositories for all 8 entities (`projects`, `agents`, `runs`, `events`, `diagnoses`, `experiments`, `fix_versions`, `evaluations`) with `(run_id, sequence)` indexes and raw event immutability
- [x] Engine 1: Real LangGraph `StateGraph` (`intake -> lookup_order -> fetch_policy -> validate_eligibility -> execute_refund -> respond`) with `MemorySaver` checkpointing, conditional edges for `F01–F05` & `P01–P05`, secret redaction, and CEF normalizer
- [x] Engine 2 & 3: Deterministic rules, outcome evaluator (including `INCONCLUSIVE`), NetworkX dependency graph, candidate ranker
- [x] Engine 4: `LLMProvider` interface (`GeminiProvider` + `OfflineProvider`) with strict trace-evidence ID validation
- [x] Engine 5: `SandboxSafetyGuard`, 5 intervention types, N-repetition replay runner, event-level diff, background task status
- [x] Engine 6: `RegressionRunner` persistence, `benchmark.py` (`docs/BENCHMARK_RESULTS.md`), `ReportGenerator` (JSON + Markdown)
- [x] Sample traces (`sample_traces/F01.json`–`P05.json`) & `backend/scripts/seed_db.py`

## Frontend & Design System
- [x] Industrial neo-brutalist design system (`#0A0A0A`, `#FFD600`, `#FF6B35`, `Space Grotesk`, `IBM Plex Mono`, 0px radius)
- [x] Shared UI kit (`Button`, `Badge`, `SectionLabel`, `Panel`, `Stat`, `Tabs`, `Table`, `Modal`, `Toast`, `EmptyState`, `Skeleton`, `GlitchText`, `PixelDivider`)
- [x] Landing page at `/` + Investigation Workbench at `/app/*` wired to live `/api` (`VITE_USE_MOCKS=false` default)
- [x] Evidence labels (`Observed`, `Detected`, `Hypothesis`, `Replay-supported`, `Inconclusive`), `/health` indicator, responsive layout (`375px`)

## Quality, DevOps & Docs
- [x] Backend unit & integration tests (`pytest` — 24 passing), `ruff`, `mypy`
- [x] Frontend Vitest + RTL tests, `tsc && vite build`, `eslint`
- [x] Dockerfiles, `docker-compose.yml`, `Makefile`, GitHub Actions CI
- [x] `README.md`, `docs/API.md`, `docs/TRACE_SCHEMA.md`, `docs/DEMO_SCRIPT.md`, `docs/BENCHMARK_RESULTS.md`
