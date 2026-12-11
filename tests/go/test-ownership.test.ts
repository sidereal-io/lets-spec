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

describe('test commits', () => {
  test('test commits: one test commit, with its co-author, and the files it added and modified', async (t) => {
    const r = repo(t);
    r.commit('feat: add the contract', { 'src/export.ts': 'export {};\n', 'tests/support/fixtures.ts': 'a\n' });
    const sha = r.commit(message('test: cover the export', TEST_TRAILER, 'Co-Authored-By: gpt/gpt-6-luna'),
      { 'tests/export.test.ts': 'test\n', 'tests/support/fixtures.ts': 'b\n' });
    assert.deepEqual(printed(await r.ownership('--base', 'main')), {
      'test-commits': [{ commit: sha, subject: 'test: cover the export', 'co-authored-by': ['gpt/gpt-6-luna'] }],
      files: ['tests/export.test.ts', 'tests/support/fixtures.ts'],
      flagged: [],
    });
  });

  test('test commits: the same family as the builder, and only the trailer decides', async (t) => {
    const r = repo(t);
    const coAuthor = 'Co-Authored-By: claude/claude-opus-5-5';
    r.commit(message('feat: add the contract', coAuthor), { 'src/export.ts': 'a\n' });
    const sha = r.commit(message('test: cover the export', TEST_TRAILER, coAuthor), { 'tests/export.test.ts': 'test\n' });
    r.commit(message('feat: export', coAuthor), { 'src/export.ts': 'b\n' });
    const line = printed(await r.ownership('--base', 'main'));
    assert.deepEqual(line['test-commits'], [{ commit: sha, subject: 'test: cover the export', 'co-authored-by': ['claude/claude-opus-5-5'] }]);
  });

  test('test commits: the trailer in a paragraph that another follows does not count', async (t) => {
    const r = repo(t);
    r.commit(['test: cover the export', '', TEST_TRAILER, '', 'A closing paragraph.'].join('\n'), { 'tests/export.test.ts': 'test\n' });
    assert.deepEqual(printed(await r.ownership('--base', 'main')), { 'test-commits': [], files: [], flagged: [] });
  });

  test('test commits: the key in another case counts', async (t) => {
    const r = repo(t);
    const sha = r.commit(message('test: cover the export', `${STEP_TRAILER_KEY.toLowerCase()}: ${TEST_TRAILER_VALUE}`), { 'tests/export.test.ts': 'test\n' });
    assert.deepEqual((printed(await r.ownership('--base', 'main'))['test-commits'] as { commit: string }[]).map(({ commit }) => commit), [sha]);
  });

  test('test commits: a value other than exactly test does not count', async (t) => {
    const r = repo(t);
    r.commit(message('test: cover the export', `${STEP_TRAILER_KEY}: ${TEST_TRAILER_VALUE}s`), { 'tests/export.test.ts': 'test\n' });
    assert.deepEqual(printed(await r.ownership('--base', 'main')), { 'test-commits': [], files: [], flagged: [] });
  });

  test('test commits: co-authors in the message\'s order, and an empty list when there is none', async (t) => {
    const r = repo(t);
    const first = r.commit(message('test: one', TEST_TRAILER), { 'tests/a.test.ts': 'a\n' });
    const second = r.commit(message('test: two', 'Co-Authored-By: b/two', TEST_TRAILER, 'Co-Authored-By: a/one'), { 'tests/b.test.ts': 'b\n' });
    assert.deepEqual(printed(await r.ownership('--base', 'main'))['test-commits'], [
      { commit: first, subject: 'test: one', 'co-authored-by': [] },
      { commit: second, subject: 'test: two', 'co-authored-by': ['b/two', 'a/one'] },
    ]);
  });

  test('test commits: a file the test commit only deleted is not listed', async (t) => {
    const r = repo(t);
    r.commit('chore: an old test', { 'tests/old.test.ts': 'old\n' });
    r.commit(message('test: replace the test', TEST_TRAILER), { 'tests/new.test.ts': 'new\n' }, ['tests/old.test.ts']);
    assert.deepEqual(printed(await r.ownership('--base', 'main')).files, ['tests/new.test.ts']);
  });

  test('test commits: a test commit before a later contracts round still counts', async (t) => {
    const r = repo(t);
    const sha = r.commit(message('test: cover the export', TEST_TRAILER), { 'tests/export.test.ts': 'test\n' });
    r.commit(message('feat: the contracts again', CONTRACTS_TRAILER), { 'src/export.ts': 'export {};\n' });
    const line = printed(await r.ownership('--base', 'main'));
    assert.deepEqual((line['test-commits'] as { commit: string }[]).map(({ commit }) => commit), [sha]);
    assert.deepEqual(line.files, ['tests/export.test.ts']);
  });

  test('test commits: a test commit reachable from the base is left out', async (t) => {
    const r = repo(t);
    r.commit(message('test: cover the export', TEST_TRAILER), { 'tests/export.test.ts': 'test\n' });
    r.git('branch', '--force', 'main', 'HEAD');
    r.commit('feat: export', { 'tests/export.test.ts': 'changed\n' });
    assert.deepEqual(printed(await r.ownership('--base', 'main')), { 'test-commits': [], files: [], flagged: [] });
  });

  test('test commits: a merge commit is left out, though it carries the trailer', async (t) => {
    const r = repo(t);
    r.git('switch', '--quiet', '-c', 'side');
    r.commit('feat: side', { 'src/side.ts': 'side\n' });
    r.git('switch', '--quiet', 'change');
    r.commit('feat: main line', { 'src/main.ts': 'main\n' });
    r.git('merge', '--quiet', '--no-ff', '-m', message('Merge side', TEST_TRAILER), 'side');
    assert.deepEqual(printed(await r.ownership('--base', 'main'))['test-commits'], []);
  });

  test('test commits: a base that is HEAD prints three empty lists', async (t) => {
    const r = repo(t);
    const result = await r.ownership('--base', 'change');
    assert.equal(result.stdout, '{"test-commits":[],"files":[],"flagged":[]}\n');
    printed(result);
  });
});
