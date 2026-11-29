import { AutopsyDiagnosis } from '../types/diagnosis';
import { MOCK_DIAGNOSES } from '../mocks/diagnosis';
import { USE_MOCKS, request } from './api';

export async function runAutopsy(runId: string): Promise<AutopsyDiagnosis> {
  if (USE_MOCKS) {
    const diag = MOCK_DIAGNOSES[runId] || MOCK_DIAGNOSES['run_f01_demo'];
    return Promise.resolve(diag);
  }
  return request<AutopsyDiagnosis>(`/runs/${runId}/autopsy`, { method: 'POST' });
}

export async function fetchDiagnosis(diagnosisOrRunId: string): Promise<AutopsyDiagnosis> {
  if (USE_MOCKS) {
    const diag = MOCK_DIAGNOSES[diagnosisOrRunId] || MOCK_DIAGNOSES['run_f01_demo'];
    return Promise.resolve(diag);
  }
  return request<AutopsyDiagnosis>(`/diagnoses/${diagnosisOrRunId}`);
}

export async function fetchAutopsyDiagnosis(runId: string): Promise<AutopsyDiagnosis | null> {
  return runAutopsy(runId);
}
