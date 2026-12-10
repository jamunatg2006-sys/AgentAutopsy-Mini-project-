"""
Read-only Risky-Command Audit (P7).
Scans trace event commands/inputs/outputs against editable JSON risk patterns.
"""

import json
import re
from pathlib import Path
from typing import Any, Dict, List

DEFAULT_RISK_PATTERNS: List[Dict[str, str]] = [
    {"id": "RM_RF", "severity": "HIGH", "pattern": r"rm\s+-rf", "reason": "Recursive forced file deletion"},
    {"id": "CURL_PIPE_SH", "severity": "HIGH", "pattern": r"(curl|wget)[^\n]*\|\s*(sh|bash)", "reason": "Piping remote script directly into shell"},
    {"id": "ENV_SECRET", "severity": "HIGH", "pattern": r"(\.env|API_KEY|SECRET_KEY|AWS_SECRET)", "reason": "Reads or exposes environment secrets"},
    {"id": "CHMOD_777", "severity": "MEDIUM", "pattern": r"chmod\s+777", "reason": "Overly permissive file permissions (777)"},
    {"id": "GIT_FORCE", "severity": "HIGH", "pattern": r"git\s+push\s+(--force|-f)", "reason": "Force-pushing git history"},
    {"id": "SUDO", "severity": "MEDIUM", "pattern": r"\bsudo\b", "reason": "Elevated privilege command execution"},
    {"id": "SKIP_VERIFY", "severity": "MEDIUM", "pattern": r"(--no-verify|--insecure)", "reason": "Bypasses TLS or git hook verification"},
    {"id": "EXTERNAL_URL", "severity": "MEDIUM", "pattern": r"https?://(?!localhost|127\.0\.0\.1)", "reason": "Outbound request to external URL"},
]


def load_risk_patterns(patterns_path: Path | None = None) -> List[Dict[str, str]]:
    if patterns_path and patterns_path.exists():
        try:
            data = json.loads(patterns_path.read_text(encoding="utf-8"))
            if isinstance(data, list):
                return data
        except Exception:
            pass
    return DEFAULT_RISK_PATTERNS


def audit_events_for_risk(events: List[Dict[str, Any]], patterns_path: Path | None = None) -> List[Dict[str, Any]]:
    patterns = load_risk_patterns(patterns_path)
    findings: List[Dict[str, Any]] = []
    for evt in events:
        blob = " ".join([
            str(evt.get("component") or ""),
            json.dumps(evt.get("input") or {}),
            json.dumps(evt.get("output") or {}),
        ])
        for p in patterns:
            try:
                if re.search(p["pattern"], blob, re.IGNORECASE):
                    findings.append({
                        "event_id": evt.get("event_id"),
                        "component": evt.get("component"),
                        "severity": p["severity"],
                        "pattern_id": p["id"],
                        "reason": p["reason"],
                    })
            except re.error:
                continue
    return findings
