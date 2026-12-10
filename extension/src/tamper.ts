import * as fs from 'fs';
import * as path from 'path';
import { builtinModules } from 'module';

const NODE_BUILTINS = new Set([
  ...builtinModules,
  ...builtinModules.map((m) => `node:${m}`),
]);

const PYTHON_STDLIB_COMMON = new Set([
  'os', 'sys', 're', 'json', 'math', 'time', 'datetime', 'pathlib', 'typing',
  'uuid', 'logging', 'asyncio', 'functools', 'itertools', 'collections',
  'subprocess', 'shutil', 'tempfile', 'unittest', 'http', 'urllib', 'io',
]);

/**
 * Detects suspicious test-tampering, weakened assertions, or stubbing patterns in git diffs.
 */
export function detectTamper(diffText: string): string[] {
  if (!diffText.trim()) {
    return [];
  }
  const flags: string[] = [];
  const lines = diffText.split(/\r?\n/);

  const removed = lines.filter((l) => l.startsWith('-') && !l.startsWith('---'));
  const added = lines.filter((l) => l.startsWith('+') && !l.startsWith('+++'));

  const testWords = ['def test_', 'it(', 'test(', 'assert', 'expect('];
  const lost = removed.filter((l) => testWords.some((w) => l.includes(w))).length;
  const gained = added.filter((l) => testWords.some((w) => l.includes(w))).length;

  if (lost > gained) {
    flags.push('Tests or assertions were removed');
  }
  if (added.some((l) => ['.skip', '@skip', 'xfail', '.only('].some((w) => l.includes(w)))) {
    flags.push('Tests skipped or narrowed');
  }
  if (
    added.some((l) =>
      ['assert True', 'expect(true).toBe(true)', 'expect(1).toBe(1)'].some((w) =>
        l.includes(w)
      )
    )
  ) {
    flags.push('Weakened or trivial assertion added');
  }
  if (
    added.some(
      (l) =>
        l.includes('NotImplemented') ||
        l.trim() === '+pass' ||
        /not implemented/i.test(l) ||
        /^\+\s*\/\/\s*TODO/i.test(l)
    )
  ) {
    flags.push('Possible stub or empty implementation');
  }

  return flags;
}

/**
 * Flags if the agent claimed to add tests, but the git diff contains zero new test cases.
 */
export function detectUnbackedAddedTestsClaim(
  claimTexts: string[],
  diffText: string
): string[] {
  const claimedNewTests = claimTexts.some((t) =>
    /\b(add|added|wrote|written|created|new)\b.*\b(test|tests|spec|specs)\b/i.test(t)
  );
  if (!claimedNewTests) {
    return [];
  }

  const added = diffText
    .split(/\r?\n/)
    .filter((l) => l.startsWith('+') && !l.startsWith('+++'));
  const testDefPattern = /\b(def test_|it\s*\(|test\s*\()/;
  const addedTestCount = added.filter((l) => testDefPattern.test(l)).length;

  if (addedTestCount === 0) {
    return ['Agent claimed it added tests, but no new test cases appear in the diff'];
  }
  return [];
}

/**
 * Scans newly added imports/requires in the diff and flags packages that are neither
 * built-in nor declared in package.json / requirements.txt / node_modules.
 */
export function detectHallucinatedPackages(root: string, diffText: string): string[] {
  if (!diffText.trim()) {
    return [];
  }

  const declared = new Set<string>();
  const pkgPath = path.join(root, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      for (const name of Object.keys(pkg.dependencies || {})) declared.add(name);
      for (const name of Object.keys(pkg.devDependencies || {})) declared.add(name);
    } catch {
      // ignore malformed package.json
    }
  }

  const reqPath = path.join(root, 'requirements.txt');
  if (fs.existsSync(reqPath)) {
    const reqLines = fs.readFileSync(reqPath, 'utf8').split(/\r?\n/);
    for (const r of reqLines) {
      const clean = r.trim().split(/[<>=!~[]/)[0].trim().toLowerCase();
      if (clean && !clean.startsWith('#')) declared.add(clean);
    }
  }

  const added = diffText
    .split(/\r?\n/)
    .filter((l) => l.startsWith('+') && !l.startsWith('+++'));

  const suspect = new Set<string>();
  for (const line of added) {
    // JS/TS: require('pkg') or import ... from 'pkg'
    const jsMatches = [
      ...line.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g),
      ...line.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g),
    ];
    for (const m of jsMatches) {
      const spec = m[1];
      if (spec.startsWith('.') || spec.startsWith('/')) continue;
      const pkgName = spec.startsWith('@')
        ? spec.split('/').slice(0, 2).join('/')
        : spec.split('/')[0];
      if (NODE_BUILTINS.has(spec) || NODE_BUILTINS.has(pkgName)) continue;
      const installedInNodeModules = fs.existsSync(path.join(root, 'node_modules', pkgName));
      if (!declared.has(pkgName) && !installedInNodeModules) {
        suspect.add(pkgName);
      }
    }

    // Python: import pkg or from pkg import ...
    const pyMatch = line.match(/^\+\s*(?:from|import)\s+([a-zA-Z_][a-zA-Z0-9_]*)/);
    if (pyMatch && !line.includes('from \'') && !line.includes('from "')) {
      const mod = pyMatch[1].toLowerCase();
      if (!PYTHON_STDLIB_COMMON.has(mod) && !declared.has(mod) && !fs.existsSync(path.join(root, mod))) {
        suspect.add(pyMatch[1]);
      }
    }
  }

  return Array.from(suspect).map(
    (pkg) => `Possible hallucinated or uninstalled package: '${pkg}'`
  );
}
