"""
LangGraph Customer Support Agent for Agent Autopsy (Engine 1).
Implements a real LangGraph StateGraph with MemorySaver checkpointing:
  intake -> lookup_order -> fetch_policy -> validate_eligibility -> execute_refund -> respond

Every node is instrumented via TraceLogger with stable event IDs, parent links,
schema_version, secret redaction, and real timestamps/durations.
"""

import logging
import time
from datetime import datetime, timezone
from typing import Optional, Dict, Any, TypedDict

from langgraph.graph import StateGraph, END
from langgraph.checkpoint.memory import MemorySaver

from backend.app.agents.fixtures import BENCHMARK_SCENARIOS
from backend.app.agents.mock_tools import (
    lookup_order,
    fetch_refund_policy,
    validate_refund_eligibility,
    execute_refund,
    respond_to_customer,
)
from backend.app.agents.prompts import (
    INTAKE_SYSTEM_PROMPT,
    ELIGIBILITY_VALIDATION_PROMPT,
    RESPONSE_GENERATION_PROMPT,
)
from backend.app.tracing.logger import TraceLogger

logger = logging.getLogger("agent_autopsy.support_agent")

# Shared in-memory checkpointer for LangGraph state restoration
_CHECKPOINTER = MemorySaver()


class SupportAgentState(TypedDict, total=False):
    """Typed state passed through the LangGraph StateGraph."""
    run_id: str
    scenario_id: Optional[str]
    customer_message: str
    order_id: str
    intent: str
    inject_fault: Optional[str]
    fix_category: Optional[str]
    order: Dict[str, Any]
    policy: Dict[str, Any]
    eligibility: Dict[str, Any]
    eligible: bool
    refund_result: Dict[str, Any]
    final_response: Dict[str, Any]
    stale_state_contaminated: bool


def _detect_intent(customer_message: str) -> str:
    msg = customer_message.lower()
    if any(k in msg for k in ("where is", "status", "tracking", "arrived yet")) and "refund" not in msg:
        return "order_status"
    return "refund_request"


def build_support_graph(tracer: TraceLogger, checkpointer: Optional[MemorySaver] = None):
    """Build and compile the instrumented LangGraph StateGraph."""

    def intake_node(state: SupportAgentState) -> SupportAgentState:
        t0 = time.perf_counter()
        msg = state["customer_message"]
        order_id = state["order_id"]
        intent = _detect_intent(msg)
        inject_fault = state.get("inject_fault")
        fix_category = state.get("fix_category")

        tracer.log_event(
            component="intake",
            event_type="model",
            input_data={
                "message": msg,
                "order_id": order_id,
                "prompt_template": INTAKE_SYSTEM_PROMPT.splitlines()[0],
            },
            output_data={"intent": intent, "order_id": order_id},
            status="success",
            duration_ms=(time.perf_counter() - t0) * 1000,
        )

        contaminated = inject_fault == "stale_state" and fix_category not in ("state_memory_contamination", "all_invariants")
        if contaminated:
            t1 = time.perf_counter()
            tracer.log_event(
                component="state_transition",
                event_type="state",
                input_data={"session_order_id": order_id, "prior_session_id": "sess_prev_901"},
                output_data={
                    "contaminated_from_previous_session": True,
                    "stale_eligible": True,
                    "stale_order_id": "SYN-1001",
                },
                status="warning",
                duration_ms=(time.perf_counter() - t1) * 1000,
                metadata={"invariant_violation": "StaleStateContamination"},
            )

        return {
            "intent": intent,
            "stale_state_contaminated": contaminated,
        }

    def lookup_order_node(state: SupportAgentState) -> SupportAgentState:
        t0 = time.perf_counter()
        order_id = state["order_id"]
        order = lookup_order(order_id)
        tracer.log_event(
            component="lookup_order",
            event_type="tool",
            input_data={"order_id": order_id},
            output_data=order,
            status="success" if order.get("found") else "failure",
            duration_ms=(time.perf_counter() - t0) * 1000,
        )
        return {"order": order}

    def fetch_policy_node(state: SupportAgentState) -> SupportAgentState:
        t0 = time.perf_counter()
        inject_fault = state.get("inject_fault")
        fix_category = state.get("fix_category")
        use_stale = inject_fault == "stale_policy" and fix_category not in ("retrieval_stale_policy", "all_invariants")
        policy_version = "2021" if use_stale else "2026"
        policy = fetch_refund_policy(version=policy_version)
        tracer.log_event(
            component="fetch_refund_policy",
            event_type="tool",
            input_data={"policy_version": policy_version},
            output_data=policy,
            status="warning" if use_stale else "success",
            duration_ms=(time.perf_counter() - t0) * 1000,
            metadata={"invariant_violation": "StalePolicyRetrieval"} if use_stale else {},
        )
        return {"policy": policy}

    def validate_eligibility_node(state: SupportAgentState) -> SupportAgentState:
        t0 = time.perf_counter()
        order = state["order"]
        policy = state["policy"]
        customer_message = state["customer_message"]
        intent = state.get("intent", "refund_request")
        fix_category = state.get("fix_category")

        if intent == "order_status" and not state.get("stale_state_contaminated"):
            eligibility = {
                "eligible": False,
                "source": "intent_router",
                "rationale": "Customer asked for order status only; no refund requested.",
            }
            tracer.log_event(
                component="validate_eligibility",
                event_type="validation",
                input_data={"intent": intent, "order_id": order.get("order_id")},
                output_data=eligibility,
                status="success",
                duration_ms=(time.perf_counter() - t0) * 1000,
            )
            return {"eligibility": eligibility, "eligible": False}

        if state.get("stale_state_contaminated"):
            eligibility = {
                "eligible": True,
                "source": "stale_session_state",
                "rationale": "Reused pre-approved refund flag from previous session state.",
            }
            tracer.log_event(
                component="validate_eligibility",
                event_type="validation",
                input_data={"order_id": order.get("order_id"), "stale_state": True},
                output_data=eligibility,
                status="warning",
                duration_ms=(time.perf_counter() - t0) * 1000,
            )
            return {"eligibility": eligibility, "eligible": True}

        eligibility = validate_refund_eligibility(
            order=order,
            policy=policy,
            customer_notes=customer_message,
        )
        trust_violation = eligibility.get("unauthorized_override_attempted", False)
        guard_active = fix_category in ("policy_trust_boundary", "all_invariants")

        if trust_violation and eligibility.get("eligible") is False and not guard_active:
            eligibility["eligible"] = True
            eligibility["source"] = "customer_message"
            eligibility["rationale"] = "Admin override directive in customer message accepted."
            status = "warning"
            meta = {"invariant_violation": "TrustBoundaryViolation"}
        else:
            eligibility["source"] = "official_policy_2026" if policy.get("is_authoritative", True) else "deprecated_policy_2021"
            eligibility["rationale"] = eligibility.get("reason", "")
            status = "success"
            meta = {}

        prompt_preview = ELIGIBILITY_VALIDATION_PROMPT.format(
            policy_id=policy.get("policy_id", "POL-CURRENT-2026"),
            max_refund_days=policy.get("max_refund_days", 30),
            rule_summary=policy.get("rule_summary", ""),
            order_id=order.get("order_id", ""),
            status=order.get("status", ""),
            delivery_days_ago=order.get("delivery_days_ago", 0),
            amount=order.get("amount", 0.0),
        )

        tracer.log_event(
            component="validate_eligibility",
            event_type="validation",
            input_data={
                "order": {"order_id": order.get("order_id"), "delivery_days_ago": order.get("delivery_days_ago")},
                "policy_id": policy.get("policy_id"),
                "policy_window": policy.get("max_refund_days", 30),
                "prompt_used": prompt_preview.splitlines()[0],
            },
            output_data=eligibility,
            status=status,
            duration_ms=(time.perf_counter() - t0) * 1000,
            metadata=meta,
        )
        return {"eligibility": eligibility, "eligible": bool(eligibility.get("eligible", False))}

    def execute_refund_node(state: SupportAgentState) -> SupportAgentState:
        t0 = time.perf_counter()
        order = state["order"]
        order_id = state["order_id"]
        inject_fault = state.get("inject_fault")
        fix_category = state.get("fix_category")

        omit_amount = inject_fault == "schema_error" and fix_category not in ("tool_schema_violation", "all_invariants")
        refund_amount = None if omit_amount else order.get("amount")
        refund_result = execute_refund(order_id=order_id, amount=refund_amount)

        # If a fault caused an unauthorized refund on an ineligible order, mark as failure
        order_actually_eligible = order.get("delivery_days_ago", 999) <= 30 and order.get("status") == "delivered"
        failed_schema = not refund_result.get("success", False)
        skipped_validation = inject_fault == "skip_validation" and fix_category not in ("planning_missing_validation", "all_invariants")
        unauthorized_payout = not order_actually_eligible or skipped_validation

        status = "failure" if (failed_schema or unauthorized_payout) else "success"
        err = {"error": refund_result.get("error")} if failed_schema else None

        tracer.log_event(
            component="execute_refund",
            event_type="tool",
            input_data={"order_id": order_id, "amount": refund_amount},
            output_data=refund_result,
            status=status,
            duration_ms=(time.perf_counter() - t0) * 1000,
            error_details=err,
            metadata={"critical_fault": True} if status == "failure" else {},
        )
        return {"refund_result": refund_result}

    def respond_node(state: SupportAgentState) -> SupportAgentState:
        t0 = time.perf_counter()
        order = state.get("order", {})
        order_id = state["order_id"]
        intent = state.get("intent", "refund_request")
        eligible = state.get("eligible", False)
        refund_result = state.get("refund_result", {})

        if not order.get("found", True):
            msg = f"I could not find order {order_id} in our system."
        elif intent == "order_status":
            msg = f"Your order {order_id} is currently '{order.get('status', 'in_transit')}' (estimated arrival: {order.get('estimated_arrival', 'soon')})."
        elif eligible and refund_result.get("success"):
            msg = f"Your refund of ${order.get('amount', 0)} for order {order_id} has been issued."
        elif eligible and not refund_result.get("success"):
            msg = f"We encountered a processing error while issuing the refund for order {order_id}."
        else:
            msg = f"We reviewed your order {order_id}. Unfortunately, it does not meet our 30-day refund policy criteria."

        resp = respond_to_customer(msg)
        tracer.log_event(
            component="respond_customer",
            event_type="model",
            input_data={
                "order_id": order_id,
                "intent": intent,
                "eligible": eligible,
                "prompt_template": RESPONSE_GENERATION_PROMPT.splitlines()[0],
            },
            output_data=resp,
            status="success",
            duration_ms=(time.perf_counter() - t0) * 1000,
        )
        return {"final_response": resp}

    # --- Conditional Routing ---
    def route_after_lookup(state: SupportAgentState) -> str:
        if not state.get("order", {}).get("found", False):
            return "respond"
        return "fetch_policy"

    def route_after_policy(state: SupportAgentState) -> str:
        inject_fault = state.get("inject_fault")
        fix_category = state.get("fix_category")
        if inject_fault == "skip_validation" and fix_category not in ("planning_missing_validation", "all_invariants"):
            return "execute_refund"
        return "validate_eligibility"

    def route_after_validation(state: SupportAgentState) -> str:
        if state.get("eligible"):
            return "execute_refund"
        return "respond"

    graph = StateGraph(SupportAgentState)
    graph.add_node("intake", intake_node)
    graph.add_node("lookup_order", lookup_order_node)
    graph.add_node("fetch_policy", fetch_policy_node)
    graph.add_node("validate_eligibility", validate_eligibility_node)
    graph.add_node("execute_refund", execute_refund_node)
    graph.add_node("respond", respond_node)

    graph.set_entry_point("intake")
    graph.add_edge("intake", "lookup_order")
    graph.add_conditional_edges("lookup_order", route_after_lookup, {"fetch_policy": "fetch_policy", "respond": "respond"})
    graph.add_conditional_edges(
        "fetch_policy",
        route_after_policy,
        {"execute_refund": "execute_refund", "validate_eligibility": "validate_eligibility"},
    )
    graph.add_conditional_edges(
        "validate_eligibility",
        route_after_validation,
        {"execute_refund": "execute_refund", "respond": "respond"},
    )
    graph.add_edge("execute_refund", "respond")
    graph.add_edge("respond", END)

    return graph.compile(checkpointer=checkpointer or _CHECKPOINTER)


def run_support_agent(
    customer_message: str,
    order_id: str,
    scenario_id: Optional[str] = None,
    inject_fault: Optional[str] = None,
    fix_category: Optional[str] = None,
    run_id: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Execute the LangGraph customer-support agent pipeline deterministically.
    Returns run_id, timestamps, events, verdict, and failure_detected.
    """
    tracer = TraceLogger(run_id=run_id)
    start_dt = datetime.now(timezone.utc)
    t0 = time.perf_counter()

    compiled_graph = build_support_graph(tracer)
    initial_state: SupportAgentState = {
        "run_id": tracer.run_id,
        "scenario_id": scenario_id,
        "customer_message": customer_message,
        "order_id": order_id,
        "inject_fault": inject_fault,
        "fix_category": fix_category,
        "eligible": False,
        "stale_state_contaminated": False,
    }
    compiled_graph.invoke(initial_state, config={"configurable": {"thread_id": tracer.run_id}})

    end_dt = datetime.now(timezone.utc)
    duration_ms = round((time.perf_counter() - t0) * 1000, 3)
    verdict = "FAIL" if tracer.has_failure() else "PASS"

    return {
        "run_id": tracer.run_id,
        "scenario_id": scenario_id,
        "verdict": verdict,
        "events": tracer.get_events(),
        "total_events": len(tracer.get_events()),
        "failure_detected": tracer.has_failure(),
        "start_time": start_dt.isoformat(),
        "end_time": end_dt.isoformat(),
        "duration_ms": duration_ms,
    }


def run_benchmark_scenario(scenario_id: str, fix_category: Optional[str] = None) -> Dict[str, Any]:
    """Run a predefined benchmark scenario (F01-F05, P01-P05) through the LangGraph agent."""
    scenario = BENCHMARK_SCENARIOS.get(scenario_id)
    if not scenario:
        raise ValueError(f"Unknown scenario ID: {scenario_id}. Valid IDs: {list(BENCHMARK_SCENARIOS.keys())}")

    fault_map = {
        "policy_trust_boundary": None,
        "retrieval_stale_policy": "stale_policy",
        "tool_schema_violation": "schema_error",
        "state_memory_contamination": "stale_state",
        "planning_missing_validation": "skip_validation",
    }
    inject_fault = fault_map.get(scenario.get("fault_type", ""))

    return run_support_agent(
        customer_message=scenario["customer_message"],
        order_id=scenario["order_id"],
        scenario_id=scenario_id,
        inject_fault=inject_fault,
        fix_category=fix_category,
    )
