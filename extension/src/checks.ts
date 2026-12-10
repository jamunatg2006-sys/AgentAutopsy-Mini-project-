import { spawn } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { ShadowRepo } from './shadow';

export interface RequirementSpec {
  id: string;
  text: string;
  keywords: string[];
  cmd: string;
  level?: string;
}

export interface ChecksContract {
  requirements: RequirementSpec[];
}

export interface CheckResult {
  passed: boolean;
  exitCode: number | null;
  output: string;
}

export function loadChecksContract(root: string): ChecksContract {
  const directPath = path.join(root, '.autopsy', 'checks.json');
  const demoPath = path.join(root, 'demo-project', '.autopsy', 'checks.json');
  const checksPath = fs.existsSync(directPath) ? directPath : demoPath;
  if (!fs.existsSync(checksPath)) {
    return { requirements: [] };
  }
  const raw = fs.readFileSync(checksPath, 'utf8');
  const parsed = JSON.parse(raw) as ChecksContract;
  return {
    requirements: Array.isArray(parsed.requirements) ? parsed.requirements : [],
  };
}

export function runCheck(cmd: string, cwd: string, timeoutMs = 60000): Promise<CheckResult> {
  return new Promise((resolve) => {
    const child = spawn(cmd, { cwd, shell: true });
    let output = '';
    const timer = setTimeout(() => {
      child.kill();
      resolve({
        passed: false,
        exitCode: null,
        output: (output + '\n[timeout]').slice(-4000),
      });
    }, timeoutMs);

    child.stdout.on('data', (d: Buffer) => {
      output += d.toString();
    });
    child.stderr.on('data', (d: Buffer) => {
      output += d.toString();
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({
        passed: code === 0,
        exitCode: code,
        output: output.slice(-4000).trim(),
      });
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        passed: false,
        exitCode: null,
        output: err.message,
      });
    });
  });
}

export async function approveChecksRun(requirements: RequirementSpec[]): Promise<boolean> {
  if (requirements.length === 0) {
    return false;
  }
  const preview = requirements.map((r) => `${r.id}: ${r.cmd}`).join('\n');
  const choice = await vscode.window.showWarningMessage(
    `Agent Autopsy wants to run ${requirements.length} verification check(s) on a temporary snapshot:\n${preview}`,
    { modal: true },
    'Run Checks'
  );
  return choice === 'Run Checks';
}

export async function runCheckInTempSnapshot(
  shadow: ShadowRepo,
  sha: string,
  cmd: string
): Promise<CheckResult> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'autopsy-verify-'));
  try {
    await shadow.materialize(sha, tmpDir);
    // Copy trusted .autopsy/checks from workspace root into temp snapshot
    // (shadow.git excludes .autopsy/ to avoid recursion & keep checks tamper-proof)
    const srcChecks = path.join(shadow.root, '.autopsy', 'checks');
    const demoChecks = path.join(shadow.root, 'demo-project', '.autopsy', 'checks');
    let runCwd = tmpDir;
    if (fs.existsSync(srcChecks)) {
      const dstChecks = path.join(tmpDir, '.autopsy', 'checks');
      fs.cpSync(srcChecks, dstChecks, { recursive: true });
    } else if (fs.existsSync(demoChecks)) {
      const dstDemoChecks = path.join(tmpDir, 'demo-project', '.autopsy', 'checks');
      fs.cpSync(demoChecks, dstDemoChecks, { recursive: true });
      runCwd = path.join(tmpDir, 'demo-project');
    }
    return await runCheck(cmd, runCwd);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
