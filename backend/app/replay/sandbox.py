"""
Sandbox Environment (Engine 5)
Ensures strict isolation during replay experiments to guarantee zero live side effects.
"""

import time
from typing import Set
from backend.app.config import get_settings

ALLOWED_MOCK_TOOLS: Set[str] = {
    "intake",
    "user_input",
    "lookup_order",
    "fetch_refund_policy",
    "fetch_policy",
    "validate_eligibility",
    "execute_refund",
    "respond_customer",
    "generate_response",
    "state_transition",
}


class SandboxViolationError(RuntimeError):
    """Raised when a replay violates sandbox isolation, network, or timeout boundaries."""


class SandboxSafetyGuard:
    """
    Enforces security, network isolation, mock-only execution, and timeout boundaries.
    """

    def __init__(self, timeout_seconds: float | None = None):
        settings = get_settings()
        self.allow_network = settings.ALLOW_EXTERNAL_NETWORK
        self.mock_execution = settings.MOCK_TOOL_EXECUTION
        self.timeout_seconds = timeout_seconds if timeout_seconds is not None else settings.REPLAY_TIMEOUT_SECONDS

    def verify_safety_invariants(self) -> bool:
        """Confirm sandbox environment is safely restricted."""
        if not self.mock_execution:
            raise SandboxViolationError("CRITICAL: Sandbox cannot run with MOCK_TOOL_EXECUTION disabled.")
        if self.allow_network:
            raise SandboxViolationError("CRITICAL: Sandbox cannot run with ALLOW_EXTERNAL_NETWORK enabled.")
        return True

    def assert_mock_tool(self, tool_name: str, is_mocked: bool = True, is_normalized: bool = False) -> None:
        """
        Hard-fail if a non-mock or unapproved live tool is invoked during replay.
        Known sandboxed demo tools are always permitted when mocked; imported/external
        traces are permitted when mocked=True and not a blocked live side-effect tool.
        """
        if not is_mocked:
            raise SandboxViolationError(f"Sandbox blocked non-mock tool execution: '{tool_name}'.")
        if tool_name in ALLOWED_MOCK_TOOLS:
            return
        if is_normalized:
            return
        raise SandboxViolationError(f"Sandbox blocked unapproved external tool: '{tool_name}'.")

    def check_timeout(self, start_perf: float, cancelled: bool = False) -> None:
        """Hard-fail if replay exceeds configured timeout or was cancelled."""
        if cancelled:
            raise SandboxViolationError("Replay experiment was cancelled.")
        elapsed = time.perf_counter() - start_perf
        if elapsed > self.timeout_seconds:
            raise SandboxViolationError(
                f"Replay exceeded timeout limit ({elapsed:.2f}s > {self.timeout_seconds:.2f}s)."
            )
