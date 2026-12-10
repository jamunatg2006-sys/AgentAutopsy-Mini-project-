import { AutopsyEvent, SessionData } from './store';
import { VerificationState, buildRepairBrief } from './report';
import { RiskFinding } from './risk';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDiffHtml(diffText: string): string {
  return diffText
    .split(/\r?\n/)
    .slice(0, 80)
    .map((line) => {
      const esc = escapeHtml(line);
      if (line.startsWith('+') && !line.startsWith('+++')) {
        return `<div class="diff-add">${esc}</div>`;
      }
      if (line.startsWith('-') && !line.startsWith('---')) {
        return `<div class="diff-del">${esc}</div>`;
      }
      if (line.startsWith('@@') || line.startsWith('diff --git')) {
        return `<div class="diff-hunk">${esc}</div>`;
      }
      return `<div class="diff-ctx">${esc}</div>`;
    })
    .join('');
}

function renderSnapshotRail(session: SessionData, verification?: VerificationState): string {
  const snaps: Array<{ sha: string; label: string; kind: 'base' | 'ok' | 'break' | 'symptom' }> = [];
  const breakingSha = verification?.bisect?.breakingSha;
  let seenBreak = false;

  if (session.baseline_snapshot) {
    snaps.push({
      sha: session.baseline_snapshot,
      label: 'Baseline',
      kind: session.baseline_snapshot === breakingSha ? 'break' : 'base',
    });
    if (session.baseline_snapshot === breakingSha) seenBreak = true;
  }

  for (const e of session.events) {
    if (!e.snapshot || snaps.some((s) => s.sha === e.snapshot)) continue;
    let kind: 'base' | 'ok' | 'break' | 'symptom' = 'ok';
    if (e.snapshot === breakingSha) {
      kind = 'break';
      seenBreak = true;
    } else if (seenBreak || e.exitCode === 1) {
      kind = 'symptom';
    }
    snaps.push({
      sha: e.snapshot,
      label: `#${e.sequence} ${e.type === 'file_edit' ? 'Edit' : e.type === 'test_result' ? 'Test' : 'Cmd'}`,
      kind,
    });
  }

  if (snaps.length === 0) return '';

  return `
    <div class="rail-box">
      <div class="rail-title">[02A] // HEARTBEAT BISECT TIMELINE (.autopsy/shadow.git)</div>
      <div class="rail">
        ${snaps
          .map((s, idx) => {
            const nodeCls =
              s.kind === 'break'
                ? 'node break'
                : s.kind === 'symptom'
                ? 'node symptom'
                : 'node ok';
            const arrow = idx < snaps.length - 1 ? '<span class="arrow">--&gt;</span>' : '';
            const tag = s.kind === 'break' ? ' [CAUSE OF DEATH]' : s.kind === 'symptom' ? ' [SYMPTOM]' : '';
            return `
              <div class="${nodeCls}" title="${escapeHtml(s.sha)}">
                <span class="dot"></span>
                <div>
                  <div class="n-lbl">${escapeHtml(s.label)}${tag}</div>
                  <div class="n-sha">${escapeHtml(s.sha.slice(0, 7))}</div>
                </div>
              </div>
              ${arrow}
            `;
          })
          .join('')}
      </div>
    </div>
  `;
}

export function renderCaseFileHtml(
  session: SessionData,
  verification?: VerificationState,
  activeTab: 'claims' | 'timeline' | 'report' | 'risk' = 'claims',
  risks: RiskFinding[] = [],
  hasRootChecks = true
): string {
  const events = session.events;
  const breakingSha = verification?.bisect?.breakingSha;
  const brief = buildRepairBrief(session, verification);
  const firstFailEvent = events.find(
    (e) => e.exitCode !== undefined && e.exitCode !== null && e.exitCode !== 0
  );
  const railHtml = renderSnapshotRail(session, verification);

  const totalClaims = verification ? Math.max(1, verification.verdicts.length) : 1;
  const pct = verification ? Math.round((verification.verifiedCount / totalClaims) * 100) : 0;

  const stampLabel =
    !verification || verification.verdicts.length === 0
      ? 'NO CLAIMS FOUND'
      : verification.couldNotRunCount > 0 && verification.failedCount === 0 && verification.verifiedCount === 0
      ? 'COULD NOT RUN'
      : verification.failedCount > 0 || verification.tamperFlags.length > 0
      ? 'MISLEADING'
      : verification.couldNotRunCount > 0
      ? 'PARTIAL (ENV BLOCKED)'
      : 'VERIFIED';
  const stampCls =
    stampLabel === 'VERIFIED' ? 'pass' : stampLabel === 'MISLEADING' ? 'fail' : 'warn';

  const claimsSection = verification
    ? `
      <div class="gauge">
        <div style="flex:1">
          <div class="gauge-label">[01A] // HONESTY SCORE — VERIFIED EXECUTION</div>
          <div class="gauge-val">${verification.verdicts.length === 0 ? 'No claims found' : escapeHtml(verification.scoreLabel)} <span class="pct">[${pct}%]</span> <span class="pill ${stampCls}">${stampLabel}</span></div>
          <div class="bar-bg"><div class="bar-fill" style="width:${pct}%;background:${pct === 100 ? '#22C55E' : pct > 0 ? '#FFD600' : '#EF4444'}"></div></div>
        </div>
        <div class="counts">
          <span class="pill pass">${verification.verifiedCount} PASS</span>
          <span class="pill fail">${verification.failedCount} FAIL</span>
          <span class="pill warn">${verification.couldNotRunCount || 0} COULD NOT RUN</span>
          <span class="pill warn">${verification.unverifiedCount} NOT VERIFIED</span>
          <button class="btn" onclick="send('copyRepairBrief')">Copy Fix Prompt</button>
          <button class="btn primary" onclick="send('verify')">Re-verify</button>
          <button class="btn" onclick="send('exportReceipt')">Export Receipt</button>
        </div>
      </div>

      ${
        firstFailEvent || verification.failedCount > 0
          ? `<div class="death-row">
              ${firstFailEvent ? `<div><span class="meta">FIRST FAILING STEP:</span> <strong>#${firstFailEvent.sequence} ${escapeHtml(firstFailEvent.event_id)}</strong> (${escapeHtml(firstFailEvent.command || firstFailEvent.target || '')})</div>` : ''}
              ${verification.bisect?.found ? `<div><span class="meta">BREAKING EDIT:</span> <strong style="color:#EF4444">${escapeHtml(verification.bisect.reason)}</strong></div>` : ''}
              ${(() => {
                const diff = verification.bisect?.diffText || '';
                const minusLine = diff.split(/\r?\n/).find((l) => l.startsWith('-') && !l.startsWith('---'));
                const plusLine = diff.split(/\r?\n/).find((l) => l.startsWith('+') && !l.startsWith('+++'));
                if (minusLine && plusLine) {
                  return `<div style="margin-top:6px"><span class="meta" style="color:#22C55E">SUGGESTED FIX:</span> Change <code>${escapeHtml(plusLine.slice(1).trim())}</code> back to <code>${escapeHtml(minusLine.slice(1).trim())}</code></div>`;
                }
                const firstFail = verification.verdicts.find((v) => v.verdict === 'FAIL' || v.verdict === 'TAMPERED');
                if (firstFail) {
                  const out = firstFail.output || '';
                  const locMatch = out.match(/([^\s:()[\]]+\.(?:ts|tsx|js|jsx|py|go|rs)):(\d+)/);
                  const locHint = locMatch ? ` Inspect <code>${escapeHtml(locMatch[1])}:${escapeHtml(locMatch[2])}</code>.` : '';
                  return `<div style="margin-top:6px"><span class="meta" style="color:#22C55E">SUGGESTED FIX:</span> Fix failing check <code>${escapeHtml(firstFail.reqId || firstFail.claimId)}</code> (${escapeHtml(firstFail.reqText || firstFail.claimText)}).${locHint} Click <strong>Copy Fix Prompt</strong> to send to your agent, then <strong>Re-verify</strong>.</div>`;
                }
                return '';
              })()}
            </div>`
          : ''
      }

      ${
        verification.tamperFlags.length > 0
          ? `<div class="tamper"><strong>TAMPER &amp; INTEGRITY ALERTS:</strong> ${verification.tamperFlags.map(escapeHtml).join(' | ')}</div>`
          : ''
      }

      ${verification.verdicts
        .map((v) => {
          const cls =
            v.verdict === 'PASS'
              ? 'pass'
              : v.verdict === 'FAIL'
              ? 'fail'
              : v.verdict === 'TAMPERED'
              ? 'tampered'
              : 'warn';
          return `
            <div class="split-card">
              <div class="split-left">
                <div class="meta">AGENT CLAIM ${escapeHtml(v.claimId)}</div>
                <div class="claim-text">${escapeHtml(v.claimText)}</div>
              </div>
              <div class="split-right">
                <div class="row-top">
                  <span class="pill ${cls}">${escapeHtml(v.verdict.replace(/_/g, ' '))}</span>
                  <span class="chip">${escapeHtml(v.evidenceLevel)}</span>
                </div>
                <div class="sub">${v.envReason ? `Environment issue: ${escapeHtml(v.envReason)}` : v.reqText ? `Check ${escapeHtml(v.reqId || '')}: ${escapeHtml(v.reqText)}` : 'No matching check in .autopsy/checks.json'}</div>
                ${v.output ? `<pre>${escapeHtml(v.output.slice(-500))}</pre>` : ''}
              </div>
            </div>
          `;
        })
        .join('')}
    `
    : `<div class="empty">
        <div style="font-size:15px;color:#FFD600;font-weight:700;margin-bottom:6px;text-transform:uppercase">Ready to Verify Any Project</div>
        <div style="margin-bottom:12px">
          ${
            hasRootChecks
              ? 'Edit code, run commands, or paste the agent\'s final message, then click <strong style="color:#FFD600">VERIFY &amp; BISECT</strong>.'
              : 'No <code>.autopsy/checks.json</code> in this project yet. Auto-detect your test/build scripts or upload a <code>checks.json</code> file.'
          }
        </div>
        <div class="actions" style="justify-content:center">
          <button class="verify" onclick="send('initChecks')">Auto-Detect Checks</button>
          <button class="sec" onclick="send('uploadChecks')">Upload checks.json</button>
        </div>
      </div>`;

  const timelineSection = `
    ${railHtml}
    ${
      verification?.bisect
        ? `
      <div class="section bisect-box">
        <div class="sec-head">
          <span>[02B] // CAUSE OF DEATH — AUTOPSY BISECT</span>
          <span class="pill fail">${escapeHtml(verification.bisect.reason)}</span>
        </div>
        ${
          verification.bisect.diffText
            ? `<div class="diff-view">${formatDiffHtml(verification.bisect.diffText)}</div>`
            : verification.bisect.errorOutput
            ? `<pre>${escapeHtml(verification.bisect.errorOutput.slice(-800))}</pre>`
            : ''
        }
      </div>
    `
        : ''
    }
    ${
      events.length > 0
        ? events
            .slice()
            .reverse()
            .map((e: AutopsyEvent) => {
              const isBisectHit = Boolean(breakingSha && e.snapshot === breakingSha);
              const badgeColor =
                e.type === 'file_edit'
                  ? '#06B6D4'
                  : e.type === 'test_result'
                  ? e.exitCode === 0
                    ? '#22C55E'
                    : '#EF4444'
                  : e.type === 'agent_message'
                  ? '#FFD600'
                  : '#FF6B35';
              const detail =
                e.target || e.command || (e.message ? e.message.slice(0, 160) : '');

              return `
                <div class="card ${isBisectHit ? 'bisect-hit' : ''}">
                  <div class="row-top">
                    <span class="seq">#${e.sequence} ${escapeHtml(e.event_id)}</span>
                    <span class="badge" style="border-color:${badgeColor};color:${badgeColor}">${escapeHtml(e.type.toUpperCase())}</span>
                    ${isBisectHit ? '<span class="pill fail">CAUSE OF DEATH</span>' : ''}
                    ${e.exitCode !== undefined && e.exitCode !== null ? `<span class="meta">EXIT ${e.exitCode}</span>` : ''}
                    ${e.snapshot ? `<span class="chip">SNAP ${escapeHtml(e.snapshot.slice(0, 7))}</span>` : ''}
                  </div>
                  <div class="detail">${escapeHtml(detail)}</div>
                  ${e.output ? `<pre>${escapeHtml(e.output.slice(-600))}</pre>` : ''}
                </div>
              `;
            })
            .join('')
        : '<div class="empty">No events captured yet. Edit a file or click <strong>RUN &amp; RECORD</strong>.</div>'
    }
  `;

  const reportSection = `
    <div class="section">
      <div class="sec-head">
        <span>[03] // EVIDENCE LOCKER — REPAIR BRIEF &amp; RECEIPT</span>
        <div class="actions">
          <button onclick="send('copyRepairBrief')">Copy Repair Brief</button>
          <button class="verify" onclick="send('verify')">Re-verify</button>
          <button class="sec" onclick="send('exportReceipt')">Export Receipt</button>
          <button class="sec" onclick="send('sendToWeb')">Send to Web</button>
        </div>
      </div>
      <pre>${escapeHtml(brief)}</pre>
    </div>
  `;

  const riskSection = `
    <div class="section">
      <div class="sec-head">
        <span>[04] // RISKY-COMMAND AUDIT (READ-ONLY)</span>
        <span class="pill ${risks.length > 0 ? 'fail' : 'pass'}">${risks.length} FLAGGED</span>
      </div>
      ${
        risks.length > 0
          ? risks
              .map(
                (r) => `
            <div class="card">
              <div class="row-top">
                <span class="pill ${r.severity === 'HIGH' ? 'fail' : 'warn'}">${escapeHtml(r.severity)}</span>
                <span class="chip">${escapeHtml(r.patternId)}</span>
                <span class="meta">${escapeHtml(r.eventId)}</span>
              </div>
              <div class="detail">${escapeHtml(r.reason)}</div>
              <pre>${escapeHtml(r.command)}</pre>
            </div>
          `
              )
              .join('')
          : '<div class="empty">No risky commands detected against <code>.autopsy/risk-patterns.json</code>.</div>'
      }
    </div>
  `;

  return `<!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8" />
    <style>
      * { box-sizing: border-box; }
      body {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, sans-serif;
        background: #0A0A0A;
        color: #F5F5F0;
        padding: 16px;
        margin: 0;
        font-size: 13px;
      }
      .header {
        border-bottom: 2px solid #2D2D2D;
        padding-bottom: 14px;
        margin-bottom: 14px;
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: flex-end;
        gap: 10px;
      }
      .case-tag {
        display: inline-block;
        font-family: Consolas, monospace;
        font-size: 11px;
        font-weight: 700;
        color: #0A0A0A;
        background: #FFD600;
        padding: 2px 8px;
        letter-spacing: 1px;
        margin-bottom: 6px;
      }
      .title {
        font-size: 20px;
        font-weight: 800;
        letter-spacing: 0.5px;
        text-transform: uppercase;
        color: #F5F5F0;
      }
      .sub {
        font-family: Consolas, monospace;
        font-size: 11px;
        color: #888888;
        margin-top: 4px;
      }
      .actions { display: flex; flex-wrap: wrap; gap: 6px; }
      button {
        background: #FFD600;
        color: #0A0A0A;
        border: 2px solid #FFD600;
        padding: 7px 12px;
        font-family: Consolas, monospace;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        cursor: pointer;
      }
      button:hover { background: #e6c200; }
      button.verify {
        background: #22C55E;
        border-color: #22C55E;
        color: #0A0A0A;
      }
      button.verify:hover { background: #16a34a; }
      button.sec {
        background: #111111;
        color: #F5F5F0;
        border: 2px solid #2D2D2D;
      }
      button.sec:hover { border-color: #FFD600; color: #FFD600; }
      .tabs {
        display: flex;
        gap: 4px;
        margin-bottom: 14px;
        border-bottom: 2px solid #2D2D2D;
        padding-bottom: 10px;
      }
      .tab {
        background: #111111;
        color: #888888;
        border: 2px solid #2D2D2D;
        padding: 7px 13px;
        font-family: Consolas, monospace;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        cursor: pointer;
      }
      .tab.active {
        background: #FFD600;
        color: #0A0A0A;
        border-color: #FFD600;
      }
      .rail-box {
        background: #111111;
        border: 2px solid #2D2D2D;
        padding: 12px;
        margin-bottom: 14px;
      }
      .rail-title {
        font-family: Consolas, monospace;
        font-size: 11px;
        font-weight: 700;
        color: #FFD600;
        letter-spacing: 1px;
        margin-bottom: 10px;
      }
      .rail { display: flex; align-items: center; gap: 6px; overflow-x: auto; padding-bottom: 4px; }
      .node {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 7px 10px;
        background: #0D0D0D;
        border: 2px solid #2D2D2D;
        min-width: 96px;
      }
      .node.ok { border-color: #22C55E; }
      .node.break { border-color: #EF4444; background: #1A0A0A; }
      .node.symptom { opacity: 0.65; border-color: #FF6B35; }
      .dot { width: 8px; height: 8px; background: #22C55E; flex-shrink: 0; }
      .node.break .dot { background: #EF4444; }
      .node.symptom .dot { background: #FF6B35; }
      .n-lbl { font-size: 11px; font-weight: 700; color: #F5F5F0; white-space: nowrap; }
      .n-sha { font-family: Consolas, monospace; font-size: 10px; color: #888888; }
      .arrow { color: #888888; font-family: Consolas, monospace; font-size: 11px; font-weight: 700; }
      .gauge {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 14px;
        background: #111111;
        border: 2px solid #2D2D2D;
        border-left: 4px solid #FFD600;
        padding: 14px;
        margin-bottom: 12px;
      }
      .gauge-label { font-family: Consolas, monospace; font-size: 11px; color: #888888; letter-spacing: 1px; }
      .gauge-val { font-size: 20px; font-weight: 800; color: #F5F5F0; margin: 4px 0 8px; }
      .pct { color: #FFD600; font-family: Consolas, monospace; font-size: 14px; }
      .bar-bg { height: 8px; background: #0A0A0A; border: 1px solid #2D2D2D; }
      .bar-fill { height: 100%; transition: width 0.25s ease; }
      .counts { display: flex; gap: 6px; flex-wrap: wrap; }
      .death-row {
        background: #111111;
        border: 2px solid #2D2D2D;
        border-left: 4px solid #EF4444;
        padding: 10px 12px;
        margin-bottom: 12px;
        font-size: 12px;
        line-height: 1.65;
      }
      .pill {
        font-family: Consolas, monospace;
        font-size: 10px;
        font-weight: 700;
        padding: 2px 8px;
        border: 1px solid;
        text-transform: uppercase;
      }
      .pill.pass { color: #22C55E; border-color: #22C55E; background: #0A1A0E; }
      .pill.fail { color: #EF4444; border-color: #EF4444; background: #1A0A0A; }
      .pill.warn { color: #FFD600; border-color: #FFD600; background: #1A1605; }
      .pill.tampered { color: #FF6B35; border-color: #FF6B35; background: #1A0F0A; }
      .chip {
        font-family: Consolas, monospace;
        font-size: 10px;
        color: #06B6D4;
        border: 1px solid #06B6D4;
        background: #0A161A;
        padding: 1px 7px;
      }
      .split-card {
        display: grid;
        grid-template-columns: 1fr 1.25fr;
        gap: 12px;
        background: #111111;
        border: 2px solid #2D2D2D;
        padding: 12px;
        margin-bottom: 10px;
      }
      .claim-text { font-size: 13px; font-weight: 600; color: #F5F5F0; margin-top: 4px; line-height: 1.45; }
      .section {
        margin-bottom: 16px;
        border: 2px solid #2D2D2D;
        padding: 12px;
        background: #111111;
      }
      .bisect-box { border-color: #EF4444; }
      .sec-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-family: Consolas, monospace;
        font-size: 12px;
        font-weight: 700;
        color: #FFD600;
        margin-bottom: 10px;
      }
      .tamper {
        border: 2px solid #FF6B35;
        background: #1A0F0A;
        color: #FF6B35;
        padding: 9px 12px;
        font-family: Consolas, monospace;
        font-size: 11px;
        margin-bottom: 10px;
      }
      .card {
        background: #111111;
        border: 2px solid #2D2D2D;
        padding: 11px 13px;
        margin-bottom: 10px;
      }
      .card.bisect-hit { border-color: #EF4444; border-left: 5px solid #EF4444; }
      .row-top { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; font-family: Consolas, monospace; font-size: 11px; margin-bottom: 6px; }
      .seq { color: #FFD600; font-weight: 700; }
      .badge { border: 1px solid; padding: 1px 7px; font-size: 10px; font-weight: 700; }
      .meta { color: #888888; font-family: Consolas, monospace; font-size: 11px; }
      .detail { font-family: Consolas, monospace; font-size: 12px; color: #F5F5F0; word-break: break-word; }
      pre {
        background: #0A0A0A;
        border: 1px solid #2D2D2D;
        padding: 10px;
        font-size: 11px;
        color: #CCCCCC;
        overflow-x: auto;
        margin-top: 8px;
        white-space: pre-wrap;
      }
      .diff-view {
        background: #0A0A0A;
        border: 1px solid #2D2D2D;
        padding: 8px 0;
        font-family: Consolas, monospace;
        font-size: 11px;
        overflow-x: auto;
      }
      .diff-add { background: #0A1F12; color: #22C55E; padding: 1px 10px; white-space: pre; }
      .diff-del { background: #220A0A; color: #EF4444; padding: 1px 10px; white-space: pre; }
      .diff-hunk { color: #06B6D4; padding: 2px 10px; font-weight: 700; }
      .diff-ctx { color: #888888; padding: 1px 10px; white-space: pre; }
      .empty {
        border: 2px dashed #2D2D2D;
        padding: 26px;
        text-align: center;
        color: #888888;
        font-size: 13px;
        background: #111111;
      }
      .hidden { display: none; }
    </style>
  </head>
  <body>
    <div class="header">
      <div>
        <div class="title">Agent Autopsy // Verification Panel</div>
        <div class="sub">BASELINE: ${escapeHtml((session.baseline_snapshot || 'none').slice(0, 7))} | RECORDED EVENTS: ${events.length}</div>
      </div>
      <div class="actions">
        <button class="verify" onclick="send('verify')">Verify &amp; Bisect</button>
        <button onclick="send('runCommand')">Run &amp; Record</button>
        <button class="sec" onclick="send('pasteMessage')">Paste Message</button>
        <button class="sec" onclick="send('importSession')">Import JSON</button>
        <button class="sec" onclick="send('resetSession')">New Session</button>
      </div>
    </div>

    <div class="tabs">
      <button class="tab ${activeTab === 'claims' ? 'active' : ''}" onclick="switchTab('claims')">1. Claim vs Reality</button>
      <button class="tab ${activeTab === 'timeline' ? 'active' : ''}" onclick="switchTab('timeline')">2. Timeline &amp; Bisect</button>
      <button class="tab ${activeTab === 'report' ? 'active' : ''}" onclick="switchTab('report')">3. Evidence Locker</button>
      <button class="tab ${activeTab === 'risk' ? 'active' : ''}" onclick="switchTab('risk')">4. Risk (${risks.length})</button>
    </div>

    <div id="tab-claims" class="${activeTab === 'claims' ? '' : 'hidden'}">${claimsSection}</div>
    <div id="tab-timeline" class="${activeTab === 'timeline' ? '' : 'hidden'}">${timelineSection}</div>
    <div id="tab-report" class="${activeTab === 'report' ? '' : 'hidden'}">${reportSection}</div>
    <div id="tab-risk" class="${activeTab === 'risk' ? '' : 'hidden'}">${riskSection}</div>

    <script>
      const vscode = acquireVsCodeApi();
      function send(cmd) { vscode.postMessage({ cmd }); }
      function switchTab(tab) {
        ['claims', 'timeline', 'report', 'risk'].forEach((t) => {
          document.getElementById('tab-' + t).classList.toggle('hidden', t !== tab);
        });
        document.querySelectorAll('.tab').forEach((el, idx) => {
          const names = ['claims', 'timeline', 'report', 'risk'];
          el.classList.toggle('active', names[idx] === tab);
        });
        vscode.postMessage({ cmd: 'setTab', tab });
      }
    </script>
  </body>
  </html>`;
}
