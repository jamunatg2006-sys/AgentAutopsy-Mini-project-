import React, { useMemo, useState } from 'react';
import { Play, Search } from 'lucide-react';
import { AgentRun } from '../types/run';
import { Badge, Button, SectionLabel, Table, Column, EmptyState, Skeleton } from '../components/ui';

interface RunsExplorerPageProps {
  runs: AgentRun[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectRun: (runId: string) => void;
  onLaunchScenarioClick: () => void;
}

export const RunsExplorerPage: React.FC<RunsExplorerPageProps> = ({
  runs,
  loading,
  error,
  onRetry,
  onSelectRun,
  onLaunchScenarioClick,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'failed' | 'completed'>('all');

  const filtered = useMemo(() => {
    return runs.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        r.run_id.toLowerCase().includes(q) ||
        (r.agent_name || '').toLowerCase().includes(q) ||
        (r.scenario_id || '').toLowerCase().includes(q) ||
        r.input_summary.toLowerCase().includes(q)
      );
    });
  }, [runs, query, statusFilter]);

  const columns: Column<AgentRun>[] = [
    {
      key: 'run_id',
      header: 'Run ID',
      render: (r) => <span className="font-mono text-xs font-bold text-[#FFD600]">{r.run_id}</span>,
    },
    {
      key: 'agent_name',
      header: 'Agent',
      render: (r) => (
        <span className="font-mono text-xs text-[#F5F5F0]">
          {r.agent_name || 'ImportedAgent'}
        </span>
      ),
    },
    {
      key: 'scenario',
      header: 'Scenario',
      render: (r) =>
        r.scenario_id ? <Badge variant="default">{r.scenario_id}</Badge> : <span className="font-mono text-xs text-[#555555]">CUSTOM</span>,
    },
    {
      key: 'status',
      header: 'Verdict & Trust',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <Badge variant={r.failure_detected ? 'fail' : 'pass'}>
            {r.failure_detected ? 'FAIL' : 'PASS'}
          </Badge>
          <Badge variant={r.failure_detected ? 'fail' : 'pass'}>
            {r.failure_detected ? 'MISLEADING' : 'VERIFIED'}
          </Badge>
        </div>
      ),
    },
    {
      key: 'events',
      header: 'Events',
      render: (r) => <span className="font-mono text-xs">{r.total_events}</span>,
    },
    {
      key: 'summary',
      header: 'Input Summary',
      render: (r) => <span className="text-xs text-[#888888] line-clamp-1 max-w-md">{r.input_summary}</span>,
    },
  ];

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#0A0A0A]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-[#2D2D2D] pb-4">
        <div>
          <SectionLabel index="02" label="RUNS EXPLORER" className="mb-1" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase">
            Execution Runs
          </h1>
        </div>
        <Button size="sm" onClick={onLaunchScenarioClick}>
          <Play className="w-3.5 h-3.5" /> Launch Scenario
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#888888] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by run_id, agent name, scenario (F01..P05), or prompt..."
            aria-label="Filter runs"
            className="w-full bg-[#111111] border-2 border-[#2D2D2D] pl-9 pr-3 py-2 font-mono text-xs text-[#F5F5F0] focus:border-[#FFD600] outline-none"
          />
        </div>
        <div className="flex gap-1">
          {(['all', 'failed', 'completed'] as const).map((st) => (
            <Button
              key={st}
              size="sm"
              variant={statusFilter === st ? 'primary' : 'secondary'}
              onClick={() => setStatusFilter(st)}
            >
              {st}
            </Button>
          ))}
        </div>
      </div>

      {error ? (
        <EmptyState
          variant="error"
          title="Failed to load runs"
          description={error}
          actionLabel="Retry"
          onAction={onRetry}
        />
      ) : loading ? (
        <Skeleton rows={5} className="h-12 w-full" />
      ) : (
        <Table
          columns={columns}
          data={filtered}
          rowKey={(r) => r.run_id}
          onRowClick={(r) => onSelectRun(r.run_id)}
          emptyMessage="No runs match your filter."
        />
      )}
    </div>
  );
};
