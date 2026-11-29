import React from 'react';
import { FlaskConical, Play, Link as LinkIcon } from 'lucide-react';
import { AgentRun } from '../../types/run';
import { AutopsyDiagnosis, DiagnosisCandidate } from '../../types/diagnosis';
import { Badge, Button, Panel, SectionLabel, EmptyState, Skeleton } from '../../components/ui';

interface AutopsyWorkspaceProps {
  run: AgentRun | null;
  diagnosis: AutopsyDiagnosis | null;
  loading?: boolean;
  error?: string | null;
  onRunAutopsy: () => void;
  onSelectEventForEvidence: (eventId: string) => void;
  onTestIntervention: (candidate: DiagnosisCandidate) => void;
}

export const AutopsyWorkspace: React.FC<AutopsyWorkspaceProps> = ({
  run,
  diagnosis,
  loading = false,
  error = null,
  onRunAutopsy,
  onSelectEventForEvidence,
  onTestIntervention,
}) => {
  if (!run) {
    return (
      <div className="p-6">
        <EmptyState
          title="No Active Run Selected"
          description="Select or launch a run from Runs Explorer to run forensic autopsy."
        />
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 space-y-6 bg-[#0A0A0A]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-[#2D2D2D] pb-4">
        <div>
          <SectionLabel index="05" label="AUTOPSY INVESTIGATION" className="mb-1" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase">
            Root Cause Workbench
          </h1>
          <div className="font-mono text-xs text-[#888888] mt-1">
            RUN: <span className="text-[#FFD600]">{run.run_id}</span>
          </div>
        </div>

        <Button onClick={onRunAutopsy} disabled={loading}>
          <Play className="w-3.5 h-3.5" />
          {loading ? 'Analyzing...' : diagnosis ? 'Re-Run Autopsy' : 'Run Autopsy'}
        </Button>
      </div>

      {error && (
        <EmptyState
          variant="error"
          title="Autopsy Pipeline Failed"
          description={error}
          actionLabel="Retry Autopsy"
          onAction={onRunAutopsy}
        />
      )}

      {loading && <Skeleton rows={4} className="h-24 w-full" />}

      {!loading && !diagnosis && !error && (
        <EmptyState
          title="No Diagnosis Computed Yet"
          description="Trigger Engine 2–4 (Outcome Evaluator, NetworkX Graph, Candidate Ranker & LLM Assistant) to analyze this trace."
          actionLabel="Run Autopsy Now"
          onAction={onRunAutopsy}
        />
      )}

      {!loading && diagnosis && (
        <div className="space-y-5">
          {/* Executive Verdict */}
          <Panel accent={diagnosis.verdict === 'FAIL' ? 'orange' : diagnosis.verdict === 'PASS' ? 'pass' : 'none'}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Badge variant={diagnosis.verdict === 'FAIL' ? 'fail' : diagnosis.verdict === 'PASS' ? 'pass' : 'inconclusive'}>
                  VERDICT: {diagnosis.verdict}
                </Badge>
                <Badge variant={diagnosis.confidence === 'inconclusive' ? 'inconclusive' : 'hypothesis'}>
                  CONFIDENCE: {(diagnosis.confidence || 'inconclusive').toUpperCase()}
                </Badge>
              </div>
              {diagnosis.provider && (
                <span className="font-mono text-[10px] uppercase text-[#888888]">
                  PROVIDER: {diagnosis.provider}
                </span>
              )}
            </div>
            <p className="text-sm text-[#F5F5F0] leading-relaxed">{diagnosis.summary}</p>
          </Panel>

          {/* Detected Symptoms */}
          <Panel>
            <div className="flex items-center justify-between mb-3">
              <SectionLabel index="05A" label="DETERMINISTIC SYMPTOMS" />
              <Badge variant="detected">DETECTED</Badge>
            </div>
            {diagnosis.failure_symptoms.length > 0 ? (
              <ul className="space-y-2">
                {diagnosis.failure_symptoms.map((sym, idx) => (
                  <li
                    key={idx}
                    className="font-mono text-xs text-[#FF6B35] border border-[#2D2D2D] bg-[#0D0D0D] px-3 py-2"
                  >
                    {sym}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-mono text-xs text-[#22C55E]">
                No deterministic invariant violations or failure symptoms detected.
              </p>
            )}
          </Panel>

          {/* Ranked Hypotheses */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <SectionLabel index="05B" label="RANKED ROOT-CAUSE CANDIDATES" />
              <Badge variant="hypothesis">HYPOTHESIS</Badge>
            </div>

            {diagnosis.candidates.length === 0 ? (
              <Panel>
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant={diagnosis.verdict === 'PASS' ? 'pass' : 'inconclusive'}>
                    {diagnosis.verdict === 'PASS' ? 'HEALTHY CONTROL' : 'INCONCLUSIVE'}
                  </Badge>
                </div>
                <p className="text-sm text-[#888888]">
                  {diagnosis.verdict === 'PASS'
                    ? 'No failure candidates found. Passing control run.'
                    : 'Trace evidence was insufficient to isolate a candidate step.'}
                </p>
              </Panel>
            ) : (
              diagnosis.candidates.map((cand) => (
                <Panel key={cand.candidate_step_id} accent={cand.rank === 1 ? 'yellow' : 'none'}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="yellow">RANK #{cand.rank}</Badge>
                      <Badge variant="orange">{cand.category}</Badge>
                      <Badge variant={cand.confidence === 'inconclusive' ? 'inconclusive' : 'hypothesis'}>
                        {cand.confidence}
                      </Badge>
                    </div>
                    <Button size="sm" onClick={() => onTestIntervention(cand)}>
                      <FlaskConical className="w-3.5 h-3.5" /> Test Intervention
                    </Button>
                  </div>

                  <p className="text-sm text-[#F5F5F0] mb-4 leading-relaxed">
                    {cand.causal_hypothesis}
                  </p>

                  {cand.unsupported_claims && cand.unsupported_claims.length > 0 && (
                    <div className="mb-3 p-2.5 border border-[#EF4444] bg-[#1A1A1A] font-mono text-xs text-[#EF4444]">
                      FLAGGED UNSUPPORTED CLAIMS: {cand.unsupported_claims.join(' | ')}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1D1D1D]">
                    <span className="font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888]">
                      EVIDENCE LINKS:
                    </span>
                    {cand.evidence_event_ids.map((eid) => (
                      <button
                        key={eid}
                        onClick={() => onSelectEventForEvidence(eid)}
                        className="inline-flex items-center gap-1 px-2 py-1 border border-[#06B6D4] bg-[#0D0D0D] font-mono text-[11px] text-[#06B6D4] hover:bg-[#06B6D4] hover:text-[#0A0A0A] transition-colors"
                      >
                        <LinkIcon className="w-3 h-3" /> {eid}
                      </button>
                    ))}
                  </div>
                </Panel>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
