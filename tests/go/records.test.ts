// lets go records, run as a program in a temporary Git repository, with a
// stand-in gh on PATH that answers `pr view` from a table, and a stand-in
// openspec that answers `instructions apply` with a fixed state. Each commit sets
// its author and committer dates, and each expected short hash is read back
// from the repository, so no hash is hard-coded.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { CONTRACTS_TRAILER_VALUE, ISSUE_KIND_KEY, STEP_TRAILER_KEY, TEST_TRAILER_VALUE } from '../../lets/src/go/records.ts';
import { addEvents, CLOSED, confirmed, ended, eventsOf, recordText, started, writeRun } from './assignment-record.ts';
import { git, type LetsResult, pinnedEnv, repo as repoRoot, runLets, type StandIn, type StandInRow, standIn, tempDir, unstartable } from '../support/lets.ts';

const NAME = 'lets-go-chore';

/** gh's answer for a branch with no pull request. */
const noPr = (name = NAME): StandInRow => ({
  args: ['pr', 'view', name], prefix: true,
  stderr: `no pull requests found for branch "${name}"\n`, code: 1,
});

/** gh's answer for a branch whose pull request is `number`, with `body`: open and ready for review, unless `more` says otherwise. */
const pr = (number: number, body: string, name = NAME, more: { state?: string; isDraft?: boolean } = {}): StandInRow => ({
  args: ['pr', 'view', name], prefix: true,
  stdout: `${JSON.stringify({ number, body, state: 'OPEN', isDraft: false, ...more })}\n`,
});

/** openspec's answer to `instructions apply`: the change state `state`. */
const changeState = (state: string, more: Record<string, unknown> = {}): StandInRow => ({
  args: ['instructions', 'apply'], prefix: true,
  stdout: `${JSON.stringify({ state, ...more })}\n`,
});

interface Repo {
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
function repo(t: TestContext, rows: StandInRow[]): Repo {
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
function printed(result: LetsResult): Record<string, unknown> {
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /^[^\n]*\n$/, 'stdout is exactly one line');
  const value = JSON.parse(result.stdout);
  stepsAgree(value);
  return value;
}

const STEP_ORDER = ['plan', 'review-plan', 'build-contracts', 'test', 'build', 'review-build'];

// The invariant of the scenario *Every entry agrees with the done key*,
// checked on every output that a test in this file reads, so each fixture
// repository checks it.
function stepsAgree(value: Record<string, unknown>): void {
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

describe('a new change', () => {
  test('a new change with no commit, no archive and no pull request prints six null records, nothing done, six steps and no disagreement', async (t) => {
    const r = repo(t, [noPr()]);
    const result = await r.records();
    assert.equal(result.code, 0, result.output);
    assert.equal(result.stderr, '');
    assert.equal(result.stdout, '{"plan":null,"review-plan":null,"build-contracts":null,"test":null,"build":null,"review-build":null,'
      + '"done":{"plan":false,"review-plan":false,"build-contracts":false,"test":false,"build":false,"review-build":false},'
      + '"steps":['
      + '{"step":"plan","done":false,"skill":"lets-plan","for":"plan","session":"lets-go-chore-plan","line":null,"settled":false},'
      + '{"step":"review-plan","done":false,"skill":"lets-review-plan","for":"plan","session":"lets-go-chore-review-plan","line":null,"settled":false},'
      + '{"step":"build-contracts","done":false,"skill":"lets-build","for":"build","session":"lets-go-chore-build-contracts","line":null,"settled":false},'
      + '{"step":"test","done":false,"skill":"lets-test","for":"test","session":"lets-go-chore-test","line":null,"settled":false},'
      + '{"step":"build","done":false,"skill":"lets-build","for":"build","session":"lets-go-chore-build","line":null,"settled":false},'
      + '{"step":"review-build","done":false,"skill":"lets-review-build","for":"build","session":"lets-go-chore-review-build","line":null,"settled":false}'
      + '],"disagreements":[],"pull-request":null}\n');
  });

  test('every step has a record: ten keys in order, with plan, review-plan, build and review-build non-null', async (t) => {
    const r = repo(t, []);
    const sha = r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    r.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    r.move('chore: archive', CHANGE, ARCHIVE, '2026-11-06');
    r.answer([pr(167, `## Plan review\n\nReviewed: ${sha}\n- **Verdict:** APPROVE\n\n## Code review\n\nReviewed: x\n`)]);
    const records = printed(await r.records());
    assert.deepEqual(Object.keys(records), ['plan', 'review-plan', 'build-contracts', 'test', 'build', 'review-build', 'done', 'steps', 'disagreements', 'pull-request']);
    for (const key of ['plan', 'review-plan', 'build', 'review-build']) assert.notEqual(records[key], null, key);
  });

  test('a new change: the command leaves the tree, HEAD and the pull request as they were', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: brainstorm', { [`openspec/changes/${NAME}/proposal.md`]: 'p\n' }, '2026-11-02');
    const head = git(r.root, 'rev-parse', 'HEAD').stdout;
    printed(await r.records());
    assert.equal(git(r.root, 'status', '--porcelain').stdout, '');
    assert.equal(git(r.root, 'rev-parse', 'HEAD').stdout, head);
    assert.equal(r.gh.calls().length, 1);
    for (const call of r.gh.calls()) assert.deepEqual(call.slice(0, 2), ['pr', 'view']);
    for (const call of r.openspec.calls()) assert.deepEqual(call.slice(0, 2), ['instructions', 'apply']);
  });

  test('a new change: gh is asked for the number, body, state and draft flag in one call', async (t) => {
    const r = repo(t, [noPr()]);
    printed(await r.records());
    assert.deepEqual(r.gh.calls(), [['pr', 'view', NAME, '--json', 'number,body,state,isDraft']]);
  });
});

describe('pull-request key', () => {
  for (const state of ['OPEN', 'MERGED', 'CLOSED']) {
    test(`the pull-request key is ${state} when gh says the state is ${state}`, async (t) => {
      const r = repo(t, [pr(167, '', NAME, { state })]);
      const records = printed(await r.records());
      assert.equal(records['pull-request'], state);
      assert.deepEqual(Object.keys(records), ['plan', 'review-plan', 'build-contracts', 'test', 'build', 'review-build', 'done', 'steps', 'disagreements', 'pull-request']);
      assert.deepEqual(Object.keys(records.done as object), ['plan', 'review-plan', 'build-contracts', 'test', 'build', 'review-build']);
    });
  }

  test('the pull-request key is null when gh finds no pull request', async (t) => {
    const r = repo(t, [noPr()]);
    assert.equal(printed(await r.records())['pull-request'], null);
  });

  test('the pull-request key: gh JSON without a string state or a boolean isDraft fails', async (t) => {
    for (const value of [{ number: 167, body: '', isDraft: false }, { number: 167, body: '', state: 'OPEN', isDraft: 'no' }]) {
      const r = repo(t, [{ args: ['pr', 'view'], prefix: true, stdout: `${JSON.stringify(value)}\n` }]);
      const result = await r.records();
      assert.equal(result.code, 4, result.output);
      assert.equal(result.stdout, '');
      assert.match(result.stderr, /^lets go: gh pr view[^\n]*\n$/);
    }
  });
});

const CHANGE = `openspec/changes/${NAME}`;
const ARCHIVE = `openspec/changes/archive/2026-11-06-${NAME}`;

describe('plan record', () => {
  test('the plan record is the commit that added tasks.md, with its date', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: brainstorm', { [`${CHANGE}/brainstorm.md`]: 'b\n' }, '2026-11-02');
    const sha = r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    assert.deepEqual(printed(await r.records()).plan, { commit: sha, date: '2026-11-03' });
  });

  test('the plan record is dated by the author date, not the committer date', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03', '2026-11-20');
    assert.equal((printed(await r.records()).plan as { date: string }).date, '2026-11-03');
  });

  test('the plan record is null when no commit added tasks.md', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: brainstorm', { [`${CHANGE}/brainstorm.md`]: 'b\n', [`${CHANGE}/proposal.md`]: 'p\n' }, '2026-11-02');
    assert.equal(printed(await r.records()).plan, null);
  });

  test('the plan record stays on the commit that added tasks.md after archive', async (t) => {
    const r = repo(t, [noPr()]);
    const sha = r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    r.move('chore: archive', CHANGE, ARCHIVE, '2026-11-06');
    assert.deepEqual(printed(await r.records()).plan, { commit: sha, date: '2026-11-03' });
  });
});

describe('build record', () => {
  test('the build record is the last commit that changed tasks.md', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n- [ ] 1.2 b\n' }, '2026-11-03');
    r.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [ ] 1.2 b\n' }, '2026-11-04');
    const sha = r.commit('feat: b', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [x] 1.2 b\n' }, '2026-11-05');
    assert.deepEqual(printed(await r.records()).build, { commit: sha, date: '2026-11-05' });
  });

  test('the build record is null when no commit changed tasks.md after adding it', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    const records = printed(await r.records());
    assert.equal(records.build, null);
    assert.notEqual(records.plan, null);
  });

  test('the build record is not the archive move', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    const sha = r.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    r.move('chore: archive', CHANGE, ARCHIVE, '2026-11-06');
    assert.deepEqual(printed(await r.records()).build, { commit: sha, date: '2026-11-05' });
  });
});

describe('a change merged in after archive', () => {
  test('the plan and build records come through the second parent of a merge', async (t) => {
    const r = repo(t, [noPr()]);
    const g = (...args: string[]) => {
      const result = git(r.root, ...args);
      assert.equal(result.code, 0, `git ${args.join(' ')}: ${result.stderr}`);
    };
    g('checkout', '--quiet', '-b', 'upstream');
    const plan = r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    const build = r.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    r.move('chore: archive', CHANGE, ARCHIVE, '2026-11-06');
    g('checkout', '--quiet', NAME);
    r.commit('chore: early', { 'notes.md': 'n\n' }, '2026-11-02');
    g('merge', '--quiet', '--no-edit', 'upstream');
    const records = printed(await r.records());
    assert.deepEqual(records.plan, { commit: plan, date: '2026-11-03' });
    assert.deepEqual(records.build, { commit: build, date: '2026-11-05' });
  });
});

describe('done answer', () => {
  const ALL = { plan: true, 'review-plan': true, 'build-contracts': true, test: true, build: true, 'review-build': true };
  const NONE = { plan: false, 'review-plan': false, 'build-contracts': false, test: false, build: false, 'review-build': false };

  test('the done answer is false for every step with no change folder, and openspec is not called', async (t) => {
    const r = repo(t, [noPr()]);
    assert.deepEqual(printed(await r.records()).done, NONE);
    assert.deepEqual(r.openspec.calls(), []);
  });

  test('the done answer reads the change state once, with openspec instructions apply', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    printed(await r.records());
    assert.deepEqual(r.openspec.calls(), [['instructions', 'apply', '--change', NAME, '--json']]);
  });

  const cases: [string, { plan: boolean; build: boolean }][] = [
    ['blocked', { plan: false, build: false }],
    ['ready', { plan: true, build: false }],
    ['all_done', { plan: true, build: true }],
  ];
  for (const [state, want] of cases) {
    test(`the done answer for a change state of ${state}`, async (t) => {
      const r = repo(t, [pr(167, '')]);
      r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
      r.state([changeState(state)]);
      const answers = printed(await r.records()).done as Record<string, boolean>;
      assert.equal(answers.plan, want.plan);
      assert.equal(answers.build, want.build);
      assert.equal(answers['review-build'], false);
    });
  }

  test('the done answer is true for every step once the change is archived, and openspec is not called', async (t) => {
    const r = repo(t, [pr(167, '')]);
    r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    r.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    r.move('chore: archive', CHANGE, ARCHIVE, '2026-11-06');
    assert.deepEqual(printed(await r.records()).done, ALL);
    assert.deepEqual(r.openspec.calls(), []);
  });

  test('the done answer is true for every step with two archive folders', async (t) => {
    const r = repo(t, [pr(167, '')]);
    r.commit('chore: archive', { [`${ARCHIVE}/tasks.md`]: '- [x] 1.1 a\n', [`openspec/changes/archive/2026-11-09-${NAME}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-09');
    assert.deepEqual(printed(await r.records()).done, ALL);
  });

  test('the done answer: a folder that only ends in the name is not an archive folder', async (t) => {
    const r = repo(t, [noPr('go-chore')]);
    r.commit('chore: archive', { [`${ARCHIVE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-06');
    assert.deepEqual(printed(await r.records('go-chore')).done, NONE);
  });
});

describe('build-contracts done answer', () => {
  /** A delta spec with `heading`, then one requirement under it. */
  const spec = (heading: string) => `${heading}\n\n### Requirement: A thing\nThe thing SHALL work.\n\n#### Scenario: It works\n- **WHEN** x\n- **THEN** y\n`;
  const SPEC = `${CHANGE}/specs/go-records/spec.md`;
  const TRAILER = 'Lets-Step: build-contracts';
  /** A repository whose change was planned in one commit that added `files` beside its tasks.md, with the change state `state`. */
  function planned(t: TestContext, files: Record<string, string>, state = 'ready', tasks = '- [ ] 1.1 a\n- [ ] 1.2 b\n'): Repo {
    const r = repo(t, [noPr()]);
    r.commit('docs: plan', { [`${CHANGE}/tasks.md`]: tasks, ...files }, '2026-11-03');
    r.state([changeState(state)]);
    return r;
  }
  /** The build-contracts answer under `done`. */
  const answer = async (r: Repo) => (printed(await r.records()).done as Record<string, boolean>)['build-contracts'];

  test('the build-contracts done answer is false for an added requirement with no contracts commit', async (t) => {
    const r = planned(t, { [SPEC]: spec('## ADDED Requirements') });
    assert.equal(await answer(r), false);
  });

  test('the build-contracts done answer is false for a removed requirement only', async (t) => {
    const r = planned(t, { [SPEC]: '## REMOVED Requirements\n\n### Requirement: An old thing\n**Reason**: gone.\n**Migration**: none.\n' });
    assert.equal(await answer(r), false);
  });

  test('the build-contracts done answer is false for a delta spec at a nested path', async (t) => {
    const r = planned(t, { [`${CHANGE}/specs/identity/user-auth/spec.md`]: spec('## MODIFIED Requirements') });
    assert.equal(await answer(r), false);
  });

  test('the build-contracts done answer is false for a heading with a trailing space', async (t) => {
    const r = planned(t, { [SPEC]: spec('## ADDED Requirements ') });
    assert.equal(await answer(r), false);
  });

  test('the build-contracts done answer is false for a delta spec with CRLF line ends', async (t) => {
    const r = planned(t, { [SPEC]: spec('## ADDED Requirements').replace(/\n/g, '\r\n') });
    assert.equal(await answer(r), false);
  });

  test('the build-contracts done answer is true for a rename only', async (t) => {
    const r = planned(t, { [SPEC]: '## RENAMED Requirements\n\n- FROM: `### Requirement: Old name`\n- TO: `### Requirement: New name`\n' });
    assert.equal(await answer(r), true);
  });

  test('the build-contracts done answer is true for a section with no requirement in it', async (t) => {
    const r = planned(t, { [SPEC]: '## ADDED Requirements\n\n## MODIFIED Requirements\n\nNothing here.\n' });
    assert.equal(await answer(r), true);
  });

  test('the build-contracts done answer: a requirement under another section after an ADDED heading does not count', async (t) => {
    const r = planned(t, { [SPEC]: '## ADDED Requirements\n\n## RENAMED Requirements\n\n### Requirement: Renamed\n' });
    assert.equal(await answer(r), true);
  });

  test('the build-contracts done answer is false for a lets-minimal change that adds a requirement', async (t) => {
    const r = planned(t, { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-minimal\n', [SPEC]: spec('## ADDED Requirements') });
    assert.equal(await answer(r), false);
  });

  test('the build-contracts done answer reads HEAD, not an uncommitted delta spec', async (t) => {
    const r = planned(t, {});
    mkdirSync(join(r.root, CHANGE, 'specs', 'go-records'), { recursive: true });
    writeFileSync(join(r.root, SPEC), spec('## ADDED Requirements'));
    const records = printed(await r.records());
    assert.equal((records.done as Record<string, boolean>)['build-contracts'], true);
    assert.ok((records.disagreements as { row: string }[]).some((entry) => entry.row === 'dirty-tree'), JSON.stringify(records.disagreements));
  });

  test('the build-contracts done answer for a ready plan that needs a contracts round', async (t) => {
    const r = planned(t, { [SPEC]: spec('## ADDED Requirements') });
    const done = printed(await r.records()).done as Record<string, boolean>;
    assert.equal(done.plan, true);
    assert.equal(done['build-contracts'], false);
    assert.equal(done.build, false);
  });

  test('the build-contracts done answer for a ready plan after the contracts round', async (t) => {
    const r = planned(t, { [SPEC]: spec('## ADDED Requirements') });
    r.commit(['feat: the shared contracts', '', TRAILER].join('\n'), { 'src/a.ts': 'a\n' }, '2026-12-11');
    const done = printed(await r.records()).done as Record<string, boolean>;
    assert.equal(done['build-contracts'], true);
    assert.equal(done.build, false);
  });

  test('the build-contracts done answer for a ready plan that needs no contracts round: true, with a null record and no null-record entry', async (t) => {
    const r = planned(t, { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\nskip_specs: true\n' });
    const records = printed(await r.records());
    assert.equal((records.done as Record<string, boolean>)['build-contracts'], true);
    assert.equal(records['build-contracts'], null);
    const nulls = (records.disagreements as { row: string; found: string }[]).filter((entry) => entry.row === 'null-record');
    assert.ok(nulls.every((entry) => !entry.found.split(', ').includes('build-contracts')), JSON.stringify(records.disagreements));
  });

  test('the build-contracts done answer is false for a change partly built before contracts rounds existed', async (t) => {
    const r = planned(t, { [SPEC]: spec('## MODIFIED Requirements') });
    r.commit('feat: a', { 'src/a.ts': 'a\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [ ] 1.2 b\n' }, '2026-11-05');
    assert.equal(await answer(r), false);
  });

  test('the build-contracts done answer is false for a blocked plan', async (t) => {
    const r = planned(t, { [SPEC]: spec('## ADDED Requirements') }, 'blocked');
    const done = printed(await r.records()).done as Record<string, boolean>;
    assert.equal(done.plan, false);
    assert.equal(done['build-contracts'], false);
    assert.equal(done.build, false);
  });

  for (const trailer of [false, true]) {
    test(`the build-contracts done answer is true once every task is ticked, ${trailer ? 'with' : 'with no'} contracts commit`, async (t) => {
      const r = planned(t, { [SPEC]: spec('## ADDED Requirements') }, 'all_done');
      if (trailer) r.commit(['feat: the shared contracts', '', TRAILER].join('\n'), { 'src/a.ts': 'a\n' }, '2026-11-04');
      r.commit('feat: a and b', { 'src/b.ts': 'b\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [x] 1.2 b\n' }, '2026-11-05');
      const done = printed(await r.records()).done as Record<string, boolean>;
      assert.equal(done.plan, true);
      assert.equal(done['build-contracts'], true);
      assert.equal(done.build, true);
      assert.equal(done['review-build'], false);
    });
  }

  test('the build-contracts done answer calls the stand-in openspec only with instructions apply', async (t) => {
    const r = planned(t, { [SPEC]: spec('## ADDED Requirements') });
    printed(await r.records());
    assert.deepEqual(r.openspec.calls(), [['instructions', 'apply', '--change', NAME, '--json']]);
  });
});

describe('test done answer', () => {
  /** A delta spec with `heading`, then one requirement under it. */
  const spec = (heading: string) => `${heading}\n\n### Requirement: A thing\nThe thing SHALL work.\n\n#### Scenario: It works\n- **WHEN** x\n- **THEN** y\n`;
  const SPEC = `${CHANGE}/specs/go-records/spec.md`;
  const CONTRACTS = ['feat: the shared contracts', '', 'Lets-Step: build-contracts'].join('\n');
  const TESTS = ['test: add the failing tests', '', 'Lets-Step: test'].join('\n');
  /** A repository whose change was planned in one commit that added `files` beside its tasks.md, with the change state `state`. */
  function planned(t: TestContext, files: Record<string, string>, state = 'ready', tasks = '- [ ] 1.1 a\n- [ ] 1.2 b\n'): Repo {
    const r = repo(t, [noPr()]);
    r.commit('docs: plan', { [`${CHANGE}/tasks.md`]: tasks, ...files }, '2026-11-03');
    r.state([changeState(state)]);
    return r;
  }
  /** The `done` answers a run printed. */
  const answers = async (r: Repo) => printed(await r.records()).done as Record<string, boolean>;

  test('the test done answer is false for an added requirement: the change needs a test step', async (t) => {
    const r = planned(t, { [SPEC]: spec('## ADDED Requirements') });
    assert.equal((await answers(r)).test, false);
  });

  test('the test done answer is false for a modified requirement at a nested path', async (t) => {
    const r = planned(t, { [`${CHANGE}/specs/identity/user-auth/spec.md`]: spec('## MODIFIED Requirements') });
    assert.equal((await answers(r)).test, false);
  });

  test('the test done answer is false for a removed requirement only: the change needs a test step, as it needs a contracts round', async (t) => {
    const r = planned(t, { [SPEC]: spec('## REMOVED Requirements') });
    const done = await answers(r);
    assert.equal(done.test, false);
    assert.equal(done['build-contracts'], false);
  });

  test('the test done answer is false for a REMOVED heading with a trailing space', async (t) => {
    const r = planned(t, { [SPEC]: spec('## REMOVED Requirements ') });
    assert.equal((await answers(r)).test, false);
  });

  test('the test done answer is false for a MODIFIED heading with a trailing space', async (t) => {
    const r = planned(t, { [SPEC]: spec('## MODIFIED Requirements ') });
    assert.equal((await answers(r)).test, false);
  });

  test('the test done answer is true for a rename only', async (t) => {
    const r = planned(t, { [SPEC]: '## RENAMED Requirements\n\n- FROM: `### Requirement: Old name`\n- TO: `### Requirement: New name`\n' });
    assert.equal((await answers(r)).test, true);
  });

  test('the test done answer: a removed requirement in one delta spec and an added one in another needs a test step', async (t) => {
    const r = planned(t, { [`${CHANGE}/specs/a/spec.md`]: spec('## REMOVED Requirements'), [`${CHANGE}/specs/b/spec.md`]: spec('## ADDED Requirements') });
    const done = await answers(r);
    assert.equal(done.test, false);
    assert.equal(done['build-contracts'], false);
  });

  test('the test done answer is false for a lets-minimal change after its contracts round, with no tick and no test commit', async (t) => {
    const r = planned(t, { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-minimal\n', [SPEC]: spec('## ADDED Requirements') });
    r.commit(CONTRACTS, { 'src/a.ts': 'a\n' }, '2026-12-11');
    const done = await answers(r);
    assert.equal(done['build-contracts'], true);
    assert.equal(done.test, false);
  });

  test('the test done answer calls the stand-in openspec only with instructions apply', async (t) => {
    const r = planned(t, { [SPEC]: spec('## ADDED Requirements') });
    printed(await r.records());
    assert.deepEqual(r.openspec.calls(), [['instructions', 'apply', '--change', NAME, '--json']]);
  });

  test('the test done answer for a ready plan that needs a contracts round', async (t) => {
    const r = planned(t, { [SPEC]: spec('## ADDED Requirements') });
    const done = await answers(r);
    assert.equal(done.plan, true);
    assert.equal(done['build-contracts'], false);
    assert.equal(done.test, false);
    assert.equal(done.build, false);
  });

  test('the test done answer for a ready plan after the contracts round', async (t) => {
    const r = planned(t, { [SPEC]: spec('## ADDED Requirements') });
    r.commit(CONTRACTS, { 'src/a.ts': 'a\n' }, '2026-12-11');
    const done = await answers(r);
    assert.equal(done['build-contracts'], true);
    assert.equal(done.test, false);
    assert.equal(done.build, false);
  });

  test('the test done answer for a ready plan after the test step', async (t) => {
    const r = planned(t, { [SPEC]: spec('## ADDED Requirements') });
    r.commit(CONTRACTS, { 'src/a.ts': 'a\n' }, '2026-12-11');
    r.commit(TESTS, { 'tests/a.test.ts': 'test\n' }, '2026-12-12');
    const done = await answers(r);
    assert.equal(done['build-contracts'], true);
    assert.equal(done.test, true);
    assert.equal(done.build, false);
  });

  test('the test done answer for a ready plan whose delta specs only remove a requirement: false, with a null record', async (t) => {
    const r = planned(t, { [SPEC]: spec('## REMOVED Requirements') });
    r.commit(CONTRACTS, { 'src/a.ts': 'a\n' }, '2026-12-11');
    const records = printed(await r.records());
    const done = records.done as Record<string, boolean>;
    assert.equal(done['build-contracts'], true);
    assert.equal(done.test, false);
    assert.equal(done.build, false);
    assert.equal(records.test, null);
  });

  test('the test done answer for a task ticked before the test step: true, with a null record', async (t) => {
    const r = planned(t, { [SPEC]: spec('## ADDED Requirements') });
    r.commit(CONTRACTS, { 'src/a.ts': 'a\n' }, '2026-12-11');
    r.commit('feat: a', { 'src/a.ts': 'a2\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [ ] 1.2 b\n' }, '2026-12-12');
    const records = printed(await r.records());
    const done = records.done as Record<string, boolean>;
    assert.equal(done.test, true);
    assert.equal(done.build, false);
    assert.equal(records.test, null);
  });

  test('the test done answer for a ready plan that needs no contracts round: true, with null records and no null-record entry', async (t) => {
    const r = planned(t, { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\nskip_specs: true\n' });
    const records = printed(await r.records());
    const done = records.done as Record<string, boolean>;
    assert.equal(done['build-contracts'], true);
    assert.equal(done.test, true);
    assert.equal(records['build-contracts'], null);
    assert.equal(records.test, null);
    const nulls = (records.disagreements as { row: string; found: string }[]).filter((entry) => entry.row === 'null-record');
    assert.ok(nulls.every((entry) => !entry.found.split(', ').some((key) => key === 'build-contracts' || key === 'test')), JSON.stringify(records.disagreements));
  });

  test('the test done answer is false for a blocked plan', async (t) => {
    const r = planned(t, { [SPEC]: spec('## ADDED Requirements') }, 'blocked');
    const done = await answers(r);
    assert.equal(done.plan, false);
    assert.equal(done['build-contracts'], false);
    assert.equal(done.test, false);
    assert.equal(done.build, false);
  });

  for (const trailers of [false, true]) {
    test(`the test done answer is true once every task is ticked, ${trailers ? 'with' : 'with no'} contracts and test commits`, async (t) => {
      const r = planned(t, { [SPEC]: spec('## ADDED Requirements') }, 'all_done');
      if (trailers) {
        r.commit(CONTRACTS, { 'src/a.ts': 'a\n' }, '2026-11-04');
        r.commit(TESTS, { 'tests/a.test.ts': 'test\n' }, '2026-11-04');
      }
      r.commit('feat: a and b', { 'src/b.ts': 'b\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [x] 1.2 b\n' }, '2026-11-05');
      const done = await answers(r);
      assert.equal(done.plan, true);
      assert.equal(done['build-contracts'], true);
      assert.equal(done.test, true);
      assert.equal(done.build, true);
      assert.equal(done['review-build'], false);
    });
  }
});

describe('bug test done answer', () => {
  const BUG = 'lets-go-bug';
  const BUG_CHANGE = `openspec/changes/${BUG}`;
  const OWN = `${BUG_CHANGE}/.openspec.yaml`;
  const SPEC = `${BUG_CHANGE}/specs/go-records/spec.md`;
  const spec = (heading: string) => `${heading}\n\n### Requirement: A thing\nThe thing SHALL work.\n\n#### Scenario: It works\n- **WHEN** x\n- **THEN** y\n`;
  const CONTRACTS = ['feat: the shared contracts', '', 'Lets-Step: build-contracts'].join('\n');
  /** A repository on the branch lets-go-bug whose change was planned in one commit that added `files` beside its tasks.md. */
  function planned(t: TestContext, files: Record<string, string>, tasks = '- [ ] 1.1 a\n- [ ] 1.2 b\n'): Repo {
    const r = repo(t, [noPr(BUG)]);
    r.commit('docs: plan', { [`${BUG_CHANGE}/tasks.md`]: tasks, ...files }, '2026-11-03');
    return r;
  }
  const run = async (r: Repo) => printed(await r.records(BUG));
  const answers = async (r: Repo) => (await run(r)).done as Record<string, boolean>;

  test('the bug test done answer for a bug with no delta spec: build contracts done, test and build not', async (t) => {
    const r = planned(t, { [OWN]: 'schema: lets-minimal\nskip_specs: true\nissue_kind: Bug\n' });
    const done = await answers(r);
    assert.equal(done['build-contracts'], true);
    assert.equal(done.test, false);
    assert.equal(done.build, false);
  });

  test('the bug test done answer for a bug whose delta specs only remove a requirement: test is not done', async (t) => {
    const r = planned(t, { [OWN]: 'schema: lets-standard\nissue_kind: Bug\n', [SPEC]: spec('## REMOVED Requirements') });
    r.commit(CONTRACTS, { 'src/a.ts': 'a\n' }, '2026-12-11');
    const done = await answers(r);
    assert.equal(done['build-contracts'], true);
    assert.equal(done.test, false);
  });

  test('the bug test done answer for a bug on lets-standard with no delta spec: test is not done', async (t) => {
    const r = planned(t, { [OWN]: 'schema: lets-standard\nissue_kind: Bug\n' });
    assert.equal((await answers(r)).test, false);
  });

  test('the bug test done answer counts an issue_kind line with trailing spaces and tabs', async (t) => {
    const r = planned(t, { [OWN]: 'schema: lets-minimal\nissue_kind: Bug \t\n' });
    assert.equal((await answers(r)).test, false);
  });

  test('the bug test done answer for a chore with no delta spec: test done, with a null record', async (t) => {
    const r = planned(t, { [OWN]: 'schema: lets-minimal\nskip_specs: true\nissue_kind: Chore\n' });
    const records = await run(r);
    assert.equal((records.done as Record<string, boolean>).test, true);
    assert.equal(records.test, null);
  });

  test('the bug test done answer reads HEAD: a Kind only in the working tree changes nothing', async (t) => {
    const r = planned(t, { [OWN]: 'schema: lets-minimal\n' });
    writeFileSync(join(r.root, OWN), 'schema: lets-minimal\nissue_kind: Bug\n');
    assert.equal((await answers(r)).test, true);
  });

  test('the bug test done answer for a bug with a ticked task: test done, with a null record', async (t) => {
    const r = planned(t, { [OWN]: 'schema: lets-minimal\nissue_kind: Bug\n' }, '- [x] 1.1 a\n- [ ] 1.2 b\n');
    const records = await run(r);
    assert.equal((records.done as Record<string, boolean>).test, true);
    assert.equal(records.test, null);
  });

  test('the bug test done answer for a removed requirement only, when the change is not recorded as a bug: neither test nor build contracts is done', async (t) => {
    const r = planned(t, { [OWN]: 'schema: lets-standard\nissue_kind: Story\n', [SPEC]: spec('## REMOVED Requirements') });
    const done = await answers(r);
    assert.equal(done.test, false);
    assert.equal(done['build-contracts'], false);
  });

  test('the bug test done answer calls the stand-in openspec only with instructions apply', async (t) => {
    const r = planned(t, { [OWN]: 'schema: lets-minimal\nissue_kind: Bug\n' });
    await run(r);
    assert.deepEqual(r.openspec.calls(), [['instructions', 'apply', '--change', BUG, '--json']]);
  });
});

describe('review-build record', () => {
  /** A repository whose change was planned, built and archived into `ARCHIVE`. Returns it and the archive commit. */
  function archived(t: TestContext, rows: StandInRow[]): { r: Repo; sha: string } {
    const r = repo(t, rows);
    r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    r.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    return { r, sha: r.move('chore: archive', CHANGE, ARCHIVE, '2026-11-06') };
  }

  test('the review-build record is the archive commit, with the pull request number', async (t) => {
    const { r, sha } = archived(t, [pr(167, '')]);
    assert.deepEqual(printed(await r.records())['review-build'], { commit: sha, date: '2026-11-06', pr: 167 });
  });

  test('the review-build record has a null pr when gh finds no pull request', async (t) => {
    const { r, sha } = archived(t, [noPr()]);
    assert.deepEqual(printed(await r.records())['review-build'], { commit: sha, date: '2026-11-06', pr: null });
  });

  test('the review-build record is null for a folder that only ends in the name', async (t) => {
    const r = repo(t, [noPr('go-chore')]);
    r.commit('chore: archive', { [`${ARCHIVE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-06');
    assert.equal(printed(await r.records('go-chore'))['review-build'], null);
  });

  test('the review-build record is null for two matching folders', async (t) => {
    const { r } = archived(t, [pr(167, '')]);
    r.commit('chore: archive again', { [`openspec/changes/archive/2026-11-09-${NAME}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-09');
    assert.equal(printed(await r.records())['review-build'], null);
  });

  test('the review-build record is null for a folder no commit added', async (t) => {
    const r = repo(t, [pr(167, '')]);
    mkdirSync(join(r.root, ARCHIVE), { recursive: true });
    writeFileSync(join(r.root, ARCHIVE, 'tasks.md'), '- [x] 1.1 a\n');
    assert.equal(printed(await r.records())['review-build'], null);
  });
});

describe('the archive folder', () => {
  test('the review-build record is null when openspec/changes/archive is a file', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('chore: odd', { 'openspec/changes/archive': 'not a folder\n' }, '2026-11-06');
    assert.equal(printed(await r.records())['review-build'], null);
  });

  test('an archive folder that cannot be read fails, naming it', { skip: process.getuid?.() === 0 && 'root reads any folder' }, async (t) => {
    const r = repo(t, [noPr()]);
    const dir = join(r.root, 'openspec/changes/archive');
    mkdirSync(dir, { recursive: true });
    chmodSync(dir, 0o000);
    let result: LetsResult;
    // Restored here, not in t.after, because the temporary folder's own cleanup runs first.
    try {
      result = await r.records();
    } finally {
      chmodSync(dir, 0o755);
    }
    assert.equal(result.code, 4, result.output);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /^lets go: could not read openspec\/changes\/archive: [^\n]*\n$/);
  });
});

describe('review-plan record', () => {
  /** A body with a summary, then a `## Plan review` section that holds `lines`. */
  const planReview = (...lines: string[]) => ['## Summary', '', 'Closes #265', '', '## Plan review', '', ...lines, ''].join('\n');

  /**
   * A repository with one planned change, whose tasks.md commit is
   * authored 2026-11-04 and committed 2026-11-20, and whose pull request
   * #167 has the body `body(sha)`. Returns the review-plan record it prints.
   */
  async function reviewPlan(t: TestContext, body: (sha: string) => string): Promise<{ record: unknown; sha: string }> {
    const r = repo(t, []);
    const sha = r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-04', '2026-11-20');
    r.answer([pr(167, body(sha))]);
    return { record: printed(await r.records())['review-plan'], sha };
  }

  test('the review-plan record holds the reviewed commit, its author date, the pull request and the verdict', async (t) => {
    const { record, sha } = await reviewPlan(t, (sha) => planReview(`Reviewed: ${sha}`, '- **Verdict:** APPROVE'));
    assert.deepEqual(record, { commit: sha, date: '2026-11-04', pr: 167, verdict: 'APPROVE' });
  });

  test('the review-plan record keeps a full hash as written', async (t) => {
    const r = repo(t, []);
    r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-04');
    const full = git(r.root, 'rev-parse', 'HEAD').stdout.trim();
    r.answer([pr(167, planReview(`Reviewed: ${full}`, '- **Verdict:** APPROVE'))]);
    assert.equal((printed(await r.records())['review-plan'] as { commit: string }).commit, full);
  });

  test('the review-plan record trims the spaces around each value', async (t) => {
    const { record, sha } = await reviewPlan(t, (sha) => planReview(`Reviewed:  ${sha}  `, '- **Verdict:**  REQUEST_CHANGES '));
    assert.deepEqual(record, { commit: sha, date: '2026-11-04', pr: 167, verdict: 'REQUEST_CHANGES' });
  });

  test('the review-plan record reads the Plan review section, not a Code review section before it', async (t) => {
    const { record, sha } = await reviewPlan(t, (sha) => ['## Code review', '', 'Reviewed: 9f00ba1', '- **Verdict:** REJECT', '',
      '## Plan review', '', `Reviewed: ${sha}`, '- **Verdict:** APPROVE', ''].join('\n'));
    assert.deepEqual(record, { commit: sha, date: '2026-11-04', pr: 167, verdict: 'APPROVE' });
  });

  test('the review-plan record is null when only a Code review section follows an empty Plan review section', async (t) => {
    const { record } = await reviewPlan(t, (sha) => ['## Plan review', '', 'Pending.', '',
      '## Code review', '', `Reviewed: ${sha}`, '- **Verdict:** APPROVE', ''].join('\n'));
    assert.equal(record, null);
  });

  test('the review-plan record is null when the body has only a Code review section', async (t) => {
    const { record } = await reviewPlan(t, (sha) => ['## Code review', '', `Reviewed: ${sha}`, '- **Verdict:** APPROVE', ''].join('\n'));
    assert.equal(record, null);
  });

  test('the review-plan record is null with no pull request', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-04');
    assert.equal(printed(await r.records())['review-plan'], null);
  });

  test('the review-plan record is null when the section has no verdict line', async (t) => {
    const { record } = await reviewPlan(t, (sha) => planReview(`Reviewed: ${sha}`));
    assert.equal(record, null);
  });

  test('the review-plan record is null when the section has no Reviewed line', async (t) => {
    const { record } = await reviewPlan(t, () => planReview('- **Verdict:** APPROVE'));
    assert.equal(record, null);
  });

  test('the review-plan record is null when a line holds nothing after its start', async (t) => {
    const { record } = await reviewPlan(t, () => planReview('Reviewed:  ', '- **Verdict:** APPROVE'));
    assert.equal(record, null);
  });

  for (const value of ['HEAD', '--all', '0000000']) {
    test(`the review-plan record is null for Reviewed: ${value}`, async (t) => {
      const { record } = await reviewPlan(t, () => planReview(`Reviewed: ${value}`, '- **Verdict:** APPROVE'));
      assert.equal(record, null);
    });
  }
});

/** A pull request body whose `## Plan review` section says `Reviewed: <sha>` and `- **Verdict:** <verdict>`, then holds `lines`. */
const reviewBody = (sha: string, verdict: string, ...lines: string[]) => ['Closes #268', '', '## Plan review', '', `Reviewed: ${sha}`, '',
  '- **Reviewer:** codex/gpt-5, fresh session, independent: yes', `- **Verdict:** ${verdict}`, ...lines, '', '## Code review', '', 'Pending.', ''].join('\n');

/** Like `reviewBody`, but the `## Code review` section holds `codeReview` in place of `Pending.`. */
const withCodeReview = (codeReview: string[], sha: string, verdict: string, ...lines: string[]) =>
  reviewBody(sha, verdict, ...lines).replace('## Code review\n\nPending.\n', ['## Code review', '', ...codeReview, ''].join('\n'));

/**
 * A repository whose change, on `schema`, was planned in one commit that
 * added its .openspec.yaml, design.md and tasks.md, with the change state
 * `state`. Returns it and that commit, the one a review saw.
 */
function reviewed(t: TestContext, { schema = 'lets-standard', state = 'ready' } = {}): { r: Repo; sha: string } {
  const r = repo(t, [noPr()]);
  const sha = r.commit('docs: plan', {
    [`${CHANGE}/.openspec.yaml`]: `schema: ${schema}\ncreated: 2026-11-03\n`,
    [`${CHANGE}/design.md`]: 'd\n',
    [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n- [ ] 1.2 b\n',
  }, '2026-11-03');
  r.state([changeState(state)]);
  return { r, sha };
}

/** The review-plan answer under `done`. */
const reviewPlanDone = async (r: Repo) => (printed(await r.records()).done as Record<string, boolean>)['review-plan'];

describe('review plan answer', () => {
  test('the review plan answer is true for a lets-minimal change, with a null record and no disagreement', async (t) => {
    const { r } = reviewed(t, { schema: 'lets-minimal' });
    const records = printed(await r.records());
    assert.equal((records.done as Record<string, boolean>)['review-plan'], true);
    assert.equal(records['review-plan'], null);
    assert.deepEqual(records.disagreements, []);
  });

  test('the review plan answer is false with no Plan review section', async (t) => {
    const { r } = reviewed(t);
    r.answer([pr(167, 'Closes #268\n\n## Code review\n\nPending.\n')]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('the review plan answer is false with no pull request', async (t) => {
    const { r } = reviewed(t);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('the review plan answer is false for a REVISE verdict', async (t) => {
    const { r, sha } = reviewed(t);
    r.answer([pr(167, reviewBody(sha, 'REVISE'))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('the review plan answer is false for a verdict it does not know', async (t) => {
    const { r, sha } = reviewed(t);
    r.answer([pr(167, reviewBody(sha, 'LGTM'))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('the review plan answer is true for APPROVE with no plan commit after the review', async (t) => {
    const { r, sha } = reviewed(t);
    r.answer([pr(167, reviewBody(sha, 'APPROVE'))]);
    assert.equal(await reviewPlanDone(r), true);
  });

  test('the review plan answer is true for APPROVE when later commits change code and tick tasks.md', async (t) => {
    const { r, sha } = reviewed(t, { state: 'all_done' });
    r.commit('feat: a', { 'lets/src/a.ts': 'a\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [ ] 1.2 b\n' }, '2026-11-04');
    r.commit('feat: b', { 'lets/src/b.ts': 'b\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [x] 1.2 b\n' }, '2026-11-05');
    r.answer([pr(167, reviewBody(sha, 'APPROVE'))]);
    assert.equal(await reviewPlanDone(r), true);
  });

  test('the review plan answer is false when the reviewed commit is not an ancestor of HEAD', async (t) => {
    const { r } = reviewed(t);
    const g = (...args: string[]) => assert.equal(git(r.root, ...args).code, 0, args.join(' '));
    g('checkout', '--quiet', '-b', 'old');
    const gone = r.commit('docs: old plan', { [`${CHANGE}/design.md`]: 'old\n' }, '2026-11-02');
    g('checkout', '--quiet', NAME);
    r.answer([pr(167, reviewBody(gone, 'APPROVE'))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('the review plan answer is false when a later commit changes design.md and no fix item names it', async (t) => {
    const { r, sha } = reviewed(t);
    r.commit('docs: rework the design', { [`${CHANGE}/design.md`]: 'd2\n' }, '2026-11-04');
    r.answer([pr(167, reviewBody(sha, 'APPROVE'))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('the review plan answer is false when a later commit adds an ADR and no fix item names it', async (t) => {
    const { r, sha } = reviewed(t);
    r.commit('docs: ADR', { 'docs/decisions/ADR-099-x.md': 'x\n' }, '2026-11-04');
    r.answer([pr(167, reviewBody(sha, 'APPROVE'))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('the review plan answer is true when the one later plan commit is a fix a rebuttal names', async (t) => {
    const { r, sha } = reviewed(t);
    const fix = r.commit('docs: fix the design', { [`${CHANGE}/design.md`]: 'd2\n' }, '2026-11-04');
    r.answer([pr(167, reviewBody(sha, 'APPROVE', '- **Rebuttals:**', `  1. Fixed in ${fix}: design.md decision 2`))]);
    assert.equal(await reviewPlanDone(r), true);
  });

  test('the review plan answer is false when the commit a rebuttal names also changes code', async (t) => {
    const { r, sha } = reviewed(t);
    const fix = r.commit('docs: fix the design', { [`${CHANGE}/design.md`]: 'd2\n', 'lets/src/a.ts': 'a\n' }, '2026-11-04');
    r.answer([pr(167, reviewBody(sha, 'APPROVE', '- **Rebuttals:**', `  1. Fixed in ${fix}: design.md decision 2`))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('the review plan answer is false for a tick before any task is built: a later commit changes only tasks.md, and no task is ticked', async (t) => {
    const { r, sha } = reviewed(t);
    r.commit('docs: one more task', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n- [ ] 1.2 b\n- [ ] 1.3 c\n' }, '2026-11-04');
    r.answer([pr(167, reviewBody(sha, 'APPROVE'))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('the review plan answer is false when tasks.md was edited in planning and again after the review, with no task ticked', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    const sha = r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n- [ ] 1.2 b\n' }, '2026-11-03');
    r.commit('docs: one more task', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n- [ ] 1.2 b\n- [ ] 1.3 c\n' }, '2026-11-04');
    r.answer([pr(167, reviewBody(sha, 'APPROVE'))]);
    const records = printed(await r.records());
    assert.notEqual(records.build, null);
    assert.equal((records.done as Record<string, boolean>)['review-plan'], false);
  });

  test('the review plan answer reads the ticks from HEAD, not from the working tree', async (t) => {
    const { r, sha } = reviewed(t);
    r.commit('docs: one more task', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n- [ ] 1.2 b\n- [ ] 1.3 c\n' }, '2026-11-04');
    writeFileSync(join(r.root, CHANGE, 'tasks.md'), '- [x] 1.1 a\n- [ ] 1.2 b\n- [ ] 1.3 c\n');
    r.answer([pr(167, reviewBody(sha, 'APPROVE'))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('the review plan answer is true for an archived change, whatever the section says', async (t) => {
    const { r, sha } = reviewed(t);
    r.commit('docs: rework the design', { [`${CHANGE}/design.md`]: 'd2\n' }, '2026-11-04');
    r.move('chore: archive', CHANGE, ARCHIVE, '2026-11-06');
    r.answer([pr(167, reviewBody(sha, 'REVISE'))]);
    assert.equal(await reviewPlanDone(r), true);
  });
});

describe('code review fixes', () => {
  test('a code review fix to a delta spec: true when the item names the only later plan commit', async (t) => {
    const { r, sha } = reviewed(t);
    r.commit('feat: a', { 'lets/src/a.ts': 'a\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [ ] 1.2 b\n' }, '2026-11-04');
    const fix = r.commit('fix: assert the exit code', { [`${CHANGE}/specs/go-records/spec.md`]: 's2\n' }, '2026-11-05');
    r.answer([pr(167, withCodeReview([`1. CONFIRMED. Fixed in ${fix}: the scenario asserts the exit code.`], sha, 'APPROVE'))]);
    assert.equal(await reviewPlanDone(r), true);
  });

  test('a code review fix that changes code and the plan: true, whatever paths it changes', async (t) => {
    const { r, sha } = reviewed(t);
    const fix = r.commit('fix: read the section', { 'lets/src/go/records.ts': 'x\n', [`${CHANGE}/design.md`]: 'd2\n' }, '2026-11-04');
    r.answer([pr(167, withCodeReview(['1. REFUTED. Not a defect.', `2. CONFIRMED. Fixed in ${fix}: records.ts reads the section.`], sha, 'APPROVE'))]);
    assert.equal(await reviewPlanDone(r), true);
  });

  /** A repository reviewed with APPROVE, then a commit that changes only design.md; returns that commit too. */
  const designChanged = (t: TestContext) => {
    const { r, sha } = reviewed(t);
    const fix = r.commit('docs: fix the design', { [`${CHANGE}/design.md`]: 'd2\n' }, '2026-11-04');
    return { r, sha, fix };
  };

  test('a code review fix in another form: false for a comma form and for a hash in backticks', async (t) => {
    const { r, sha, fix } = designChanged(t);
    r.answer([pr(167, withCodeReview([`1. CONFIRMED, fixed in ${fix}.`, `2. CONFIRMED. Fixed in \`${fix}\`: design.md decision 2.`], sha, 'APPROVE'))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('a code review fix line that is not an item: false for a bullet line', async (t) => {
    const { r, sha, fix } = designChanged(t);
    r.answer([pr(167, withCodeReview([`- CONFIRMED. Fixed in ${fix}: design.md decision 2.`], sha, 'APPROVE'))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('a code review fix item outside the Code review section: false for an item in a later Notes section', async (t) => {
    const { r, sha, fix } = designChanged(t);
    r.answer([pr(167, withCodeReview(['1. REFUTED. Not a defect.', '', '## Notes', '', `1. CONFIRMED. Fixed in ${fix}: design.md decision 2.`], sha, 'APPROVE'))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('the code review fix form after other words of an item: false', async (t) => {
    const { r, sha, fix } = designChanged(t);
    r.answer([pr(167, withCodeReview([`1. REFUTED. The finding wanted CONFIRMED. Fixed in ${fix}: design.md decision 2.`], sha, 'APPROVE'))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('a plan change after the review: false when the Code review section names no fix', async (t) => {
    const { r, sha, fix } = designChanged(t);
    r.answer([pr(167, withCodeReview(['1. REFUTED. Not a defect.', '2. OUT-OF-SCOPE. Another story.',
      `3. DECLINED. design.md:2, the instruction length rule. Fixed in ${fix}: it is clear as it stands.`], sha, 'APPROVE'))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('a fix that changes code: false when a rebuttal names it and the Code review section names no fix', async (t) => {
    const { r, sha } = reviewed(t);
    const fix = r.commit('docs: fix the design', { [`${CHANGE}/design.md`]: 'd2\n', 'lets/src/go/records.ts': 'x\n' }, '2026-11-04');
    r.answer([pr(167, withCodeReview(['1. REFUTED. Not a defect.'], sha, 'APPROVE_WITH_CHANGES',
      '- **Required changes:**', '  1. design.md decision 2', '- **Rebuttals:**', `  1. Fixed in ${fix}: design.md decision 2`))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('a code review fix answers no required change: false under APPROVE_WITH_CHANGES with no rebuttal fix item', async (t) => {
    const { r, sha, fix } = designChanged(t);
    r.answer([pr(167, withCodeReview([`1. CONFIRMED. Fixed in ${fix}: design.md decision 2.`], sha, 'APPROVE_WITH_CHANGES',
      '- **Required changes:**', '  1. design.md decision 2', '- **Rebuttals:**', '  1. Rebutted: no.'))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('a code review fix beside a rebuttal fix: true when the rebuttal fix answers the required change', async (t) => {
    const { r, sha, fix } = designChanged(t);
    const code = r.commit('fix: read the section', { 'lets/src/go/records.ts': 'x\n', [`${CHANGE}/design.md`]: 'd3\n' }, '2026-11-05');
    r.answer([pr(167, withCodeReview([`1. CONFIRMED. Fixed in ${code}: records.ts reads the section.`], sha, 'APPROVE_WITH_CHANGES',
      '- **Required changes:**', '  1. design.md decision 2', '- **Rebuttals:**', `  1. Fixed in ${fix}: design.md decision 2`))]);
    assert.equal(await reviewPlanDone(r), true);
  });
});

describe('required changes', () => {
  const AWC = 'APPROVE_WITH_CHANGES';
  /** The section's lists after the verdict: findings, then the required changes, then the rebuttals. */
  const lists = (findings: string[], required: string[], rebuttals: string[]) => [
    '- **Findings:**', ...findings.map((text, i) => `  ${i + 1}. ${text}`),
    `- **Required changes:**${required.length === 0 ? ' none' : ''}`, ...required.map((text, i) => `  ${i + 1}. ${text}`),
    '- **Rebuttals:**', ...rebuttals.map((text, i) => `  ${i + 1}. ${text}`),
  ];

  test('required changes with their fixes: true when each required change has a fix commit after the review', async (t) => {
    const { r, sha } = reviewed(t);
    const fix = r.commit('docs: fix the design', { [`${CHANGE}/design.md`]: 'd2\n' }, '2026-11-04');
    r.answer([pr(167, reviewBody(sha, AWC, ...lists(['**a** x. CONFIRMED.', '**b** y. CONFIRMED.'], ['design.md decision 2'],
      ['Rebutted: the spec says so.', `Fixed in ${fix}: design.md decision 2`])))]);
    assert.equal(await reviewPlanDone(r), true);
  });

  test('required changes: a fix item numbered differently from its required change counts', async (t) => {
    const { r, sha } = reviewed(t);
    const fix = r.commit('docs: fix the design', { [`${CHANGE}/design.md`]: 'd2\n' }, '2026-11-04');
    r.answer([pr(167, reviewBody(sha, AWC, ...lists(['**a** x.', '**b** y.', '**c** z.'], ['design.md decision 2'],
      ['Rebutted: no.', 'Rebutted: no.', `Fixed in ${fix}: design.md decision 2`])))]);
    assert.equal(await reviewPlanDone(r), true);
  });

  test('required changes: true with none required and no fix', async (t) => {
    const { r, sha } = reviewed(t);
    r.answer([pr(167, reviewBody(sha, AWC, ...lists(['**a** x.'], [], ['Rebutted: no.'])))]);
    assert.equal(await reviewPlanDone(r), true);
  });

  test('required changes: false when two required changes have one fix item', async (t) => {
    const { r, sha } = reviewed(t);
    const fix = r.commit('docs: fix the design', { [`${CHANGE}/design.md`]: 'd2\n' }, '2026-11-04');
    r.answer([pr(167, reviewBody(sha, AWC, ...lists(['**a** x.', '**b** y.'], ['design.md decision 2', 'tasks.md task 1.2'],
      [`Fixed in ${fix}: design.md decision 2`, 'Rebutted: no.'])))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('required changes: a Fixed in line under Findings is not a fix item', async (t) => {
    const { r, sha } = reviewed(t);
    const fix = r.commit('docs: fix the design', { [`${CHANGE}/design.md`]: 'd2\n' }, '2026-11-04');
    r.answer([pr(167, reviewBody(sha, AWC, ...lists([`Fixed in ${fix}: x.`], ['design.md decision 2'], ['Rebutted: no.'])))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('required changes: false when the fix commit also changes code', async (t) => {
    const { r, sha } = reviewed(t);
    const fix = r.commit('docs: fix the design', { [`${CHANGE}/design.md`]: 'd2\n', 'lets/src/go/records.ts': 'x\n' }, '2026-11-04');
    r.answer([pr(167, reviewBody(sha, AWC, ...lists(['**a** x.'], ['design.md decision 2'], [`Fixed in ${fix}: design.md decision 2`])))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('required changes: false when the fix commit moves a plan file out of the plan folders', async (t) => {
    const { r, sha } = reviewed(t);
    const fix = r.move('docs: move the design', `${CHANGE}/design.md`, 'notes/design.md', '2026-11-04');
    r.answer([pr(167, reviewBody(sha, AWC, ...lists(['**a** x.'], ['design.md decision 2'], [`Fixed in ${fix}: design.md decision 2`])))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('required changes: false when the fix item names a commit from before the review', async (t) => {
    const r = repo(t, [noPr()]);
    const early = r.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\n', [`${CHANGE}/design.md`]: 'd\n' }, '2026-11-02');
    const sha = r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    r.answer([pr(167, reviewBody(sha, AWC, ...lists(['**a** x.'], ['design.md decision 2'], [`Fixed in ${early}: design.md decision 2`])))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('required changes: false when the fix item names a commit git cannot find', async (t) => {
    const { r, sha } = reviewed(t);
    r.answer([pr(167, reviewBody(sha, AWC, ...lists(['**a** x.'], ['design.md decision 2'], ['Fixed in 0000000: design.md decision 2'])))]);
    assert.equal(await reviewPlanDone(r), false);
  });

  test('required changes: a fix that only changes tasks.md after a task is ticked still counts', async (t) => {
    const { r, sha } = reviewed(t);
    const fix = r.commit('docs: fix task 1.2', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n- [ ] 1.2 b2\n' }, '2026-11-04');
    r.commit('feat: a', { 'lets/src/a.ts': 'a\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [ ] 1.2 b2\n' }, '2026-11-05');
    r.answer([pr(167, reviewBody(sha, AWC, ...lists(['**a** x.'], ['tasks.md task 1.2'], [`Fixed in ${fix}: task 1.2`])))]);
    assert.equal(await reviewPlanDone(r), true);
  });

  // lists() numbers every rebuttal, so the unnumbered rebuttal line the
  // skill writes after the fix items is added by hand.
  test('one commit makes every required change: true with one fix item for each, then an unnumbered rebuttal line', async (t) => {
    const { r, sha } = reviewed(t);
    const fix = r.commit('docs: fix the design', { [`${CHANGE}/design.md`]: 'd2\n' }, '2026-11-04');
    r.answer([pr(167, reviewBody(sha, AWC,
      ...lists(['**a** w.', '**b** x.', '**c** y.', '**d** z.'], ['design.md decision 1', 'design.md decision 2', 'design.md decision 4'],
        [`Fixed in ${fix}: finding 1, design.md decision 1`, `Fixed in ${fix}: finding 2, design.md decision 2`, `Fixed in ${fix}: finding 4, design.md decision 4`]),
      '  - Finding 3, rebutted: out of scope for the story.'))]);
    assert.equal(await reviewPlanDone(r), true);
  });

  test('a mixed item is not a fix item: false when the second item has no colon straight after the commit', async (t) => {
    const { r, sha } = reviewed(t);
    const fix = r.commit('docs: fix the design', { [`${CHANGE}/design.md`]: 'd2\n' }, '2026-11-04');
    r.answer([pr(167, reviewBody(sha, AWC, ...lists(['**a** x.', '**b** y.'], ['design.md decision 1', 'design.md decision 2'],
      [`Fixed in ${fix}: finding 1, design.md decision 1`, `Fixed in ${fix} for the claim. Rebutted for the handler: the spec says so.`])))]);
    assert.equal(await reviewPlanDone(r), false);
  });
});

describe('build-contracts record', () => {
  /** A contracts commit's message: a subject, a body, then `trailers` as its last paragraph. */
  const contracts = (...trailers: string[]) => ['feat: the shared contracts', '', 'Types and signatures only.', '', ...trailers].join('\n');
  const TRAILER = 'Lets-Step: build-contracts';
  /** The build-contracts record a run printed. */
  const record = async (r: Repo, name = NAME) => printed(await r.records(name))['build-contracts'];
  /** A repository whose change was planned in one commit that added its design.md and tasks.md. */
  function planned(t: TestContext, rows: StandInRow[] = [noPr()]): Repo {
    const r = repo(t, rows);
    r.commit('docs: plan', { [`${CHANGE}/design.md`]: 'd\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n- [ ] 1.2 b\n' }, '2026-11-03');
    return r;
  }

  test('the build-contracts record is a contracts commit, with its date', async (t) => {
    const r = planned(t);
    const sha = r.commit(contracts(TRAILER, 'Co-Authored-By: claude/claude-opus-5-5'), { 'src/a.ts': 'export type A = 1;\n' }, '2026-12-11');
    assert.deepEqual(await record(r), { commit: sha, date: '2026-12-11' });
  });

  test('the build-contracts record is an empty contracts commit', async (t) => {
    const r = planned(t);
    const sha = r.commit(['chore: the specs are the only contracts', '', TRAILER].join('\n'), {}, '2026-12-11', undefined, { empty: true });
    assert.deepEqual(await record(r), { commit: sha, date: '2026-12-11' });
  });

  test('the build-contracts record is null with no contracts commit', async (t) => {
    const r = planned(t);
    r.commit('feat: a', { 'src/a.ts': 'a\n' }, '2026-12-11');
    assert.equal(await record(r), null);
  });

  test('the build-contracts record is null when the line is not a trailer', async (t) => {
    const r = planned(t);
    r.commit(['feat: the shared contracts', '', TRAILER, '', 'A paragraph after it.'].join('\n'), { 'src/a.ts': 'a\n' }, '2026-12-11');
    assert.equal(await record(r), null);
  });

  test('the build-contracts record: a trailer key in lower case counts', async (t) => {
    const r = planned(t);
    const sha = r.commit(contracts('lets-step: build-contracts'), { 'src/a.ts': 'a\n' }, '2026-12-11');
    assert.equal((await record(r) as { commit: string }).commit, sha);
  });

  test('the build-contracts record is null for a trailer value with a comma', async (t) => {
    const r = planned(t);
    r.commit(contracts('Lets-Step: plan, build-contracts'), { 'src/a.ts': 'a\n' }, '2026-12-11');
    assert.equal(await record(r), null);
  });

  test('the build-contracts record: one of two Lets-Step trailers counts', async (t) => {
    const r = planned(t);
    const sha = r.commit(contracts('Lets-Step: plan', TRAILER), { 'src/a.ts': 'a\n' }, '2026-12-11');
    assert.equal((await record(r) as { commit: string }).commit, sha);
  });

  test('the build-contracts record is null for another change\'s contracts commit', async (t) => {
    const r = repo(t, [noPr()]);
    // As on main before the branch started: another change's plan and contracts commit.
    r.commit('docs: plan', { 'openspec/changes/other-chore/tasks.md': '- [ ] 1.1 a\n' }, '2026-11-02');
    r.commit(contracts(TRAILER), { 'src/other.ts': 'o\n' }, '2026-11-03');
    r.commit('feat: a', { 'src/a.ts': 'a\n' }, '2026-11-04');
    assert.equal(await record(r), null);
  });

  test('the build-contracts record is the newer of two contracts commits', async (t) => {
    const r = planned(t);
    r.commit(contracts(TRAILER), { 'src/a.ts': 'a\n' }, '2026-12-11');
    const sha = r.commit(contracts(TRAILER), { 'src/b.ts': 'b\n' }, '2026-12-12');
    assert.deepEqual(await record(r), { commit: sha, date: '2026-12-12' });
  });

  test('the build-contracts record is null when the design changes after the contracts commit', async (t) => {
    const r = planned(t);
    r.commit(contracts(TRAILER), { 'src/a.ts': 'a\n' }, '2026-12-11');
    r.commit('docs: revise the design', { [`${CHANGE}/design.md`]: 'd2\n' }, '2026-12-12');
    assert.equal(await record(r), null);
  });

  test('the build-contracts record is null when the contracts commit edits the plan', async (t) => {
    const r = planned(t);
    r.commit(contracts(TRAILER), { 'src/a.ts': 'a\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a, revised\n- [ ] 1.2 b\n' }, '2026-12-11');
    assert.equal(await record(r), null);
  });

  test('the build-contracts record is null when the contracts commit ticks a task', async (t) => {
    const r = planned(t);
    r.commit(contracts(TRAILER), { 'src/a.ts': 'a\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [ ] 1.2 b\n' }, '2026-12-11');
    assert.equal(await record(r), null);
  });

  test('the build-contracts record is null after a decision record', async (t) => {
    const r = planned(t);
    r.commit(contracts(TRAILER), { 'src/a.ts': 'a\n' }, '2026-12-11');
    r.commit('docs: a decision', { 'docs/decisions/ADR-050-a-new-decision.md': '# ADR-050\n' }, '2026-12-12');
    assert.equal(await record(r), null);
  });

  test('the build-contracts record is null after an edit to the task list before any tick', async (t) => {
    const r = planned(t);
    r.commit(contracts(TRAILER), { 'src/a.ts': 'a\n' }, '2026-12-11');
    r.commit('docs: revise the tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a, revised\n- [ ] 1.2 b\n' }, '2026-12-12');
    assert.equal(await record(r), null);
  });

  test('the build-contracts record stays after a tick and a Deviations Ledger note', async (t) => {
    const r = planned(t);
    const sha = r.commit(contracts(TRAILER), { 'src/a.ts': 'a\n' }, '2026-12-11');
    r.commit('feat: a', { 'src/a.ts': 'a2\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [ ] 1.2 b\n\n## Deviations Ledger\n\n- 2026-12-12: a note.\n' }, '2026-12-12');
    assert.deepEqual(await record(r), { commit: sha, date: '2026-12-11' });
  });

  test('the build-contracts record is null after a plan review fix', async (t) => {
    const r = planned(t);
    const reviewedSha = git(r.root, 'log', '-1', '--format=%h').stdout.trim();
    r.commit(contracts(TRAILER), { 'src/a.ts': 'a\n' }, '2026-12-11');
    const fix = r.commit('docs: name the seam', { [`${CHANGE}/design.md`]: 'd2\n' }, '2026-12-12');
    r.answer([pr(167, reviewBody(reviewedSha, 'APPROVE', '- **Rebuttals:**', `  1. Fixed in ${fix}: finding 2, design.md names the seam`))]);
    assert.equal(await record(r), null);
  });

  test('the build-contracts record is the second contracts round after the plan changed', async (t) => {
    const r = planned(t);
    r.commit(contracts(TRAILER), { 'src/a.ts': 'a\n' }, '2026-12-11');
    r.commit('docs: revise the design', { [`${CHANGE}/design.md`]: 'd2\n' }, '2026-12-12');
    const sha = r.commit(contracts(TRAILER), { 'src/b.ts': 'b\n' }, '2026-12-13');
    assert.equal((await record(r) as { commit: string }).commit, sha);
  });

  test('the build-contracts record is null after archive', async (t) => {
    const r = planned(t, [pr(167, '')]);
    r.commit(contracts(TRAILER), { 'src/a.ts': 'a\n' }, '2026-12-11');
    r.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [x] 1.2 b\n' }, '2026-12-12');
    r.move('chore: archive', CHANGE, ARCHIVE, '2026-12-13');
    assert.equal(await record(r), null);
  });

  /** A stand-in git that answers `cat-file --batch-check` with `script`, and hands every other call to the real git. */
  function catFile(t: TestContext, script: string): string {
    const bin = tempDir(t);
    standIn(bin, 'gh', [noPr()]);
    standIn(bin, 'openspec', [changeState('ready')]);
    const real = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
    writeFileSync(join(bin, 'git'), `#!/bin/sh\nif [ "$1" = cat-file ] && [ "$2" = --batch-check ]; then ${script}; fi\nexec '${real}' "$@"\n`, { mode: 0o755 });
    return bin;
  }

  test('the build-contracts record: a failed git cat-file --batch-check exits 4', async (t) => {
    const r = planned(t);
    r.commit(contracts(TRAILER), { 'src/a.ts': 'a\n' }, '2026-12-11');
    const result = await runLets(['go', 'records', NAME], { cwd: r.root, standIns: catFile(t, 'echo "fatal: broken" >&2; exit 128') });
    assert.equal(result.code, 4, result.output);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /^lets go: git cat-file --batch-check[^\n]*fatal: broken[^\n]*\n$/);
  });

  test('the build-contracts record: a git cat-file --batch-check that prints fewer lines than it was given exits 4', async (t) => {
    const r = planned(t);
    r.commit(contracts(TRAILER), { 'src/a.ts': 'a\n' }, '2026-12-11');
    const result = await runLets(['go', 'records', NAME], { cwd: r.root, standIns: catFile(t, 'cat >/dev/null; exit 0') });
    assert.equal(result.code, 4, result.output);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /^lets go: git cat-file --batch-check[^\n]*\n$/);
  });
});

describe('test record', () => {
  const CONTRACTS = 'Lets-Step: build-contracts';
  const TRAILER = 'Lets-Step: test';
  /** A commit message: a subject, a body, then `trailers` as its last paragraph. */
  const message = (subject: string, ...trailers: string[]) => [subject, '', 'The body.', '', ...trailers].join('\n');
  const tests = (...trailers: string[]) => message('test: add the failing tests', ...trailers);
  /** The test record a run printed. */
  const record = async (r: Repo) => printed(await r.records()).test;
  /** A repository whose change was planned in one commit, then gained a contracts commit on 2026-12-11. Returns it and the contracts commit. */
  function contracted(t: TestContext): { r: Repo; contracts: string } {
    const r = repo(t, [noPr()]);
    r.commit('docs: plan', { [`${CHANGE}/design.md`]: 'd\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n- [ ] 1.2 b\n' }, '2026-11-03');
    const contracts = r.commit(message('feat: the shared contracts', CONTRACTS), { 'src/a.ts': 'export type A = 1;\n' }, '2026-12-11');
    return { r, contracts };
  }

  test('the test record: a test commit after the contracts commit, with its date', async (t) => {
    const { r } = contracted(t);
    const sha = r.commit(tests(TRAILER, 'Co-Authored-By: gpt/gpt-6-luna'), { 'tests/go/records.test.ts': 'test\n' }, '2026-12-12');
    assert.deepEqual(await record(r), { commit: sha, date: '2026-12-12' });
  });

  test('the test record is null with no test commit after the contracts commit', async (t) => {
    const { r } = contracted(t);
    r.commit('feat: a', { 'src/a.ts': 'a\n' }, '2026-12-12');
    const records = printed(await r.records());
    assert.notEqual(records['build-contracts'], null);
    assert.equal(records.test, null);
  });

  test('the test record is null with no contracts record, after a later design change', async (t) => {
    const { r } = contracted(t);
    r.commit(tests(TRAILER), { 'tests/a.test.ts': 'test\n' }, '2026-12-12');
    r.commit('docs: revise the design', { [`${CHANGE}/design.md`]: 'd2\n' }, '2026-12-13');
    const records = printed(await r.records());
    assert.equal(records['build-contracts'], null);
    assert.equal(records.test, null);
  });

  test('the test record is null for a test commit before the contracts commit', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: plan', { [`${CHANGE}/design.md`]: 'd\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    r.commit(tests(TRAILER), { 'tests/a.test.ts': 'test\n' }, '2026-12-11');
    r.commit('docs: revise the design', { [`${CHANGE}/design.md`]: 'd2\n' }, '2026-12-12');
    const contracts = r.commit(message('feat: the shared contracts', CONTRACTS), { 'src/a.ts': 'a\n' }, '2026-12-13');
    const records = printed(await r.records());
    assert.equal((records['build-contracts'] as { commit: string }).commit, contracts);
    assert.equal(records.test, null);
  });

  test('the test record is null for a test commit on another branch of history, merged in from main', async (t) => {
    const r = repo(t, [noPr()]);
    const g = (...args: string[]) => {
      const result = git(r.root, ...args);
      assert.equal(result.code, 0, `git ${args.join(' ')}: ${result.stderr}`);
    };
    r.commit('docs: plan', { [`${CHANGE}/design.md`]: 'd\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    g('branch', 'main');
    const contracts = r.commit(message('feat: the shared contracts', CONTRACTS), { 'src/a.ts': 'a\n' }, '2026-12-11');
    g('checkout', '--quiet', 'main');
    r.commit(tests(TRAILER), { 'tests/other.test.ts': 'test\n' }, '2026-12-12');
    g('checkout', '--quiet', NAME);
    g('merge', '--quiet', '--no-edit', 'main');
    const records = printed(await r.records());
    assert.equal((records['build-contracts'] as { commit: string }).commit, contracts);
    assert.equal(records.test, null);
  });

  test('the test record is null when the line is not a trailer', async (t) => {
    const { r } = contracted(t);
    r.commit(['test: add the failing tests', '', TRAILER, '', 'A paragraph after it.'].join('\n'), { 'tests/a.test.ts': 'test\n' }, '2026-12-12');
    assert.equal(await record(r), null);
  });

  test('the test record: a trailer key in lower case counts', async (t) => {
    const { r } = contracted(t);
    const sha = r.commit(tests('lets-step: test'), { 'tests/a.test.ts': 'test\n' }, '2026-12-12');
    assert.equal((await record(r) as { commit: string }).commit, sha);
  });

  test('the test record is null for a trailer value with a comma', async (t) => {
    const { r } = contracted(t);
    r.commit(tests('Lets-Step: plan, test'), { 'tests/a.test.ts': 'test\n' }, '2026-12-12');
    assert.equal(await record(r), null);
  });

  test('the test record is the newer of two test commits', async (t) => {
    const { r } = contracted(t);
    r.commit(tests(TRAILER), { 'tests/a.test.ts': 'test\n' }, '2026-12-12');
    const sha = r.commit(tests(TRAILER), { 'tests/b.test.ts': 'test\n' }, '2026-12-13');
    assert.deepEqual(await record(r), { commit: sha, date: '2026-12-13' });
  });

  test('the test record is null when the test commit edits a delta spec', async (t) => {
    const { r } = contracted(t);
    r.commit(tests(TRAILER), { 'tests/a.test.ts': 'test\n', [`${CHANGE}/specs/go-records/spec.md`]: '## ADDED Requirements\n' }, '2026-12-12');
    assert.equal(await record(r), null);
  });

  test('the test record is null when the test commit ticks a task, though the contracts record stays', async (t) => {
    const { r } = contracted(t);
    r.commit(tests(TRAILER), { 'tests/a.test.ts': 'test\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [ ] 1.2 b\n' }, '2026-12-12');
    const records = printed(await r.records());
    assert.notEqual(records['build-contracts'], null);
    assert.equal(records.test, null);
  });

  test('the test record stays after a later commit ticks a task', async (t) => {
    const { r } = contracted(t);
    const sha = r.commit(tests(TRAILER), { 'tests/a.test.ts': 'test\n' }, '2026-12-12');
    r.commit('feat: a', { 'src/a.ts': 'a2\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [ ] 1.2 b\n' }, '2026-12-13');
    assert.deepEqual(await record(r), { commit: sha, date: '2026-12-12' });
  });

  test('the test record: a failed git read exits 4', async (t) => {
    const { r } = contracted(t);
    r.commit(tests(TRAILER), { 'tests/a.test.ts': 'test\n' }, '2026-12-12');
    const bin = tempDir(t);
    standIn(bin, 'gh', [noPr()]);
    standIn(bin, 'openspec', [changeState('ready')]);
    const real = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
    const failing = 'for a in "$@"; do if [ "$a" = --ancestry-path ]; then echo "fatal: broken" >&2; exit 128; fi; done';
    writeFileSync(join(bin, 'git'), `#!/bin/sh\n${failing}\nexec '${real}' "$@"\n`, { mode: 0o755 });
    const result = await runLets(['go', 'records', NAME], { cwd: r.root, standIns: bin });
    assert.equal(result.code, 4, result.output);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /^lets go: git log[^\n]*fatal: broken[^\n]*\n$/);
  });

  /** A repository whose change was planned in one commit, with no contracts commit. */
  function uncontracted(t: TestContext): Repo {
    const r = repo(t, [noPr()]);
    r.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-minimal\nskip_specs: true\nissue_kind: Bug\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n- [ ] 1.2 b\n' }, '2026-11-03');
    return r;
  }

  test('the test record: a test commit with no contracts round, with its date', async (t) => {
    const r = uncontracted(t);
    const sha = r.commit(tests(TRAILER), { 'tests/go/records.test.ts': 'test\n' }, '2026-12-12');
    const records = printed(await r.records());
    assert.equal(records['build-contracts'], null);
    assert.deepEqual(records.test, { commit: sha, date: '2026-12-12' });
  });

  test('the test record is null for another change\'s test commit with no contracts round', async (t) => {
    const r = repo(t, [noPr()]);
    // As on main before the branch started: another change's plan and test commit.
    r.commit('docs: plan', { 'openspec/changes/other-bug/tasks.md': '- [ ] 1.1 a\n' }, '2026-11-02');
    r.commit(tests(TRAILER), { 'tests/other.test.ts': 'test\n' }, '2026-11-03');
    r.commit('docs: plan', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-04');
    assert.equal(await record(r), null);
  });

  test('the test record stays after a tick that follows a test commit with no contracts round', async (t) => {
    const r = uncontracted(t);
    const sha = r.commit(tests(TRAILER), { 'tests/a.test.ts': 'test\n' }, '2026-12-12');
    r.commit('fix: a', { 'src/a.ts': 'a\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [ ] 1.2 b\n' }, '2026-12-13');
    assert.equal((await record(r) as { commit: string }).commit, sha);
  });

  test('the test record is null when a test commit with no contracts round edits the plan', async (t) => {
    const r = uncontracted(t);
    r.commit(tests(TRAILER), { 'tests/a.test.ts': 'test\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a, revised\n- [ ] 1.2 b\n' }, '2026-12-12');
    assert.equal(await record(r), null);
  });

  test('the test record is null when the plan changes after a test commit with no contracts round', async (t) => {
    const r = uncontracted(t);
    r.commit(tests(TRAILER), { 'tests/a.test.ts': 'test\n' }, '2026-12-12');
    r.commit('docs: a decision', { 'docs/decisions/ADR-050-a-new-decision.md': '# ADR-050\n' }, '2026-12-13');
    assert.equal(await record(r), null);
  });
});

describe('lets-build and the trailer', () => {
  test('lets-build writes the trailer lets go records reads', () => {
    const file = 'skills/lets-build/SKILL.md';
    const trailer = `${STEP_TRAILER_KEY}: ${CONTRACTS_TRAILER_VALUE}`;
    const text = readFileSync(join(repoRoot, file), 'utf8');
    assert.ok(text.includes(trailer), `${file} does not hold the trailer ${trailer} that lets go records reads`);
  });
});

describe('lets-test and the trailer', () => {
  test('lets-test writes the trailer lets go records reads', () => {
    const file = 'skills/lets-test/SKILL.md';
    const trailer = `${STEP_TRAILER_KEY}: ${TEST_TRAILER_VALUE}`;
    const text = readFileSync(join(repoRoot, file), 'utf8');
    assert.ok(text.includes(trailer), `${file} does not hold the trailer ${trailer} that lets go records reads`);
  });
});

describe('the wording reason', () => {
  test('both skills hold the reason that marks a requirement about wording, so the builder finds what the test writer writes', () => {
    const reason = 'about wording that no test can check';
    for (const file of ['skills/lets-test/SKILL.md', 'skills/lets-build/SKILL.md']) {
      const text = readFileSync(join(repoRoot, file), 'utf8').replace(/\s+/g, ' ');
      assert.ok(text.includes(reason), `${file} does not hold ${reason}`);
    }
  });
});

describe('the plan step and the issue_kind key', () => {
  test('the schemas write the issue_kind key lets go records reads', () => {
    const line = `${ISSUE_KIND_KEY}: <kind>`;
    const lacking = ['schemas/lets-standard/schema.yaml', 'schemas/lets-minimal/schema.yaml']
      .filter((file) => !readFileSync(join(repoRoot, file), 'utf8').includes(line));
    assert.deepEqual(lacking, [], `these files do not tell the plan step to write ${line}, the ${ISSUE_KIND_KEY} key that lets go records reads: ${lacking.join(', ')}`);
  });
});

describe('disagreements', () => {
  /** The disagreements a run printed. */
  const found = async (r: Repo, name = NAME) => printed(await r.records(name)).disagreements as { row: string; found: string }[];
  const rows = (list: { row: string }[]) => list.map((entry) => entry.row);

  /**
   * A repository whose change, on `schema`, was planned, built and
   * archived into `ARCHIVE`, with `config` as the schema of
   * openspec/config.yaml, or no such file when absent.
   */
  function archived(t: TestContext, rowsOfGh: StandInRow[], { schema = 'lets-standard', config }: { schema?: string; config?: string } = {}): Repo {
    const r = repo(t, rowsOfGh);
    if (config !== undefined) r.commit('chore: config', { 'openspec/config.yaml': `schema: ${config}\ncontext: |\n  x\n` }, '2026-11-02');
    r.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: `schema: ${schema}\n`, [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    r.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    r.move('chore: archive', CHANGE, ARCHIVE, '2026-11-06');
    return r;
  }

  /** A ready pull request #167 whose body holds a Plan review section, then a Code review section unless `codeReview` is false. */
  const finished = (r: Repo, { codeReview = true, isDraft = false } = {}) => {
    const sha = git(r.root, 'log', '-1', '--format=%h', '--', `${ARCHIVE}/tasks.md`).stdout.trim();
    const body = ['## Plan review', '', `Reviewed: ${sha}`, '- **Verdict:** APPROVE', '', ...(codeReview ? ['## Code review', '', 'Reviewed: x', ''] : [])].join('\n');
    r.answer([pr(167, body, NAME, { isDraft })]);
  };

  test('no disagreement for a clean change whose draft pull request has no Plan review section', async (t) => {
    const { r } = reviewed(t);
    r.answer([pr(167, 'Closes #268\n', NAME, { isDraft: true })]);
    assert.deepEqual(await found(r), []);
  });

  test('a dirty-tree disagreement names each changed path outside .workspace/', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: skill', { 'skills/lets-go/SKILL.md': 's\n' }, '2026-11-02');
    writeFileSync(join(r.root, 'skills/lets-go/SKILL.md'), 's2\n');
    mkdirSync(join(r.root, '.workspace'));
    writeFileSync(join(r.root, '.workspace/notes.md'), 'n\n');
    assert.deepEqual(await found(r), [{ row: 'dirty-tree', found: 'skills/lets-go/SKILL.md' }]);
  });

  test('no dirty-tree disagreement when only .workspace/ is untracked', async (t) => {
    const r = repo(t, [noPr()]);
    mkdirSync(join(r.root, '.workspace'));
    writeFileSync(join(r.root, '.workspace/notes.md'), 'n\n');
    assert.deepEqual(await found(r), []);
  });

  test('a dirty-tree disagreement joins several paths, and names a rename by its new path', async (t) => {
    const r = repo(t, [noPr()]);
    assert.equal(git(r.root, 'mv', 'README.md', 'READ.md').code, 0);
    writeFileSync(join(r.root, 'new.md'), 'n\n');
    assert.deepEqual(await found(r), [{ row: 'dirty-tree', found: 'READ.md, new.md' }]);
  });

  test('a dirty-tree disagreement names the old path of a rename into .workspace/', async (t) => {
    const r = repo(t, [noPr()]);
    mkdirSync(join(r.root, '.workspace'));
    assert.equal(git(r.root, 'mv', 'README.md', '.workspace/README.md').code, 0);
    assert.deepEqual(await found(r), [{ row: 'dirty-tree', found: 'README.md' }]);
  });

  test('a change-and-archive disagreement names the change folder and each archive folder', async (t) => {
    const r = archived(t, [pr(167, '')]);
    r.commit('docs: again', { [`${CHANGE}/proposal.md`]: 'p\n' }, '2026-11-07');
    const list = await found(r);
    assert.deepEqual(list.find((entry) => entry.row === 'change-and-archive'),
      { row: 'change-and-archive', found: `${CHANGE}/, ${ARCHIVE}/` });
  });

  test('disagreement rows come in order: dirty-tree before change-and-archive', async (t) => {
    const r = archived(t, [pr(167, '')]);
    r.commit('docs: again', { [`${CHANGE}/proposal.md`]: 'p\n' }, '2026-11-07');
    writeFileSync(join(r.root, 'README.md'), 'changed\n');
    assert.deepEqual(rows(await found(r)).slice(0, 2), ['dirty-tree', 'change-and-archive']);
  });

  test('an archive-not-ready disagreement for an archived change whose pull request is a draft', async (t) => {
    const r = archived(t, [], { config: 'lets-standard' });
    finished(r, { isDraft: true });
    assert.deepEqual(await found(r), [{ row: 'archive-not-ready', found: 'isDraft: true' }]);
  });

  test('an archive-not-ready disagreement on the standard flow with no Code review section', async (t) => {
    const r = archived(t, [], { config: 'lets-standard' });
    finished(r, { codeReview: false });
    assert.deepEqual(await found(r), [{ row: 'archive-not-ready', found: 'no Code review section' }]);
  });

  test('an archive-not-ready disagreement joins a draft and a missing Code review section', async (t) => {
    const r = archived(t, [], { config: 'lets-standard' });
    finished(r, { codeReview: false, isDraft: true });
    assert.deepEqual(await found(r), [{ row: 'archive-not-ready', found: 'isDraft: true, no Code review section' }]);
  });

  test('no disagreement on the minimal flow with no Code review section', async (t) => {
    const r = archived(t, [], { schema: 'lets-minimal', config: 'lets-minimal' });
    r.answer([pr(167, 'Closes #268\n')]);
    assert.deepEqual(await found(r), []);
  });

  test('a lets-minimal change archived in a lets-standard repository: archive-not-ready disagreement, and no archive-without-plan-review', async (t) => {
    const r = archived(t, [], { schema: 'lets-minimal', config: 'lets-standard' });
    r.answer([pr(167, 'Closes #268\n')]);
    assert.deepEqual(await found(r), [{ row: 'archive-not-ready', found: 'no Code review section' }]);
  });

  test('disagreements for an archived change with no pull request: archive-not-ready, then archive-without-plan-review, and no null-record for review-plan', async (t) => {
    const r = archived(t, [noPr()]);
    assert.deepEqual(await found(r), [
      { row: 'archive-not-ready', found: 'no pull request' },
      { row: 'archive-without-plan-review', found: 'no Plan review section' },
    ]);
  });

  test('an archive-without-plan-review disagreement when the ready pull request has a Code review section and no Plan review section', async (t) => {
    const r = archived(t, [pr(167, 'Closes #268\n\n## Code review\n\nReviewed: x\n')]);
    assert.deepEqual(await found(r), [{ row: 'archive-without-plan-review', found: 'no Plan review section' }]);
  });

  test('a null-record disagreement, not archive-without-plan-review, when the archived Plan review names no commit git can find', async (t) => {
    const r = archived(t, [pr(167, '## Plan review\n\nReviewed: 0000000\n- **Verdict:** APPROVE\n\n## Code review\n\nx\n')]);
    assert.deepEqual(await found(r), [{ row: 'null-record', found: 'review-plan' }]);
  });

  test('a brainstorm-without-pull-request disagreement for a committed brainstorm and no pull request', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: brainstorm', { [`${CHANGE}/brainstorm.md`]: 'b\n' }, '2026-11-02');
    r.state([changeState('blocked')]);
    assert.deepEqual(await found(r), [{ row: 'brainstorm-without-pull-request', found: `${CHANGE}/brainstorm.md` }]);
  });

  test('a brainstorm not yet committed is a dirty-tree disagreement, not brainstorm-without-pull-request', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: proposal', { [`${CHANGE}/proposal.md`]: 'p\n' }, '2026-11-02');
    writeFileSync(join(r.root, CHANGE, 'brainstorm.md'), 'b\n');
    r.state([changeState('blocked')]);
    assert.deepEqual(rows(await found(r)), ['dirty-tree']);
  });

  test('a null-record disagreement for a done step whose record is null', async (t) => {
    const r = repo(t, [pr(167, 'Closes #268\n')]);
    // As in a shallow clone whose history starts after the commit that added tasks.md: no commit added it.
    r.commit('docs: proposal', { [`${CHANGE}/proposal.md`]: 'p\n' }, '2026-11-02');
    r.state([changeState('ready')]);
    assert.deepEqual(await found(r), [{ row: 'null-record', found: 'plan' }]);
  });

  test('a null-record disagreement names review-build for two archive folders', async (t) => {
    const r = archived(t, [], { config: 'lets-standard' });
    r.commit('chore: archive again', { [`openspec/changes/archive/2026-11-09-${NAME}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-09');
    finished(r);
    const records = printed(await r.records());
    assert.equal(records['review-build'], null);
    const nulls = (records.disagreements as { row: string; found: string }[]).find((entry) => entry.row === 'null-record');
    assert.ok(nulls?.found.split(', ').includes('review-build'), JSON.stringify(records.disagreements));
  });

  test('no disagreement for a built change with no plan review: review plan is not done, and build is', async (t) => {
    const { r } = reviewed(t, { state: 'all_done' });
    r.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [x] 1.2 b\n' }, '2026-11-05');
    r.answer([pr(167, 'Closes #268\n')]);
    const records = printed(await r.records());
    assert.deepEqual(records.disagreements, []);
    assert.deepEqual(records.done, { plan: true, 'review-plan': false, 'build-contracts': true, test: true, build: true, 'review-build': false });
  });

  test('no null-record disagreement for a built change with no contracts commit', async (t) => {
    const r = repo(t, []);
    const sha = r.commit('docs: plan', {
      [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\n',
      [`${CHANGE}/specs/go-records/spec.md`]: '## ADDED Requirements\n\n### Requirement: A thing\nThe thing SHALL work.\n',
      [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n',
    }, '2026-11-03');
    r.commit('feat: a', { 'src/a.ts': 'a\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    r.answer([pr(167, reviewBody(sha, 'APPROVE'))]);
    r.state([changeState('all_done')]);
    const records = printed(await r.records());
    assert.equal(records['build-contracts'], null);
    for (const step of ['plan', 'review-plan', 'build']) assert.notEqual(records[step], null, step);
    assert.equal((records.done as Record<string, boolean>)['build-contracts'], true);
    assert.deepEqual(records.disagreements, []);
  });

  test('no null-record disagreement for a built change with no test commit', async (t) => {
    const r = repo(t, []);
    const sha = r.commit('docs: plan', {
      [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\n',
      [`${CHANGE}/specs/go-records/spec.md`]: '## ADDED Requirements\n\n### Requirement: A thing\nThe thing SHALL work.\n',
      [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n',
    }, '2026-11-03');
    r.commit(['feat: the shared contracts', '', 'Lets-Step: build-contracts'].join('\n'), { 'src/a.ts': 'a\n' }, '2026-11-04');
    r.commit('feat: a', { 'src/a.ts': 'a2\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    r.answer([pr(167, reviewBody(sha, 'APPROVE'))]);
    r.state([changeState('all_done')]);
    const records = printed(await r.records());
    assert.equal(records.test, null);
    for (const step of ['plan', 'review-plan', 'build-contracts', 'build']) assert.notEqual(records[step], null, step);
    assert.equal((records.done as Record<string, boolean>).test, true);
    assert.deepEqual(records.disagreements, []);
  });
});

describe('the command fails', () => {
  /** Asserts exit `code`, an empty stdout and one stderr line that starts `lets go: ` and holds each of `named`. */
  function failed(result: LetsResult, code: number, ...named: string[]): void {
    assert.equal(result.code, code, result.output);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /^lets go: [^\n]*\n$/, `one lets go: line: ${result.stderr}`);
    for (const text of named) assert.ok(result.stderr.includes(text), `${text} in ${result.stderr}`);
  }

  test('a missing name fails with a usage error that names the argument', async (t) => {
    const r = repo(t, [noPr()]);
    const result = await r.lets('go', 'records');
    assert.equal(result.code, 2, result.output);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /missing required argument 'name'/);
  });

  test('a name that is not kebab-case fails before any git or gh call', async (t) => {
    const r = repo(t, [noPr()]);
    failed(await r.records('../lets-go-chore'), 2, '../lets-go-chore');
    assert.deepEqual(r.gh.calls(), []);
  });

  test('a gh failure other than no pull request fails with gh\'s error', async (t) => {
    const r = repo(t, [{ args: ['pr', 'view'], prefix: true, stderr: 'To get started with GitHub CLI, please run:  gh auth login\nAlternatively, populate the GH_TOKEN environment variable with a GitHub API authentication token.\n', code: 1 }]);
    failed(await r.records(), 4, 'gh pr view', 'gh auth login');
  });

  test('a name that holds a line break fails on one stderr line', async (t) => {
    const r = repo(t, [noPr()]);
    failed(await r.records('lets-go\nchore'), 2, 'lets-go chore');
  });

  test('gh output over several lines fails on one stderr line', async (t) => {
    const r = repo(t, [{ args: ['pr', 'view'], prefix: true, stdout: '{\n  "number": 167\n}\n' }]);
    failed(await r.records(), 4, 'gh pr view', '{ "number": 167 }');
  });

  test('gh output that is not JSON fails', async (t) => {
    const r = repo(t, [{ args: ['pr', 'view'], prefix: true, stdout: 'not json\n' }]);
    failed(await r.records(), 4, 'gh pr view');
  });

  test('gh JSON without a whole-number number and a string body fails', async (t) => {
    for (const value of [{ number: '167', body: '' }, { number: 1.5, body: '' }, { number: 167 }, null]) {
      const r = repo(t, [{ args: ['pr', 'view'], prefix: true, stdout: `${JSON.stringify(value)}\n` }]);
      failed(await r.records(), 4, 'gh pr view');
    }
  });

  test('a git rev-parse killed by a signal fails, and is not read as a missing commit', async (t) => {
    const r = repo(t, []);
    const sha = r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-04');
    const bin = tempDir(t);
    standIn(bin, 'gh', [pr(167, `## Plan review\n\nReviewed: ${sha}\n- **Verdict:** APPROVE\n`)]);
    standIn(bin, 'openspec', [changeState('ready')]);
    const real = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
    // The stand-in kills itself for the commit lookup, and hands every other call to the real git.
    writeFileSync(join(bin, 'git'), `#!/bin/sh\nif [ "$1" = rev-parse ] && [ "$2" = --verify ]; then kill -KILL $$; fi\nexec '${real}' "$@"\n`, { mode: 0o755 });
    failed(await runLets(['go', 'records', NAME], { cwd: r.root, standIns: bin }), 4, 'git rev-parse', 'SIGKILL');
  });

  /** A repository whose change folder holds a committed tasks.md, so lets go records reads the change state. */
  function planned(t: TestContext, rows: StandInRow[] = [noPr()]): Repo {
    const r = repo(t, rows);
    r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    return r;
  }

  test('openspec fails: a non-zero exit fails with its error', async (t) => {
    const r = planned(t);
    r.state([{ args: ['instructions', 'apply'], prefix: true, stderr: 'Change not found\n', code: 1 }]);
    failed(await r.records(), 4, 'openspec instructions', 'Change not found');
  });

  test('openspec fails: an openspec that cannot start fails, naming openspec', async (t) => {
    const r = planned(t);
    unstartable(r.bin, 'openspec');
    // Only the stand-ins and git on PATH, so no real openspec is found after the one that cannot start.
    failed(await runLets(['go', 'records', NAME], { cwd: r.root, standIns: r.bin, onlyStandIns: true }), 4, 'openspec');
  });

  for (const stdout of ['not json\n', '{"state":3}\n', 'null\n', '["ready"]\n']) {
    test(`openspec fails: output that is not JSON with a string state fails: ${stdout.trim()}`, async (t) => {
      const r = planned(t);
      r.state([{ args: ['instructions', 'apply'], prefix: true, stdout }]);
      failed(await r.records(), 4, 'openspec instructions apply');
    });
  }

  test('openspec fails: a change state it does not know fails, naming the state and the instruction on one line', async (t) => {
    const r = planned(t);
    r.state([changeState('no_tasks', { instruction: 'Run openspec status\nfirst.' })]);
    failed(await r.records(), 4, 'no_tasks', 'Run openspec status first.');
  });

  const unreadable = { skip: process.getuid?.() === 0 && 'root reads any file' };
  for (const path of [`${CHANGE}/.openspec.yaml`, 'openspec/config.yaml']) {
    test(`a ${path} that exists but cannot be read fails, naming it`, unreadable, async (t) => {
      const r = planned(t);
      r.commit('docs: schema', { [path]: 'schema: lets-standard\n' }, '2026-11-03');
      const file = join(r.root, path);
      chmodSync(file, 0o000);
      let result: LetsResult;
      try {
        result = await r.records();
      } finally {
        chmodSync(file, 0o644);
      }
      failed(result, 4, path);
    });
  }

  test('a folder outside any Git repository fails, naming git', async (t) => {
    const outside = tempDir(t);
    // Stops git looking above the folder, in case the temporary folder is inside a repository.
    const result = await runLets(['go', 'records', NAME], { cwd: outside, env: { GIT_CEILING_DIRECTORIES: dirname(outside) } });
    failed(result, 4, 'git');
  });
});

describe('help', () => {
  test('lets go --help names both commands, and says the group reads settings and records', async (t) => {
    const result = await runLets(['go', '--help'], { cwd: tempDir(t) });
    assert.equal(result.code, 0, result.output);
    for (const text of ['questions', 'records', 'Read the settings and records the lets-go skill uses.']) assert.ok(result.stdout.includes(text), `${text} in ${result.stdout}`);
  });

  test('lets go records --help names each record, its fields and the exit codes', async (t) => {
    const result = await runLets(['go', 'records', '--help'], { cwd: tempDir(t) });
    assert.equal(result.code, 0, result.output);
    const text = result.stdout.replace(/\s+/g, ' ');
    for (const name of ['plan', 'review-plan', 'build-contracts', 'test', 'build', 'review-build', 'Lets-Step: build-contracts', 'Lets-Step: test', 'ADDED', 'MODIFIED', 'REMOVED',
      'issue_kind: Bug', '.openspec.yaml', 'commit', 'date', 'pr', 'verdict', 'null', 'tasks.md', 'Plan review']) {
      assert.ok(text.includes(name), `${name} in ${result.stdout}`);
    }
    for (const code of ['0', '2', '4']) assert.match(result.stdout, new RegExp(`^ {2}${code} {2}`, 'm'), `exit code ${code}`);
  });

  test('lets go records --help names the done, disagreements and pull-request keys, each row, and the rule review plan applies', async (t) => {
    const result = await runLets(['go', 'records', '--help'], { cwd: tempDir(t) });
    assert.equal(result.code, 0, result.output);
    const text = result.stdout.replace(/\s+/g, ' ');
    for (const name of ['done', 'disagreements', 'pull-request', 'row', 'found', 'true', 'false', 'dirty-tree', 'change-and-archive', 'archive-not-ready',
      'brainstorm-without-pull-request', 'archive-without-plan-review', 'null-record', 'Check an earlier review', 'lets-review-plan', 'openspec', 'MERGED']) {
      assert.ok(text.includes(name), `${name} in ${result.stdout}`);
    }
    for (const gone of ['does not read the change\'s schema', 'not say whether a step is done']) assert.ok(!text.includes(gone), `no ${gone} in ${result.stdout}`);
  });

  test('lets go records --help names the steps key, its entry keys and the Skipped line', async (t) => {
    const result = await runLets(['go', 'records', '--help'], { cwd: tempDir(t) });
    assert.equal(result.code, 0, result.output);
    const text = result.stdout.replace(/\s+/g, ' ');
    for (const name of ['steps', 'step', 'skill', 'for', 'session', 'line', 'Skipped plan:', 'ten keys']) {
      assert.ok(text.includes(name), `${name} in ${result.stdout}`);
    }
    for (const phrase of ["the step's Skipped line", 'null when the step is not done', 'a value that the line needs is null']) {
      assert.ok(text.includes(phrase), `${phrase} in ${result.stdout}`);
    }
    assert.match(result.stdout, /"steps":\[\{"step":"plan"/, 'the example output shows the steps key');
  });

  test('lets go records --help names settled, says it comes from the assignment record, and that the command writes only there', async (t) => {
    const result = await runLets(['go', 'records', '--help'], { cwd: tempDir(t) });
    assert.equal(result.code, 0, result.output);
    const text = result.stdout.replace(/\s+/g, ' ');
    for (const name of ['settled', 'assignment record', '.workspace/lets-go/goal.json']) assert.ok(text.includes(name), `${name} in ${result.stdout}`);
    assert.match(result.stdout, /"settled":false/, 'the example output shows settled');
    assert.ok(text.includes('writes only to the assignment record'), result.stdout);
  });

  test('lets go records --help says a change needs a test step exactly when it needs a contracts round', async (t) => {
    const result = await runLets(['go', 'records', '--help'], { cwd: tempDir(t) });
    assert.equal(result.code, 0, result.output);
    const text = result.stdout.replace(/\s+/g, ' ');
    assert.ok(text.includes('A change needs a test step exactly when it needs a contracts round'), result.stdout);
    assert.ok(!text.includes('when such a section is ADDED or MODIFIED'), result.stdout);
  });
});

interface StepEntry {
  step: string;
  done: boolean;
  skill: string;
  for: string;
  session: string;
  line: string | null;
  settled: boolean;
}

describe('steps key', () => {
  const ORDER = ['plan', 'review-plan', 'build-contracts', 'test', 'build', 'review-build'];
  const ENTRY_KEYS = ['step', 'done', 'skill', 'for', 'session', 'line', 'settled'];

  const entryOf = (records: Record<string, unknown>, step: string): StepEntry => {
    const list = records.steps as StepEntry[];
    assert.ok(Array.isArray(list), `steps is an array: ${JSON.stringify(records.steps)}`);
    const found = list.find((entry) => entry.step === step);
    assert.ok(found !== undefined, `steps has an entry for ${step}`);
    return found;
  };

  test('the steps key for a new change lists all six steps in order with skill, for, session, null line and settled false', async (t) => {
    const r = repo(t, [noPr()]);
    const records = printed(await r.records());
    const list = records.steps as StepEntry[];
    assert.deepEqual(list, [
      { step: 'plan', done: false, skill: 'lets-plan', for: 'plan', session: `${NAME}-plan`, line: null, settled: false },
      { step: 'review-plan', done: false, skill: 'lets-review-plan', for: 'plan', session: `${NAME}-review-plan`, line: null, settled: false },
      { step: 'build-contracts', done: false, skill: 'lets-build', for: 'build', session: `${NAME}-build-contracts`, line: null, settled: false },
      { step: 'test', done: false, skill: 'lets-test', for: 'test', session: `${NAME}-test`, line: null, settled: false },
      { step: 'build', done: false, skill: 'lets-build', for: 'build', session: `${NAME}-build`, line: null, settled: false },
      { step: 'review-build', done: false, skill: 'lets-review-build', for: 'build', session: `${NAME}-review-build`, line: null, settled: false },
    ]);
    for (const entry of list) {
      assert.deepEqual(Object.keys(entry), ENTRY_KEYS);
      assert.ok(entry.for !== 'review-plan' && entry.for !== 'review-build', `for is never a reviewer intent: ${entry.for}`);
    }

    // Another change name on lets-minimal keeps the same skill and for, and uses its own name in session.
    const other = 'other-change';
    r.commit('docs: plan', { [`openspec/changes/${other}/.openspec.yaml`]: 'schema: lets-minimal\n', [`openspec/changes/${other}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    r.answer([noPr(other)]);
    const minimalSteps = printed(await r.records(other)).steps as StepEntry[];
    assert.deepEqual(minimalSteps.map(({ step, skill, for: role, session }) => ({ step, skill, for: role, session })),
      list.map(({ step, skill, for: role }) => ({ step, skill, for: role, session: `${other}-${step}` })));
  });

  test('the steps key entries follow the done key on a ready change needing no contracts round', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\nskip_specs: true\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    r.state([changeState('ready')]);
    const records = printed(await r.records());
    for (const step of ['plan', 'build-contracts', 'test']) {
      const entry = entryOf(records, step);
      assert.equal(entry.done, true, step);
      assert.notEqual(entry.line, null, step);
    }
    for (const step of ['build', 'review-build']) {
      const entry = entryOf(records, step);
      assert.equal(entry.done, false, step);
      assert.equal(entry.line, null, step);
    }
  });

  test('every entry of steps agrees with done and disagreements across repository states', async (t) => {
    const checkInvariant = (label: string, records: Record<string, unknown>) => {
      const list = records.steps as StepEntry[];
      const doneMap = records.done as Record<string, boolean>;
      const disagrees = records.disagreements as { row: string; found: string }[];
      assert.ok(Array.isArray(list), `${label}: steps is an array`);
      assert.deepEqual(list.map((entry) => entry.step), ORDER, `${label}: step order`);
      const nullRecordSteps = new Set(disagrees.filter((d) => d.row === 'null-record').flatMap((d) => d.found.split(', ')));
      const archiveWithoutPlanReview = disagrees.some((d) => d.row === 'archive-without-plan-review');
      const archiveNoPr = disagrees.some((d) => d.row === 'archive-not-ready' && d.found === 'no pull request');
      for (const entry of list) {
        assert.deepEqual(Object.keys(entry), ENTRY_KEYS, `${label} ${entry.step}: key order`);
        assert.equal(entry.done, doneMap[entry.step], `${label} ${entry.step}: done agrees`);
        assert.ok(entry.for !== 'review-plan' && entry.for !== 'review-build', `${label} ${entry.step}: for is ${entry.for}`);
        const expectNull = !entry.done
          || nullRecordSteps.has(entry.step)
          || (entry.step === 'review-plan' && archiveWithoutPlanReview)
          || (entry.step === 'review-build' && archiveNoPr);
        if (expectNull) assert.equal(entry.line, null, `${label} ${entry.step}: expected null line, got ${JSON.stringify(entry.line)}`);
        else assert.equal(typeof entry.line, 'string', `${label} ${entry.step}: expected non-null line`);
      }
    };

    // 1. New change
    checkInvariant('new', printed(await repo(t, [noPr()]).records()));

    // 2. Blocked plan
    const blocked = repo(t, [noPr()]);
    blocked.commit('docs: brainstorm', { [`${CHANGE}/brainstorm.md`]: 'b\n' }, '2026-11-02');
    blocked.state([changeState('blocked')]);
    checkInvariant('blocked', printed(await blocked.records()));

    // 3. Ready lets-minimal
    const min = repo(t, [noPr()]);
    min.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-minimal\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    checkInvariant('ready-minimal', printed(await min.records()));

    // 4. Ready standard with plan review, contracts, test
    const std = repo(t, []);
    const planSha = std.commit('docs: plan', {
      [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\n',
      [`${CHANGE}/specs/go-records/spec.md`]: '## ADDED Requirements\n\n### Requirement: A thing\nIt SHALL work.\n',
      [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n',
    }, '2026-11-03');
    std.commit('feat: contracts\n\nLets-Step: build-contracts', { 'src/a.ts': 'a\n' }, '2026-11-04');
    std.commit('test: failing\n\nLets-Step: test', { 'tests/a.test.ts': 't\n' }, '2026-11-05');
    std.answer([pr(167, reviewBody(planSha, 'APPROVE'))]);
    checkInvariant('ready-standard-tested', printed(await std.records()));

    // 5. All done without contracts/test commits
    const allDone = repo(t, []);
    const allSha = allDone.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    allDone.commit('feat: done', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    allDone.answer([pr(167, reviewBody(allSha, 'APPROVE'))]);
    allDone.state([changeState('all_done')]);
    checkInvariant('all-done', printed(await allDone.records()));

    // 6. Archived ready
    const archReady = repo(t, []);
    const archPlan = archReady.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    archReady.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    archReady.move('chore: archive', CHANGE, ARCHIVE, '2026-11-06');
    archReady.answer([pr(167, reviewBody(archPlan, 'APPROVE'))]);
    checkInvariant('archived-ready', printed(await archReady.records()));

    // 7. Archived without PR (archive-not-ready: no pull request + archive-without-plan-review)
    const archNoPr = repo(t, [noPr()]);
    archNoPr.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    archNoPr.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    archNoPr.move('chore: archive', CHANGE, ARCHIVE, '2026-11-06');
    checkInvariant('archived-no-pr', printed(await archNoPr.records()));

    // 8. Archived without Plan review section (has PR with Code review)
    const archNoReview = repo(t, [pr(167, '## Code review\n\nReviewed: x\n')]);
    archNoReview.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    archNoReview.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    archNoReview.move('chore: archive', CHANGE, ARCHIVE, '2026-11-06');
    checkInvariant('archived-no-plan-review', printed(await archNoReview.records()));

    // 9. Ready with null plan record (shallow clone / no commit added tasks.md)
    const nullPlan = repo(t, [pr(167, 'Closes #268\n')]);
    nullPlan.commit('docs: proposal', { [`${CHANGE}/proposal.md`]: 'p\n' }, '2026-11-02');
    nullPlan.state([changeState('ready')]);
    checkInvariant('null-plan-record', printed(await nullPlan.records()));

    // 10. Two archive folders (null-record for review-build)
    const twoArch = repo(t, []);
    const twoSha = twoArch.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    twoArch.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    twoArch.move('chore: archive', CHANGE, ARCHIVE, '2026-11-06');
    twoArch.commit('chore: archive again', { [`openspec/changes/archive/2026-11-09-${NAME}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-09');
    twoArch.answer([pr(167, reviewBody(twoSha, 'APPROVE'))]);
    checkInvariant('two-archives', printed(await twoArch.records()));
  });
});

describe('skipped lines', () => {
  const SPEC = `${CHANGE}/specs/go-records/spec.md`;
  const ADDED_SPEC = '## ADDED Requirements\n\n### Requirement: A thing\nThe thing SHALL work.\n';
  const CONTRACTS = ['feat: the shared contracts', '', 'Lets-Step: build-contracts'].join('\n');
  const TESTS = ['test: add the failing tests', '', 'Lets-Step: test'].join('\n');

  const stepEntry = (records: Record<string, unknown>, step: string): StepEntry => {
    const list = records.steps as StepEntry[];
    assert.ok(Array.isArray(list), `steps is an array: ${JSON.stringify(records.steps)}`);
    const found = list.find((entry) => entry.step === step);
    assert.ok(found !== undefined, `steps has ${step}`);
    return found;
  };

  test('a skipped plan: line holds the tasks.md commit date and short hash', async (t) => {
    const r = repo(t, [noPr()]);
    const sha = r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    r.state([changeState('ready')]);
    assert.equal(stepEntry(printed(await r.records()), 'plan').line,
      `Skipped plan: the plan is ready, tasks.md committed 2026-11-03 (${sha}).`);
  });

  test('a skipped review plan: line holds pr, verdict, commit as written and author date', async (t) => {
    const r = repo(t, []);
    const sha = r.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-04');
    r.answer([pr(167, reviewBody(sha, 'APPROVE'))]);
    assert.equal(stepEntry(printed(await r.records()), 'review-plan').line,
      `Skipped review plan: the Plan review in pull request #167 says APPROVE for ${sha}, committed 2026-11-04.`);

    // A full 40-character hash in the record stays as written in the line.
    const full = git(r.root, 'rev-parse', 'HEAD').stdout.trim();
    r.answer([pr(167, reviewBody(full, 'APPROVE'))]);
    assert.equal(stepEntry(printed(await r.records()), 'review-plan').line,
      `Skipped review plan: the Plan review in pull request #167 says APPROVE for ${full}, committed 2026-11-04.`);
  });

  test('review plan on lets-minimal: done is true and line names the lets-minimal route', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-minimal\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    const entry = stepEntry(printed(await r.records()), 'review-plan');
    assert.equal(entry.done, true);
    assert.equal(entry.line, 'Skipped review plan: not in the lets-minimal route.');
  });

  test('a skipped build: line holds the last task commit date and short hash', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-02');
    const sha = r.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-03');
    r.state([changeState('all_done')]);
    assert.equal(stepEntry(printed(await r.records()), 'build').line,
      `Skipped build: every task is ticked, last task commit 2026-11-03 (${sha}).`);
  });

  test('a skipped review build: line holds archive date, short hash and pr on every flow', async (t) => {
    for (const flow of ['lets-standard', 'lets-minimal']) {
      const r = repo(t, []);
      r.commit('chore: config', { 'openspec/config.yaml': `schema: ${flow}\n` }, '2026-11-01');
      const planSha = r.commit('docs: tasks', { [`${CHANGE}/.openspec.yaml`]: `schema: ${flow}\n`, [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-02');
      r.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-03');
      const archSha = r.move('chore: archive', CHANGE, `openspec/changes/archive/2026-11-04-${NAME}`, '2026-11-04');
      r.answer([pr(167, flow === 'lets-standard' ? reviewBody(planSha, 'APPROVE') : 'Closes #167\n')]);
      assert.equal(stepEntry(printed(await r.records()), 'review-build').line,
        `Skipped review build: archived 2026-11-04 (${archSha}); pull request #167 is ready for review.`, flow);
    }
  });

  test('a rebased branch: build line holds the author date, not the committer date', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: tasks', { [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-02');
    const sha = r.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-03', '2026-11-20');
    r.state([changeState('all_done')]);
    assert.equal(stepEntry(printed(await r.records()), 'build').line,
      `Skipped build: every task is ticked, last task commit 2026-11-03 (${sha}).`);
  });

  test('a skipped contracts round: line holds contracts commit date and short hash', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: plan', { [SPEC]: ADDED_SPEC, [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    const sha = r.commit(CONTRACTS, { 'src/a.ts': 'a\n' }, '2026-12-11');
    assert.equal(stepEntry(printed(await r.records()), 'build-contracts').line,
      `Skipped build contracts: contracts committed 2026-12-11 (${sha}).`);
  });

  test('a change with no requirement to build contracts for: build-contracts holds the no-requirement line', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\nskip_specs: true\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    assert.equal(stepEntry(printed(await r.records()), 'build-contracts').line,
      'Skipped build contracts: the delta specs add, change or remove no requirement.');
  });

  test('a change built before contracts rounds existed: build-contracts holds the every-task-ticked line', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: plan', { [SPEC]: ADDED_SPEC, [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    r.commit('feat: a', { 'src/a.ts': 'a\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    r.state([changeState('all_done')]);
    assert.equal(stepEntry(printed(await r.records()), 'build-contracts').line,
      'Skipped build contracts: every task is ticked, and no contracts round is on record since the plan last changed.');
  });

  test('a test commit on record: line holds failing tests commit date and short hash', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: plan', { [SPEC]: ADDED_SPEC, [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    r.commit(CONTRACTS, { 'src/a.ts': 'a\n' }, '2026-12-11');
    const sha = r.commit(TESTS, { 'tests/a.test.ts': 't\n' }, '2026-12-12');
    assert.equal(stepEntry(printed(await r.records()), 'test').line,
      `Skipped test: failing tests committed 2026-12-12 (${sha}).`);
  });

  test('no test step due: test holds the no-test-step line for no requirements and for a ticked task', async (t) => {
    const want = 'Skipped test: no test step is due: the delta specs add, change or remove no requirement, or a task is already ticked.';
    const noReq = repo(t, [noPr()]);
    noReq.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\nskip_specs: true\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    assert.equal(stepEntry(printed(await noReq.records()), 'test').line, want);

    const ticked = repo(t, [noPr()]);
    ticked.commit('docs: plan', { [SPEC]: ADDED_SPEC, [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n- [ ] 1.2 b\n' }, '2026-11-03');
    ticked.commit(CONTRACTS, { 'src/a.ts': 'a\n' }, '2026-12-11');
    ticked.commit('feat: a', { 'src/a.ts': 'a2\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n- [ ] 1.2 b\n' }, '2026-12-12');
    assert.equal(stepEntry(printed(await ticked.records()), 'test').line, want);
  });

  test('every task ticked with no test commit: test holds the every-task-ticked line', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: plan', { [SPEC]: ADDED_SPEC, [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    r.commit(CONTRACTS, { 'src/a.ts': 'a\n' }, '2026-12-11');
    r.commit('feat: a', { 'src/a.ts': 'a2\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-12-12');
    r.state([changeState('all_done')]);
    assert.equal(stepEntry(printed(await r.records()), 'test').line,
      'Skipped test: every task is ticked, and no test step is on record since the contracts round.');
  });

  test('every task ticked with no contracts round and no test commit: the test line counts from the plan and names no contracts round', async (t) => {
    const plans = {
      'a plan with delta specs': { [SPEC]: ADDED_SPEC, [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' },
      'a chore with no delta specs': { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-minimal\nskip_specs: true\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' },
    };
    for (const [name, plan] of Object.entries(plans)) {
      const r = repo(t, [noPr()]);
      r.commit('docs: plan', plan, '2026-11-03');
      r.commit('feat: a', { 'src/a.ts': 'a\n', [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
      r.state([changeState('all_done')]);
      const records = printed(await r.records());
      assert.equal(records['build-contracts'], null, name);
      assert.equal(records.test, null, name);
      assert.equal(stepEntry(records, 'build-contracts').line,
        'Skipped build contracts: every task is ticked, and no contracts round is on record since the plan last changed.', name);
      assert.equal(stepEntry(records, 'test').line,
        'Skipped test: every task is ticked, and no test step is on record since the plan last changed.', name);
    }
  });

  test('a bug\'s test commit with no contracts round: build-contracts gets the no-requirement line and test gets the commit line', async (t) => {
    const bug = 'lets-go-bug';
    const r = repo(t, [noPr(bug)]);
    r.commit('docs: plan', { [`openspec/changes/${bug}/.openspec.yaml`]: 'schema: lets-minimal\nskip_specs: true\nissue_kind: Bug\n', [`openspec/changes/${bug}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    const sha = r.commit(TESTS, { 'tests/bug.test.ts': 't\n' }, '2026-12-12');
    const records = printed(await r.records(bug));
    assert.equal(records['build-contracts'], null);
    assert.equal(stepEntry(records, 'build-contracts').line,
      'Skipped build contracts: the delta specs add, change or remove no requirement.');
    assert.equal(stepEntry(records, 'test').line,
      `Skipped test: failing tests committed 2026-12-12 (${sha}).`);
  });

  test('an archived change with no pull request: review-build has done true and null line alongside archive-not-ready', async (t) => {
    const r = repo(t, [noPr()]);
    r.commit('docs: plan', { [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\n', [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n' }, '2026-11-03');
    r.commit('feat: a', { [`${CHANGE}/tasks.md`]: '- [x] 1.1 a\n' }, '2026-11-05');
    r.move('chore: archive', CHANGE, `openspec/changes/archive/2026-11-04-${NAME}`, '2026-11-04');
    const records = printed(await r.records());
    const entry = stepEntry(records, 'review-build');
    assert.equal(entry.done, true);
    assert.equal(entry.line, null);
    assert.ok((records.disagreements as { row: string; found: string }[]).some((d) => d.row === 'archive-not-ready' && d.found === 'no pull request'),
      JSON.stringify(records.disagreements));
  });

  test('a done plan with a null record: plan has done true and null line alongside null-record', async (t) => {
    const r = repo(t, [pr(167, 'Closes #268\n')]);
    r.commit('docs: proposal', { [`${CHANGE}/proposal.md`]: 'p\n' }, '2026-11-02');
    r.state([changeState('ready')]);
    const records = printed(await r.records());
    const entry = stepEntry(records, 'plan');
    assert.equal(entry.done, true);
    assert.equal(entry.line, null);
    assert.deepEqual(records.disagreements, [{ row: 'null-record', found: 'plan' }]);
  });
});

describe('settled', () => {
  const session = (step: string) => `${NAME}-${step}`;
  /** Each step whose entry is settled. Checks that every entry says true or false. */
  const settledSteps = (records: Record<string, unknown>) => {
    const entries = records.steps as StepEntry[];
    for (const entry of entries) assert.equal(typeof entry.settled, 'boolean', JSON.stringify(entry));
    return entries.filter((entry) => entry.settled).map((entry) => entry.step);
  };
  const settled = async (r: Repo) => settledSteps(printed(await r.records()));
  /** A repository whose change has a ready plan, no pull request and no other step done. */
  function planned(t: TestContext): Repo {
    const r = repo(t, [noPr()]);
    r.commit('docs: plan', {
      [`${CHANGE}/.openspec.yaml`]: 'schema: lets-standard\n',
      [`${CHANGE}/specs/go-records/spec.md`]: '## ADDED Requirements\n\n### Requirement: A thing\nIt SHALL work.\n',
      [`${CHANGE}/tasks.md`]: '- [ ] 1.1 a\n',
    }, '2026-11-03');
    return r;
  }

  test('a step that an earlier run settled is settled though its done is now false, and settled changes no other key', async (t) => {
    const r = planned(t);
    const outside = printed(await r.records());
    assert.deepEqual(settledSteps(outside), [], 'no step is settled with no pointer');
    writeRun(r.root, '442', [started(session('review-plan'), 101), ended(session('review-plan'), 101), confirmed(session('review-plan'), 101, true)]);
    const records = printed(await r.records());
    assert.deepEqual(settledSteps(records), ['review-plan']);
    assert.equal((records.done as Record<string, boolean>)['review-plan'], false);
    const unsettled = (value: Record<string, unknown>) => ({ ...value, steps: (value.steps as StepEntry[]).map((entry) => ({ ...entry, settled: false })) });
    assert.deepEqual(unsettled(records), outside);
  });

  test('a closed run settles no step', async (t) => {
    const r = planned(t);
    writeRun(r.root, '442', [started(session('plan'), 101), ended(session('plan'), 101), confirmed(session('plan'), 101, true)]);
    assert.deepEqual(await settled(r), ['plan']);
    addEvents(r.root, '442', CLOSED);
    assert.deepEqual(await settled(r), []);
  });

  test('the first call after a done session confirms its end, and the next one prints it settled', async (t) => {
    const r = planned(t);
    writeRun(r.root, '442', [started(session('plan'), 101), ended(session('plan'), 101)]);
    const before = eventsOf(r.root, '442');
    assert.deepEqual(await settled(r), []);
    const after = eventsOf(r.root, '442');
    assert.deepEqual(after.slice(0, before.length), before);
    assert.deepEqual(after.slice(before.length).map(({ at, ...event }) => event), [{ event: 'confirmed', session: session('plan'), pid: 101, done: true }]);
    assert.deepEqual(await settled(r), ['plan']);
    assert.deepEqual(eventsOf(r.root, '442'), after, 'a later call writes nothing');
  });

  test('an end that the first call finds not done never settles the step, even when its done becomes true', async (t) => {
    const r = planned(t);
    r.state([changeState('blocked')]);
    writeRun(r.root, '442', [started(session('plan'), 101), ended(session('plan'), 101)]);
    assert.deepEqual(await settled(r), []);
    const text = recordText(r.root, '442');
    r.state([changeState('ready')]);
    for (const call of ['second', 'third']) {
      const records = printed(await r.records());
      assert.equal((records.done as Record<string, boolean>).plan, true, call);
      assert.deepEqual(settledSteps(records), [], call);
    }
    assert.equal(recordText(r.root, '442'), text);
  });

  test('a session that ended needs-input or failed gets no confirmation, and unsettles the step an earlier round settled', async (t) => {
    const r = planned(t);
    writeRun(r.root, '442', [started(session('plan'), 101), ended(session('plan'), 101), confirmed(session('plan'), 101, true)]);
    assert.deepEqual(await settled(r), ['plan']);
    for (const [pid, outcome] of [[102, 'needs-input'], [103, 'failed']] as const) {
      addEvents(r.root, '442', started(session('plan'), pid), ended(session('plan'), pid, { outcome }));
      const text = recordText(r.root, '442');
      assert.deepEqual(await settled(r), [], outcome);
      assert.equal(recordText(r.root, '442'), text, outcome);
    }
  });

  test('a call confirms nothing in a record that is closed', async (t) => {
    const r = planned(t);
    writeRun(r.root, '442', [started(session('plan'), 101), ended(session('plan'), 101), CLOSED]);
    const text = recordText(r.root, '442');
    assert.deepEqual(await settled(r), []);
    assert.equal(recordText(r.root, '442'), text);
  });
});
