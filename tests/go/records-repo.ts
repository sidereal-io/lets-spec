// The Git repository that the tests of lets go records and lets go
// choose-check run in: a temporary one, with a stand-in gh on PATH that
// answers `pr view` from a table, and a stand-in openspec that answers
// `instructions apply` with a fixed state. Each commit sets its author and
// committer dates, and returns its short hash, so no test hard-codes one.
// Not named *.test.ts, so node --test does not run it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { TestContext } from 'node:test';
import { type LetsResult, pinnedEnv, runLets, type StandIn, type StandInRow, standIn, tempDir } from '../support/lets.ts';

export const NAME = 'lets-go-chore';
export const CHANGE = `openspec/changes/${NAME}`;
export const ARCHIVE = `openspec/changes/archive/2026-11-06-${NAME}`;

/** gh's answer for a branch with no pull request. */
export const noPr = (name = NAME): StandInRow => ({
  args: ['pr', 'view', name], prefix: true,
  stderr: `no pull requests found for branch "${name}"\n`, code: 1,
});

/** gh's answer for a branch whose pull request is `number`, with `body`: open, ready for review and based on `main`, unless `more` says otherwise. */
export const pr = (number: number, body: string, name = NAME, more: { state?: string; isDraft?: boolean; baseRefName?: string } = {}): StandInRow => ({
  args: ['pr', 'view', name], prefix: true,
  stdout: `${JSON.stringify({ number, body, state: 'OPEN', isDraft: false, baseRefName: 'main', ...more })}\n`,
});

/** openspec's answer to `instructions apply`: the change state `state`. */
export const changeState = (state: string, more: Record<string, unknown> = {}): StandInRow => ({
  args: ['instructions', 'apply'], prefix: true,
  stdout: `${JSON.stringify({ state, ...more })}\n`,
});

export interface Repo {
  root: string;
  /** The folder of the stand-ins, first on `PATH`. */
  bin: string;
  /** The stand-in `gh`, as the last `answer` left it. */
  gh: StandIn;
  /** Replaces the stand-in `gh`'s table with `rows`, for a body that names a commit made after the repository. */
  answer(rows: StandInRow[]): void;
  /** The stand-in `openspec`, as the last `state` left it. It says `ready` until then. */
  openspec: StandIn;
  /** Replaces the stand-in `openspec`'s table with `rows`. */
  state(rows: StandInRow[]): void;
  /** Writes `files`, and commits them, authored on `author` and committed on `committer` (the author date when absent). With `empty`, the commit may change no file. Returns the short hash. */
  commit(message: string, files: Record<string, string>, author: string, committer?: string, options?: { empty?: boolean }): string;
  /** Moves `from` to `to` with `git mv`, and commits it on `date`. Returns the short hash. */
  move(message: string, from: string, to: string, date: string): string;
  /** Runs `lets go records <args>`, `NAME` when absent. */
  records(...args: string[]): Promise<LetsResult>;
  /** Runs `lets <args>` in the repository, with the stand-in `gh`. */
  lets(...args: string[]): Promise<LetsResult>;
}

/**
 * A new repository with one commit that touches no change, and a stand-in
 * `gh` that answers from `rows`.
 */
export function repo(t: TestContext, rows: StandInRow[]): Repo {
  const root = tempDir(t);
  const bin = tempDir(t);
  let gh = standIn(bin, 'gh', rows);
  let openspec = standIn(bin, 'openspec', [changeState('ready')]);
  const run = (env: Record<string, string>, ...args: string[]) => {
    const result = spawnSync('git', args, { cwd: root, env: pinnedEnv(env), encoding: 'utf8' });
    assert.equal(result.status, 0, `git ${args.join(' ')}: ${result.stderr}`);
    return result.stdout.trim();
  };
  const dated = (author: string, committer = author) => ({ GIT_AUTHOR_DATE: `${author}T12:00:00Z`, GIT_COMMITTER_DATE: `${committer}T12:00:00Z` });
  run({}, 'init', '--quiet', '--initial-branch', NAME);
  writeFileSync(join(root, 'README.md'), 'app\n');
  run({}, 'add', '.');
  run(dated('2026-11-01'), 'commit', '--quiet', '-m', 'chore: start');
  return {
    root,
    bin,
    get gh() { return gh; },
    answer(next) { gh = standIn(bin, 'gh', next); },
    get openspec() { return openspec; },
    state(next) { openspec = standIn(bin, 'openspec', next); },
    commit(message, files, author, committer, { empty = false } = {}) {
      for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(join(root, path)), { recursive: true });
        writeFileSync(join(root, path), text);
      }
      run({}, 'add', '.');
      run(dated(author, committer), 'commit', '--quiet', ...(empty ? ['--allow-empty'] : []), '-m', message);
      return run({}, 'log', '-1', '--format=%h');
    },
    move(message, from, to, date) {
      mkdirSync(dirname(join(root, to)), { recursive: true });
      run({}, 'mv', from, to);
      run(dated(date), 'commit', '--quiet', '-m', message);
      return run({}, 'log', '-1', '--format=%h');
    },
    records: (...args) => runLets(['go', 'records', ...(args.length === 0 ? [NAME] : args)], { cwd: root, standIns: bin }),
    lets: (...args) => runLets(args, { cwd: root, standIns: bin }),
  };
}

/** The records a run printed. Asserts exit 0, an empty stderr and exactly one line on stdout. */
export function printed(result: LetsResult): Record<string, unknown> {
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /^[^\n]*\n$/, 'stdout is exactly one line');
  const value = JSON.parse(result.stdout);
  stepsAgree(value);
  return value;
}

export const STEP_ORDER = ['plan', 'review-plan', 'build-contracts', 'test', 'build', 'review-build'];

// The invariant of the scenario *Every entry agrees with the done key*,
// checked on every output that a test reads through printed, so each fixture
// repository checks it.
export function stepsAgree(value: Record<string, unknown>): void {
  const entries = value.steps as { step: string; done: boolean; line: string | null }[];
  const answers = value.done as Record<string, boolean>;
  const found = value.disagreements as { row: string; found: string }[];
  assert.deepEqual(entries.map((entry) => entry.step), STEP_ORDER, 'the steps key lists the six steps in order');
  const nullRecord = new Set(found.filter((d) => d.row === 'null-record').flatMap((d) => d.found.split(', ')));
  for (const entry of entries) {
    assert.equal(entry.done, answers[entry.step], `${entry.step}: done equals the done key`);
    const lineNull = !entry.done
      || nullRecord.has(entry.step)
      || (entry.step === 'review-plan' && found.some((d) => d.row === 'archive-without-plan-review'))
      || (entry.step === 'review-build' && found.some((d) => d.row === 'archive-not-ready' && d.found === 'no pull request'));
    assert.equal(entry.line === null, lineNull, `${entry.step}: line ${JSON.stringify(entry.line)} with done ${entry.done} and disagreements ${JSON.stringify(found)}`);
  }
}

/** A pull request body whose `## Plan review` section says `Reviewed: <sha>` and `- **Verdict:** <verdict>`, then holds `lines`. */
export const reviewBody = (sha: string, verdict: string, ...lines: string[]) => ['Closes #268', '', '## Plan review', '', `Reviewed: ${sha}`, '',
  '- **Reviewer:** codex/gpt-5, fresh session, independent: yes', `- **Verdict:** ${verdict}`, ...lines, '', '## Code review', '', 'Pending.', ''].join('\n');
