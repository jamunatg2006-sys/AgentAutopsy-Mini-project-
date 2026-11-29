import React, { useEffect, useState } from 'react';
import { Play, Upload, ArrowRight } from 'lucide-react';
import { AgentRun } from '../types/run';
import { OverviewStats, fetchOverviewStats } from '../services/runService';
import { Badge, Button, Panel, SectionLabel, Stat, EmptyState, Skeleton } from '../components/ui';

interface CommandCenterPageProps {
  runs: AgentRun[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectRun: (runId: string) => void;
  onLaunchScenarioClick: () => void;
  onUploadTraceClick: () => void;
}

export const CommandCenterPage: React.FC<CommandCenterPageProps> = ({
  runs,
  loading,
  error,
  onRetry,
  onSelectRun,
  onLaunchScenarioClick,
  onUploadTraceClick,
}) => {
  const [stats, setStats] = useState<OverviewStats | null>(null);

  useEffect(() => {
    fetchOverviewStats().then(setStats).catch(() => setStats(null));
  }, [runs.length]);

  const totalRuns = stats?.total_runs ?? runs.length;
  const failedRuns = stats?.failed_runs ?? runs.filter((r) => r.failure_detected).length;
  const passedRuns = stats?.passed_runs ?? totalRuns - failedRuns;
  const failureRate =
    stats?.failure_rate ?? (totalRuns > 0 ? Math.round((failedRuns / totalRuns) * 100) : 0);

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#0A0A0A]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-[#2D2D2D] pb-4">
        <div>
          <SectionLabel index="01" label="COMMAND CENTER" className="mb-1" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase">
            Investigation Overview
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={onUploadTraceClick}>
            <Upload className="w-3.5 h-3.5" /> Import Trace
          </Button>
          <Button size="sm" onClick={onLaunchScenarioClick}>
            <Play className="w-3.5 h-3.5" /> Launch Scenario
          </Button>
        </div>
      </div>

      {error && (
        <EmptyState
          variant="error"
          title="Could not load workspace runs"
          description={error}
          actionLabel="Retry"
          onAction={onRetry}
        />
      )}

      {loading ? (
        <Skeleton rows={4} className="h-24 w-full" />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-0.5 bg-[#2D2D2D] border-2 border-[#2D2D2D]">
            <Stat label="TOTAL RUNS" value={totalRuns} sublabel="Recorded trajectories" accent="yellow" />
            <Stat label="FAILED RUNS" value={failedRuns} sublabel="Violations or errors" accent="fail" />
            <Stat label="PASSED CONTROLS" value={passedRuns} sublabel="Clean executions" accent="pass" />
            <Stat label="FAILURE RATE" value={`${failureRate}%`} sublabel="Across recorded runs" accent="orange" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Panel>
              <SectionLabel index="01A" label="FAILURE CATEGORIES" className="mb-3" />
              {stats && Object.keys(stats.by_category).length > 0 ? (
                <div className="space-y-2">
                  {Object.entries(stats.by_category).map(([cat, count]) => (
                    <div
                      key={cat}
                      className="flex items-center justify-between border border-[#1D1D1D] bg-[#0D0D0D] px-3 py-2 font-mono text-xs"
                    >
                      <span className="text-[#F5F5F0]">{cat}</span>
                      <Badge variant="orange">{count}</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="font-mono text-xs text-[#888888]">
                  Run an autopsy or scenario to populate category counts.
                </p>
              )}
            </Panel>

            <Panel>
              <SectionLabel index="01B" label="TOOL & AGENT TELEMETRY" className="mb-3" />
              {stats && Object.keys(stats.by_tool).length > 0 ? (
                <div className="space-y-2">
                  {Object.entries(stats.by_tool).map(([tool, count]) => (
                    <div
                      key={tool}
                      className="flex items-center justify-between border border-[#1D1D1D] bg-[#0D0D0D] px-3 py-2 font-mono text-xs"
                    >
                      <span className="text-[#F5F5F0]">{tool}</span>
                      <Badge variant="info">{count} calls</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="font-mono text-xs text-[#888888]">No tool calls recorded yet.</p>
              )}
            </Panel>
          </div>

          <Panel padding="none">
            <div className="px-5 py-3 border-b-2 border-[#2D2D2D] bg-[#0D0D0D] flex items-center justify-between">
              <SectionLabel index="01C" label="RECENT INVESTIGATIONS" />
              <span className="font-mono text-[10px] text-[#888888]">{runs.length} TOTAL</span>
            </div>
            {runs.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No agent runs recorded"
                  description="Launch a benchmark scenario (F01–F05, P01–P05) or import a JSON trace to begin."
                  actionLabel="Launch Scenario"
                  onAction={onLaunchScenarioClick}
                />
              </div>
            ) : (
              <div className="divide-y divide-[#1D1D1D]">
                {runs.slice(0, 6).map((r) => (
                  <button
                    key={r.run_id}
                    onClick={() => onSelectRun(r.run_id)}
                    className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#1A1A1A] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono text-xs font-bold text-[#FFD600]">{r.run_id}</span>
                        {r.scenario_id && <Badge variant="default">{r.scenario_id}</Badge>}
                      </div>
                      <div className="text-xs text-[#888888] truncate">{r.input_summary}</div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <Badge variant={r.failure_detected ? 'fail' : 'pass'}>
                        {r.failure_detected ? 'FAIL' : 'PASS'}
                      </Badge>
                      <ArrowRight className="w-4 h-4 text-[#888888]" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  );
};
