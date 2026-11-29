import { ReplayExperiment, InterventionSpec } from '../types/experiment';
import { RegressionEvaluationReport, ProposedFix } from '../types/evaluation';
import { MOCK_REGRESSION_REPORT } from '../mocks/regression';
import { USE_MOCKS, request } from './api';

export interface ForensicReportPayload {
  run_id: string;
  json_report: {
    run_id: string;
    observed: Record<string, any>;
    detected: { verdict: string; failure_symptoms: string[] };
    hypothesis: Array<Record<string, any>>;
    replay_supported: Record<string, any> | null;
    metrics: Record<string, any> | null;
    limitations: string[];
  };
  markdown: string;
}

export async function executeReplayExperiment(
  runId: string,
  intervention: InterventionSpec,
  diagnosisId?: string,
  repetitions: number = 3
): Promise<ReplayExperiment> {
  if (USE_MOCKS) {
    return Promise.resolve({
      experiment_id: `exp_${Math.random().toString(36).slice(2, 9)}`,
      diagnosis_id: diagnosisId || null,
      baseline_run_id: runId,
      replay_run_id: `replay_${runId}_${Date.now().toString().slice(-4)}`,
      intervention,
      status: 'done',
      baseline_verdict: 'FAIL',
      replay_verdict: 'PASS',
      hypothesis_supported: true,
      repetitions,
      success_count: repetitions,
      success_proportion: 1.0,
      changed_events_count: 2,
      sandbox_verified: true,
      created_at: new Date().toISOString(),
    });
  }

  return request<ReplayExperiment>('/experiments', {
    method: 'POST',
    body: JSON.stringify({
      run_id: runId,
      diagnosis_id: diagnosisId,
      intervention,
      repetitions,
    }),
  });
}

export async function fetchExperiment(experimentId: string): Promise<ReplayExperiment> {
  return request<ReplayExperiment>(`/experiments/${experimentId}`);
}

export async function createAndEvaluateFix(fix: {
  name: string;
  description: string;
  category: string;
  patch_details?: Record<string, any>;
}): Promise<RegressionEvaluationReport> {
  if (USE_MOCKS) {
    return Promise.resolve(MOCK_REGRESSION_REPORT);
  }
  const saved = await request<ProposedFix>('/fixes', {
    method: 'POST',
    body: JSON.stringify(fix),
  });
  return request<RegressionEvaluationReport>(`/fixes/${saved.fix_id}/evaluate`, {
    method: 'POST',
  });
}

export async function fetchLatestRegression(): Promise<RegressionEvaluationReport> {
  if (USE_MOCKS) {
    return Promise.resolve(MOCK_REGRESSION_REPORT);
  }
  return request<RegressionEvaluationReport>('/fixes/regression');
}

export async function fetchForensicReport(runId: string): Promise<ForensicReportPayload> {
  if (USE_MOCKS) {
    return Promise.resolve({
      run_id: runId,
      json_report: {
        run_id: runId,
        observed: { run_id: runId },
        detected: { verdict: 'FAIL', failure_symptoms: ['Mock failure symptom'] },
        hypothesis: [],
        replay_supported: null,
        metrics: null,
        limitations: ['Mock mode active'],
      },
      markdown: `# Agent Autopsy Report (${runId})\n\nMock mode active.`,
    });
  }
  return request<ForensicReportPayload>(`/reports/${runId}`);
}
