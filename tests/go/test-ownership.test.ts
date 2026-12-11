// lets go test-ownership, run as a program in a temporary Git repository.
// Each repository starts with one commit on main, then a branch named
// change. Every trailer is built from the constants records.ts exports
// (ADR-047), and each expected short hash is read back from the
// repository, so no hash is hard-coded.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { CONTRACTS_TRAILER_VALUE, STEP_TRAILER_KEY, TEST_TRAILER_VALUE } from '../../lets/src/go/records.ts';
import { type LetsResult, pinnedEnv, runLets, tempDir } from '../support/lets.ts';

const TEST_TRAILER = `${STEP_TRAILER_KEY}: ${TEST_TRAILER_VALUE}`;
const CONTRACTS_TRAILER = `${STEP_TRAILER_KEY}: ${CONTRACTS_TRAILER_VALUE}`;

/** A commit message: `subject`, a body, then `trailers` as its last paragraph. */
const message = (subject: string, ...trailers: string[]) => [subject, '', 'The body.', ...(trailers.length > 0 ? ['', ...trailers] : [])].join('\n');

interface Repo {
  root: string;
  /** Runs git in the repository and returns its trimmed stdout. Fails the test when git fails. */
  git(...args: string[]): string;
  /** Writes `files`, removes each path in `remove`, and commits all of it with `text` as the message. Returns the short hash. */
  commit(text: string, files: Record<string, string>, remove?: string[]): string;
  /** Moves `from` to `to` with `git mv`, and commits it. Returns the short hash. */
  move(text: string, from: string, to: string): string;
  /** Runs `lets go test-ownership <args>` in the repository. */
  ownership(...args: string[]): Promise<LetsResult>;
}

/** A new repository: one commit on main, then the branch change checked out. */
function repo(t: TestContext): Repo {
  const root = tempDir(t);
  let tick = 0;
  const git = (...args: string[]) => {
    // Each commit gets a later date, so --topo-order never has to break a tie.
    const date = `2026-12-01T12:00:${String(tick).padStart(2, '0')}Z`;
    const result = spawnSync('git', args, { cwd: root, env: pinnedEnv({ GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date }), encoding: 'utf8' });
    assert.equal(result.status, 0, `git ${args.join(' ')}: ${result.stderr}`);
    return result.stdout.trim();
  };
  const commit = (text: string) => {
    tick++;
    git('commit', '--quiet', '--allow-empty', '-m', text);
    return git('log', '-1', '--format=%h');
  };
  git('init', '--quiet', '--initial-branch', 'main');
  writeFileSync(join(root, 'README.md'), 'app\n');
  git('add', '.');
  commit('chore: start');
  git('switch', '--quiet', '-c', 'change');
  return {
    root,
    git,
    commit(text, files, remove = []) {
      for (const [path, content] of Object.entries(files)) {
        mkdirSync(dirname(join(root, path)), { recursive: true });
        writeFileSync(join(root, path), content);
      }
      for (const path of remove) rmSync(join(root, path));
      git('add', '--all');
      return commit(text);
    },
    move(text, from, to) {
      mkdirSync(dirname(join(root, to)), { recursive: true });
      git('mv', from, to);
      return commit(text);
    },
    ownership: (...args) => runLets(['go', 'test-ownership', ...args], { cwd: root }),
  };
}

/** The object a run printed. Asserts exit 0, an empty stderr and exactly one line on stdout. */
function printed(result: LetsResult): Record<string, unknown> {
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /^[^\n]*\n$/, 'stdout is exactly one line');
  return JSON.parse(result.stdout);
}

/** Asserts that a run failed with `code`, printed nothing to stdout, and named `named` on stderr. */
function refused(result: LetsResult, code: number, named?: string): void {
  assert.equal(result.code, code, result.output);
  assert.equal(result.stdout, '');
  if (named !== undefined) assert.ok(result.stderr.includes(named), `stderr names ${named}: ${result.stderr}`);
}

describe('base', () => {
  test('base: without --base, it exits 2 and names --base', async (t) => {
    const r = repo(t);
    refused(await r.ownership(), 2, '--base');
  });

  test('base: a base git cannot find exits 2 and names it', async (t) => {
    const r = repo(t);
    refused(await r.ownership('--base', 'no-such-branch'), 2, 'no-such-branch');
  });

  test('base: a base that starts with - exits 2 and names it, without reading it as an option', async (t) => {
    const r = repo(t);
    refused(await r.ownership('--base=--all'), 2, '--all');
  });

  test('base: a base that names a file, not a commit, exits 2', async (t) => {
    const r = repo(t);
    refused(await r.ownership('--base', 'HEAD:README.md'), 2, 'HEAD:README.md');
  });

  test('base: outside a git repository, it exits 4', async (t) => {
    refused(await runLets(['go', 'test-ownership', '--base', 'main'], { cwd: tempDir(t) }), 4);
  });
});

void message;
void TEST_TRAILER;
void CONTRACTS_TRAILER;
void printed;
