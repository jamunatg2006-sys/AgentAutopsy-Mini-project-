import { ShadowRepo } from './shadow';
import { CheckResult, runCheckInTempSnapshot } from './checks';

export interface BisectOutcome {
  found: boolean;
  breakingIndex: number; // index into snaps array, or -1 if never passed / never failed
  breakingSha?: string;
  previousSha?: string;
  diffText?: string;
  errorOutput?: string;
  reason: string;
}

/** Brute-force scan across snapshots: finds the first PASS -> FAIL transition. */
export async function bisectBrute(
  snaps: string[],
  passes: (sha: string) => Promise<CheckResult>
): Promise<{ breakingIndex: number; results: CheckResult[] }> {
  const results: CheckResult[] = [];
  for (const sha of snaps) {
    results.push(await passes(sha));
  }
  for (let i = 1; i < results.length; i++) {
    if (results[i - 1].passed && !results[i].passed) {
      return { breakingIndex: i, results };
    }
  }
  return { breakingIndex: -1, results };
}

/** O(log n) binary search across snapshots assuming early pass -> late fail. */
export async function bisectBinary(
  snaps: string[],
  passes: (sha: string) => Promise<CheckResult>
): Promise<number> {
  if (snaps.length < 2) {
    return -1;
  }
  let lo = 0;
  let hi = snaps.length - 1;
  const loRes = await passes(snaps[lo]);
  const hiRes = await passes(snaps[hi]);
  if (!loRes.passed || hiRes.passed) {
    return -1;
  }
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    const midRes = await passes(snaps[mid]);
    if (midRes.passed) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return hi;
}

/**
 * Finds the exact breaking snapshot for a failing check command and returns
 * the unified diff against the preceding snapshot.
 */
export async function findBreakingStep(
  shadow: ShadowRepo,
  snaps: string[],
  cmd: string,
  checkOptions: { timeoutMs?: number; envAllowlist?: string[] } = {}
): Promise<BisectOutcome> {
  if (snaps.length === 0) {
    return { found: false, breakingIndex: -1, reason: 'No snapshots recorded yet.' };
  }

  let lastResult: CheckResult | undefined;
  const runner = async (sha: string) => {
    lastResult = await runCheckInTempSnapshot(shadow, sha, cmd, checkOptions);
    return lastResult;
  };

  let breakingIndex = -1;
  if (snaps.length <= 12) {
    const brute = await bisectBrute(snaps, runner);
    breakingIndex = brute.breakingIndex;
    if (breakingIndex !== -1) {
      lastResult = brute.results[breakingIndex];
    }
  } else {
    breakingIndex = await bisectBinary(snaps, runner);
  }

  if (breakingIndex <= 0) {
    return {
      found: false,
      breakingIndex: -1,
      errorOutput: lastResult?.output,
      reason: 'Never passed: no breaking step',
    };
  }

  const breakingSha = snaps[breakingIndex];
  const previousSha = snaps[breakingIndex - 1];
  const diffText = await shadow.diff(previousSha, breakingSha);

  return {
    found: true,
    breakingIndex,
    breakingSha,
    previousSha,
    diffText,
    errorOutput: lastResult?.output,
    reason: `Broke at snapshot #${breakingIndex + 1} (${breakingSha.slice(0, 7)})`,
  };
}
