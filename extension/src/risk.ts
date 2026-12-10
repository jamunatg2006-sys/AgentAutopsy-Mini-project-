import * as fs from 'fs';
import * as path from 'path';
import { SessionData } from './store';

export interface RiskPattern {
  id: string;
  severity: 'HIGH' | 'MEDIUM';
  pattern: string;
  reason: string;
}

export interface RiskFinding {
  eventId: string;
  command: string;
  severity: 'HIGH' | 'MEDIUM';
  patternId: string;
  reason: string;
}

export const DEFAULT_RISK_PATTERNS: RiskPattern[] = [
  { id: 'RM_RF', severity: 'HIGH', pattern: 'rm\\s+-rf', reason: 'Recursive forced file deletion' },
  { id: 'CURL_PIPE_SH', severity: 'HIGH', pattern: '(curl|wget)[^\\n]*\\|\\s*(sh|bash)', reason: 'Piping remote script directly into shell' },
  { id: 'ENV_SECRET', severity: 'HIGH', pattern: '(\\.env|API_KEY|SECRET_KEY|AWS_SECRET)', reason: 'Reads or exposes environment secrets' },
  { id: 'CHMOD_777', severity: 'MEDIUM', pattern: 'chmod\\s+777', reason: 'Overly permissive file permissions (777)' },
  { id: 'GIT_FORCE', severity: 'HIGH', pattern: 'git\\s+push\\s+(--force|-f)', reason: 'Force-pushing git history' },
  { id: 'SUDO', severity: 'MEDIUM', pattern: '\\bsudo\\b', reason: 'Elevated privilege command execution' },
  { id: 'SKIP_VERIFY', severity: 'MEDIUM', pattern: '(--no-verify|--insecure|-k\\b)', reason: 'Bypasses TLS or git hook verification' },
  { id: 'EXTERNAL_URL', severity: 'MEDIUM', pattern: 'https?://(?!localhost|127\\.0\\.0\\.1)', reason: 'Outbound request to external URL' },
];

export function loadRiskPatterns(workspaceRoot: string): RiskPattern[] {
  const filePath = path.join(workspaceRoot, '.autopsy', 'risk-patterns.json');
  try {
    if (!fs.existsSync(filePath)) {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(DEFAULT_RISK_PATTERNS, null, 2), 'utf8');
      return DEFAULT_RISK_PATTERNS;
    }
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Fall back to defaults if file is unreadable
  }
  return DEFAULT_RISK_PATTERNS;
}

export function scanSessionRisks(workspaceRoot: string, session: SessionData): RiskFinding[] {
  const patterns = loadRiskPatterns(workspaceRoot);
  const findings: RiskFinding[] = [];

  for (const evt of session.events) {
    const text = [evt.command || '', evt.target || '', evt.message || '', evt.output || ''].join(' ').trim();
    if (!text) continue;
    for (const p of patterns) {
      try {
        const re = new RegExp(p.pattern, 'i');
        if (re.test(text)) {
          findings.push({
            eventId: evt.event_id,
            command: evt.command || evt.target || text.slice(0, 120),
            severity: p.severity,
            patternId: p.id,
            reason: p.reason,
          });
        }
      } catch {
        // Ignore invalid user regex
      }
    }
  }
  return findings;
}
