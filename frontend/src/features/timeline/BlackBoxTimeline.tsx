import React, { useState, useEffect } from 'react';
import { FlaskConical, GitBranch } from 'lucide-react';
import { TraceEvent } from '../../types/event';
import { Badge, Button, Panel, SectionLabel, EmptyState, Skeleton } from '../../components/ui';
import { JsonViewer } from '../../components/JsonViewer';

interface BlackBoxTimelineProps {
  events: TraceEvent[];
  loading?: boolean;
  selectedEventId?: string | null;
  onSelectEvent?: (eventId: string) => void;
  onFocusNodeInGraph?: () => void;
  onTestIntervention?: (event: TraceEvent) => void;
}

export const BlackBoxTimeline: React.FC<BlackBoxTimelineProps> = ({
  events,
  loading = false,
  selectedEventId,
  onSelectEvent,
  onFocusNodeInGraph,
  onTestIntervention,
}) => {
  const [internalSelected, setInternalSelected] = useState<string | null>(
    selectedEventId || events[0]?.event_id || null
  );

  useEffect(() => {
    if (selectedEventId) {
      setInternalSelected(selectedEventId);
    } else if (events.length > 0 && !events.some((e) => e.event_id === internalSelected)) {
      setInternalSelected(events[0].event_id);
    }
  }, [selectedEventId, events, internalSelected]);

  const activeEvent = events.find((e) => e.event_id === internalSelected) || events[0];

  const handlePick = (id: string) => {
    setInternalSelected(id);
    onSelectEvent?.(id);
  };

  if (loading) {
    return (
      <div className="p-6">
        <Skeleton rows={6} className="h-14 w-full" />
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="p-6">
        <EmptyState
          title="No Trace Events"
          description="Select or launch a run to inspect its chronological execution timeline."
        />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col lg:flex-row bg-[#0A0A0A] overflow-hidden">
      {/* Left: Ordered Event Stream */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 border-b-2 lg:border-b-0 lg:border-r-2 border-[#2D2D2D]">
        <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-[#2D2D2D]">
          <div>
            <SectionLabel index="03" label="EXECUTION TIMELINE" className="mb-1" />
            <h1 className="font-display text-xl sm:text-2xl font-bold uppercase">
              Ordered Trace Events ({events.length})
            </h1>
          </div>
          {onFocusNodeInGraph && (
            <Button variant="secondary" size="sm" onClick={onFocusNodeInGraph}>
              <GitBranch className="w-3.5 h-3.5" /> View Graph
            </Button>
          )}
        </div>

        <div className="space-y-2">
          {events.map((evt) => {
            const isSelected = activeEvent?.event_id === evt.event_id;
            const statusVariant =
              evt.status === 'failure' ? 'fail' : evt.status === 'warning' ? 'orange' : evt.status === 'skipped' ? 'inconclusive' : 'pass';
            return (
              <button
                key={evt.event_id}
                onClick={() => handlePick(evt.event_id)}
                className={`w-full text-left p-3.5 border-2 transition-colors ${
                  isSelected
                    ? 'bg-[#1A1A1A] border-[#FFD600]'
                    : 'bg-[#111111] border-[#2D2D2D] hover:border-[#555555]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#FFD600]">
                      #{evt.sequence}
                    </span>
                    <span className="font-mono text-xs text-[#888888]">{evt.event_id}</span>
                    <span className="font-display font-bold text-sm text-[#F5F5F0]">
                      {evt.component}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="observed">OBSERVED</Badge>
                    <Badge variant={statusVariant}>{evt.status}</Badge>
                  </div>
                </div>
                <div className="flex items-center gap-4 font-mono text-[11px] text-[#888888]">
                  <span>TYPE: {evt.event_type.toUpperCase()}</span>
                  <span>DURATION: {Math.round(evt.duration_ms)}ms</span>
                  {evt.parent_event_id && <span>PARENT: {evt.parent_event_id}</span>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Evidence Inspector Drawer */}
      {activeEvent && (
        <div className="w-full lg:w-[440px] shrink-0 overflow-y-auto p-4 sm:p-6 bg-[#0D0D0D] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <SectionLabel index="03A" label="EVIDENCE INSPECTOR" />
              <h2 className="font-display text-lg font-bold uppercase mt-1">
                {activeEvent.component}
              </h2>
            </div>
            <Badge variant="observed">OBSERVED</Badge>
          </div>

          <Panel padding="sm" className="space-y-1 font-mono text-xs">
            <div className="flex justify-between">
              <span className="text-[#888888]">EVENT ID</span>
              <span className="text-[#FFD600]">{activeEvent.event_id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#888888]">TYPE / STATUS</span>
              <span>{activeEvent.event_type} / {activeEvent.status}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#888888]">DURATION</span>
              <span>{activeEvent.duration_ms} ms</span>
            </div>
          </Panel>

          <JsonViewer title="INPUT PAYLOAD" data={activeEvent.input} />
          <JsonViewer title="OUTPUT PAYLOAD" data={activeEvent.output} />
          {activeEvent.metadata && Object.keys(activeEvent.metadata).length > 0 && (
            <JsonViewer title="METADATA & INVARIANTS" data={activeEvent.metadata} />
          )}

          {onTestIntervention && (
            <Button className="w-full" onClick={() => onTestIntervention(activeEvent)}>
              <FlaskConical className="w-4 h-4" />
              Test Intervention on {activeEvent.event_id}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
