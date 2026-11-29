import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Badge } from '../components/ui';
import { BlackBoxTimeline } from '../features/timeline/BlackBoxTimeline';
import { ReplayLabDiff } from '../features/replay/ReplayLabDiff';
import { fetchRuns } from '../services/runService';
import { TraceEvent } from '../types/event';

const SAMPLE_EVENTS: TraceEvent[] = [
  {
    event_id: 'evt_001',
    run_id: 'run_f01',
    sequence: 1,
    parent_event_id: null,
    timestamp: '2026-11-24T12:00:01Z',
    component: 'intake',
    event_type: 'model',
    input: { message: 'Refund SYN-1042' },
    output: { order_id: 'SYN-1042' },
    status: 'success',
    duration_ms: 40,
  },
  {
    event_id: 'evt_004',
    run_id: 'run_f01',
    sequence: 2,
    parent_event_id: 'evt_001',
    timestamp: '2026-11-24T12:00:02Z',
    component: 'validate_eligibility',
    event_type: 'validation',
    input: { delivery_days_ago: 50 },
    output: { eligible: true, source: 'customer_message' },
    status: 'warning',
    duration_ms: 85,
  },
];

describe('Agent Autopsy Frontend', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders all five spec evidence label badges', () => {
    render(
      <div>
        <Badge variant="observed">Observed</Badge>
        <Badge variant="detected">Detected</Badge>
        <Badge variant="hypothesis">Hypothesis</Badge>
        <Badge variant="replay">Replay-supported</Badge>
        <Badge variant="inconclusive">Inconclusive</Badge>
      </div>
    );
    expect(screen.getByText('Observed')).toBeInTheDocument();
    expect(screen.getByText('Detected')).toBeInTheDocument();
    expect(screen.getByText('Hypothesis')).toBeInTheDocument();
    expect(screen.getByText('Replay-supported')).toBeInTheDocument();
    expect(screen.getByText('Inconclusive')).toBeInTheDocument();
  });

  it('unwraps paginated /api/runs response in runService', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          items: [{ run_id: 'run_123', status: 'failed', failure_detected: true }],
          total: 1,
          limit: 50,
          offset: 0,
        }),
      })
    );
    const runs = await fetchRuns();
    expect(runs).toHaveLength(1);
    expect(runs[0].run_id).toBe('run_123');
  });

  it('supports Timeline -> Test Intervention -> Sandbox Replay Lab flow', async () => {
    const onTest = vi.fn();
    render(<BlackBoxTimeline events={SAMPLE_EVENTS} onTestIntervention={onTest} />);

    fireEvent.click(screen.getByText('validate_eligibility'));
    const btn = screen.getByRole('button', { name: /Test Intervention on evt_004/i });
    fireEvent.click(btn);
    expect(onTest).toHaveBeenCalledWith(expect.objectContaining({ event_id: 'evt_004' }));

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          experiment_id: 'exp_test1',
          baseline_run_id: 'run_f01',
          replay_run_id: 'replay_run_f01',
          intervention: { type: 'replace_output', target_event_id: 'evt_004', replacement_payload: { eligible: false } },
          baseline_verdict: 'FAIL',
          replay_verdict: 'PASS',
          hypothesis_supported: true,
          repetitions: 3,
          success_count: 3,
          success_proportion: 1.0,
          changed_events_count: 2,
          sandbox_verified: true,
          created_at: '2026-11-24T12:01:00Z',
        }),
      })
    );

    render(<ReplayLabDiff runId="run_f01" baselineEvents={SAMPLE_EVENTS} />);
    expect(screen.getByText(/SANDBOX - NO LIVE SIDE EFFECTS/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Run Isolated Replay/i }));
    await waitFor(() => {
      expect(screen.getByText('REPLAY-SUPPORTED')).toBeInTheDocument();
      expect(screen.getByText('100%')).toBeInTheDocument();
    });
  });
});
