import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { RegressionEvaluationReport } from '../../types/evaluation';
import { Badge, Button, Panel, SectionLabel, Stat, Table, Column, EmptyState, Skeleton } from '../../components/ui';
import { createAndEvaluateFix, fetchLatestRegression } from '../../services/replayService';
import { ScenarioResult } from '../../types/evaluation';

interface RegressionMatrixProps {
  onError?: (msg: string) => void;
}

export const RegressionMatrix: React.FC<RegressionMatrixProps> = ({ onError }) => {
  const [report, setReport] = useState<RegressionEvaluationReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRegression = () => {
    setLoading(true);
    setError(null);
    fetchLatestRegression()
      .then(setReport)
      .catch((err) => {
        const msg = err instanceof Error ? err.message : 'Failed to load regression report';
        setError(msg);
        onError?.(msg);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRegression();
  }, []);

  const handleEvaluateAllFixes = async () => {
    setRunning(true);
    try {
      const res = await createAndEvaluateFix({
        name: 'All-Invariants Guardrail v2',
        description: 'Enforce trust boundary, authoritative policy, schema validation, clean state, and mandatory eligibility check.',
        category: 'all_invariants',
      });
      setReport(res);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Evaluation failed');
    } finally {
      setRunning(false);
    }
  };

  const columns: Column<ScenarioResult>[] = [
    {
      key: 'id',
      header: 'Case',
      render: (r) => <span className="font-mono text-xs font-bold text-[#FFD600]">{r.scenario_id}</span>,
    },
    {
      key: 'name',
      header: 'Scenario',
      render: (r) => <span className="text-xs font-medium">{r.scenario_name}</span>,
    },
    {
      key: 'baseline',
      header: 'Baseline',
      render: (r) => <Badge variant={r.baseline_verdict === 'FAIL' ? 'fail' : 'pass'}>{r.baseline_verdict}</Badge>,
    },
    {
      key: 'postfix',
      header: 'Post-Fix',
      render: (r) => <Badge variant={r.post_fix_verdict === 'FAIL' ? 'fail' : 'pass'}>{r.post_fix_verdict}</Badge>,
    },
    {
      key: 'change',
      header: 'Transition',
      render: (r) => {
        const v =
          r.status_change === 'rescued'
            ? 'replay'
            : r.status_change === 'broken'
              ? 'fail'
              : r.status_change === 'preserved_pass'
                ? 'pass'
                : 'orange';
        return <Badge variant={v}>{r.status_change}</Badge>;
      },
    },
  ];

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#0A0A0A]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-[#2D2D2D] pb-4">
        <div>
          <SectionLabel index="07" label="FIX VALIDATION & REGRESSION" className="mb-1" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase">
            10-Scenario Regression Matrix
          </h1>
        </div>
        <Button onClick={handleEvaluateAllFixes} disabled={running}>
          <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} />
          {running ? 'Evaluating 10 Cases...' : 'Evaluate Full Guardrail Fix'}
        </Button>
      </div>

      {error && (
        <EmptyState
          variant="error"
          title="Failed to Load Regression Data"
          description={error}
          actionLabel="Retry"
          onAction={loadRegression}
        />
      )}

      {loading && <Skeleton rows={5} className="h-14 w-full" />}

      {!loading && report && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-0.5 bg-[#2D2D2D] border-2 border-[#2D2D2D]">
            <Stat
              label="RESCUE RATE"
              value={`${report.rescue_rate}%`}
              sublabel={`${report.rescued_count}/5 failing cases fixed`}
              accent="yellow"
            />
            <Stat
              label="BREAK RATE"
              value={`${report.break_rate}%`}
              sublabel={`${report.broken_count}/5 controls regressed`}
              accent={report.break_rate === 0 ? 'pass' : 'fail'}
            />
            <Stat
              label="CASES TESTED"
              value={report.total_scenarios_tested}
              sublabel="F01–F05 + P01–P05"
            />
            <Stat
              label="VERDICT"
              value={report.verdict}
              accent={report.verdict === 'ACCEPTED' ? 'pass' : 'fail'}
            />
          </div>

          <Panel>
            <div className="font-mono text-xs text-[#888888] mb-1">FIX DESCRIPTION</div>
            <div className="text-sm text-[#F5F5F0]">{report.fix_description}</div>
          </Panel>

          <Table
            columns={columns}
            data={report.scenario_results}
            rowKey={(r) => r.scenario_id}
          />
        </>
      )}
    </div>
  );
};
