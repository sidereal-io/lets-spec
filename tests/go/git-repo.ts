// Shared Git repository fixture for tests of `lets go` commands: a real bare
// origin remote, a transparent `git` wrapper that logs calls and can inject
// failures or pre-command actions, and stand-in `gh repo view` rows. Not named
// *.test.ts, so node --test does not run it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { accessSync, chmodSync, constants, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import type { TestContext } from 'node:test';
import { pinnedEnv, type StandInRow, tempDir } from '../support/lets.ts';

/** Finds the real `git` executable on this process's `PATH`. */
export function findRealGit(): string {
  for (const folder of (process.env.PATH ?? '').split(delimiter).filter((f) => f !== '')) {
    const candidate = join(folder, 'git');
    try {
      accessSync(candidate, constants.X_OK);
      if (statSync(candidate).isFile()) return resolve(candidate);
    } catch {}
  }
  throw new Error('git is not on PATH');
}

export const REAL_GIT = findRealGit();

/** Stand-in rows for `gh repo view` reporting `branch` as the default branch. */
export function repoView(branch = 'main'): StandInRow[] {
  return [
    { args: ['repo', 'view', '--json', 'defaultBranchRef', '--jq', '.defaultBranchRef.name'], stdout: `${branch}\n` },
    { args: ['repo', 'view', '--jq', '.defaultBranchRef.name', '--json', 'defaultBranchRef'], stdout: `${branch}\n` },
    { args: ['repo', 'view', '--json', 'defaultBranchRef', '-q', '.defaultBranchRef.name'], stdout: `${branch}\n` },
    { args: ['repo', 'view', '--json', 'defaultBranchRef'], prefix: true, stdout: `${JSON.stringify({ defaultBranchRef: { name: branch } })}\n` },
  ];
}

/** One rule for `wrapGit`: matches a git subcommand (and optional required args) to fail or act before running. */
export interface GitRule {
  /** The git subcommand, such as `fetch`, `ls-remote`, `worktree` or `branch`. */
  sub: string;
  /** Every argument in this list must appear after the subcommand for the rule to match. */
  includes?: string[];
  /** When set, the wrapper prints `stderr` and exits `code` (128 when absent) without running real git. */
  stderr?: string;
  code?: number;
  /** When set, runs real git with these args in the call's cwd before delegating the original call. */
  before?: string[];
  /** When true, the rule fires at most once. */
  once?: boolean;
}

export interface GitWrapper {
  calls(): string[][];
  cwds(): string[];
  fail(subcommand: string, stderr: string, code?: number): void;
  rule(rule: GitRule): void;
}

/** Writes a transparent `git` wrapper in `bin` that logs args and delegates to the real `git`. */
export function wrapGit(bin: string): GitWrapper {
  const logFile = join(bin, '.git.log');
  const rulesFile = join(bin, '.git.rules.json');
  const script = join(bin, 'git');
  writeFileSync(rulesFile, '[]');
  writeFileSync(script, `#!${process.execPath}
const fs = process.getBuiltinModule('node:fs');
const { spawnSync } = process.getBuiltinModule('node:child_process');
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(logFile)}, JSON.stringify({ args, cwd: process.cwd() }) + '\\n');
const WITH_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--super-prefix', '--config-env']);
let subIndex = -1;
for (let i = 0; i < args.length; i++) {
  if (WITH_VALUE.has(args[i])) { i++; continue; }
  if (args[i].startsWith('-')) continue;
  subIndex = i;
  break;
}
const sub = subIndex === -1 ? undefined : args[subIndex];
const rest = subIndex === -1 ? [] : args.slice(subIndex + 1);
const rules = JSON.parse(fs.readFileSync(${JSON.stringify(rulesFile)}, 'utf8'));
const matchIdx = sub === undefined ? -1 : rules.findIndex((r) =>
  r.sub === sub && (r.includes ?? []).every((arg) => rest.includes(arg)));
if (matchIdx !== -1) {
  const rule = rules[matchIdx];
  if (rule.once) {
    rules.splice(matchIdx, 1);
    fs.writeFileSync(${JSON.stringify(rulesFile)}, JSON.stringify(rules));
  }
  if (rule.before) {
    const prefix = args[0] === '-C' && args[1] !== undefined ? ['-C', args[1]] : [];
    spawnSync(${JSON.stringify(REAL_GIT)}, [...prefix, ...rule.before], { stdio: 'ignore' });
  }
  if (rule.stderr !== undefined || rule.code !== undefined) {
    if (rule.stderr) process.stderr.write(rule.stderr);
    process.exit(rule.code ?? 128);
  }
}
const res = spawnSync(${JSON.stringify(REAL_GIT)}, args, { stdio: 'inherit' });
if (res.error) {
  process.stderr.write(res.error.message + '\\n');
  process.exit(127);
}
process.exit(res.status ?? 1);
`);
  chmodSync(script, 0o755);
  const readLog = (): { args: string[]; cwd: string }[] => (existsSync(logFile)
    ? readFileSync(logFile, 'utf8').split('\n').filter((l) => l !== '').map((l) => JSON.parse(l))
    : []);
  const addRule = (rule: GitRule) => {
    const current = JSON.parse(readFileSync(rulesFile, 'utf8')) as GitRule[];
    current.push(rule);
    writeFileSync(rulesFile, JSON.stringify(current));
  };
  return {
    calls: () => readLog().map((e) => e.args),
    cwds: () => readLog().map((e) => e.cwd),
    fail(subcommand, stderr, code = 128) {
      addRule({ sub: subcommand, stderr, code });
    },
    rule: addRule,
  };
}

/** Runs real `git` in `cwd` with the pinned environment, asserting exit 0. */
export function runRealGit(cwd: string, ...args: string[]): string {
  const res = spawnSync(REAL_GIT, args, { cwd, env: pinnedEnv(), encoding: 'utf8' });
  assert.equal(res.status, 0, `git ${args.join(' ')} in ${cwd}: ${res.stderr}`);
  return res.stdout.trim();
}

/** Pushes a new commit onto `branch` in bare `origin` from a separate clone, returning the full commit hash. */
export function pushToOrigin(
  t: TestContext,
  origin: string,
  branch: string,
  files: Record<string, string> = { 'remote.txt': `${branch}-${Date.now()}\n` },
  message = `chore: update ${branch}`,
): string {
  const clone = tempDir(t);
  runRealGit(clone, 'clone', '--quiet', origin, '.');
  const exists = spawnSync(REAL_GIT, ['show-ref', '--verify', '--quiet', `refs/remotes/origin/${branch}`], { cwd: clone, env: pinnedEnv() }).status === 0;
  if (exists) runRealGit(clone, 'switch', '--quiet', branch);
  else runRealGit(clone, 'switch', '--quiet', '-c', branch);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(clone, path)), { recursive: true });
    writeFileSync(join(clone, path), content);
  }
  runRealGit(clone, 'add', '.');
  runRealGit(clone, 'commit', '--quiet', '-m', message);
  runRealGit(clone, 'push', '--quiet', 'origin', branch);
  return runRealGit(clone, 'rev-parse', 'HEAD');
}
