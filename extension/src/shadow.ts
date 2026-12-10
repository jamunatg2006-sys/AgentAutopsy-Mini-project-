import { execFile } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const execFileAsync = promisify(execFile);

const DEFAULT_EXCLUDES = [
  '.autopsy/',
  '.git/',
  'node_modules/',
  '.venv/',
  'venv/',
  'dist/',
  'build/',
  '.next/',
  'target/',
  '__pycache__/',
  '.pytest_cache/',
  'out/',
  '.env',
  '.env.*',
  '*.exe',
  '*.dll',
  '*.so',
  '*.dylib',
  '*.zip',
  '*.tar.gz',
  '*.vsix',
  '*.png',
  '*.jpg',
  '*.jpeg',
  '*.mp4',
  '*.pdf',
  '*.bin',
];

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB cap per file
const MAX_SNAPSHOTS = 40;
const SNAPSHOT_TIMEOUT_MS = 20000;

/**
 * ShadowRepo maintains a hidden bare-layout git repository at `.autopsy/shadow.git`
 * so Agent Autopsy can capture workspace snapshots without touching the user's `.git` history.
 */
export class ShadowRepo {
  public readonly gitDir: string;
  private extraIgnores: string[] = [];
  private envAllowlist: string[] = [];

  constructor(public readonly root: string) {
    this.gitDir = path.join(root, '.autopsy', 'shadow.git');
  }

  configure(options: { ignorePatterns?: string[]; envAllowlist?: string[] }): void {
    this.extraIgnores = options.ignorePatterns || [];
    this.envAllowlist = options.envAllowlist || [];
  }

  static async isGitInstalled(): Promise<boolean> {
    try {
      await execFileAsync('git', ['--version'], { timeout: 3000 });
      return true;
    } catch {
      return false;
    }
  }

  private async git(
    args: string[],
    workTree: string,
    extraEnv: Record<string, string> = {},
    timeout = SNAPSHOT_TIMEOUT_MS
  ): Promise<{ stdout: string; stderr: string }> {
    return execFileAsync(
      'git',
      ['-c', 'core.autocrlf=false', '--git-dir=' + this.gitDir, '--work-tree=' + workTree, ...args],
      {
        cwd: workTree,
        env: { ...process.env, ...extraEnv },
        maxBuffer: 50 * 1024 * 1024,
        timeout,
      }
    );
  }

  /** Ensure `.autopsy/` is ignored in the user's real `.git/info/exclude` so `git status` stays clean. */
  ensureRealGitExcludesAutopsy(): void {
    try {
      const dotGit = path.join(this.root, '.git');
      if (!fs.existsSync(dotGit)) return;

      let realGitDir = dotGit;
      const stat = fs.statSync(dotGit);
      if (stat.isFile()) {
        const content = fs.readFileSync(dotGit, 'utf8');
        const m = content.match(/^gitdir:\s*(.+)$/im);
        if (m) {
          realGitDir = path.resolve(this.root, m[1].trim());
        } else {
          return;
        }
      }

      const infoDir = path.join(realGitDir, 'info');
      const excludeFile = path.join(infoDir, 'exclude');
      fs.mkdirSync(infoDir, { recursive: true });
      const existing = fs.existsSync(excludeFile) ? fs.readFileSync(excludeFile, 'utf8') : '';
      if (!existing.split(/\r?\n/).some((line) => line.trim() === '.autopsy/' || line.trim() === '.autopsy')) {
        const sep = existing && !existing.endsWith('\n') ? os.EOL : '';
        fs.writeFileSync(excludeFile, `${existing}${sep}.autopsy/${os.EOL}`, 'utf8');
      }
    } catch {
      // Best effort; never fail snapshot if real .git is read-only
    }
  }

  private findLargeFilesBounded(dir: string, depth = 0, found: string[] = [], budget = { scanned: 0 }): string[] {
    if (depth > 4 || budget.scanned > 1500) return found;
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return found;
    }
    for (const ent of entries) {
      if (budget.scanned > 1500) break;
      budget.scanned++;
      const name = ent.name;
      if (
        name === '.git' ||
        name === '.autopsy' ||
        name === 'node_modules' ||
        name === '.venv' ||
        name === 'venv' ||
        name === 'target' ||
        name === 'dist' ||
        name === 'build'
      ) {
        continue;
      }
      const full = path.join(dir, name);
      if (ent.isDirectory()) {
        this.findLargeFilesBounded(full, depth + 1, found, budget);
      } else if (ent.isFile()) {
        try {
          if (fs.statSync(full).size > MAX_FILE_BYTES) {
            found.push(path.relative(this.root, full).replace(/\\/g, '/'));
          }
        } catch {
          // Ignore unreadable file
        }
      }
    }
    return found;
  }

  private writeShadowExcludes(): void {
    const infoDir = path.join(this.gitDir, 'info');
    fs.mkdirSync(infoDir, { recursive: true });

    const patterns = [...DEFAULT_EXCLUDES, ...this.extraIgnores];
    // Allowlisted .env files are un-ignored via `!pattern`
    for (const allowed of this.envAllowlist) {
      patterns.push(`!${allowed}`);
    }

    const gitignorePath = path.join(this.root, '.gitignore');
    if (fs.existsSync(gitignorePath)) {
      try {
        const lines = fs.readFileSync(gitignorePath, 'utf8').split(/\r?\n/);
        for (const l of lines) {
          const trimmed = l.trim();
          if (trimmed && !trimmed.startsWith('#')) {
            patterns.push(trimmed);
          }
        }
      } catch {
        // Ignore unreadable .gitignore
      }
    }

    const large = this.findLargeFilesBounded(this.root);
    patterns.push(...large);

    fs.writeFileSync(path.join(infoDir, 'exclude'), patterns.join(os.EOL) + os.EOL, 'utf8');
  }

  async init(): Promise<void> {
    if (!(await ShadowRepo.isGitInstalled())) {
      throw new Error('Git is not installed or not on PATH — snapshots cannot be taken.');
    }
    this.ensureRealGitExcludesAutopsy();

    if (!fs.existsSync(this.gitDir)) {
      fs.mkdirSync(this.gitDir, { recursive: true });
      await execFileAsync('git', ['--git-dir=' + this.gitDir, 'init'], { cwd: this.root, timeout: 5000 });
      await execFileAsync('git', ['--git-dir=' + this.gitDir, 'config', 'core.bare', 'false'], {
        cwd: this.root,
        timeout: 5000,
      });
    }
    this.writeShadowExcludes();
  }

  async getSnapshotCount(): Promise<number> {
    if (!fs.existsSync(this.gitDir)) return 0;
    try {
      const { stdout } = await this.git(['rev-list', '--count', 'HEAD'], this.root, {}, 3000);
      return parseInt(stdout.trim(), 10) || 0;
    } catch {
      return 0;
    }
  }

  /** Save the current project state into shadow.git and return its commit SHA. */
  async snapshot(label: string): Promise<string> {
    await this.init();
    const count = await this.getSnapshotCount();
    if (count >= MAX_SNAPSHOTS) {
      // Compact old history by resetting HEAD to a fresh orphan baseline when cap is reached
      try {
        await this.git(['checkout', '--orphan', 'autopsy-compact'], this.root, {}, 4000);
        await this.git(['branch', '-M', 'autopsy-compact', 'main'], this.root, {}, 4000);
      } catch {
        // Non-fatal
      }
    }

    await this.git(['add', '-A'], this.root);
    await this.git(
      [
        '-c',
        'user.name=autopsy',
        '-c',
        'user.email=autopsy@local',
        'commit',
        '--allow-empty',
        '-m',
        label,
      ],
      this.root
    );
    const { stdout } = await this.git(['rev-parse', 'HEAD'], this.root);
    return stdout.trim();
  }

  /** Materialize a snapshot SHA into a temporary folder using an isolated index. */
  async materialize(sha: string, dest: string): Promise<void> {
    fs.mkdirSync(dest, { recursive: true });
    const tempIndex = path.join(os.tmpdir(), `autopsy-index-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    try {
      await this.git(['checkout', '-f', sha, '--', '.'], dest, { GIT_INDEX_FILE: tempIndex }, 10000);
    } finally {
      if (fs.existsSync(tempIndex)) {
        fs.unlinkSync(tempIndex);
      }
    }
  }

  /** Return unified diff between two snapshot SHAs (or empty string if unavailable). */
  async diff(fromSha: string, toSha: string): Promise<string> {
    try {
      const { stdout } = await this.git(['diff', fromSha, toSha], this.root);
      return stdout;
    } catch {
      return '';
    }
  }
}
