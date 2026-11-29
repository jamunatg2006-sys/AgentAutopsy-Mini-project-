"""
Intervention Handlers (Engine 5)
Applies controlled counterfactual modifications to specific trace steps during replay.
Supports all 5 intervention types:
  - replace_output
  - replace_input
  - replace_tool_result
  - prompt_or_schema_variant (and alias prompt_variant)
  - skip_step
"""

from copy import deepcopy
from typing import List
from backend.app.schemas.event import TraceEvent, EventStatus
from backend.app.schemas.experiment import InterventionSpec

VALID_INTERVENTION_TYPES = {
    "replace_output",
    "replace_input",
    "replace_tool_result",
    "prompt_or_schema_variant",
    "prompt_variant",
    "skip_step",
}


def apply_intervention(
    events: List[TraceEvent],
    intervention: InterventionSpec,
    replay_run_id: str,
) -> List[TraceEvent]:
    """
    Create a new modified trace for the replay run with exactly one intervention applied.
    Original baseline events remain 100% immutable.
    """
    if intervention.type not in VALID_INTERVENTION_TYPES:
        raise ValueError(f"Unsupported intervention type '{intervention.type}'.")

    modified_events: List[TraceEvent] = []

    for event in events:
        cloned = deepcopy(event)
        cloned.run_id = replay_run_id
        cloned.event_id = f"replay_{event.event_id}"
        if cloned.parent_event_id:
            cloned.parent_event_id = f"replay_{event.parent_event_id}"

        if event.event_id == intervention.target_event_id:
            cloned.metadata["is_intervened"] = True
            cloned.metadata["intervention_type"] = intervention.type

            if intervention.type in ("replace_output", "replace_tool_result"):
                cloned.output = deepcopy(intervention.replacement_payload)
                cloned.status = EventStatus.SUCCESS
                cloned.error_details = None

            elif intervention.type == "replace_input":
                cloned.input = deepcopy(intervention.replacement_payload)
                cloned.status = EventStatus.SUCCESS
                cloned.error_details = None

            elif intervention.type in ("prompt_or_schema_variant", "prompt_variant"):
                cloned.input = {**cloned.input, **deepcopy(intervention.replacement_payload)}
                cloned.metadata["prompt_or_schema_variant"] = True
                cloned.status = EventStatus.SUCCESS
                cloned.error_details = None

            elif intervention.type == "skip_step":
                cloned.status = EventStatus.SKIPPED
                cloned.output = {"skipped": True, "reason": intervention.replacement_payload.get("reason", "ablation_test")}
                cloned.error_details = None

        modified_events.append(cloned)

    return modified_events
