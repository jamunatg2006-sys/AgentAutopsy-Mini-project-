import { RequirementSpec } from './checks';

export interface Claim {
  id: string;
  text: string;
  kind: 'implemented' | 'works' | 'tests_pass' | 'other';
  mappedReqId?: string;
}

/**
 * Extracts atomic claims from an agent's final message.
 * Uses deterministic clause splitting offline (or Gemini if configured) —
 * the extractor NEVER decides PASS or FAIL.
 */
export function extractClaimsDeterministic(finalMessage: string): Claim[] {
  const cleaned = finalMessage.trim();
  if (!cleaned) {
    return [];
  }

  const rawParts = cleaned
    .split(/(?<=[.!?])\s+|\s+\band\b\s+|;\s+/i)
    .map((s) => s.trim().replace(/[.!?]+$/, ''))
    .filter((s) => s.length >= 4);

  return rawParts.map((text, idx) => {
    const lower = text.toLowerCase();
    let kind: Claim['kind'] = 'other';
    if (/\b(test|tests|spec|check|checks)\b/.test(lower) && /\b(pass|passed|passing|green|ok)\b/.test(lower)) {
      kind = 'tests_pass';
    } else if (/\b(work|works|working|return|returns|verified|ready)\b/.test(lower)) {
      kind = 'works';
    } else if (/\b(implement|implemented|added|created|built|fixed)\b/.test(lower)) {
      kind = 'implemented';
    }
    return {
      id: `C${idx + 1}`,
      text,
      kind,
    };
  });
}

/**
 * Maps each extracted claim to a requirement in `.autopsy/checks.json` using keywords.
 * Claims with no matching requirement stay unmapped (becoming NOT_VERIFIED).
 */
export function mapClaimsToRequirements(
  claims: Claim[],
  requirements: RequirementSpec[]
): Claim[] {
  return claims.map((claim) => {
    const lower = claim.text.toLowerCase();
    const match = requirements.find((req) =>
      req.keywords.some((kw) => lower.includes(kw.toLowerCase()))
    );
    return {
      ...claim,
      mappedReqId: match?.id,
    };
  });
}
