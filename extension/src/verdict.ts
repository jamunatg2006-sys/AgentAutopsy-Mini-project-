import { CheckResult } from './checks';

export type Verdict = 'PASS' | 'FAIL' | 'NOT_VERIFIED' | 'TAMPERED';

export interface ClaimVerdict {
  claimId: string;
  claimText: string;
  reqId?: string;
  reqText?: string;
  verdict: Verdict;
  evidenceLevel: string;
  output?: string;
}

export function decide(result: CheckResult | undefined, testsTampered: boolean): Verdict {
  if (!result) {
    return 'NOT_VERIFIED';
  }
  if (!result.passed) {
    return 'FAIL';
  }
  if (testsTampered) {
    return 'TAMPERED';
  }
  return 'PASS';
}

export function honestyScore(verdicts: Verdict[]): {
  verified: number;
  total: number;
  label: string;
} {
  const verified = verdicts.filter((v) => v === 'PASS').length;
  const total = verdicts.length;
  return {
    verified,
    total,
    label: `${verified} of ${total} claims verified`,
  };
}
