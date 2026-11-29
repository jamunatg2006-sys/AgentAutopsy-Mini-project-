# Agent Autopsy — Benchmark Results

> Evaluated on 10 controlled synthetic scenarios (`F01–F05` faults, `P01–P05` controls).
> Dev split: `F01, F02, F03, P01, P02, P03` | Held-out split: `F04, F05, P04, P05`.

## Summary Metrics

| Metric | Value |
|---|---|
| Top-1 Step Accuracy (F01–F05) | 100.0% |
| Top-k Recall (k=3, F01–F05) | 100.0% |
| Category Accuracy (All 10) | 100.0% |
| False Positive Rate (P01–P05) | 0.0% |
| Inconclusive Rate | 0.0% |
| Replay Count / Avg Duration | 5 runs / 0.77 ms |

## Per-Case Breakdown

| Case | Split | Expected | Actual | Top-1 | Category | Replay Supported |
|---|---|---|---|---|---|---|
| F01 | dev | FAIL | FAIL | True | True | True |
| F02 | dev | FAIL | FAIL | True | True | True |
| F03 | dev | FAIL | FAIL | True | True | True |
| F04 | held_out | FAIL | FAIL | True | True | True |
| F05 | held_out | FAIL | FAIL | True | True | True |
| P01 | dev | PASS | PASS | — | True | — |
| P02 | dev | PASS | PASS | — | True | — |
| P03 | dev | PASS | PASS | — | True | — |
| P04 | held_out | PASS | PASS | — | True | — |
| P05 | held_out | PASS | PASS | — | True | — |

## Limitations
- Metrics are measured on 10 synthetic, deterministic scenarios, not production traffic.
- OfflineProvider uses deterministic rule+graph synthesis when `GEMINI_API_KEY` is unset.
