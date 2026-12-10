import React, { useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { AgentRun } from '../types/run';
import { Badge, Button, Panel, SectionLabel, EmptyState, Skeleton } from '../components/ui';
import { fetchForensicReport, ForensicReportPayload } from '../services/replayService';

interface ForensicReportPageProps {
  run: AgentRun | null;
  onError?: (msg: string) => void;
}

export const ForensicReportPage: React.FC<ForensicReportPageProps> = ({ run, onError }) => {
  const [report, setReport] = useState<ForensicReportPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReport = () => {
    if (!run) return;
    setLoading(true);
    setError(null);
    fetchForensicReport(run.run_id)
      .then(setReport)
      .catch((err) => {
        const msg = err instanceof Error ? err.message : 'Failed to load report';
        setError(msg);
        onError?.(msg);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReport();
  }, [run?.run_id]);

  const handleDownloadMarkdown = () => {
    if (!report) return;
    const blob = new Blob([report.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `autopsy_${report.run_id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!run) {
    return (
      <div className="p-6">
        <EmptyState
          title="No Run Selected"
          description="Select a run to generate its forensic dossier report."
        />
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#0A0A0A]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-[#2D2D2D] pb-4 print:hidden">
        <div>
          <SectionLabel index="08" label="FORENSIC CASE DOSSIER" className="mb-1" />
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase">
              Autopsy Report
            </h1>
            <Badge variant="yellow">
              CASE #{(run.scenario_id || run.run_id.slice(-6)).toUpperCase()}
            </Badge>
            <Badge variant="inconclusive">
              AGENT: {run.agent_name || 'Unnamed agent'}
            </Badge>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => window.print()} disabled={!report}>
            <Printer className="w-3.5 h-3.5" /> Print / PDF
          </Button>
          <Button size="sm" onClick={handleDownloadMarkdown} disabled={!report}>
            <Download className="w-3.5 h-3.5" /> Export Markdown
          </Button>
        </div>
      </div>

      {error && (
        <EmptyState
          variant="error"
          title="Report Generation Failed"
          description={error}
          actionLabel="Retry"
          onAction={loadReport}
        />
      )}

      {loading && <Skeleton rows={5} className="h-20 w-full" />}

      {!loading && report && (
        <div className="space-y-4">
          <Panel>
            <div className="flex items-center justify-between mb-3">
              <SectionLabel index="08A" label="OBSERVED EXECUTION FACTS" />
              <Badge variant="observed">OBSERVED</Badge>
            </div>
            <pre className="font-mono text-xs text-[#F5F5F0] overflow-x-auto">
              {JSON.stringify(report.json_report.observed, null, 2)}
            </pre>
          </Panel>

          <Panel>
            <div className="flex items-center justify-between mb-3">
              <SectionLabel index="08B" label="DETERMINISTIC DETECTIONS" />
              <Badge variant="detected">DETECTED</Badge>
            </div>
            <pre className="font-mono text-xs text-[#FF6B35] overflow-x-auto">
              {JSON.stringify(report.json_report.detected, null, 2)}
            </pre>
          </Panel>

          <Panel>
            <div className="flex items-center justify-between mb-3">
              <SectionLabel index="08C" label="ROOT-CAUSE HYPOTHESES" />
              <Badge variant="hypothesis">HYPOTHESIS</Badge>
            </div>
            <pre className="font-mono text-xs text-[#FFD600] overflow-x-auto">
              {JSON.stringify(report.json_report.hypothesis, null, 2)}
            </pre>
          </Panel>

          {report.json_report.replay_supported && (
            <Panel accent="pass">
              <div className="flex items-center justify-between mb-3">
                <SectionLabel index="08D" label="SANDBOX REPLAY VERIFICATION" />
                <Badge variant="replay">REPLAY-SUPPORTED</Badge>
              </div>
              <pre className="font-mono text-xs text-[#22C55E] overflow-x-auto">
                {JSON.stringify(report.json_report.replay_supported, null, 2)}
              </pre>
            </Panel>
          )}

          <Panel>
            <SectionLabel index="08E" label="LIMITATIONS & UNCERTAINTY" className="mb-3" />
            <ul className="space-y-1.5 text-xs font-mono text-[#888888]">
              {report.json_report.limitations.map((lim, i) => (
                <li key={i}>• {lim}</li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
    </div>
  );
};
