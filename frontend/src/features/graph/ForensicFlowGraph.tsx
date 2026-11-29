import React, { useMemo, useState } from 'react';
import { ReactFlow, Background, Controls, Node, Edge } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { FlaskConical } from 'lucide-react';
import { TraceEvent } from '../../types/event';
import { CustomNode } from './CustomNode';
import { Badge, Button, Panel, SectionLabel, EmptyState } from '../../components/ui';

interface ForensicFlowGraphProps {
  events: TraceEvent[];
  decisiveEventId?: string | null;
  onTestIntervention?: (event: TraceEvent) => void;
}

const nodeTypes = { forensic: CustomNode };

export const ForensicFlowGraph: React.FC<ForensicFlowGraphProps> = ({
  events,
  decisiveEventId,
  onTestIntervention,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(
    decisiveEventId || events[0]?.event_id || null
  );

  const { nodes, edges } = useMemo(() => {
    const hasFailure = events.some((e) => e.status === 'failure' || e.status === 'warning');
    const builtNodes: Node[] = events.map((e, idx) => ({
      id: e.event_id,
      type: 'forensic',
      position: { x: 160, y: idx * 120 + 20 },
      data: {
        event_id: e.event_id,
        sequence: e.sequence,
        component: e.component,
        event_type: e.event_type,
        status: e.status,
        isDecisive: e.event_id === decisiveEventId,
        isMuted: hasFailure && e.status === 'success' && e.event_id !== decisiveEventId,
      },
    }));

    const builtEdges: Edge[] = [];
    for (let i = 1; i < events.length; i++) {
      const prev = events[i - 1];
      const curr = events[i];
      const src = curr.parent_event_id || prev.event_id;
      builtEdges.push({
        id: `e_${src}_${curr.event_id}`,
        source: src,
        target: curr.event_id,
        animated: curr.status === 'failure' || curr.status === 'warning',
      });
    }
    return { nodes: builtNodes, edges: builtEdges };
  }, [events, decisiveEventId]);

  const selectedEvent = events.find((e) => e.event_id === selectedId) || events[0];

  if (events.length === 0) {
    return (
      <div className="p-6">
        <EmptyState
          title="No Dependency Graph"
          description="Select or launch a run to visualize its NetworkX execution lineage."
        />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col lg:flex-row bg-[#0A0A0A] overflow-hidden">
      <div className="flex-1 h-[420px] lg:h-full relative border-b-2 lg:border-b-0 lg:border-r-2 border-[#2D2D2D]">
        <div className="absolute top-3 left-3 z-10 bg-[#111111] border-2 border-[#2D2D2D] px-3 py-1.5">
          <SectionLabel index="04" label="CAUSAL LINEAGE DAG" />
        </div>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodeClick={(_, node) => setSelectedId(node.id)}
          fitView
        >
          <Background color="#1D1D1D" gap={20} />
          <Controls />
        </ReactFlow>
      </div>

      {selectedEvent && (
        <div className="w-full lg:w-80 shrink-0 p-4 bg-[#0D0D0D] overflow-y-auto space-y-4">
          <SectionLabel index="04A" label="SELECTED NODE" />
          <Panel padding="sm" className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-[#FFD600]">{selectedEvent.event_id}</span>
              <Badge variant={selectedEvent.status === 'failure' ? 'fail' : selectedEvent.status === 'warning' ? 'orange' : 'pass'}>
                {selectedEvent.status}
              </Badge>
            </div>
            <div className="font-display font-bold text-base">{selectedEvent.component}</div>
            <div className="font-mono text-[11px] text-[#888888]">
              {selectedEvent.event_type} • {Math.round(selectedEvent.duration_ms)}ms
            </div>
          </Panel>

          {onTestIntervention && (
            <Button className="w-full" onClick={() => onTestIntervention(selectedEvent)}>
              <FlaskConical className="w-4 h-4" />
              Test Intervention
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
