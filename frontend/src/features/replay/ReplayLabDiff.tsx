import React, { useState, useEffect } from 'react';
import { ShieldAlert, Play, CheckCircle2, XCircle, HelpCircle } from 'lucide-react';
import { TraceEvent } from '../../types/event';
import { InterventionSpec, ReplayExperiment } from '../../types/experiment';
import { Badge, Button, Panel, SectionLabel, Stat, EmptyState } from '../../components/ui';
import { JsonViewer } from '../../components/JsonViewer';
import { executeReplayExperiment } from '../../services/replayService';

interface ReplayLabDiffProps {
  runId: string;
  diagnosisId?: string;
  baselineEvents: TraceEvent[];
  initialIntervention?: InterventionSpec | null;
  onExperimentComplete?: (exp: ReplayExperiment) => void;
  onAcceptReplayRun?: (replayRunId: string) => void;
  onError?: (msg: string) => void;
}

export const ReplayLabDiff: React.FC<ReplayLabDiffProps> = ({
  runId,
  diagnosisId,
  baselineEvents,
  initialIntervention,
  onExperimentComplete,
  onAcceptReplayRun,
  onError,
}) => {
  const defaultTarget =
    initialIntervention?.target_event_id ||
    baselineEvents.find((e) => e.status === 'warning' || e.status === 'failure')?.event_id ||
    baselineEvents[0]?.event_id ||
    '';

  const [targetEventId, setTargetEventId] = useState(defaultTarget);
  const [interventionType, setInterventionType] = useState<InterventionSpec['type']>(
    initialIntervention?.type || 'replace_output'
  );
  const [payloadText, setPayloadText] = useState(
    JSON.stringify(
      initialIntervention?.replacement_payload || {
        eligible: false,
        source: 'official_policy_2026',
        reason: 'Policy enforcement applied in sandbox replay',
      },
      null,
      2
    )
  );
  const [repetitions, setRepetitions] = useState(3);
  const [running, setRunning] = useState(false);
  const [experiment, setExperiment] = useState<ReplayExperiment | null>(null);
  const [decision, setDecision] = useState<'accepted' | 'rejected' | 'inconclusive' | null>(null);

  useEffect(() => {
    setExperiment(null);
    setDecision(null);
    const hasInitialTarget =
      initialIntervention &&
      baselineEvents.some((e) => e.event_id === initialIntervention.target_event_id);
    if (hasInitialTarget && initialIntervention) {
      setTargetEventId(initialIntervention.target_event_id);
      setInterventionType(initialIntervention.type);
      setPayloadText(JSON.stringify(initialIntervention.replacement_payload, null, 2));
    } else {
      const smartTarget =
        baselineEvents.find((e) => e.status === 'warning' || e.status === 'failure')?.event_id ||
        baselineEvents[0]?.event_id ||
        '';
      setTargetEventId(smartTarget);
    }
  }, [runId, baselineEvents, initialIntervention]);

  const handleRunReplay = async () => {
    let parsedPayload: Record<string, any> = {};
    try {
      parsedPayload = JSON.parse(payloadText || '{}');
    } catch {
      onError?.('Invalid JSON in replacement payload.');
      return;
    }

    setRunning(true);
    setDecision(null);
    try {
      const res = await executeReplayExperiment(
        runId,
        {
          type: interventionType,
          target_event_id: targetEventId,
          replacement_payload: parsedPayload,
        },
        diagnosisId,
        repetitions
      );
      setExperiment(res);
      onExperimentComplete?.(res);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Replay execution failed');
    } finally {
      setRunning(false);
    }
  };

  if (baselineEvents.length === 0) {
    return (
      <div className="p-6">
        <EmptyState
          title="No Baseline Trace Loaded"
          description="Select or launch a run before opening Replay Lab."
        />
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#0A0A0A]">
      {/* Persistent Sandbox Safety Indicator */}
      <div className="border-2 border-[#22C55E] bg-[#0D0D0D] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#22C55E] uppercase tracking-[1.5px]">
          <ShieldAlert className="w-4 h-4" />
          SANDBOX - NO LIVE SIDE EFFECTS
        </div>
        <span className="font-mono text-[10px] text-[#888888] uppercase">
          MOCK TOOLS ONLY • OUTBOUND NETWORK DISABLED
        </span>
      </div>

      <div className="border-b-2 border-[#2D2D2D] pb-4">
        <SectionLabel index="06" label="COUNTERFACTUAL REPLAY LAB" className="mb-1" />
        <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase">
          Intervene &amp; Compare
        </h1>
      </div>

      {/* Controls */}
      <Panel className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="space-y-3">
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888] mb-1">
              Target Event
            </label>
            <select
              value={targetEventId}
              onChange={(e) => setTargetEventId(e.target.value)}
              className="w-full bg-[#0A0A0A] border-2 border-[#2D2D2D] px-3 py-2 font-mono text-xs text-[#F5F5F0]"
            >
              {baselineEvents.map((e) => (
                <option key={e.event_id} value={e.event_id}>
                  #{e.sequence} {e.event_id} — {e.component} ({e.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888] mb-1">
              Intervention Type
            </label>
            <select
              value={interventionType}
              onChange={(e) => setInterventionType(e.target.value as InterventionSpec['type'])}
              className="w-full bg-[#0A0A0A] border-2 border-[#2D2D2D] px-3 py-2 font-mono text-xs text-[#F5F5F0]"
            >
              <option value="replace_output">replace_output</option>
              <option value="replace_input">replace_input</option>
              <option value="replace_tool_result">replace_tool_result</option>
              <option value="prompt_or_schema_variant">prompt_or_schema_variant</option>
              <option value="skip_step">skip_step</option>
            </select>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888] mb-1">
              Sandbox Repetitions (N)
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={repetitions}
              onChange={(e) => setRepetitions(Math.max(1, Number(e.target.value)))}
              className="w-full bg-[#0A0A0A] border-2 border-[#2D2D2D] px-3 py-2 font-mono text-xs text-[#F5F5F0]"
            />
          </div>
        </div>

        <div className="lg:col-span-2 flex flex-col justify-between gap-3">
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888] mb-1">
              Replacement Payload (JSON)
            </label>
            <textarea
              rows={6}
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
              className="w-full bg-[#0A0A0A] border-2 border-[#2D2D2D] p-3 font-mono text-xs text-[#F5F5F0]"
            />
          </div>
          <Button onClick={handleRunReplay} disabled={running}>
            <Play className="w-4 h-4" />
            {running ? 'Executing Sandbox Replay...' : `Run Isolated Replay (${repetitions}x)`}
          </Button>
        </div>
      </Panel>

      {/* Results & Comparison */}
      {experiment && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-0.5 bg-[#2D2D2D] border-2 border-[#2D2D2D]">
            <Stat
              label="BASELINE -> REPLAY"
              value={`${experiment.baseline_verdict} -> ${experiment.replay_verdict}`}
              accent={experiment.replay_verdict === 'PASS' ? 'pass' : 'fail'}
            />
            <Stat
              label="SUCCESS PROPORTION"
              value={`${Math.round((experiment.success_proportion ?? (experiment.hypothesis_supported ? 1 : 0)) * 100)}%`}
              sublabel={`${experiment.success_count ?? 0}/${experiment.repetitions ?? repetitions} repetitions`}
              accent="yellow"
            />
            <Stat
              label="CHANGED EVENTS"
              value={experiment.changed_events_count}
              sublabel="Downstream diff count"
            />
            <Stat
              label="SANDBOX STATUS"
              value={experiment.sandbox_verified !== false ? 'VERIFIED' : 'BLOCKED'}
              accent="pass"
            />
          </div>

          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <Badge variant={experiment.hypothesis_supported ? 'replay' : 'inconclusive'}>
                  {experiment.hypothesis_supported ? 'REPLAY-SUPPORTED' : 'NOT SUPPORTED'}
                </Badge>
                {decision && <Badge variant="yellow">DECISION: {decision.toUpperCase()}</Badge>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    setDecision('accepted');
                    if (experiment.replay_run_id) {
                      onAcceptReplayRun?.(experiment.replay_run_id);
                    }
                  }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Accept &amp; Set Active
                </Button>
                <Button size="sm" variant="danger" onClick={() => setDecision('rejected')}>
                  <XCircle className="w-3.5 h-3.5" /> Reject
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setDecision('inconclusive')}>
                  <HelpCircle className="w-3.5 h-3.5" /> Mark Inconclusive
                </Button>
              </div>
            </div>

            {experiment.event_diff && experiment.event_diff.length > 0 ? (
              <div className="space-y-3">
                {experiment.event_diff.map((d) => (
                  <div key={d.event_id} className="border-2 border-[#2D2D2D] bg-[#0D0D0D] p-3">
                    <div className="flex items-center justify-between mb-2 font-mono text-xs">
                      <span className="text-[#FFD600] font-bold">
                        {d.event_id} ({d.component})
                      </span>
                      <Badge variant="info">{d.change_type}</Badge>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <JsonViewer title={`BASELINE (${d.baseline_status})`} data={d.baseline_output} />
                      <JsonViewer title={`REPLAY (${d.replay_status})`} data={d.replay_output} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-mono text-xs text-[#888888]">
                Experiment {experiment.experiment_id} completed ({experiment.changed_events_count} changed events).
              </p>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
};
