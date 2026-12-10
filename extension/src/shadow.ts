import { execFile } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const execFileAsync = promisify(execFile);

/**
 * ShadowRepo maintains a hidden bare-layout git repository at `.autopsy/shadow.git`
 * so Agent Autopsy can capture workspace snapshots after every edit burst without
 * touching the developer's real `.git` history.
 */
export class ShadowRepo {
  public readonly gitDir: string;

  constructor(public readonly root: string) {
    this.gitDir = path.join(root, '.autopsy', 'shadow.git');
  }

  private async git(
    args: string[],
    workTree: string,
    extraEnv: Record<string, string> = {}
  ): Promise<{ stdout: string; stderr: string }> {
    return execFileAsync(
      'git',
      ['--git-dir=' + this.gitDir, '--work-tree=' + workTree, ...args],
      {
        cwd: workTree,
        env: { ...process.env, ...extraEnv },
        maxBuffer: 50 * 1024 * 1024,
      }
    );
  }

  async init(): Promise<void> {
    if (fs.existsSync(this.gitDir)) {
      return;
    }
    fs.mkdirSync(this.gitDir, { recursive: true });
    await execFileAsync('git', ['--git-dir=' + this.gitDir, 'init'], { cwd: this.root });
    await execFileAsync('git', ['--git-dir=' + this.gitDir, 'config', 'core.bare', 'false'], {
      cwd: this.root,
    });

    const infoDir = path.join(this.gitDir, 'info');
    fs.mkdirSync(infoDir, { recursive: true });
    fs.writeFileSync(
      path.join(infoDir, 'exclude'),
      [
        '.autopsy/',
        '.git/',
        'node_modules/',
        '.venv/',
        '__pycache__/',
        'out/',
        'dist/',
      ].join(os.EOL),
      'utf8'
    );
  }

  /** Save the current project state into shadow.git and return its commit SHA. */
  async snapshot(label: string): Promise<string> {
    await this.init();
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
    const tempIndex = path.join(os.tmpdir(), `autopsy-index-${Date.now()}`);
    try {
      await this.git(['checkout', '-f', sha, '--', '.'], dest, { GIT_INDEX_FILE: tempIndex });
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
