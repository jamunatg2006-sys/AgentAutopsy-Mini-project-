# 01 – Technology Stack (Verified from Repo)

Every technology listed below was verified directly from `backend/requirements.txt`, `frontend/package.json`, and `backend/app/`.

---

## Backend Stack (`backend/requirements.txt`)

| Technology | What It Is | Why Selected & Functionality | Key Files | Essential? |
|---|---|---|---|---|
| **Python 3.13** | Core backend language | Rich AI/graph ecosystem | All `backend/app/*.py` | Essential |
| **FastAPI (`>=0.115.0`)** | Async REST web framework | Auto OpenAPI `/docs`, Pydantic integration, async routes | `backend/app/main.py`, `backend/app/api/*.py` | Essential |
| **Uvicorn (`>=0.30.0`)** | ASGI web server | Runs FastAPI locally and in Docker | `backend/Dockerfile`, `Makefile` | Essential |
| **Pydantic (`>=2.8.0`)** | Data validation | Enforces strict schemas on `TraceEvent`, `AgentRun`, etc. | `backend/app/schemas/*.py` | Essential |
| **pydantic-settings (`>=2.4.0`)** | Env config loader | Centralizes `.env` loading (`MONGODB_URI`, `CORS_ORIGINS`, etc.) | `backend/app/config.py` | Replaceable (`os.getenv`) |
| **Motor (`>=3.6.0`) / PyMongo (`>=4.9.0`)** | Async MongoDB driver | Non-blocking DB reads/writes + index setup | `backend/app/db/mongodb.py`, `repositories.py` | Replaceable (in-memory fallback exists) |
| **NetworkX (`>=3.3`)** | Python graph library | Builds `DiGraph` and computes `ancestors` / `descendants` | `backend/app/dependency/graph_builder.py` | Essential for graph traversal |
| **LangGraph (`>=0.2.0`) & langchain-core** | Stateful agent workflow | Runs the demo 6-node `StateGraph` with `MemorySaver` | `backend/app/agents/support_agent.py` | Essential for demo agent |
| **google-genai (`>=0.1.0`)** | Official Gemini SDK | Calls `gemini-2.5-flash` for diagnosis explanations | `backend/app/diagnosis/llm_assistant.py` | Replaceable (`OfflineProvider` fallback exists) |
| **pytest / pytest-asyncio / httpx** | Python test suite | Runs 26 unit, scenario, and API integration tests | `tests/**/*.py` | Essential for QA |
| **ruff / mypy** | Linter & type checker | Enforces code quality & static typing | `pyproject.toml`, `.github/workflows/ci.yml` | Dev tool |

---

## Frontend Stack (`frontend/package.json`)

| Technology | What It Is | Why Selected & Functionality | Key Files | Essential? |
|---|---|---|---|---|
| **React (`^18.3.1`) + TypeScript (`^5.7.2`)** | UI library + typed JS | Component architecture + type-safe API contracts | `frontend/src/App.tsx`, `src/types/*.ts` | Essential |
| **Vite (`^6.0.1`)** | Frontend bundler | Instant HMR dev server & fast production build | `frontend/vite.config.ts` | Replaceable |
| **React Router (`^6.28.0`)** | Client-side router | Routes `/` (Landing) and `/app/*` (Workbench tabs) | `frontend/src/App.tsx` | Essential |
| **Tailwind CSS (`^3.4.16`)** | Utility CSS framework | Powers the `#0A0A0A` / `#FFD600` / `#FF6B35` UI kit | `frontend/tailwind.config.js`, `src/index.css` | Replaceable |
| **@xyflow/react (`^12.3.6`)** | Interactive node graph | Renders the Causal Lineage DAG (`CustomNode`) | `src/features/graph/ForensicFlowGraph.tsx` | Essential for DAG UI |
| **lucide-react (`^0.468.0`)** | Icon library | Crisp technical icons across header, sidebar, modals | `src/components/*.tsx`, `src/pages/*.tsx` | Replaceable |
| **Vitest (`^2.1.8`) + Testing Library** | Frontend test runner | Tests Timeline → Intervention → Replay flow | `frontend/src/__tests__/app.test.tsx` | Dev/QA |

---

## Infrastructure & External Services
- **MongoDB Atlas** (`mongodb+srv://...`): Cloud document store (with automatic in-memory fallback if unreachable).
- **Google Gemini API**: External LLM inference (`gemini-2.5-flash`), optional via `GEMINI_API_KEY`.
- **Docker / Docker Compose**: `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml` for containerized local deployment.
