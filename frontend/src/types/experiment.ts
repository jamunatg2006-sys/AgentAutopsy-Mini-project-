import { TraceEvent } from './event';

export interface EventDiffItem {
  event_id: string;
  component: string;
  change_type: 'changed' | 'added' | 'removed';
  baseline_status?: string | null;
  replay_status?: string | null;
  baseline_output?: Record<string, any> | null;
  replay_output?: Record<string, any> | null;
}

export interface InterventionSpec {
  type:
    | 'replace_output'
    | 'replace_input'
    | 'replace_tool_result'
    | 'prompt_or_schema_variant'
    | 'prompt_variant'
    | 'skip_step';
  target_event_id: string;
  replacement_payload: Record<string, any>;
}

export interface ReplayExperiment {
  experiment_id: string;
  diagnosis_id?: string | null;
  baseline_run_id: string;
  replay_run_id: string;
  intervention: InterventionSpec;
  status?: 'queued' | 'running' | 'done' | 'failed';
  baseline_verdict: string;
  replay_verdict: string;
  hypothesis_supported: boolean;
  repetitions?: number;
  success_count?: number;
  success_proportion?: number;
  changed_events_count: number;
  event_diff?: EventDiffItem[];
  duration_ms?: number;
  sandbox_verified?: boolean;
  baseline_events?: TraceEvent[];
  replay_events?: TraceEvent[];
  created_at: string;
}
