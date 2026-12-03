# 09 – Dependency Graph Explained

---

## 1. How the Backend Builds the Graph (`backend/app/dependency/graph_builder.py`)

`ExecutionGraph(events)` builds a `networkx.DiGraph`:
1. **Nodes:** Each `TraceEvent` becomes a node keyed by `event.event_id`, storing `sequence`, `component`, `event_type`, `status`, and `duration_ms`.
2. **Edges:**
   - **Parent-Child Edge (`relation="parent_child"`):** Added from `event.parent_event_id -> event.event_id` when `parent_event_id` exists in the trace.
   - **Sequence Flow Edge (`relation="sequence_flow"`):** Added from `events[i-1].event_id -> events[i].event_id` if no direct edge exists yet.
3. **React Flow Export (`to_react_flow()`):** Converts nodes and edges into `{nodes, edges}` JSON for frontend rendering.

**Small Example:**
```text
evt_001 (intake) ──► evt_002 (lookup_order) ──► evt_003 (fetch_policy)
                                                       │
evt_006 (respond) ◄── evt_005 (execute_refund) ◄── evt_004 (validate_eligibility)
```
When `evt_005` fails, `get_upstream_ancestors("evt_005")` returns `{evt_001, evt_002, evt_003, evt_004}`, and `get_downstream_impact("evt_004")` returns `{evt_005, evt_006}` — proving `evt_004` is upstream of the crash.

---

## 2. How the Frontend Renders It (`frontend/src/features/graph/ForensicFlowGraph.tsx`)
- Uses **`@xyflow/react`** (`ReactFlow`, `Background`, `Controls`) and custom node component `CustomNode.tsx`.
- **Important Fact:** `ForensicFlowGraph.tsx` builds its nodes and edges **dynamically from the `events` prop** (the actual trace events of the currently selected run, **not** hardcoded demo data), passing `decisiveEventId` from `activeDiagnosis.candidates[0].candidate_step_id`.
- **Visual States:**
  - Decisive mistake node (`isDecisive`): highlighted border & animated outgoing edges.
  - Failed/warning nodes: coral/amber status badges.
  - Passing nodes when a failure exists (`isMuted`): dimmed so the causal failure chain stands out.
- **After Replay:** Selecting the newly created `replay_*` run in Runs Explorer updates `activeEvents`, and the graph reflects the `SKIPPED` refund step and `SUCCESS` outcome.
