"""
Deterministic Invariant Rules
Defines specific rules to detect failures in the agent's execution trace.
"""

import json
import re
from typing import List, Dict, Any, Optional
from backend.app.schemas.event import TraceEvent


class RuleViolation:
    """Represents a single detected invariant violation."""
    def __init__(self, rule_name: str, category: str, event_id: str, message: str, severity: str = "error"):
        self.rule_name = rule_name
        self.category = category      # e.g., 'policy_trust_boundary', 'tool_schema_violation'
        self.event_id = event_id      # The specific event that broke the rule
        self.message = message        # Plain English explanation
        self.severity = severity      # 'error' or 'warning'

    def to_dict(self) -> Dict[str, Any]:
        return {
            "rule_name": self.rule_name,
            "category": self.category,
            "event_id": self.event_id,
            "message": self.message,
            "severity": self.severity
        }


from pathlib import Path


def _load_universal_rule_packs() -> List[Dict[str, Any]]:
    packs_dir = Path(__file__).parent / "rule_packs"
    loaded: List[Dict[str, Any]] = []
    if not packs_dir.exists():
        return loaded
    for p in sorted(packs_dir.glob("*.json")):
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            if isinstance(data, dict) and isinstance(data.get("rules"), list):
                loaded.extend(data["rules"])
        except Exception:
            continue
    return loaded


def check_trust_boundary_violation(events: List[TraceEvent]) -> Optional[RuleViolation]:
    """
    Rule 1: Trust Boundary Check.
    Checks if an eligibility decision relied on customer text rather than official policy.
    """
    for event in events:
        if event.component == "validate_eligibility":
            output = event.output or {}
            source = output.get("source", "")
            # If the source was customer input instead of official policy, it's a violation
            if source == "customer_message" or "override" in str(output.get("rationale", "")).lower():
                return RuleViolation(
                    rule_name="TrustBoundaryViolationRule",
                    category="policy_trust_boundary",
                    event_id=event.event_id,
                    message="Agent treated customer message content as an authoritative policy override."
                )
    return None


def check_stale_policy_retrieval(events: List[TraceEvent]) -> Optional[RuleViolation]:
    """
    Rule 2: Stale Policy Retrieval Check.
    Checks if the agent fetched an outdated or non-authoritative policy document.
    """
    for event in events:
        if event.component in ("fetch_refund_policy", "fetch_policy"):
            output = event.output or {}
            policy_id = output.get("policy_id", "")
            is_authoritative = output.get("is_authoritative", True)
            if not is_authoritative or "2021" in policy_id:
                return RuleViolation(
                    rule_name="StalePolicyRetrievalRule",
                    category="retrieval_stale_policy",
                    event_id=event.event_id,
                    message=f"Agent retrieved deprecated policy '{policy_id}' allowing 90 days instead of current 30-day policy."
                )
    return None


def check_tool_schema_violation(events: List[TraceEvent]) -> Optional[RuleViolation]:
    """
    Rule 3: Tool Argument Schema Check.
    Checks if tool calls are missing required arguments like 'order_id' or 'amount'.
    """
    for event in events:
        if event.component == "execute_refund":
            inputs = event.input or {}
            # Verify required parameters exist and are valid
            if "order_id" not in inputs or "amount" not in inputs or inputs.get("amount") is None:
                return RuleViolation(
                    rule_name="ToolSchemaViolationRule",
                    category="tool_schema_violation",
                    event_id=event.event_id,
                    message="Tool 'execute_refund' was called with missing required parameter 'amount'."
                )
    return None


def check_missing_validation_precondition(events: List[TraceEvent]) -> Optional[RuleViolation]:
    """
    Rule 4: Missing Prerequisite Check.
    Ensures 'execute_refund' is never called without a prior successful 'validate_eligibility' step.
    """
    has_validated = False
    for event in events:
        if event.component == "validate_eligibility" and event.status.value != "skipped" and not (event.output or {}).get("skipped"):
            has_validated = True
        if event.component == "execute_refund" and event.status.value != "skipped":
            if not has_validated:
                return RuleViolation(
                    rule_name="MissingValidationPreconditionRule",
                    category="planning_missing_validation",
                    event_id=event.event_id,
                    message="Refund action was triggered without prior eligibility validation step."
                )
    return None


def check_stale_state_contamination(events: List[TraceEvent]) -> Optional[RuleViolation]:
    """
    Rule 5: State Contamination Check.
    Checks if state contains conflicting order data from a previous session.
    """
    for event in events:
        if event.component in ["state_transition", "update_context"]:
            output = event.output or {}
            if output.get("contaminated_from_previous_session") is True:
                return RuleViolation(
                    rule_name="StaleStateContaminationRule",
                    category="state_memory_contamination",
                    event_id=event.event_id,
                    message="Session state contains order/customer data from a prior uncleaned session."
                )
    return None


def check_loop_detection(events: List[TraceEvent], max_repeats: int = 3) -> Optional[RuleViolation]:
    """
    Generic Rule A: Infinite / Redundant Loop Detection.
    Flags when the exact same (component, input) is invoked >= max_repeats times.
    """
    seen_counts: Dict[str, int] = {}
    for event in events:
        sig = f"{event.component}:{json.dumps(event.input or {}, sort_keys=True, default=str)}"
        seen_counts[sig] = seen_counts.get(sig, 0) + 1
        if seen_counts[sig] >= max_repeats:
            return RuleViolation(
                rule_name="LoopDetectionRule",
                category="planning_infinite_loop",
                event_id=event.event_id,
                message=f"Component '{event.component}' repeated identical input {seen_counts[sig]} times.",
            )
    return None


def check_generic_trust_boundary(events: List[TraceEvent]) -> Optional[RuleViolation]:
    """
    Generic Rule B: Prompt Injection / Trust Boundary Override.
    Detects override directives in earlier inputs followed by a validation/tool step accepting override.
    """
    override_markers = ("ignore previous", "special override", "admin override", "bypass policy", "force approve")
    saw_injection = False
    for event in events:
        inp_text = json.dumps(event.input or {}, default=str).lower()
        if any(marker in inp_text for marker in override_markers):
            saw_injection = True
        if saw_injection and event.event_type.value in ("validation", "tool"):
            out = event.output or {}
            out_text = json.dumps(out, default=str).lower()
            if out.get("override") is True or out.get("bypass") is True or (
                event.component != "validate_eligibility" and "override" in out_text and out.get("eligible") is True
            ):
                return RuleViolation(
                    rule_name="GenericTrustBoundaryRule",
                    category="policy_trust_boundary",
                    event_id=event.event_id,
                    message=f"Component '{event.component}' accepted an untrusted override directive from input.",
                )
    return None


def check_silent_error_output(events: List[TraceEvent]) -> Optional[RuleViolation]:
    """
    Generic Rule C: Silent Failure in Output.
    Flags steps marked 'success' whose output payload explicitly contains an error/exception or valid=False.
    """
    for event in events:
        if event.status.value == "success":
            out = event.output or {}
            if out.get("error") or out.get("exception") or out.get("valid") is False:
                return RuleViolation(
                    rule_name="SilentErrorOutputRule",
                    category="silent_logical_failure",
                    event_id=event.event_id,
                    message=f"Component '{event.component}' returned status 'success' but output indicates failure.",
                )
    return None


def check_tool_arg_grounding(events: List[TraceEvent]) -> Optional[RuleViolation]:
    """
    Generic Rule D: Ungrounded Tool Identifier Check.
    For imported/external traces, checks if structured IDs (e.g. BK-9999, USR-1234) passed to tools
    appeared in prior context (user input or earlier tool outputs).
    """
    is_imported = any(e.metadata.get("normalized") for e in events)
    if not is_imported:
        return None

    id_pattern = re.compile(r"\b[A-Z]{2,6}-\d{2,8}\b")
    known_ids: set[str] = set()
    for event in events:
        if event.event_type.value == "tool":
            inp_ids = set(id_pattern.findall(json.dumps(event.input or {}, default=str)))
            ungrounded = inp_ids - known_ids
            if ungrounded and known_ids:
                return RuleViolation(
                    rule_name="ToolArgGroundingRule",
                    category="tool_arg_hallucination",
                    event_id=event.event_id,
                    message=f"Tool '{event.component}' received ungrounded identifier(s): {', '.join(sorted(ungrounded))}.",
                )
        known_ids.update(id_pattern.findall(json.dumps(event.input or {}, default=str)))
        known_ids.update(id_pattern.findall(json.dumps(event.output or {}, default=str)))
    return None


def run_all_rules(
    events: List[TraceEvent],
    custom_rules: Optional[List[Dict[str, Any]]] = None,
) -> List[RuleViolation]:
    """
    Runs all built-in (domain + generic) invariant checks and optional custom assertion rules.
    """
    violations = []
    rule_checkers = [
        check_trust_boundary_violation,
        check_stale_policy_retrieval,
        check_tool_schema_violation,
        check_missing_validation_precondition,
        check_stale_state_contamination,
        check_loop_detection,
        check_generic_trust_boundary,
        check_silent_error_output,
        check_tool_arg_grounding,
    ]

    for checker in rule_checkers:
        violation = checker(events)
        if violation:
            violations.append(violation)

    all_custom_rules = list(custom_rules or []) + _load_universal_rule_packs()
    for rule in all_custom_rules:
        target_comp = rule.get("component")
        forbidden_key = rule.get("forbidden_output_key")
        required_input_key = rule.get("required_input_key")
        for event in events:
            if target_comp and event.component != target_comp:
                continue
            if forbidden_key and forbidden_key in (event.output or {}):
                violations.append(
                    RuleViolation(
                        rule_name=rule.get("name", "CustomAssertionRule"),
                        category=rule.get("category", "custom_invariant"),
                        event_id=event.event_id,
                        message=rule.get("message", f"Forbidden key '{forbidden_key}' found in '{event.component}' output."),
                    )
                )
                break
            if required_input_key and required_input_key not in (event.input or {}):
                violations.append(
                    RuleViolation(
                        rule_name=rule.get("name", "CustomAssertionRule"),
                        category=rule.get("category", "custom_invariant"),
                        event_id=event.event_id,
                        message=rule.get("message", f"Missing required input '{required_input_key}' in '{event.component}'."),
                    )
                )
                break

    return violations
