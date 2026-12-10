import { execSync, spawn } from 'child_process';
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
  couldNotRun?: boolean;
  envReason?: string;
}

function killProcessTree(pid: number | undefined): void {
  if (!pid) return;
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /pid ${pid} /T /F`, { stdio: 'ignore' });
    } else {
      process.kill(-pid, 'SIGKILL');
    }
  } catch {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      // Already exited
    }
  }
}

export function classifyEnvironmentFailure(output: string, timedOut: boolean): string | undefined {
  if (timedOut) {
    return 'Check timed out (command or server did not exit)';
  }
  const lower = output.toLowerCase();
  if (/eaddrinuse|address already in use/i.test(output)) {
    return 'Port already in use';
  }
  if (/is not recognized as an internal or external command|command not found|enoent/i.test(lower)) {
    return 'Command or runtime not found on PATH';
  }
  if (/no module named|cannot find module|modulenotfounderror/i.test(lower)) {
    return 'Missing project dependency';
  }
  if (/econnrefused|mongoserverselectionerror|could not connect to server|database .* does not exist/i.test(lower)) {
    return 'Database or required local service unreachable';
  }
  return undefined;
}

export function loadChecksContract(root: string, customCommands: string[] = []): ChecksContract {
  const directPath = path.join(root, '.autopsy', 'checks.json');
  const demoPath = path.join(root, 'demo-project', '.autopsy', 'checks.json');
  const checksPath = fs.existsSync(directPath) ? directPath : demoPath;

  let requirements: RequirementSpec[] = [];
  if (fs.existsSync(checksPath)) {
    try {
      const raw = fs.readFileSync(checksPath, 'utf8');
      const parsed = JSON.parse(raw) as ChecksContract;
      if (Array.isArray(parsed.requirements)) {
        requirements = parsed.requirements;
      }
    } catch {
      requirements = [];
    }
  }

  // Merge custom check commands from VS Code settings if any
  customCommands.forEach((cmd, idx) => {
    const trimmed = cmd.trim();
    if (trimmed && !requirements.some((r) => r.cmd === trimmed)) {
      requirements.push({
        id: `CUSTOM_${idx + 1}`,
        text: `Custom check: ${trimmed}`,
        keywords: ['test', 'build', 'check', 'pass', 'passes', 'works'],
        cmd: trimmed,
        level: 'ran-real-thing',
      });
    }
  });

  return { requirements };
}

export function detectLanguages(root: string): string[] {
  const langs: string[] = [];
  if (fs.existsSync(path.join(root, 'package.json'))) langs.push('JavaScript / TypeScript (Node)');
  if (
    fs.existsSync(path.join(root, 'pyproject.toml')) ||
    fs.existsSync(path.join(root, 'requirements.txt')) ||
    fs.existsSync(path.join(root, 'pytest.ini'))
  ) {
    langs.push('Python');
  }
  if (fs.existsSync(path.join(root, 'go.mod'))) langs.push('Go');
  if (fs.existsSync(path.join(root, 'Cargo.toml'))) langs.push('Rust');
  return langs;
}

function detectNodePackageManager(dir: string): 'pnpm' | 'yarn' | 'npm' {
  if (fs.existsSync(path.join(dir, 'pnpm-lock.yaml'))) return 'pnpm';
  if (fs.existsSync(path.join(dir, 'yarn.lock'))) return 'yarn';
  return 'npm';
}

function detectPythonRunner(root: string): string {
  const winVenv = path.join(root, '.venv', 'Scripts', 'python.exe');
  const winVenv2 = path.join(root, 'venv', 'Scripts', 'python.exe');
  const nixVenv = path.join(root, '.venv', 'bin', 'python');
  const nixVenv2 = path.join(root, 'venv', 'bin', 'python');
  if (fs.existsSync(winVenv)) return `"${winVenv}" -m pytest -q`;
  if (fs.existsSync(winVenv2)) return `"${winVenv2}" -m pytest -q`;
  if (fs.existsSync(nixVenv)) return `"${nixVenv}" -m pytest -q`;
  if (fs.existsSync(nixVenv2)) return `"${nixVenv2}" -m pytest -q`;
  return 'python -m pytest -q';
}

function detectInDir(dir: string, prefixRel = '', startIdx = 1): RequirementSpec[] {
  const reqs: RequirementSpec[] = [];
  let idx = startIdx;
  const cdPrefix = prefixRel ? `cd "${prefixRel}" && ` : '';

  const pkgPath = path.join(dir, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { scripts?: Record<string, string> };
      const scripts = pkg.scripts || {};
      const pm = detectNodePackageManager(dir);
      const runPrefix = pm === 'npm' ? 'npm run' : pm;
      if (scripts.test && !scripts.test.includes('no test specified')) {
        reqs.push({
          id: `R${idx++}`,
          text: prefixRel ? `${prefixRel} tests pass` : 'Project test suite passes',
          keywords: ['test', 'tests', 'spec', 'pass', 'passing', 'unit'],
          cmd: `${cdPrefix}${pm} test`,
          level: 'ran-real-thing',
        });
      }
      if (scripts.build) {
        reqs.push({
          id: `R${idx++}`,
          text: prefixRel ? `${prefixRel} builds cleanly` : 'Project builds cleanly without errors',
          keywords: ['build', 'compile', 'bundle', 'typecheck', 'cleanly'],
          cmd: `${cdPrefix}${runPrefix} build`,
          level: 'ran-real-thing',
        });
      }
    } catch {
      // Ignore malformed package.json
    }
  }

  const hasPyTests =
    fs.existsSync(path.join(dir, 'pytest.ini')) ||
    fs.existsSync(path.join(dir, 'tests')) ||
    fs.existsSync(path.join(dir, 'test_app.py')) ||
    fs.existsSync(path.join(dir, 'pyproject.toml'));
  if (hasPyTests && (fs.existsSync(path.join(dir, 'pytest.ini')) || fs.existsSync(path.join(dir, 'tests')) || fs.existsSync(path.join(dir, 'requirements.txt')) || fs.existsSync(path.join(dir, 'pyproject.toml')))) {
    const pyCmd = detectPythonRunner(dir);
    reqs.push({
      id: `R${idx++}`,
      text: prefixRel ? `${prefixRel} pytest suite passes` : 'Python pytest suite passes',
      keywords: ['pytest', 'python', 'test', 'tests', 'api', 'backend'],
      cmd: `${cdPrefix}${pyCmd}`,
      level: 'ran-real-thing',
    });
  }

  if (fs.existsSync(path.join(dir, 'go.mod'))) {
    reqs.push({
      id: `R${idx++}`,
      text: prefixRel ? `${prefixRel} Go tests pass` : 'Go test suite passes',
      keywords: ['go', 'test', 'tests', 'build'],
      cmd: `${cdPrefix}go test ./...`,
      level: 'ran-real-thing',
    });
  }

  if (fs.existsSync(path.join(dir, 'Cargo.toml'))) {
    reqs.push({
      id: `R${idx++}`,
      text: prefixRel ? `${prefixRel} Cargo tests pass` : 'Rust cargo test suite passes',
      keywords: ['cargo', 'rust', 'test', 'compile'],
      cmd: `${cdPrefix}cargo test`,
      level: 'ran-real-thing',
    });
  }

  return reqs;
}

export function detectProjectChecks(root: string): ChecksContract {
  let requirements = detectInDir(root);
  if (requirements.length === 0) {
    // Monorepo support: scan immediate `packages/*` and `apps/*`
    for (const parent of ['packages', 'apps']) {
      const parentDir = path.join(root, parent);
      if (!fs.existsSync(parentDir)) continue;
      for (const entry of fs.readdirSync(parentDir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          const subReqs = detectInDir(
            path.join(parentDir, entry.name),
            `${parent}/${entry.name}`,
            requirements.length + 1
          );
          requirements = requirements.concat(subReqs);
        }
      }
    }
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
    const child = spawn(cmd, {
      cwd,
      shell: true,
      detached: process.platform !== 'win32',
    });
    let output = '';
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      killProcessTree(child.pid);
      resolve({
        passed: false,
        exitCode: null,
        output: (output + `\n[timeout after ${Math.round(timeoutMs / 1000)}s]`).slice(-4000),
        couldNotRun: true,
        envReason: `Timed out after ${Math.round(timeoutMs / 1000)}s (server or command did not exit)`,
      });
    }, timeoutMs);

    child.stdout.on('data', (d: Buffer) => {
      output += d.toString();
    });
    child.stderr.on('data', (d: Buffer) => {
      output += d.toString();
    });
    child.on('close', (code) => {
      if (timedOut) return;
      clearTimeout(timer);
      const trimmed = output.slice(-4000).trim();
      const passed = code === 0;
      const envReason = !passed ? classifyEnvironmentFailure(trimmed, false) : undefined;
      resolve({
        passed,
        exitCode: code,
        output: trimmed,
        couldNotRun: Boolean(envReason),
        envReason,
      });
    });
    child.on('error', (err) => {
      if (timedOut) return;
      clearTimeout(timer);
      resolve({
        passed: false,
        exitCode: null,
        output: err.message,
        couldNotRun: true,
        envReason: 'Command or runtime failed to start: ' + err.message,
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
  cmd: string,
  options: { timeoutMs?: number; envAllowlist?: string[] } = {}
): Promise<CheckResult> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'autopsy-verify-'));
  const linkedDirs: string[] = [];
  try {
    await shadow.materialize(sha, tmpDir);

    // Link dependency directories via junction/symlink so real projects run without reinstalling
    for (const depDir of ['node_modules', '.venv', 'venv']) {
      const srcDep = path.join(shadow.root, depDir);
      const dstDep = path.join(tmpDir, depDir);
      if (fs.existsSync(srcDep) && !fs.existsSync(dstDep)) {
        try {
          fs.symlinkSync(srcDep, dstDep, process.platform === 'win32' ? 'junction' : 'dir');
          linkedDirs.push(dstDep);
        } catch {
          // Non-fatal
        }
      }
    }

    // Never copy .env* by default; only copy explicitly allowlisted env files
    for (const relEnv of options.envAllowlist || []) {
      const srcEnv = path.join(shadow.root, relEnv);
      const dstEnv = path.join(tmpDir, relEnv);
      if (fs.existsSync(srcEnv) && fs.statSync(srcEnv).isFile()) {
        fs.mkdirSync(path.dirname(dstEnv), { recursive: true });
        fs.copyFileSync(srcEnv, dstEnv);
      }
    }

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
    return await runCheck(cmd, runCwd, options.timeoutMs ?? 60000);
  } finally {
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
