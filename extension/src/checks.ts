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

export function detectProjectChecks(root: string): ChecksContract {
  const requirements: RequirementSpec[] = [];
  let idx = 1;

  const pkgPath = path.join(root, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { scripts?: Record<string, string> };
      const scripts = pkg.scripts || {};
      if (scripts.test && !scripts.test.includes('no test specified')) {
        requirements.push({
          id: `R${idx++}`,
          text: 'Project test suite passes',
          keywords: ['test', 'tests', 'spec', 'pass', 'passing', 'unit'],
          cmd: 'npm test',
          level: 'ran-real-thing',
        });
      }
      if (scripts.build) {
        requirements.push({
          id: `R${idx++}`,
          text: 'Project builds cleanly without errors',
          keywords: ['build', 'compile', 'bundle', 'typecheck', 'cleanly'],
          cmd: 'npm run build',
          level: 'ran-real-thing',
        });
      }
    } catch {
      // Ignore malformed package.json
    }
  }

  if (
    fs.existsSync(path.join(root, 'pytest.ini')) ||
    fs.existsSync(path.join(root, 'pyproject.toml')) ||
    fs.existsSync(path.join(root, 'tests'))
  ) {
    requirements.push({
      id: `R${idx++}`,
      text: 'Python pytest suite passes',
      keywords: ['pytest', 'python', 'test', 'tests', 'api', 'backend'],
      cmd: 'python -m pytest -q',
      level: 'ran-real-thing',
    });
  }

  if (fs.existsSync(path.join(root, 'go.mod'))) {
    requirements.push({
      id: `R${idx++}`,
      text: 'Go test suite passes',
      keywords: ['go', 'test', 'tests', 'build'],
      cmd: 'go test ./...',
      level: 'ran-real-thing',
    });
  }

  if (fs.existsSync(path.join(root, 'Cargo.toml'))) {
    requirements.push({
      id: `R${idx++}`,
      text: 'Rust cargo test suite passes',
      keywords: ['cargo', 'rust', 'test', 'compile'],
      cmd: 'cargo test',
      level: 'ran-real-thing',
    });
  }

  return { requirements };
}

export function saveChecksContract(root: string, contract: ChecksContract): string {
  const outPath = path.join(root, '.autopsy', 'checks.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(contract, null, 2), 'utf8');
  return outPath;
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
  const linkedDirs: string[] = [];
  try {
    await shadow.materialize(sha, tmpDir);
    // Link node_modules / .venv read-only style via junction so real npm/pytest projects run cleanly
    for (const depDir of ['node_modules', '.venv', 'venv']) {
      const srcDep = path.join(shadow.root, depDir);
      const dstDep = path.join(tmpDir, depDir);
      if (fs.existsSync(srcDep) && !fs.existsSync(dstDep)) {
        try {
          fs.symlinkSync(srcDep, dstDep, process.platform === 'win32' ? 'junction' : 'dir');
          linkedDirs.push(dstDep);
        } catch {
          // Non-fatal if symlink/junction is unavailable
        }
      }
    }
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
    // Unlink junctions BEFORE deleting tmpDir so we never touch the user's real dependencies
    for (const linkPath of linkedDirs) {
      try {
        fs.unlinkSync(linkPath);
      } catch {
        // Ignore cleanup failure
      }
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
