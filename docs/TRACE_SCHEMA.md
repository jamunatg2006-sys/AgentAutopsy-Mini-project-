# Common Event Format (CEF) — Trace Schema (`v1.0`)

Every recorded step in an agent run is stored as an immutable `TraceEvent` document in the `events` collection (indexed uniquely on `(run_id, sequence)`).

## Fields

| Field | Type | Description |
|---|---|---|
| `event_id` | `string` | Stable event ID (e.g. `evt_001`) |
| `run_id` | `string` | Parent run ID |
| `sequence` | `integer` | 1-based chronological sequence number |
| `parent_event_id` | `string \| null` | Parent event ID for dependency edges |
| `event_type` | `enum` | `agent`, `model`, `tool`, `validation`, `state`, `error` |
| `component` | `string` | Node or tool name (e.g. `validate_eligibility`, `execute_refund`) |
| `input` | `object` | Redacted input payload |
| `output` | `object` | Redacted output payload |
| `status` | `enum` | `success`, `failure`, `warning`, `skipped` |
| `error_details` | `object \| null` | Optional structured error details |
| `duration_ms` | `number` | Measured step duration in milliseconds |
| `timestamp` | `datetime` | Timezone-aware UTC ISO-8601 timestamp |
| `metadata` | `object` | Includes `schema_version: "1.0"`, `mocked: true`, and optional normalization/invariant flags |

## Immutability & Redaction
- Secret keys (`api_key`, `token`, `secret`, `password`, `authorization`) and token patterns (`Bearer ...`, `AIza...`, `sk-...`) are redacted to `[REDACTED]` before persistence.
- `EventRepository` is append-only: no update or delete endpoints or repository methods exist.
