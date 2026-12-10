import { AgentRun } from '../types/run';
import { TraceEvent } from '../types/event';
import { ScenarioDefinition } from '../types/scenario';
import { MOCK_RUNS } from '../mocks/runs';
import { MOCK_EVENTS } from '../mocks/events';
import { MOCK_SCENARIOS } from '../mocks/scenarios';
import { USE_MOCKS, request } from './api';

export interface PaginatedRunsResponse {
  items: AgentRun[];
  total: number;
  limit: number;
  offset: number;
}

export interface OverviewStats {
  total_runs: number;
  failed_runs: number;
  passed_runs: number;
  failure_rate: number;
  total_diagnoses: number;
  by_category: Record<string, number>;
  by_agent: Record<string, number>;
  by_tool: Record<string, number>;
}

export async function fetchRuns(filters?: {
  status?: string;
  agent?: string;
  scenario?: string;
  limit?: number;
  offset?: number;
}): Promise<AgentRun[]> {
  if (USE_MOCKS) {
    return Promise.resolve(MOCK_RUNS);
  }
  const params = new URLSearchParams();
  if (filters?.status) params.set('status', filters.status);
  if (filters?.agent) params.set('agent', filters.agent);
  if (filters?.scenario) params.set('scenario', filters.scenario);
  if (filters?.limit) params.set('limit', String(filters.limit));
  if (filters?.offset) params.set('offset', String(filters.offset));
  const qs = params.toString() ? `?${params.toString()}` : '';
  const res = await request<PaginatedRunsResponse | AgentRun[]>(`/runs${qs}`);
  return Array.isArray(res) ? res : res.items;
}

export async function fetchRunById(runId: string): Promise<AgentRun | null> {
  if (USE_MOCKS) {
    const run = MOCK_RUNS.find((r) => r.run_id === runId);
    return Promise.resolve(run || null);
  }
  return request<AgentRun>(`/runs/${runId}`);
}

export async function fetchRunTrace(runId: string): Promise<TraceEvent[]> {
  if (USE_MOCKS) {
    const events = MOCK_EVENTS[runId] || MOCK_EVENTS['run_f01_demo'] || [];
    return Promise.resolve(events);
  }
  return request<TraceEvent[]>(`/runs/${runId}/trace`);
}

export async function launchScenarioRun(scenarioId: string): Promise<AgentRun> {
  if (USE_MOCKS) {
    const scenario = MOCK_SCENARIOS.find((s) => s.scenario_id === scenarioId);
    const isFailure = scenario?.expected_verdict === 'FAIL';
    const newRun: AgentRun = {
      run_id: `run_${scenarioId.toLowerCase()}_${Date.now().toString().slice(-4)}`,
      scenario_id: scenarioId,
      agent_name: 'CustomerSupportAgent-v2',
      status: isFailure ? 'failed' : 'completed',
      input_summary: scenario?.description || 'Scenario execution run',
      task_input: { order_id: scenario?.order_id, customer_message: scenario?.customer_message },
      expected_outcome: { expected_verdict: scenario?.expected_verdict },
      actual_outcome: isFailure ? { error: scenario?.expected_failure_symptom } : { status: 'success' },
      failure_detected: isFailure,
      total_events: 6,
      start_time: new Date().toISOString(),
      end_time: new Date().toISOString(),
      tags: { fault_type: scenario?.fault_type },
    };
    return Promise.resolve(newRun);
  }

  return request<AgentRun>('/runs', {
    method: 'POST',
    body: JSON.stringify({ scenario_id: scenarioId }),
  });
}

export async function importTraceRun(payload: {
  agent_name?: string;
  input_summary?: string;
  final_message?: string;
  trace_data: unknown;
}): Promise<{ run: AgentRun; normalization_report: Record<string, any> }> {
  if (USE_MOCKS) {
    throw new Error('Trace import API requires live backend (VITE_USE_MOCKS=false).');
  }
  return request('/runs/import', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function renameRunAgent(runId: string, agentName: string): Promise<AgentRun> {
  if (USE_MOCKS) {
    throw new Error('Rename API requires live backend (VITE_USE_MOCKS=false).');
  }
  return request<AgentRun>(`/runs/${encodeURIComponent(runId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ agent_name: agentName }),
  });
}

export async function fetchScenarios(): Promise<ScenarioDefinition[]> {
  if (USE_MOCKS) {
    return Promise.resolve(MOCK_SCENARIOS);
  }
  return request<ScenarioDefinition[]>('/scenarios');
}

export async function fetchOverviewStats(): Promise<OverviewStats> {
  if (USE_MOCKS) {
    return Promise.resolve({
      total_runs: MOCK_RUNS.length,
      failed_runs: MOCK_RUNS.filter((r) => r.failure_detected).length,
      passed_runs: MOCK_RUNS.filter((r) => !r.failure_detected).length,
      failure_rate: 50,
      total_diagnoses: 1,
      by_category: { policy_trust_boundary: 1 },
      by_agent: { 'CustomerSupportAgent-v2': MOCK_RUNS.length },
      by_tool: { lookup_order: 5, fetch_refund_policy: 5, execute_refund: 3 },
    });
  }
  return request<OverviewStats>('/stats/overview');
}
