# 15 – Limitations and Future Scope

---

## 1. Honest Assessment of Current Limitations
- **Static Replay for External Agents:** While imported external traces now run through generic invariant rules and generic tool-skipping replay, `ReplayRunner` does not re-execute live external Python/LangGraph code from arbitrary user repos.
- **Flat Trace Normalization:** `normalizer.py` expects flat event lists (`events`/`steps`/`trace`/array); nested OpenTelemetry `resourceSpans` or LangGraph `astream_events` trees need dedicated adapters.
- **Pipeline vs. True Multi-Agent:** Diagnosis is a deterministic 4-stage pipeline + single Gemini call, not 3 autonomous agents conversing.
- **No Token/Cost UI Chart Yet:** `TraceEvent` now supports `tokens_in`, `tokens_out`, `cost_usd`, `source_file`, `line_number`, and `memory_diff`, and `normalizer.py` extracts them, but the UI does not yet render a dedicated cost/latency waterfall or code-snippet panel.
- **No Auth / Multi-Tenancy:** Single-workspace mode without user login.

---

## 2. Realistic Future Roadmap
1. **Framework Adapters & 1-Line Python SDK:** Native adapters for LangGraph `astream_events`, LangChain `BaseCallbackHandler`, OpenTelemetry OTLP, and OpenAI tool calls.
2. **Code-Level Correlation UI & AST Indexer:** Map `source_file:line_number` to repo files with `vscode://file/...` deep links.
3. **Performance & Cost Profiler View:** Step-by-step latency waterfall and token-bloat detector using the new `TraceEvent` fields.
4. **Live Non-Deterministic Reproduction Lab:** Re-run live LangGraph/HTTP agents N=10 times with temperature/seed variation to measure flakiness.
5. **1-Click Pytest Regression Exporter:** Export any diagnosed run + confirmed replay fix as a standalone `pytest` file for GitHub Actions CI.
6. **CLI (`autopsy analyze` / `autopsy regress`) & VS Code Extension.**
