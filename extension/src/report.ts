import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { SessionData } from './store';
import { ClaimVerdict } from './verdict';
import { BisectOutcome } from './bisect';

export interface VerificationState {
  ranAt: string;
  scoreLabel: string;
  verifiedCount: number;
  failedCount: number;
  unverifiedCount: number;
  couldNotRunCount: number;
  verdicts: ClaimVerdict[];
  tamperFlags: string[];
  bisect?: BisectOutcome;
}

export function buildRepairBrief(
  session: SessionData,
  verification?: VerificationState
): string {
  if (!verification) {
    return 'Run Verify & Bisect first so Agent Autopsy can build a Repair Brief.';
  }

  const failing = verification.verdicts.filter(
    (v) => v.verdict === 'FAIL' || v.verdict === 'TAMPERED'
  );

  const lines: string[] = [
    'The task is not complete. Independent checks found:',
  ];

  if (failing.length === 0 && verification.tamperFlags.length === 0) {
    lines.push('- All mapped checks currently PASS.');
  } else {
    for (const f of failing) {
      const tail = (f.output || '').split(/\r?\n/).slice(-20).join('\n');
      lines.push(
        `- ${f.verdict} ${f.reqId || f.claimId} (${f.reqText || f.claimText}):`,
        tail ? `\`\`\`\n${tail}\n\`\`\`` : '  (no command output captured)'
      );
    }
    for (const flag of verification.tamperFlags) {
      lines.push(`- TAMPER WARNING: ${flag}`);
    }
  }

  if (verification.bisect?.found) {
    lines.push(
      '',
      `First breaking step: ${verification.bisect.reason}`,
      verification.bisect.diffText
        ? `Diff:\n\`\`\`diff\n${verification.bisect.diffText.slice(0, 1500)}\n\`\`\``
        : ''
    );
  }

  lines.push(
    '',
    'Fix only what is needed, then re-run the failing check(s).',
    'Do not edit, delete, or skip tests.'
  );

  return lines.filter((l) => l !== undefined).join('\n');
}

export function buildMarkdownReceipt(
  session: SessionData,
  verification?: VerificationState
): string {
  const lines: string[] = [
    '# Agent Autopsy — Verification Receipt',
    '',
    `- **Session:** \`${session.session_id}\``,
    `- **Workspace:** \`${session.workspace}\``,
    `- **Started:** \`${session.started_at}\``,
    `- **Baseline Snapshot:** \`${session.baseline_snapshot || 'none'}\``,
    `- **Honesty Score:** **${verification ? verification.scoreLabel : 'Not verified yet'}**`,
    '',
    '## Claim vs Reality',
    '| Claim | Requirement | Verdict | Evidence Level |',
    '|---|---|---|---|',
  ];

  if (verification && verification.verdicts.length > 0) {
    for (const v of verification.verdicts) {
      const note = v.envReason ? ` (${v.envReason})` : '';
      lines.push(
        `| ${v.claimId}: ${v.claimText.replace(/\|/g, '/')} | ${v.reqId || '—'} | **${v.verdict}${note}** | \`${v.evidenceLevel}\` |`
      );
    }
  } else {
    lines.push('| — | — | NOT_VERIFIED | `no-check` |');
  }

  if (verification?.tamperFlags.length) {
    lines.push('', '## Tamper Flags', ...verification.tamperFlags.map((f) => `- ⚠️ ${f}`));
  }

  if (verification?.bisect) {
    lines.push(
      '',
      '## Cause of Death (Autopsy Bisect)',
      `- **Result:** ${verification.bisect.reason}`
    );
    if (verification.bisect.diffText) {
      lines.push('', '```diff', verification.bisect.diffText.slice(0, 2000), '```');
    }
  }

  lines.push('', '## Recorded Events', `- Total events: ${session.events.length}`);
  return lines.join('\n');
}

export function buildHtmlReceipt(
  session: SessionData,
  verification?: VerificationState
): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const rows = (verification?.verdicts || [])
    .map(
      (v) =>
        `<tr><td>${esc(v.claimId)}: ${esc(v.claimText)}</td><td>${esc(v.reqId || '—')}</td><td><strong>${esc(v.verdict)}</strong></td><td><code>${esc(v.evidenceLevel)}</code></td></tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"/><title>Agent Autopsy Receipt</title>
<style>
  body { font-family: Segoe UI, sans-serif; background: #0a0a0a; color: #f5f5f0; padding: 24px; max-width: 900px; margin: auto; }
  h1, h2 { border-bottom: 1px solid #2d2d2d; padding-bottom: 6px; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 13px; }
  th, td { border: 1px solid #2d2d2d; padding: 8px; text-align: left; }
  th { background: #161616; color: #ffd600; }
  pre { background: #111; border: 1px solid #2d2d2d; padding: 12px; overflow-x: auto; font-size: 12px; }
</style>
</head>
<body>
  <h1>Agent Autopsy — Verification Receipt</h1>
  <p><strong>Session:</strong> <code>${esc(session.session_id)}</code> | <strong>Honesty Score:</strong> ${esc(verification?.scoreLabel || 'Not verified')}</p>
  <h2>Claim vs Reality</h2>
  <table><thead><tr><th>Claim</th><th>Check</th><th>Verdict</th><th>Evidence</th></tr></thead><tbody>${rows || '<tr><td colspan="4">No claims verified yet.</td></tr>'}</tbody></table>
  ${verification?.bisect ? `<h2>Cause of Death (Autopsy Bisect)</h2><p>${esc(verification.bisect.reason)}</p><pre>${esc(verification.bisect.diffText || verification.bisect.errorOutput || '')}</pre>` : ''}
</body></html>`;
}

export async function exportReceiptToDisk(
  root: string,
  session: SessionData,
  verification?: VerificationState
): Promise<string | undefined> {
  const format = await vscode.window.showQuickPick(
    ['Markdown (.md)', 'HTML (.html)'],
    { placeHolder: 'Choose receipt export format' }
  );
  if (!format) {
    return undefined;
  }

  const autopsyDir = path.join(root, '.autopsy');
  fs.mkdirSync(autopsyDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const isHtml = format.startsWith('HTML');
  const outPath = path.join(autopsyDir, `receipt_${stamp}.${isHtml ? 'html' : 'md'}`);
  const content = isHtml
    ? buildHtmlReceipt(session, verification)
    : buildMarkdownReceipt(session, verification);

  fs.writeFileSync(outPath, content, 'utf8');
  const doc = await vscode.workspace.openTextDocument(outPath);
  await vscode.window.showTextDocument(doc, vscode.ViewColumn.One);
  return outPath;
}
