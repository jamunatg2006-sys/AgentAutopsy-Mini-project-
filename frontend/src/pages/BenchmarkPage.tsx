import React, { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { Badge, Panel, SectionLabel, Skeleton, EmptyState } from '../components/ui';
import { request } from '../services/api';

interface BenchmarkCase {
  id: string;
  agent_type: string;
  label: string;
  expected: string;
  predicted: string;
  bisect_expected: boolean;
  bisect_correct: boolean;
  notes: string;
}

interface BenchmarkResponse {
  total_sessions: number;
  verification_accuracy: number;
  false_confidence_catch_rate: number;
  bisect_accuracy: number;
  cases: BenchmarkCase[];
  wrong_or_unsure_cases: BenchmarkCase[];
}

export const BenchmarkPage: React.FC = () => {
  const [data, setData] = useState<BenchmarkResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    request<BenchmarkResponse>('/benchmark')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load benchmark'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-6">
        <Skeleton rows={5} className="h-16 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6">
        <EmptyState
          variant="error"
          title="Benchmark Unavailable"
          description={error || 'Could not load benchmark metrics.'}
        />
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#0A0A0A]">
      <div className="border-b-2 border-[#2D2D2D] pb-4 flex items-center justify-between">
        <div>
          <SectionLabel index="09" label="EMPIRICAL BENCHMARK" className="mb-1" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[#FFD600]" /> Verification Benchmark ({data.total_sessions} Sessions)
          </h1>
        </div>
        <Badge variant="yellow">DETERMINISTIC EVAL</Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Panel accent="yellow">
          <div className="font-mono text-[10px] uppercase text-[#888888]">Verification Accuracy</div>
          <div className="font-display text-3xl font-bold text-[#FFD600] mt-1">{data.verification_accuracy}%</div>
        </Panel>
        <Panel accent="pass">
          <div className="font-mono text-[10px] uppercase text-[#888888]">False-Confidence Catch Rate</div>
          <div className="font-display text-3xl font-bold text-[#22C55E] mt-1">{data.false_confidence_catch_rate}%</div>
        </Panel>
        <Panel accent="orange">
          <div className="font-mono text-[10px] uppercase text-[#888888]">Bisect Accuracy</div>
          <div className="font-display text-3xl font-bold text-[#FF6B35] mt-1">{data.bisect_accuracy}%</div>
        </Panel>
      </div>

      <Panel>
        <h2 className="font-display text-sm font-bold uppercase tracking-wider mb-3">
          Recorded Benchmark Sessions ({data.cases.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse font-mono text-xs">
            <thead>
              <tr className="border-b-2 border-[#2D2D2D] text-[#888888]">
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Scenario</th>
                <th className="py-2 pr-3">Expected</th>
                <th className="py-2 pr-3">Predicted</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              {data.cases.map((c) => (
                <tr key={c.id} className="border-b border-[#1E1E1E]">
                  <td className="py-2 pr-3 text-[#FFD600]">{c.id}</td>
                  <td className="py-2 pr-3 uppercase">{c.agent_type}</td>
                  <td className="py-2 pr-3 text-[#F5F5F0]">{c.label}</td>
                  <td className="py-2 pr-3"><Badge variant={c.expected === 'VERIFIED' ? 'pass' : c.expected === 'NOT_VERIFIED' ? 'inconclusive' : 'fail'}>{c.expected}</Badge></td>
                  <td className="py-2 pr-3"><Badge variant={c.predicted === 'VERIFIED' ? 'pass' : c.predicted === 'NOT_VERIFIED' ? 'inconclusive' : 'fail'}>{c.predicted}</Badge></td>
                  <td className="py-2 text-[#888888]">{c.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel>
        <h2 className="font-display text-sm font-bold uppercase tracking-wider mb-2">
          Wrong or Unsure Cases ({data.wrong_or_unsure_cases.length})
        </h2>
        <div className="space-y-2">
          {data.wrong_or_unsure_cases.map((w) => (
            <div key={w.id} className="p-2.5 border border-[#2D2D2D] bg-[#111111] font-mono text-xs flex flex-wrap items-center justify-between gap-2">
              <span><strong className="text-[#FFD600]">{w.id}</strong> — {w.label}</span>
              <span className="text-[#888888]">{w.notes}</span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
};
