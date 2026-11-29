export interface DiagnosisCandidate {
  candidate_step_id: string;
  rank: number;
  category: string;
  confidence: 'high' | 'medium' | 'low' | 'inconclusive';
  causal_hypothesis: string;
  evidence_event_ids: string[];
  downstream_impact_step_ids: string[];
  unsupported_claims?: string[];
  recommended_intervention?: {
    type:
      | 'replace_output'
      | 'replace_input'
      | 'replace_tool_result'
      | 'prompt_or_schema_variant'
      | 'prompt_variant'
      | 'skip_step';
    target_event_id: string;
    replacement_payload: Record<string, any>;
  };
}

export interface AutopsyDiagnosis {
  diagnosis_id: string;
  run_id: string;
  verdict: 'PASS' | 'FAIL' | 'INCONCLUSIVE';
  candidate_step_id?: string | null;
  category?: string | null;
  confidence?: 'high' | 'medium' | 'low' | 'inconclusive';
  evidence_event_ids?: string[];
  causal_hypothesis?: string | null;
  downstream_steps?: string[];
  recommended_fix?: Record<string, any>;
  replay_experiment_ids?: string[];
  result_summary?: string;
  failure_symptoms: string[];
  candidates: DiagnosisCandidate[];
  summary: string;
  provider?: string;
  created_at: string;
}
