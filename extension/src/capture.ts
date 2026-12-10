import * as vscode from 'vscode';
import { exec } from 'child_process';
import { promisify } from 'util';
import { EventStore } from './store';
import { ShadowRepo } from './shadow';

const execAsync = promisify(exec);

/**
 * Starts workspace file-edit capture (debounced into shadow snapshots) and
 * terminal shell execution capture (with graceful fallback when shell integration is unavailable).
 */
export function startCapture(
  context: vscode.ExtensionContext,
  store: EventStore,
  shadow: ShadowRepo,
  onEventRecorded: () => void
): void {
  let debounceTimer: NodeJS.Timeout | undefined;
  const pendingTargets = new Set<string>();

  const recordEdit = (uri: vscode.Uri) => {
    const normalized = uri.fsPath.replace(/\\/g, '/');
    if (
      normalized.includes('/.autopsy/') ||
      normalized.includes('/.git/') ||
      normalized.includes('/node_modules/') ||
      normalized.includes('/__pycache__/') ||
      normalized.includes('/.venv/') ||
      normalized.includes('/venv/') ||
      normalized.includes('/.pytest_cache/') ||
      normalized.includes('/dist/') ||
      normalized.includes('/build/') ||
      normalized.includes('/target/') ||
      normalized.includes('/.next/') ||
      normalized.includes('/out/')
    ) {
      return;
    }

    pendingTargets.add(vscode.workspace.asRelativePath(uri));
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }

    debounceTimer = setTimeout(async () => {
      const targets = Array.from(pendingTargets);
      pendingTargets.clear();
      try {
        const sha = await shadow.snapshot(`edit: ${targets.join(', ')}`);
        store.add({
          type: 'file_edit',
          target: targets.join(', '),
          snapshot: sha,
        });
        onEventRecorded();
      } catch (err) {
        console.error('[Agent Autopsy] Snapshot failed:', err);
      }
    }, 800);
  };

  const watcher = vscode.workspace.createFileSystemWatcher('**/*');
  watcher.onDidChange(recordEdit);
  watcher.onDidCreate(recordEdit);
  watcher.onDidDelete(recordEdit);
  context.subscriptions.push(watcher);

  // Terminal shell-integration capture (VS Code 1.93+)
  const winAny = vscode.window as unknown as Record<string, unknown>;
  if (
    typeof winAny.onDidStartTerminalShellExecution === 'function' &&
    typeof winAny.onDidEndTerminalShellExecution === 'function'
  ) {
    const outputs = new Map<unknown, string>();

    const startSub = vscode.window.onDidStartTerminalShellExecution(async (e) => {
      let buf = '';
      outputs.set(e.execution, '');
      try {
        for await (const chunk of e.execution.read()) {
          buf = (buf + chunk).slice(-4000);
          outputs.set(e.execution, buf);
        }
      } catch {
        // Stream closed
      }
    });

    const endSub = vscode.window.onDidEndTerminalShellExecution(async (e) => {
      const out = outputs.get(e.execution) ?? '';
      outputs.delete(e.execution);
      const cmdLine = e.execution.commandLine.value;
      const isTest = /\b(pytest|vitest|jest|npm test|node .*checks)\b/i.test(cmdLine);

      let sha: string | undefined;
      try {
        sha = await shadow.snapshot(`cmd: ${cmdLine.slice(0, 50)}`);
      } catch {
        // Snapshot optional if git busy
      }

      store.add({
        type: isTest ? 'test_result' : 'command',
        command: cmdLine,
        exitCode: e.exitCode ?? null,
        output: out,
        snapshot: sha,
      });
      onEventRecorded();
    });

    context.subscriptions.push(startSub, endSub);
  }
}

/** Fallback command: run a command explicitly and record its exit code + output. */
export async function runAndRecordCommand(
  cwd: string,
  command: string,
  store: EventStore,
  shadow: ShadowRepo
): Promise<{ exitCode: number; output: string }> {
  let exitCode = 0;
  let output = '';
  try {
    const res = await execAsync(command, { cwd, timeout: 60000, maxBuffer: 10 * 1024 * 1024 });
    output = `${res.stdout || ''}${res.stderr || ''}`.trim();
  } catch (err: unknown) {
    const e = err as { code?: number; stdout?: string; stderr?: string; message?: string };
    exitCode = typeof e.code === 'number' ? e.code : 1;
    output = `${e.stdout || ''}${e.stderr || ''}${e.message || ''}`.trim();
  }

  const sha = await shadow.snapshot(`run: ${command.slice(0, 50)}`);
  const isTest = /\b(pytest|vitest|jest|npm test|node .*checks)\b/i.test(command);
  store.add({
    type: isTest ? 'test_result' : 'command',
    command,
    exitCode,
    output,
    snapshot: sha,
  });

  return { exitCode, output };
}
