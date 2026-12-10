"""
Common Event Format (CEF) Normalizer.
Parses arbitrary external agent trace JSON, validates required fields,
marks missing/incomplete data, redacts secrets, and normalizes into CEF TraceEvents.
"""

from datetime import datetime, timezone
from typing import List, Dict, Any, Optional, Tuple
import uuid

from backend.app.schemas.event import TraceEvent, EventType, EventStatus
from backend.app.tracing.logger import redact_secrets


def _parse_terminal_text_events(raw_text: str) -> List[Dict[str, Any]]:
    """Parse plain terminal text / log lines into raw event dicts."""
    lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]
    if not lines:
        return []

    events: List[Dict[str, Any]] = []
    cmd_prefixes = ("$ ", "> ", "PS ", "npm ", "node ", "python ", "pytest ", "git ", "uvicorn ")
    current_cmd: Optional[str] = None
    output_buf: List[str] = []

    def flush_cmd() -> None:
        nonlocal current_cmd, output_buf
        if current_cmd is None and not output_buf:
            return
        idx = len(events) + 1
        out_text = "\n".join(output_buf).strip()
        lowered = (out_text + " " + (current_cmd or "")).lower()
        is_fail = any(tok in lowered for tok in ("error:", "failed", "exception", "traceback", "exit code 1", "err_"))
        events.append({
            "event_id": f"evt_{idx:03d}",
            "component": "terminal_command" if current_cmd else "terminal_log",
            "event_type": "tool" if current_cmd else "system",
            "input": {"command": current_cmd} if current_cmd else {"raw_line": output_buf[0] if output_buf else ""},
            "output": {"output": out_text or "(no output)"},
            "status": "failure" if is_fail else "success",
            "metadata": {"source_format": "plain_terminal_text", "incomplete_trace_data": True},
        })
        current_cmd = None
        output_buf = []

    for line in lines:
        is_cmd = line.startswith(cmd_prefixes) or (len(events) == 0 and current_cmd is None and len(lines) == 1)
        if is_cmd:
            flush_cmd()
            cleaned = line
            for p in ("$ ", "> "):
                if cleaned.startswith(p):
                    cleaned = cleaned[len(p):].strip()
            current_cmd = cleaned
        else:
            output_buf.append(line)

    flush_cmd()
    return events


def normalize_trace_with_report(
    raw_data: Any,
    run_id: Optional[str] = None,
) -> Tuple[List[TraceEvent], Dict[str, Any]]:
    """
    Normalize raw trace data into CEF TraceEvents and return a validation report
    listing any missing fields or incomplete events.
    """
    if not run_id:
        run_id = f"imported_run_{uuid.uuid4().hex[:8]}"

    raw_events: List[Any] = []
    if isinstance(raw_data, str):
        raw_events = _parse_terminal_text_events(raw_data)
        if not raw_events:
            raise ValueError("Plain terminal text payload is empty.")
    elif isinstance(raw_data, list):
        raw_events = raw_data
    elif isinstance(raw_data, dict):
        if "events" in raw_data and isinstance(raw_data["events"], list):
            raw_events = raw_data["events"]
        elif "steps" in raw_data and isinstance(raw_data["steps"], list):
            raw_events = raw_data["steps"]
        elif "trace" in raw_data and isinstance(raw_data["trace"], list):
            raw_events = raw_data["trace"]
        else:
            raw_events = [raw_data]
    else:
        raise ValueError("Trace payload must be a JSON object, array of events, or plain terminal text.")

    if not raw_events:
        raise ValueError("Trace payload contains no events to import.")

    normalized_events: List[TraceEvent] = []
    previous_event_id: Optional[str] = None
    warnings: List[str] = []

    for idx, item in enumerate(raw_events, start=1):
        if not isinstance(item, dict):
            warnings.append(f"Item #{idx} skipped: expected object, got {type(item).__name__}.")
            continue

        missing_fields: List[str] = []
        event_id = str(item.get("event_id") or item.get("id") or f"evt_{idx:03d}")
        if not (item.get("event_id") or item.get("id")):
            missing_fields.append("event_id")

        parent_id = item.get("parent_event_id") or item.get("parent_id") or previous_event_id
        component = item.get("component") or item.get("name") or item.get("action")
        if not component:
            component = f"step_{idx}"
            missing_fields.append("component")

        raw_type = str(item.get("event_type") or "").lower()
        if raw_type in {e.value for e in EventType}:
            event_type = EventType(raw_type)
        elif "tool" in component.lower() or "fetch" in component.lower() or "lookup" in component.lower() or "execute" in component.lower():
            event_type = EventType.TOOL
        elif "validate" in component.lower():
            event_type = EventType.VALIDATION
        elif "state" in component.lower():
            event_type = EventType.STATE
        elif "error" in component.lower():
            event_type = EventType.ERROR
        else:
            event_type = EventType.MODEL
            if not raw_type:
                missing_fields.append("event_type")

        raw_status = str(item.get("status", "")).lower()
        if not raw_status:
            missing_fields.append("status")
            status = EventStatus.SUCCESS
        elif raw_status in ("fail", "failed", "failure", "error", "errored"):
            status = EventStatus.FAILURE
        elif raw_status in ("warn", "warning"):
            status = EventStatus.WARNING
        elif raw_status in ("skip", "skipped"):
            status = EventStatus.SKIPPED
        else:
            status = EventStatus.SUCCESS

        inp = item.get("input") or item.get("inputs") or item.get("args") or {}
        out = item.get("output") or item.get("outputs") or item.get("result") or {}
        if "input" not in item and "inputs" not in item and "args" not in item:
            missing_fields.append("input")
        if "output" not in item and "outputs" not in item and "result" not in item:
            missing_fields.append("output")

        ts = item.get("timestamp")
        if not ts:
            missing_fields.append("timestamp")
            ts = datetime.now(timezone.utc).isoformat()

        meta = dict(item.get("metadata") or {})
        meta.setdefault("schema_version", "1.0")
        meta["normalized"] = True
        if missing_fields:
            meta["missing_fields"] = missing_fields
            meta["incomplete_trace_data"] = True
            warnings.append(f"Event {event_id} missing fields: {', '.join(missing_fields)}")

        raw_err = item.get("error_details") or item.get("error")
        if raw_err is not None and not isinstance(raw_err, dict):
            raw_err = {"message": str(raw_err)}

        usage = item.get("usage") or item.get("token_usage") or {}
        tokens_in = item.get("tokens_in") or usage.get("prompt_tokens") or usage.get("input_tokens")
        tokens_out = item.get("tokens_out") or usage.get("completion_tokens") or usage.get("output_tokens")
        code_loc = item.get("code_location") or {}
        source_file = item.get("source_file") or code_loc.get("file")
        line_number = item.get("line_number") or code_loc.get("line")

        norm_input = redact_secrets(inp if isinstance(inp, dict) else {"raw": inp})
        norm_output = redact_secrets(out if isinstance(out, dict) else {"raw": out})

        memory_diff = item.get("memory_diff") or item.get("state_diff")
        if memory_diff is None and normalized_events and isinstance(norm_output, dict):
            prev_out = normalized_events[-1].output or {}
            added = {k: v for k, v in norm_output.items() if k not in prev_out}
            modified = {k: {"from": prev_out[k], "to": v} for k, v in norm_output.items() if k in prev_out and prev_out[k] != v}
            if added or modified:
                memory_diff = {"added": added, "modified": modified}

        event = TraceEvent(
            event_id=event_id,
            run_id=run_id,
            sequence=idx,
            parent_event_id=parent_id,
            timestamp=ts,
            component=component,
            event_type=event_type,
            input=norm_input,
            output=norm_output,
            status=status,
            error_details=redact_secrets(raw_err),
            duration_ms=float(item.get("duration_ms") or 0.0),
            model_name=item.get("model_name") or item.get("model"),
            tokens_in=int(tokens_in) if tokens_in is not None else None,
            tokens_out=int(tokens_out) if tokens_out is not None else None,
            cost_usd=float(item["cost_usd"]) if item.get("cost_usd") is not None else None,
            source_file=str(source_file) if source_file else None,
            line_number=int(line_number) if line_number is not None else None,
            memory_diff=redact_secrets(memory_diff) if memory_diff is not None else None,
            metadata=redact_secrets(meta),
        )
        normalized_events.append(event)
        previous_event_id = event_id

    if not normalized_events:
        raise ValueError("No valid event objects found in trace payload.")

    report = {
        "run_id": run_id,
        "total_events": len(normalized_events),
        "incomplete_events": sum(1 for e in normalized_events if e.metadata.get("incomplete_trace_data")),
        "warnings": warnings,
    }
    return normalized_events, report


def normalize_trace(raw_data: Any, run_id: Optional[str] = None) -> List[TraceEvent]:
    """Normalize arbitrary trace structures into a list of valid CEF TraceEvents."""
    events, _ = normalize_trace_with_report(raw_data, run_id=run_id)
    return events
