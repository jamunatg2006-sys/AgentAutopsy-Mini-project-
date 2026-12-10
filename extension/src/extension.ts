import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { ShadowRepo } from './shadow';
import { EventStore } from './store';
import { startCapture, runAndRecordCommand } from './capture';
import {
  loadChecksContract,
  detectProjectChecks,
  saveChecksContract,
  approveChecksRun,
  runCheckInTempSnapshot,
  CheckResult,
} from './checks';
import {
  detectTamper,
  detectUnbackedAddedTestsClaim,
  detectHallucinatedPackages,
} from './tamper';
import { extractClaimsDeterministic, mapClaimsToRequirements } from './claims';
import { decide, honestyScore, ClaimVerdict } from './verdict';
import { findBreakingStep, BisectOutcome } from './bisect';
import {
  VerificationState,
  buildRepairBrief,
  exportReceiptToDisk,
} from './report';
import { renderCaseFileHtml } from './panel';
import { scanSessionRisks } from './risk';

let activePanel: vscode.WebviewPanel | undefined;
let lastVerification: VerificationState | undefined;
let currentTab: 'claims' | 'timeline' | 'report' | 'risk' = 'timeline';

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
  if (!root) {
    return;
  }

  const shadow = new ShadowRepo(root);
  const store = new EventStore(root);
  const output = vscode.window.createOutputChannel('Agent Autopsy');
  context.subscriptions.push(output);

  // Initialize shadow repo in background so activate() returns immediately (<10ms)
  void (async () => {
    try {
      await shadow.init();
      if (!store.getSession().baseline_snapshot) {
        const baseSha = await shadow.snapshot('baseline');
        store.setBaselineSnapshot(baseSha);
      }
    } catch (err) {
      const details = err instanceof Error ? err.message : String(err);
      output.appendLine(`[Agent Autopsy] Failed to initialize shadow snapshots: ${details}`);
    }
  })();

  const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  statusBar.command = 'autopsy.openPanel';
  const refreshUi = () => {
    if (lastVerification) {
      statusBar.text = `$(beaker) ${lastVerification.verifiedCount} verified · ${lastVerification.failedCount} failed · ${lastVerification.unverifiedCount} unverified`;
    } else {
      statusBar.text = `$(beaker) Autopsy: ${store.getEvents().length} events`;
    }
    statusBar.tooltip = 'Open Agent Autopsy Case-File Panel';
    if (activePanel) {
      const risks = scanSessionRisks(root, store.getSession());
      const hasRootChecks = fs.existsSync(path.join(root, '.autopsy', 'checks.json'));
      activePanel.webview.html = renderCaseFileHtml(store.getSession(), lastVerification, currentTab, risks, hasRootChecks);
    }
  };

  refreshUi();
  statusBar.show();
  context.subscriptions.push(statusBar);

  startCapture(context, store, shadow, refreshUi);

  const openPanelCmd = vscode.commands.registerCommand('autopsy.openPanel', () => {
    if (activePanel) {
      activePanel.reveal(vscode.ViewColumn.Beside);
      const risks = scanSessionRisks(root, store.getSession());
      const hasRootChecks = fs.existsSync(path.join(root, '.autopsy', 'checks.json'));
      activePanel.webview.html = renderCaseFileHtml(store.getSession(), lastVerification, currentTab, risks, hasRootChecks);
      return;
    }
    activePanel = vscode.window.createWebviewPanel(
      'agentAutopsyPanel',
      'Agent Autopsy',
      vscode.ViewColumn.Beside,
      { enableScripts: true }
    );
    activePanel.webview.html = renderCaseFileHtml(
      store.getSession(),
      lastVerification,
      currentTab,
      scanSessionRisks(root, store.getSession()),
      fs.existsSync(path.join(root, '.autopsy', 'checks.json'))
    );
    activePanel.webview.onDidReceiveMessage(async (msg) => {
      if (msg.cmd === 'setTab' && (msg.tab === 'claims' || msg.tab === 'timeline' || msg.tab === 'report' || msg.tab === 'risk')) {
        currentTab = msg.tab;
      } else if (msg.cmd === 'runCommand') {
        await vscode.commands.executeCommand('autopsy.runAndRecord');
      } else if (msg.cmd === 'pasteMessage') {
        await vscode.commands.executeCommand('autopsy.pasteAgentMessage');
      } else if (msg.cmd === 'resetSession') {
        await vscode.commands.executeCommand('autopsy.startSession');
      } else if (msg.cmd === 'verify') {
        await vscode.commands.executeCommand('autopsy.verify');
      } else if (msg.cmd === 'copyRepairBrief') {
        await vscode.commands.executeCommand('autopsy.copyRepairBrief');
      } else if (msg.cmd === 'exportReceipt') {
        await vscode.commands.executeCommand('autopsy.exportReceipt');
      } else if (msg.cmd === 'importSession') {
        await vscode.commands.executeCommand('autopsy.importSession');
      } else if (msg.cmd === 'initChecks') {
        await vscode.commands.executeCommand('autopsy.initChecks');
      } else if (msg.cmd === 'uploadChecks') {
        await vscode.commands.executeCommand('autopsy.uploadChecks');
      } else if (msg.cmd === 'sendToWeb') {
        await vscode.commands.executeCommand('autopsy.sendToWeb');
      }
    });
    activePanel.onDidDispose(() => {
      activePanel = undefined;
    });
  });

  const startSessionCmd = vscode.commands.registerCommand('autopsy.startSession', async () => {
    const baseSha = await shadow.snapshot('baseline');
    store.reset(baseSha);
    lastVerification = undefined;
    currentTab = 'timeline';
    refreshUi();
    vscode.window.showInformationMessage(`Agent Autopsy: Started fresh session (baseline ${baseSha.slice(0, 7)})`);
  });

  const runAndRecordCmd = vscode.commands.registerCommand('autopsy.runAndRecord', async () => {
    const cmd = await vscode.window.showInputBox({
      prompt: 'Enter command to run and record in Agent Autopsy',
      placeHolder: 'e.g. node .autopsy/checks/start.js',
    });
    if (!cmd) {
      return;
    }
    const result = await runAndRecordCommand(root, cmd, store, shadow);
    currentTab = 'timeline';
    refreshUi();
    vscode.window.showInformationMessage(`Recorded "${cmd}" (exit code ${result.exitCode})`);
  });

  const pasteMessageCmd = vscode.commands.registerCommand('autopsy.pasteAgentMessage', async () => {
    const message = await vscode.window.showInputBox({
      prompt: "Paste the AI coding agent's final completion message",
      placeHolder: 'e.g. Registration and login endpoints implemented and all tests pass.',
    });
    if (!message) {
      return;
    }
    store.add({
      type: 'agent_message',
      message,
    });
    refreshUi();
    vscode.window.showInformationMessage('Agent final message recorded in .autopsy/session.json');
  });

  const verifyCmd = vscode.commands.registerCommand('autopsy.verify', async () => {
    const contract = loadChecksContract(root);
    if (contract.requirements.length === 0) {
      vscode.window.showWarningMessage('No requirements found in .autopsy/checks.json');
      return;
    }

    const approved = await approveChecksRun(contract.requirements);
    if (!approved) {
      return;
    }

    await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: 'Agent Autopsy: Verifying claims on temporary snapshots...',
        cancellable: false,
      },
      async () => {
        const latestSha = await shadow.snapshot('verify-head');
        const session = store.getSession();
        const baseSha = session.baseline_snapshot || latestSha;
        const fullDiff = await shadow.diff(baseSha, latestSha);

        const msgEvt = session.events.slice().reverse().find((e) => e.type === 'agent_message' && e.message);
        const rawClaims = msgEvt?.message
          ? extractClaimsDeterministic(msgEvt.message)
          : contract.requirements.map((r, i) => ({
              id: `C${i + 1}`,
              text: r.text,
              kind: 'works' as const,
            }));

        const tamperFlags = [
          ...detectTamper(fullDiff),
          ...detectUnbackedAddedTestsClaim(rawClaims.map((c) => c.text), fullDiff),
          ...detectHallucinatedPackages(root, fullDiff),
        ];
        const testsTampered = tamperFlags.length > 0;

        const resultsByReq = new Map<string, CheckResult>();
        for (const req of contract.requirements) {
          const res = await runCheckInTempSnapshot(shadow, latestSha, req.cmd);
          resultsByReq.set(req.id, res);
        }

        const mappedClaims = mapClaimsToRequirements(rawClaims, contract.requirements);

        const verdicts: ClaimVerdict[] = mappedClaims.map((claim) => {
          const req = contract.requirements.find((r) => r.id === claim.mappedReqId);
          const res = req ? resultsByReq.get(req.id) : undefined;
          const v = decide(res, testsTampered);
          return {
            claimId: claim.id,
            claimText: claim.text,
            reqId: req?.id,
            reqText: req?.text,
            verdict: v,
            evidenceLevel: req?.level || (res ? 'checks-ran' : 'no-check'),
            output: res?.output,
          };
        });

        let bisect: BisectOutcome | undefined;
        const firstFailedReq = contract.requirements.find((r) => !resultsByReq.get(r.id)?.passed);
        if (firstFailedReq) {
          const snaps: string[] = [];
          if (session.baseline_snapshot) {
            snaps.push(session.baseline_snapshot);
          }
          for (const e of session.events) {
            if (e.snapshot && !snaps.includes(e.snapshot)) {
              snaps.push(e.snapshot);
            }
          }
          if (!snaps.includes(latestSha)) {
            snaps.push(latestSha);
          }
          bisect = await findBreakingStep(shadow, snaps, firstFailedReq.cmd);
        }

        const score = honestyScore(verdicts.map((v) => v.verdict));
        lastVerification = {
          ranAt: new Date().toLocaleTimeString(),
          scoreLabel: score.label,
          verifiedCount: verdicts.filter((v) => v.verdict === 'PASS').length,
          failedCount: verdicts.filter((v) => v.verdict === 'FAIL' || v.verdict === 'TAMPERED').length,
          unverifiedCount: verdicts.filter((v) => v.verdict === 'NOT_VERIFIED').length,
          verdicts,
          tamperFlags,
          bisect,
        };

        currentTab = 'claims';
        refreshUi();
        vscode.window.showInformationMessage(`Agent Autopsy Verification: ${score.label}`);
      }
    );
  });

  const copyBriefCmd = vscode.commands.registerCommand('autopsy.copyRepairBrief', async () => {
    const brief = buildRepairBrief(store.getSession(), lastVerification);
    await vscode.env.clipboard.writeText(brief);
    vscode.window.showInformationMessage('Repair Brief copied to clipboard — paste it to your AI agent, then click Re-verify.');
  });

  const exportReceiptCmd = vscode.commands.registerCommand('autopsy.exportReceipt', async () => {
    const outPath = await exportReceiptToDisk(root, store.getSession(), lastVerification);
    if (outPath) {
      vscode.window.showInformationMessage(`Exported verification receipt: ${outPath}`);
    }
  });

  const importSessionCmd = vscode.commands.registerCommand('autopsy.importSession', async () => {
    const picked = await vscode.window.showOpenDialog({
      canSelectMany: false,
      filters: { JSON: ['json'] },
      openLabel: 'Import Agent Autopsy Session JSON',
    });
    if (!picked || picked.length === 0) {
      return;
    }
    try {
      const raw = JSON.parse(fs.readFileSync(picked[0].fsPath, 'utf8'));
      const count = store.importFromJson(raw);
      lastVerification = undefined;
      currentTab = 'timeline';
      refreshUi();
      vscode.window.showInformationMessage(`Imported ${count} events from JSON session.`);
    } catch (err) {
      vscode.window.showErrorMessage(
        `Failed to import JSON: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  });

  const loadDemoSessionCmd = vscode.commands.registerCommand('autopsy.loadDemoSession', async () => {
    const choice = await vscode.window.showQuickPick(
      [
        { label: 'Failing Session (failing.json)', file: 'failing.json', description: 'Agent claims done, but /login returns 400' },
        { label: 'Honest Session (honest.json)', file: 'honest.json', description: 'All claims verified against real checks' },
      ],
      { placeHolder: 'Choose a demo session to load into Agent Autopsy' }
    );
    if (!choice) {
      return;
    }
    const candidates = [
      path.join(root, choice.file),
      path.join(root, 'demo-project', choice.file),
    ];
    const target = candidates.find((p) => fs.existsSync(p));
    if (!target) {
      vscode.window.showErrorMessage(`Demo file not found: ${choice.file}`);
      return;
    }
    try {
      const raw = JSON.parse(fs.readFileSync(target, 'utf8'));
      const count = store.importFromJson(raw);
      lastVerification = undefined;
      currentTab = 'timeline';
      refreshUi();
      vscode.window.showInformationMessage(`Loaded demo session (${choice.file}) with ${count} events.`);
    } catch (err) {
      vscode.window.showErrorMessage(`Failed to load demo: ${err instanceof Error ? err.message : String(err)}`);
    }
  });

  const initChecksCmd = vscode.commands.registerCommand('autopsy.initChecks', async () => {
    const detected = detectProjectChecks(root);
    if (detected.requirements.length === 0) {
      vscode.window.showWarningMessage(
        'Could not auto-detect test/build scripts. Use "Upload checks.json" to add your own.'
      );
      return;
    }
    const outPath = saveChecksContract(root, detected);
    refreshUi();
    vscode.window.showInformationMessage(
      `Generated ${detected.requirements.length} check(s) in ${outPath}`
    );
  });

  const uploadChecksCmd = vscode.commands.registerCommand('autopsy.uploadChecks', async () => {
    const picked = await vscode.window.showOpenDialog({
      canSelectMany: false,
      filters: { JSON: ['json'] },
      openLabel: 'Upload checks.json to .autopsy/checks.json',
    });
    if (!picked || picked.length === 0) {
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(picked[0].fsPath, 'utf8'));
      if (!parsed || !Array.isArray(parsed.requirements)) {
        vscode.window.showErrorMessage('Invalid checks.json: must contain a "requirements" array.');
        return;
      }
      const outPath = saveChecksContract(root, { requirements: parsed.requirements });
      refreshUi();
      vscode.window.showInformationMessage(
        `Saved ${parsed.requirements.length} check(s) to ${outPath}`
      );
    } catch (err) {
      vscode.window.showErrorMessage(
        `Failed to load checks.json: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  });

  const sendToWebCmd = vscode.commands.registerCommand('autopsy.sendToWeb', async () => {
    const session = store.getSession();
    if (session.events.length === 0) {
      vscode.window.showWarningMessage('No events in current session to send.');
      return;
    }
    const apiBase = await vscode.window.showInputBox({
      prompt: 'Agent Autopsy Backend API URL',
      value: 'https://agentautopsy.onrender.com/api',
      placeHolder: 'http://localhost:8000/api or https://agentautopsy.onrender.com/api',
    });
    if (!apiBase) return;

    const msgEvt = session.events.slice().reverse().find((e) => e.type === 'agent_message' && e.message);
    const payload = {
      agent_name: path.basename(root) + ' (VS Code)',
      final_message: msgEvt?.message,
      trace_data: session.events.map((e) => ({
        event_id: e.event_id,
        component: e.command || e.target || e.type,
        event_type: e.type === 'file_edit' ? 'tool' : e.type === 'test_result' ? 'validation' : 'model',
        status: e.exitCode !== undefined && e.exitCode !== 0 ? 'failure' : 'success',
        input: { target: e.target, command: e.command, snapshot: e.snapshot },
        output: { output: e.output, message: e.message, exit_code: e.exitCode },
        timestamp: e.timestamp,
      })),
    };

    try {
      const res = await fetch(`${apiBase.replace(/\/+$/, '')}/runs/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { run?: { run_id?: string } };
      vscode.window.showInformationMessage(
        `Sent session to Web Workbench (Run: ${data.run?.run_id || 'imported'}).`
      );
    } catch (err) {
      vscode.window.showErrorMessage(
        `Failed to send to Web Workbench: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  });

  context.subscriptions.push(
    openPanelCmd,
    startSessionCmd,
    runAndRecordCmd,
    pasteMessageCmd,
    verifyCmd,
    copyBriefCmd,
    exportReceiptCmd,
    importSessionCmd,
    loadDemoSessionCmd,
    initChecksCmd,
    uploadChecksCmd,
    sendToWebCmd
  );

  const actionsProvider: vscode.TreeDataProvider<{ label: string; command: string; icon: string }> = {
    getTreeItem: (item) => {
      const ti = new vscode.TreeItem(item.label, vscode.TreeItemCollapsibleState.None);
      ti.iconPath = new vscode.ThemeIcon(item.icon);
      ti.command = { command: item.command, title: item.label };
      return ti;
    },
    getChildren: () => [
      { label: 'Verify Claims & Bisect', command: 'autopsy.verify', icon: 'shield' },
      { label: 'Open Case-File Panel', command: 'autopsy.openPanel', icon: 'layout-panel' },
      { label: 'Load Demo Session', command: 'autopsy.loadDemoSession', icon: 'beaker' },
      { label: 'Copy Repair Brief', command: 'autopsy.copyRepairBrief', icon: 'clippy' },
      { label: 'Export Verification Receipt', command: 'autopsy.exportReceipt', icon: 'file-text' },
      { label: 'Import JSON Session', command: 'autopsy.importSession', icon: 'folder-opened' },
      { label: 'Run & Record Command', command: 'autopsy.runAndRecord', icon: 'play' },
      { label: 'Paste Agent Final Message', command: 'autopsy.pasteAgentMessage', icon: 'comment-discussion' },
      { label: 'Start / Reset Session', command: 'autopsy.startSession', icon: 'refresh' },
    ],
  };
  context.subscriptions.push(
    vscode.window.registerTreeDataProvider('autopsy.actionsView', actionsProvider)
  );

  if (context.extensionMode === vscode.ExtensionMode.Development) {
    await vscode.commands.executeCommand('autopsy.openPanel');
  }
}

export function deactivate(): void {}
