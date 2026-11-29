"""
Trace Event Logger for Agent Autopsy.
Records agent execution events with stable IDs, parent links, schema_version,
timezone-aware UTC timestamps, and secret redaction before persistence.
"""

import logging
import re
import uuid
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any

logger = logging.getLogger("agent_autopsy.tracing")

SECRET_KEY_PATTERN = re.compile(r"(api[_-]?key|token|secret|password|authorization|credential)", re.IGNORECASE)
SECRET_VALUE_PATTERNS = [
    re.compile(r"Bearer\s+[A-Za-z0-9\-._~+/]+=*", re.IGNORECASE),
    re.compile(r"AIza[0-9A-Za-z\-_]{20,}"),
    re.compile(r"sk-[A-Za-z0-9]{16,}"),
]


def redact_secrets(value: Any) -> Any:
    """Recursively redact sensitive keys and token patterns from trace payloads."""
    if isinstance(value, dict):
        sanitized: Dict[str, Any] = {}
        for k, v in value.items():
            if SECRET_KEY_PATTERN.search(str(k)):
                sanitized[k] = "[REDACTED]"
            else:
                sanitized[k] = redact_secrets(v)
        return sanitized
    if isinstance(value, list):
        return [redact_secrets(item) for item in value]
    if isinstance(value, str):
        masked = value
        for pattern in SECRET_VALUE_PATTERNS:
            masked = pattern.sub("[REDACTED]", masked)
        return masked
    return value


class TraceLogger:
    """
    Records each step of a LangGraph agent execution in Common Event Format (CEF).
    """

    SCHEMA_VERSION = "1.0"

    def __init__(self, run_id: Optional[str] = None):
        self.run_id = run_id or f"run_{uuid.uuid4().hex[:10]}"
        self._events: List[Dict[str, Any]] = []
        self._sequence_counter = 0
        self._previous_event_id: Optional[str] = None

    def log_event(
        self,
        component: str,
        event_type: str,
        input_data: Dict[str, Any],
        output_data: Dict[str, Any],
        status: str = "success",
        duration_ms: float = 0.0,
        parent_event_id: Optional[str] = None,
        error_details: Optional[Dict[str, Any]] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> str:
        """Record a single step in the execution trace and return its stable event_id."""
        self._sequence_counter += 1
        event_id = f"evt_{self._sequence_counter:03d}"
        resolved_parent = parent_event_id if parent_event_id is not None else self._previous_event_id

        merged_meta = {
            "schema_version": self.SCHEMA_VERSION,
            "mocked": True,
            **(metadata or {}),
        }

        event = {
            "event_id": event_id,
            "run_id": self.run_id,
            "sequence": self._sequence_counter,
            "parent_event_id": resolved_parent,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "component": component,
            "event_type": event_type,
            "input": redact_secrets(input_data),
            "output": redact_secrets(output_data),
            "status": status,
            "error_details": redact_secrets(error_details) if error_details else None,
            "duration_ms": round(float(duration_ms), 3),
            "metadata": redact_secrets(merged_meta),
        }

        self._events.append(event)
        self._previous_event_id = event_id
        logger.debug("[TraceLogger] run=%s event=%s component=%s status=%s", self.run_id, event_id, component, status)
        return event_id

    def get_events(self) -> List[Dict[str, Any]]:
        """Return the full trace collected so far."""
        return self._events

    def has_failure(self) -> bool:
        """Returns True if any recorded event has a failure or warning status."""
        return any(e["status"] in ("failure", "warning") for e in self._events)
