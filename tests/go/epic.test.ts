// lets go epic, run as a program in a temporary Git repository with a real
// bare origin remote, a stand-in gh on PATH answered from a shared EpicWorld,
// and a transparent git wrapper that logs calls and injects failures.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ENTRY_KEYS, EPIC_KEYS, type EpicLine, run as epicRun, type StackLine } from '../../lets/src/go/epic.ts';
import { realIo } from '../../lets/src/io.ts';
import { PROJECT, REPO } from '../backlog/github.ts';
import { item as pluginItem, type PluginRepo, withPlugin } from '../backlog/plugin.ts';
import { type EnvChanges, type LetsResult, runLets, sharedState, type StandIn, type StandInRow, standIn, tempDir, unstartable } from '../support/lets.ts';
import { CLOSED, ended, handedBack, only, readRun, recordText, started, states, writeRun } from './assignment-record.ts';
import type { EpicWorld, MockIssue, MockPr, PrFailure } from './epic-gh.ts';
import { type GitWrapper, pushToOrigin, runRealGit, wrapGit } from './git-repo.ts';

const EPIC_GH_MODULE = fileURLToPath(new URL('./epic-gh.ts', import.meta.url));
const PR_URL = (n: number, repo = REPO) => `https://github.com/${repo}/pull/${n}`;

/** A story issue with sensible defaults; `paths` writes a Relevant code line for waves. */
function story(
  number: number,
  title: string,
  extra: Partial<MockIssue> & { paths?: string[] } = {},
): MockIssue {
  const { paths, ...rest } = extra;
  const body = rest.body ?? (paths === undefined
    ? `## Context\n\n- **Relevant code**: \`src/story-${number}.ts\`\n`
    : `## Context\n\n- **Relevant code**: ${paths.map((p) => `\`${p}\``).join(', ')}\n`);
  return {
    number,
    title,
    body,
    state: 'OPEN',
    kind: 'Story',
    priority: 'Should',
    size: 'S',
    status: 'Todo',
    assignees: [],
    blockedBy: [],
    subIssues: [],
    ...rest,
  };
}

/** An epic issue whose open sub-issues are `subIssues`. */
function epicIssue(
  number: number,
  subIssues: (MockIssue | { number: number; title: string; state?: 'OPEN' | 'CLOSED'; repo?: string; url?: string })[],
  extra: Partial<MockIssue> = {},
): MockIssue {
  return {
    number,
    title: extra.title ?? `epic-${number} — epic outcome`,
    body: extra.body ?? '',
    state: 'OPEN',
    kind: 'Epic',
    priority: 'Must',
    size: 'L',
    status: 'Todo',
    assignees: [],
    blockedBy: [],
    subIssues: subIssues.map((s) => ({
      number: s.number,
      title: s.title,
      state: s.state ?? 'OPEN',
      repo: 'repo' in s ? s.repo : undefined,
      url: s.url,
    })),
    ...extra,
  };
}

interface EpicRepo {
  root: string;
  origin: string;
  bin: string;
  xdg: string;
  gh: StandIn;
  gitWrap: GitWrapper;
  world(): EpicWorld;
  updateWorld(mutate: (world: EpicWorld) => void): void;
  /** Prepends extra stand-in rows before the default EpicWorld handler, keeping the same state. */
  prependGh(rows: StandInRow[]): void;
  /** Runs real git in `root` (not logged in `gitWrap`). */
  g(...args: string[]): string;
  pushToOrigin(branch: string, files?: Record<string, string>, message?: string): string;
  epic(args: string[], opts?: { cwd?: string; env?: EnvChanges }): Promise<LetsResult>;
  recordPath(parent: string): string;
  recordRaw(parent: string): string | null;
}

function setupRepo(
  t: TestContext,
  {
    issues = [],
    prs = [],
    defaultBranch = 'main',
    login = 'octocat',
    projects = [PROJECT],
    extraGhRows = [],
  }: {
    issues?: MockIssue[];
    prs?: MockPr[];
    defaultBranch?: string;
    login?: string;
    projects?: EpicWorld['projects'];
    extraGhRows?: StandInRow[];
  } = {},
): EpicRepo {
  const tmp = tempDir(t);
  const origin = join(tmp, 'origin.git');
  const root = join(tmp, 'work');
  const bin = join(tmp, 'bin');
  const xdg = join(tmp, 'xdg');
  for (const dir of [origin, root, bin, xdg]) mkdirSync(dir);

  runRealGit(origin, 'init', '--quiet', '--bare', '--initial-branch', defaultBranch);
  runRealGit(root, 'init', '--quiet', '--initial-branch', defaultBranch);
  runRealGit(root, 'remote', 'add', 'origin', origin);
  writeFileSync(join(root, 'README.md'), 'app\n');
  runRealGit(root, 'add', '.');
  runRealGit(root, 'commit', '--quiet', '-m', 'chore: start');
  runRealGit(root, 'push', '--quiet', '-u', 'origin', defaultBranch);

  const initialWorld: EpicWorld = {
    repo: REPO,
    defaultBranch,
    login,
    projects,
    issues: Object.fromEntries(issues.map((i) => [String(i.number), i])),
    prs,
  };
  const shared = sharedState(join(tmp, 'shared'), initialWorld);
  const catchAll: StandInRow = { args: [], prefix: true, answer: { module: EPIC_GH_MODULE, name: 'answerEpicGh' } };
  let gh = standIn(bin, 'gh', [...extraGhRows, catchAll], { shared });
  const gitWrap = wrapGit(bin);

  return {
    root,
    origin,
    bin,
    xdg,
    get gh() { return gh; },
    gitWrap,
    world: () => shared.read() as EpicWorld,
    updateWorld(mutate) {
      const next = shared.read() as EpicWorld;
      mutate(next);
      writeFileSync(join(shared.dir, 'state.json'), JSON.stringify(next));
    },
    prependGh(rows) {
      gh = standIn(bin, 'gh', [...rows, catchAll], { shared });
    },
    g: (...args) => runRealGit(root, ...args),
    pushToOrigin: (branch, files, message) => pushToOrigin(t, origin, branch, files, message),
    epic: (args, opts = {}) =>
      runLets(['go', 'epic', ...args], {
        cwd: opts.cwd ?? root,
        standIns: bin,
        env: { XDG_CONFIG_HOME: xdg, ...opts.env },
      }),
    recordPath: (parent) => join(root, '.workspace', 'lets-go', `epic-${parent}.json`),
    recordRaw: (parent) => {
      const path = join(root, '.workspace', 'lets-go', `epic-${parent}.json`);
      return existsSync(path) ? readFileSync(path, 'utf8') : null;
    },
  };
}

function setupPluginRepo(t: TestContext, p: PluginRepo, prs: MockPr[] = [], defaultBranch = 'main') {
  const origin = tempDir(t);
  const bin = tempDir(t);
  const xdg = dirname(dirname(p.configFile));
  runRealGit(origin, 'init', '--quiet', '--bare', '--initial-branch', defaultBranch);
  runRealGit(p.repo, 'symbolic-ref', 'HEAD', `refs/heads/${defaultBranch}`);
  runRealGit(p.repo, 'remote', 'add', 'origin', origin);
  writeFileSync(join(p.repo, 'README.md'), 'app\n');
  runRealGit(p.repo, 'add', '.');
  runRealGit(p.repo, 'commit', '--quiet', '-m', 'chore: start');
  runRealGit(p.repo, 'push', '--quiet', '-u', 'origin', defaultBranch);
  const shared = sharedState(join(tempDir(t), 'shared'), {
    repo: REPO,
    defaultBranch,
    login: 'octocat',
    projects: [PROJECT],
    issues: {},
    prs,
  } satisfies EpicWorld);
  const gh = standIn(bin, 'gh', [{ args: [], prefix: true, answer: { module: EPIC_GH_MODULE, name: 'answerEpicGh' } }], { shared });
  const gitWrap = wrapGit(bin);
  return {
    gh,
    gitWrap,
    epic: (args: string[], env: EnvChanges = {}) =>
      runLets(['go', 'epic', ...args], { cwd: p.repo, standIns: bin, env: { XDG_CONFIG_HOME: xdg, ...env } }),
  };
}

/** Parses one exit-0 `lets go epic` line and checks the seven top-level keys and nine story keys in exact order. */
function printed(result: LetsResult): EpicLine {
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stderr, '', result.output);
  assert.match(result.stdout, /^[^\n]*\n$/, `stdout is one line: ${result.stdout}`);
  const value = JSON.parse(result.stdout) as EpicLine;
  assert.deepEqual(Object.keys(value), [...EPIC_KEYS], result.stdout);
  for (const entry of value.stories) {
    assert.deepEqual(Object.keys(entry), [...ENTRY_KEYS], JSON.stringify(entry));
    if (entry['pull-request'] !== null) {
      assert.deepEqual(Object.keys(entry['pull-request']), ['number', 'url', 'state', 'isDraft', 'base'], JSON.stringify(entry['pull-request']));
    }
  }
  return value;
}

/** Checks an exit-2 or exit-4 failure: empty stdout and one `lets go: ` line on stderr holding each of `named`. */
function failedWith(result: LetsResult, code: 2 | 4, ...named: string[]): void {
  assert.equal(result.code, code, result.output);
  assert.equal(result.stdout, '', result.output);
  assert.match(result.stderr, /^lets go: [^\n]+\n$/, result.stderr);
  for (const part of named) assert.ok(result.stderr.includes(part), `expected ${JSON.stringify(part)} in ${result.stderr}`);
}

const byKey = (line: EpicLine, key: string) => {
  const found = line.stories.find((s) => s.key === key);
  assert.ok(found !== undefined, `story ${key} in ${JSON.stringify(line.stories)}`);
  return found;
};

const KEYS_OF_LINE = ['parent', 'stories', 'wave', 'candidates', 'stack', 'print', 'then'];
const NOT_STACKED: StackLine = { result: 'not-stacked', blocker: null, 'blocker-branch': null, 'blocker-pr': null };
const SETTLED: StackLine = { ...NOT_STACKED, result: 'settled' };
const stackedOn = (blocker: string, branch: string, pr: number): StackLine =>
  ({ result: 'stacked', blocker, 'blocker-branch': branch, 'blocker-pr': pr });

/** Parses the line of an exit-0 `stack` call, and checks what holds for every one: the key order, and no candidates or then. */
function stackLine(result: LetsResult): EpicLine {
  const line = printed(result);
  assert.ok(line.stack !== null, result.stdout);
  assert.deepEqual(Object.keys(line.stack), ['result', 'blocker', 'blocker-branch', 'blocker-pr'], result.stdout);
  assert.equal(line.candidates, null);
  assert.equal(line.then, null);
  return line;
}

const prEdits = (r: EpicRepo) => r.gh.calls().filter((call) => call[0] === 'pr' && call[1] === 'edit');
/** The arguments of each `git <sub>` call, from the subcommand on. */
const gitCalls = (r: EpicRepo, sub: string) => r.gitWrap.calls().filter((call) => call.includes(sub)).map((call) => call.slice(call.indexOf(sub)));
/** Entries for `blockedBy` that name each story with its own title. */
const blockedBy = (...stories: MockIssue[]) => stories.map(({ number, title }) => ({ number, title }));
const failGh = (r: EpicRepo, ...failures: PrFailure[]) => r.updateWorld((w) => { w.failures = failures; });

/** Checks that no gh call wrote to GitHub, other than a `gh pr edit`, which the caller checks with `prEdits`. */
function noOtherMutation(r: EpicRepo): void {
  for (const call of r.gh.calls()) {
    assert.notEqual(call.slice(0, 2).join(' '), 'issue edit', JSON.stringify(call));
    assert.notEqual(call.slice(0, 2).join(' '), 'project item-edit', JSON.stringify(call));
    if (call[0] === 'api') {
      assert.ok(!call.includes('POST') && !call.includes('PATCH') && !call.includes('DELETE'), JSON.stringify(call));
      const query = call.find((arg) => arg.startsWith('query=')) ?? '';
      assert.doesNotMatch(query, /\bmutation\b/, JSON.stringify(call));
    }
  }
}

describe('output shape and read-only invariant', () => {
  test('the keys of the line are printed in order, with stories in the epic order and stack null for each call but stack', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — first story');
    const s280 = story(280, 'epic-run-stacks — second story');
    const r = setupRepo(t, { issues: [epicIssue(278, [s279, s280]), s279, s280] });

    const out = printed(await r.epic(['start', '278']));
    assert.deepEqual(Object.keys(out), KEYS_OF_LINE);
    assert.equal(out.parent, '278');
    assert.deepEqual(out.stories.map((s) => s.key), ['279', '280']);
    assert.equal(out.wave, 1);
    assert.equal(out.candidates, null);
    assert.equal(out.stack, null);
    assert.deepEqual(out.print, []);
    assert.equal(out.then, 'next');

    assert.equal(printed(await r.epic(['next', '278'])).stack, null);
    assert.equal(printed(await r.epic(['picked', '278', '279'])).stack, null);
    const stacked = stackLine(await r.epic(['stack', '278', '279']));
    assert.deepEqual(Object.keys(stacked), KEYS_OF_LINE);
    assert.deepEqual(stacked.stack, NOT_STACKED);
    assert.equal(printed(await r.epic(['skipped', '278', '280', '--why', 'packet'])).stack, null);
    assert.equal(printed(await r.epic(['settle', '278', '279', '--stopped', 'x'])).stack, null);
    assert.equal(printed(await r.epic(['lines', '278'])).stack, null);
  });

  test('start and next make no GitHub mutation and write no file except the record', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — first story');
    const s280 = story(280, 'epic-run-stacks — second story');
    const r = setupRepo(t, { issues: [epicIssue(278, [s279, s280]), s279, s280] });

    printed(await r.epic(['start', '278']));
    printed(await r.epic(['next', '278']));

    assert.ok(existsSync(r.recordPath('278')), 'record written');
    assert.equal(r.g('status', '--porcelain', '--', ':!.workspace'), '');
    assert.deepEqual(prEdits(r), []);
    noOtherMutation(r);
  });

  test('a base move is the only change start makes on GitHub, and it rebases and pushes nothing', async (t) => {
    const s280 = story(280, 'epic-run-stacks — stacks');
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s280]), s280],
      prs: [
        { number: 290, state: 'MERGED', headRefName: 'epic-run-skeleton', baseRefName: 'main' },
        { number: 291, state: 'OPEN', isDraft: false, headRefName: 'epic-run-stacks', baseRefName: 'epic-run-skeleton' },
      ],
    });
    printed(await r.epic(['start', '278']));
    assert.deepEqual(prEdits(r), [['pr', 'edit', '291', '--base', 'main']]);
    noOtherMutation(r);
    for (const sub of ['rebase', 'push', 'merge']) assert.deepEqual(gitCalls(r, sub), [], sub);
  });
});

describe('record lifecycle and atomic writes', () => {
  test('a second start writes the record afresh and clears earlier lines', async (t) => {
    const s283 = story(283, 'epic-run-waves — sort stories into waves');
    const r = setupRepo(t, { issues: [epicIssue(278, [s283]), s283] });

    printed(await r.epic(['start', '278']));
    printed(await r.epic(['settle', '278', '283', '--stopped', 'tests fail on main']));
    assert.deepEqual(printed(await r.epic(['lines', '278'])).print, ['#283 epic-run-waves: stopped: tests fail on main']);

    const restarted = printed(await r.epic(['start', '278']));
    assert.equal(byKey(restarted, '283').line, null);
    assert.deepEqual(printed(await r.epic(['lines', '278'])).print, []);
  });

  test('a call with no record exits 2 and tells the caller to run start first', async (t) => {
    const r = setupRepo(t, {});
    for (const args of [['next', '278'], ['picked', '278', '279'], ['skipped', '278', '279', '--why', 'packet'], ['settle', '278', '279', '--done'], ['lines', '278']]) {
      failedWith(await r.epic(args), 2, 'lets go epic start 278');
    }
  });

  test('running from a subdirectory writes and reads the record under the Git checkout root', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — first story');
    const r = setupRepo(t, { issues: [epicIssue(278, [s279]), s279] });
    const sub = join(r.root, 'nested', 'dir');
    mkdirSync(sub, { recursive: true });

    printed(await r.epic(['start', '278'], { cwd: sub }));
    assert.ok(existsSync(r.recordPath('278')));
    assert.ok(!existsSync(join(sub, '.workspace')));
    assert.equal(printed(await r.epic(['lines', '278'], { cwd: sub })).parent, '278');
  });

  test('a failed record rename exits 4 and leaves the earlier record whole', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — first story');
    const r = setupRepo(t, { issues: [epicIssue(278, [s279]), s279] });
    printed(await r.epic(['start', '278']));
    const before = r.recordRaw('278');
    assert.notEqual(before, null);

    let out = '';
    let err = '';
    const baseIo = realIo();
    const code = await epicRun(
      { call: 'picked', words: ['278', '279'] },
      {
        env: { ...process.env, XDG_CONFIG_HOME: r.xdg },
        cwd: r.root,
        io: { ...baseIo, rename: () => { throw new Error('simulated disk full'); } },
        stdout: (text) => { out += text; },
        stderr: (text) => { err += text; },
      },
    );
    assert.equal(code, 4, err);
    assert.equal(out, '');
    assert.match(err, /^lets go: [^\n]+\n$/);
    assert.equal(r.recordRaw('278'), before);
  });
});

describe('epic stories set at start', () => {
  test('a sub-issue in another repository is settled at start, gets no wave, and reads nothing else', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — first story');
    const cross = { number: 5, title: 'cross-repo-task — task in tools', repo: 'other-org/tools' };
    const r = setupRepo(t, { issues: [epicIssue(278, [s279, cross]), s279] });

    const out = printed(await r.epic(['start', '278']));
    assert.deepEqual(out.print, ['other-org/tools#5 cross-repo-task: not built, in another repository']);
    const other = byKey(out, '5');
    assert.equal(other.label, 'other-org/tools#5');
    assert.equal(other.state, 'another-repository');
    assert.equal(other.reason, 'in another repository');
    assert.equal(other['pull-request'], null);
    assert.equal(other.line, 'other-org/tools#5 cross-repo-task: not built, in another repository');

    const nextOut = printed(await r.epic(['next', '278']));
    assert.ok(nextOut.print.includes('Wave 1: #279'), JSON.stringify(nextOut.print));
    assert.ok(!nextOut.print.some((l) => l.includes('other-org/tools#5')), JSON.stringify(nextOut.print));
  });

  test('a sub-issue in another repository with the key of a story here settles only itself', async (t) => {
    const s5 = story(5, 'local-five — story here');
    const cross = { number: 5, title: 'cross-repo-task — task in tools', repo: 'other-org/tools' };
    const r = setupRepo(t, { issues: [epicIssue(278, [s5, cross]), s5] });

    const out = printed(await r.epic(['start', '278']));
    assert.deepEqual(out.print, ['other-org/tools#5 cross-repo-task: not built, in another repository']);
    const [here, other] = out.stories;
    assert.deepEqual([here.label, here.state, here.line], ['#5', 'ready', null]);
    assert.deepEqual([other.label, other.state], ['other-org/tools#5', 'another-repository']);
    assert.equal(out.then, 'next');

    const nextOut = printed(await r.epic(['next', '278']));
    assert.equal(nextOut.then, 'pick');
    assert.deepEqual(nextOut.candidates?.map((c) => c.key), ['5']);
    const picked = printed(await r.epic(['picked', '278', '5']));
    assert.deepEqual(picked.stories.map((s) => s.state), ['started', 'another-repository']);
  });

  test('a story issue in place of an epic, or an epic with no open sub-issue, exits 2 and writes no record', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — first story');
    const closedSub = story(280, 'old-story — done', { state: 'CLOSED' });
    const emptyEpic = epicIssue(278, [closedSub]);
    const r = setupRepo(t, { issues: [s279, closedSub, emptyEpic] });

    failedWith(await r.epic(['start', '279']), 2);
    assert.equal(r.recordRaw('279'), null);

    failedWith(await r.epic(['start', '278']), 2);
    assert.equal(r.recordRaw('278'), null);
  });

  test('closed sub-issues are left out, and the set of stories stays fixed during the run', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — first story');
    const s280 = story(280, 'closed-sub — already done', { state: 'CLOSED' });
    const r = setupRepo(t, { issues: [epicIssue(278, [s279, s280]), s279, s280] });

    const out = printed(await r.epic(['start', '278']));
    assert.deepEqual(out.stories.map((s) => s.key), ['279']);

    const s281 = story(281, 'added-later — new sub-issue');
    r.updateWorld((w) => {
      w.issues['281'] = s281;
      w.issues['278'].subIssues!.push({ number: 281, title: s281.title, state: 'OPEN' });
    });
    const nextOut = printed(await r.epic(['next', '278']));
    assert.deepEqual(nextOut.stories.map((s) => s.key), ['279']);
  });

  test('a story with no kebab-case change name has name null, pull-request null, and reads no branch or PR', async (t) => {
    const s288 = story(288, 'Fix the login timeout');
    const r = setupRepo(t, { issues: [epicIssue(278, [s288]), s288] });

    const out = printed(await r.epic(['start', '278']));
    const entry = byKey(out, '288');
    assert.equal(entry.name, null);
    assert.equal(entry['pull-request'], null);

    for (const call of r.gh.calls()) {
      assert.ok(!call.some((arg) => arg.includes('Fix the login timeout')), `gh call named title: ${JSON.stringify(call)}`);
    }
    for (const call of r.gitWrap.calls()) {
      assert.ok(!call.some((arg) => arg.includes('Fix the login timeout')), `git call named title: ${JSON.stringify(call)}`);
    }
  });
});

describe('start settles stories an earlier run finished', () => {
  test('a ready story into default branch gets the built line and state built', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton');
    const s280 = story(280, 'epic-run-stacks — stacks');
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s279, s280]), s279, s280],
      prs: [{ number: 290, state: 'OPEN', isDraft: false, headRefName: 'epic-run-skeleton', baseRefName: 'main' }],
    });

    const out = printed(await r.epic(['start', '278']));
    assert.deepEqual(out.print, [`#279 epic-run-skeleton: ${PR_URL(290)}`]);
    const entry = byKey(out, '279');
    assert.equal(entry.state, 'built');
    assert.equal(entry.reason, null);
    assert.equal(entry.line, `#279 epic-run-skeleton: ${PR_URL(290)}`);
    assert.deepEqual(entry['pull-request'], { number: 290, url: PR_URL(290), state: 'OPEN', isDraft: false, base: 'main' });
    assert.equal(out.then, 'next');
  });

  test('a ready story stacked on an open story gets the stacked line and state stacked', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton');
    const s280 = story(280, 'epic-run-stacks — stacks');
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s279, s280]), s279, s280],
      prs: [
        { number: 290, state: 'OPEN', isDraft: false, headRefName: 'epic-run-skeleton', baseRefName: 'main' },
        { number: 291, state: 'OPEN', isDraft: false, headRefName: 'epic-run-stacks', baseRefName: 'epic-run-skeleton' },
      ],
    });

    const out = printed(await r.epic(['start', '278']));
    assert.deepEqual(out.print, [
      `#279 epic-run-skeleton: ${PR_URL(290)}`,
      `#280 epic-run-stacks: ${PR_URL(291)}, stacked on #279`,
    ]);
    assert.equal(byKey(out, '280').state, 'stacked');
    assert.equal(out.then, 'end');
    assert.equal(out.wave, null);
  });

  test('start moves the base of a ready story whose blocker merged, prints the move line then the built line, and next puts it in no wave', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton');
    const s280 = story(280, 'epic-run-stacks — stacks');
    const s283 = story(283, 'epic-run-waves — waves');
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s279, s280, s283]), s279, s280, s283],
      prs: [
        { number: 290, state: 'MERGED', headRefName: 'epic-run-skeleton', baseRefName: 'main' },
        { number: 291, state: 'OPEN', isDraft: false, headRefName: 'epic-run-stacks', baseRefName: 'epic-run-skeleton' },
      ],
    });

    const startOut = printed(await r.epic(['start', '278']));
    assert.deepEqual(startOut.print, [
      `#279 epic-run-skeleton: merged, ${PR_URL(290)}`,
      'Moved the base of pull request #291 from epic-run-skeleton to main: pull request #290 merged epic-run-skeleton into main.',
      `#280 epic-run-stacks: ${PR_URL(291)}`,
    ]);
    assert.deepEqual(prEdits(r), [['pr', 'edit', '291', '--base', 'main']]);
    assert.equal(startOut.then, 'next');
    const moved = byKey(startOut, '280');
    assert.equal(moved.state, 'built');
    assert.equal(moved.line, `#280 epic-run-stacks: ${PR_URL(291)}`);
    assert.deepEqual(moved['pull-request'], { number: 291, url: PR_URL(291), state: 'OPEN', isDraft: false, base: 'main' });

    const nextOut = printed(await r.epic(['next', '278']));
    assert.ok(nextOut.print.includes('Wave 1: #283'), JSON.stringify(nextOut.print));
    assert.ok(!nextOut.print.some((l) => l.includes('#280')), JSON.stringify(nextOut.print));
    assert.equal(nextOut.then, 'pick');
  });

  test('start prints each base move line right before the line of its story, in the epic order', async (t) => {
    const s280 = story(280, 'epic-run-stacks — stacks');
    const s281 = story(281, 'epic-run-failures — failures');
    const s282 = story(282, 'epic-run-resume — resume');
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s280, s281, s282]), s280, s281, s282],
      prs: [
        { number: 290, state: 'MERGED', headRefName: 'epic-run-skeleton', baseRefName: 'main' },
        { number: 291, state: 'OPEN', headRefName: 'epic-run-stacks', baseRefName: 'epic-run-skeleton' },
        { number: 292, state: 'OPEN', headRefName: 'epic-run-failures', baseRefName: 'main' },
        { number: 293, state: 'OPEN', headRefName: 'epic-run-resume', baseRefName: 'epic-run-skeleton' },
      ],
    });
    const out = printed(await r.epic(['start', '278']));
    assert.deepEqual(out.print, [
      'Moved the base of pull request #291 from epic-run-skeleton to main: pull request #290 merged epic-run-skeleton into main.',
      `#280 epic-run-stacks: ${PR_URL(291)}`,
      `#281 epic-run-failures: ${PR_URL(292)}`,
      'Moved the base of pull request #293 from epic-run-skeleton to main: pull request #290 merged epic-run-skeleton into main.',
      `#282 epic-run-resume: ${PR_URL(293)}`,
    ]);
    assert.equal(out.then, 'end');
  });

  test('a failed read of the backlog or of gh stops start before any base move and writes no record, and a later start moves the base', async (t) => {
    const s280 = story(280, 'epic-run-stacks — stacks');
    const s281 = story(281, 'epic-run-failures — failures');
    const s283 = story(283, 'epic-run-waves — waves');
    const prs: MockPr[] = [
      { number: 290, state: 'MERGED', headRefName: 'epic-run-skeleton', baseRefName: 'main' },
      { number: 291, state: 'OPEN', headRefName: 'epic-run-stacks', baseRefName: 'epic-run-skeleton' },
    ];
    // The epic lists #283, but the backlog has no such item to read.
    const backlog = setupRepo(t, { issues: [epicIssue(278, [s280, s283]), s280], prs });
    const res = await backlog.epic(['start', '278']);
    assert.equal(res.code, 1, res.output);
    assert.match(JSON.parse(res.stdout).message, /\b283\b/, 'the error is the read of #283');
    assert.deepEqual(prEdits(backlog), []);
    assert.equal(backlog.recordRaw('278'), null);
    backlog.updateWorld((w) => { w.issues['283'] = s283; });
    printed(await backlog.epic(['start', '278']));
    assert.deepEqual(prEdits(backlog), [['pr', 'edit', '291', '--base', 'main']]);

    const gh = setupRepo(t, {
      issues: [epicIssue(278, [s280, s281]), s280, s281],
      prs: [...prs, { number: 292, state: 'OPEN', headRefName: 'epic-run-failures', baseRefName: 'other-base' }],
    });
    failGh(gh, { sub: 'list', head: 'other-base', state: 'merged', stderr: 'HTTP 502\n' });
    failedWith(await gh.epic(['start', '278']), 4, 'HTTP 502');
    assert.deepEqual(prEdits(gh), []);
    assert.equal(gh.recordRaw('278'), null);
  });

  test('an open PR targeting an arbitrary non-epic branch gets the built line', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton');
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s279]), s279],
      prs: [{ number: 290, state: 'OPEN', isDraft: false, headRefName: 'epic-run-skeleton', baseRefName: 'release-v2' }],
    });

    const out = printed(await r.epic(['start', '278']));
    assert.deepEqual(out.print, [`#279 epic-run-skeleton: ${PR_URL(290)}`]);
    assert.equal(byKey(out, '279').state, 'built');
  });

  test('a rejected story and a story shaped again after its PR closed', async (t) => {
    const s281 = story(281, 'epic-run-failures — failures', { lastEditedAt: '2026-12-01T00:00:00Z' });
    const s282 = story(282, 'epic-run-resume — resume', { lastEditedAt: '2026-12-12T00:00:00Z' });
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s281, s282]), s281, s282],
      prs: [
        { number: 292, state: 'CLOSED', headRefName: 'epic-run-failures', closedAt: '2026-12-10T00:00:00Z' },
        { number: 293, state: 'CLOSED', headRefName: 'epic-run-resume', closedAt: '2026-12-10T00:00:00Z' },
      ],
    });

    const out = printed(await r.epic(['start', '278']));
    assert.deepEqual(out.print, [
      `#281 epic-run-failures: not built, its pull request was closed: ${PR_URL(292)}`,
      `#282 epic-run-resume: not built, shaped again after its pull request was closed: ${PR_URL(293)}; give it a new change name with the lets-shape skill`,
    ]);
    assert.equal(byKey(out, '281').state, 'closed');
    assert.equal(byKey(out, '281').reason, `its pull request was closed: ${PR_URL(292)}`);
    assert.equal(byKey(out, '282').state, 'closed');
    assert.equal(byKey(out, '282').reason, `shaped again after its pull request was closed: ${PR_URL(293)}; give it a new change name with the lets-shape skill`);
    assert.equal(out.then, 'end');
    assert.equal(out.wave, null);
  });

  test('a closed PR on a backlog provider with no thread settles as closed', async (t) => {
    const p = withPlugin(t, {
      items: {
        'ACME-1': pluginItem('ACME-1', {
          title: 'epic — epic',
          kind: 'Epic',
          subIssues: [{ key: 'ACME-2', label: 'ACME-2', title: 'fix-bug — fix it', url: 'https://jira.example/ACME-2', state: 'OPEN' }],
        }),
        'ACME-2': pluginItem('ACME-2', { title: 'fix-bug — fix it', kind: 'Story', priority: 'Should', status: 'Todo' }),
      },
      leaveOut: ['readThread', 'postComment'],
    });
    const pr: MockPr = { number: 50, state: 'CLOSED', headRefName: 'fix-bug', closedAt: '2026-12-10T00:00:00Z' };
    const { epic } = setupPluginRepo(t, p, [pr]);

    const out = printed(await epic(['start', 'ACME-1']));
    assert.deepEqual(out.print, [`ACME-2 fix-bug: not built, its pull request was closed: ${PR_URL(50)}`]);
    assert.equal(byKey(out, 'ACME-2').state, 'closed');
  });

  test('a draft PR with branch on origin is not settled and has state ready, not started', async (t) => {
    const s282 = story(282, 'epic-run-resume — resume', { assignees: ['octocat'], status: 'In Progress', priority: 'Should' });
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s282]), s282],
      prs: [{ number: 295, state: 'OPEN', isDraft: true, headRefName: 'epic-run-resume', baseRefName: 'main' }],
    });
    r.pushToOrigin('epic-run-resume');

    const out = printed(await r.epic(['start', '278']));
    assert.deepEqual(out.print, []);
    assert.equal(byKey(out, '282').state, 'ready');
    assert.equal(byKey(out, '282').line, null);
  });

  test('a PR from a fork is ignored, and open PR wins over merged over latest closed', async (t) => {
    const s282 = story(282, 'epic-run-resume — resume');
    const s283 = story(283, 'epic-run-waves — waves');
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s282, s283]), s282, s283],
      prs: [
        { number: 300, state: 'MERGED', headRefName: 'epic-run-resume', isCrossRepository: true },
        { number: 301, state: 'CLOSED', headRefName: 'epic-run-waves', createdAt: '2026-12-01T00:00:00Z', closedAt: '2026-12-02T00:00:00Z' },
        { number: 302, state: 'CLOSED', headRefName: 'epic-run-waves', createdAt: '2026-12-05T00:00:00Z', closedAt: '2026-12-06T00:00:00Z' },
      ],
    });

    const out = printed(await r.epic(['start', '278']));
    assert.equal(byKey(out, '282').line, null);
    assert.equal(byKey(out, '282')['pull-request'], null);
    assert.equal(byKey(out, '283')['pull-request']?.number, 302);
    assert.deepEqual(out.print, [`#283 epic-run-waves: not built, its pull request was closed: ${PR_URL(302)}`]);
  });

  test('every story settled at start gives then end, wave null, and no Waves for line', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton');
    const s280 = story(280, 'epic-run-stacks — stacks');
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s279, s280]), s279, s280],
      prs: [
        { number: 290, state: 'MERGED', headRefName: 'epic-run-skeleton' },
        { number: 291, state: 'MERGED', headRefName: 'epic-run-stacks' },
      ],
    });

    const out = printed(await r.epic(['start', '278']));
    assert.equal(out.then, 'end');
    assert.equal(out.wave, null);
    assert.deepEqual(out.print, [
      `#279 epic-run-skeleton: merged, ${PR_URL(290)}`,
      `#280 epic-run-stacks: merged, ${PR_URL(291)}`,
    ]);
    assert.ok(!out.print.some((l) => l.startsWith('Waves for')));
  });
});

describe('story states and the reason rule', () => {
  test('blocked, assigned, branched-assigned, and branched-blocked stories get exact states and reasons at start', async (t) => {
    const s281 = story(281, 'epic-run-failures — failures');
    const s282 = story(282, 'epic-run-resume — resume', { assignees: ['octocat'], status: 'In Progress', blockedBy: [{ number: 281 }] });
    const s283 = story(283, 'epic-run-waves — waves', { blockedBy: [{ number: 263 }] });
    const s285 = story(285, 'other-user — assigned elsewhere', { assignees: ['hubot'] });
    const s286 = story(286, 'other-user-branch — branched elsewhere', { assignees: ['hubot'] });
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s281, s282, s283, s285, s286]), s281, s282, s283, s285, s286],
      prs: [{ number: 292, state: 'OPEN', isDraft: true, headRefName: 'epic-run-failures' }],
    });
    r.pushToOrigin('epic-run-resume');
    r.pushToOrigin('other-user-branch');

    const out = printed(await r.epic(['start', '278']));
    assert.equal(byKey(out, '283').state, 'blocked');
    assert.equal(byKey(out, '283').reason, 'blocked by #263');
    assert.equal(byKey(out, '285').state, 'not-ready');
    assert.equal(byKey(out, '285').reason, 'assigned to hubot');
    assert.equal(byKey(out, '286').state, 'not-ready');
    assert.equal(byKey(out, '286').reason, 'assigned to hubot');
    assert.equal(byKey(out, '282').state, 'blocked');
    assert.equal(byKey(out, '282').reason, 'blocked by #281');
    // gh api user read at most once in the call
    const userCalls = r.gh.calls().filter((c) => c[0] === 'api' && c[1] === 'user');
    assert.equal(userCalls.length, 1, JSON.stringify(userCalls));
  });

  test('signed-in user is not read when no branched story has an assignee', async (t) => {
    const s285 = story(285, 'unbranched — assigned', { assignees: ['octocat'] });
    const r = setupRepo(t, { issues: [epicIssue(278, [s285]), s285] });

    const out = printed(await r.epic(['start', '278']));
    assert.equal(byKey(out, '285').state, 'not-ready');
    assert.equal(byKey(out, '285').reason, 'assigned to octocat');
    assert.equal(r.gh.calls().filter((c) => c[0] === 'api' && c[1] === 'user').length, 0);
  });

  test('reason rule covers started-status, co-assignee, Kind Epic, Wont, and unset Priority', async (t) => {
    const s282 = story(282, 'epic-run-resume — resume', { assignees: ['octocat'], status: 'Done' });
    const s283 = story(283, 'co-assigned — shared', { assignees: ['octocat', 'hubot'] });
    const s284 = story(284, 'no-priority — missing', { priority: null });
    const s285 = story(285, 'nested-epic — wrong kind', { kind: 'Epic' });
    const s286 = story(286, 'wont-priority — wont', { priority: 'Wont' });
    const r = setupRepo(t, { issues: [epicIssue(278, [s282, s283, s284, s285, s286]), s282, s283, s284, s285, s286] });
    r.pushToOrigin('epic-run-resume');
    r.pushToOrigin('co-assigned');

    const out = printed(await r.epic(['start', '278']));
    assert.equal(byKey(out, '282').reason, 'its Status is Done');
    assert.equal(byKey(out, '283').reason, 'assigned to hubot');
    assert.equal(byKey(out, '284').reason, 'its Priority is not set');
    assert.equal(byKey(out, '285').reason, 'its Kind is Epic');
    assert.equal(byKey(out, '286').reason, 'its Priority is Wont');
  });

  test('two blockers, three blockers, and a blocker in another repository format labels and urls', async (t) => {
    const s283 = story(283, 'two-blockers — two', { blockedBy: [{ number: 263 }, { number: 264 }] });
    const s284 = story(284, 'three-blockers — three', { blockedBy: [{ number: 263 }, { number: 264 }, { number: 265 }] });
    const s285 = story(285, 'foreign-blocker — foreign', { blockedBy: [{ number: 7, repo: 'other-org/tools' }] });
    const r = setupRepo(t, { issues: [epicIssue(278, [s283, s284, s285]), s283, s284, s285] });

    printed(await r.epic(['start', '278']));
    const nextOut = printed(await r.epic(['next', '278']));
    assert.equal(nextOut.then, 'end');
    assert.equal(byKey(nextOut, '283').line, '#283 two-blockers: not built, blocked by #263 and #264');
    assert.equal(byKey(nextOut, '284').line, '#284 three-blockers: not built, blocked by #263, #264 and #265');
    assert.equal(byKey(nextOut, '285').line, '#285 foreign-blocker: not built, blocked by https://github.com/other-org/tools/issues/7');
  });
});

describe('next, waves, picked and skipped', () => {
  test('waves print once on the first next call, with waits-for lines after wave 2+', async (t) => {
    const s283 = story(283, 'story-a — a', { paths: ['skills/lets-go/references/shape.md'] });
    const s285 = story(285, 'story-b — b', { paths: ['lets/src/b.ts'] });
    const s286 = story(286, 'story-c — c', { paths: ['lets/src/c.ts'], blockedBy: [{ number: 285 }] });
    const s287 = story(287, 'story-d — d', { paths: ['skills/lets-go/references/shape.md'] });
    const r = setupRepo(t, { issues: [epicIssue(278, [s283, s285, s286, s287]), s283, s285, s286, s287] });

    printed(await r.epic(['start', '278']));
    const first = printed(await r.epic(['next', '278']));
    assert.deepEqual(first.print, [
      'Waves for #278:',
      'Wave 1: #283, #285',
      'Wave 2: #286, #287',
      '#286 waits for #285: blocked by #285.',
      '#287 waits for #283: both name skills/lets-go/references/shape.md.',
    ]);
    assert.equal(first.then, 'pick');
    assert.equal(first.wave, 1);

    const second = printed(await r.epic(['next', '278']));
    assert.deepEqual(second.print, []);
  });

  test('two stories in one wave, met blocker from open PR, and picked excludes the picked story', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton', { paths: ['src/279.ts'] });
    const s280 = story(280, 'epic-run-stacks — stacks', { paths: ['src/280.ts'], blockedBy: [{ number: 279 }] });
    const s281 = story(281, 'epic-run-failures — failures', { paths: ['src/281.ts'], blockedBy: [{ number: 279 }] });
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s279, s280, s281]), s279, s280, s281],
      prs: [{ number: 290, state: 'OPEN', isDraft: false, headRefName: 'epic-run-skeleton', baseRefName: 'main' }],
    });

    printed(await r.epic(['start', '278']));
    const first = printed(await r.epic(['next', '278']));
    assert.equal(first.wave, 1);
    assert.equal(first.then, 'pick');
    assert.deepEqual(first.candidates?.map((c) => c.key), ['280', '281']);
    assert.deepEqual(Object.keys(first.candidates![0]), ['key', 'label', 'title', 'url', 'kind', 'priority', 'size']);

    const callsBeforePick = r.gh.calls().length;
    const picked = printed(await r.epic(['picked', '278', '280']));
    assert.equal(r.gh.calls().length, callsBeforePick, 'picked reads nothing from gh');
    assert.equal(picked.then, null);
    assert.equal(picked.candidates, null);
    assert.deepEqual(picked.print, ['Picked #280: epic-run-stacks — stacks, the next ready story under #278.']);
    assert.equal(byKey(picked, '280').state, 'started');
    assert.equal(byKey(picked, '280').reason, null);

    const afterPick = printed(await r.epic(['next', '278']));
    assert.deepEqual(afterPick.candidates?.map((c) => c.key), ['281']);
  });

  test('a running wave stays current until its story settles, then next moves to wave 2', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton', { paths: ['shared.ts'] });
    const s280 = story(280, 'epic-run-stacks — stacks', { paths: ['shared.ts'] });
    const r = setupRepo(t, { issues: [epicIssue(278, [s279, s280]), s279, s280] });

    printed(await r.epic(['start', '278']));
    printed(await r.epic(['picked', '278', '279']));

    const waiting = printed(await r.epic(['next', '278']));
    assert.equal(waiting.wave, 1);
    assert.equal(waiting.then, 'wait');
    assert.equal(waiting.candidates, null);
    assert.equal(byKey(waiting, '279').line, null);
    assert.equal(byKey(waiting, '280').line, null);

    r.updateWorld((w) => {
      w.prs.push({ number: 290, state: 'OPEN', isDraft: false, headRefName: 'epic-run-skeleton', baseRefName: 'main' });
    });
    printed(await r.epic(['settle', '278', '279', '--done']));

    const wave2 = printed(await r.epic(['next', '278']));
    assert.equal(wave2.wave, 2);
    assert.equal(wave2.then, 'pick');
    assert.deepEqual(wave2.candidates?.map((c) => c.key), ['280']);
  });

  test('a later wave waits whatever its Priority', async (t) => {
    const s283 = story(283, 'low-prio — low', { priority: 'Could', paths: ['same.ts'] });
    const s287 = story(287, 'high-prio — high', { priority: 'Must', paths: ['same.ts'] });
    const r = setupRepo(t, { issues: [epicIssue(278, [s283, s287]), s283, s287] });

    printed(await r.epic(['start', '278']));
    const out = printed(await r.epic(['next', '278']));
    assert.equal(out.wave, 1);
    assert.equal(out.then, 'pick');
    assert.deepEqual(out.candidates?.map((c) => c.key), ['283']);
  });

  test('a blocker whose PR is a draft is not met, and next settles a blocked wave and advances to the next wave', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton', { assignees: ['hubot'], paths: ['a.ts'] });
    const s280 = story(280, 'epic-run-stacks — stacks', { blockedBy: [{ number: 279 }], paths: ['b.ts'] });
    const s284 = story(284, 'independent — ready', { paths: ['a.ts'] });
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s279, s280, s284]), s279, s280, s284],
      prs: [{ number: 290, state: 'OPEN', isDraft: true, headRefName: 'epic-run-skeleton' }],
    });

    printed(await r.epic(['start', '278']));
    // Wave 1 has #279 (assigned to hubot), Wave 2 has #280 (blocked by #279) and #284 (both name a.ts).
    // Wave 1 has no candidates and nothing running -> settles #279 AND advances to Wave 2 in the same next call!
    const out = printed(await r.epic(['next', '278']));
    assert.equal(byKey(out, '279').line, '#279 epic-run-skeleton: not built, assigned to hubot');
    assert.equal(out.wave, 2);
    assert.equal(out.then, 'pick');
    assert.deepEqual(out.candidates?.map((c) => c.key), ['284']);

    // Now pick #284, then next settles #280 (blocked by draft #279) and returns wait
    printed(await r.epic(['picked', '278', '284']));
    const waitOut = printed(await r.epic(['next', '278']));
    assert.equal(waitOut.then, 'wait');
    assert.deepEqual(waitOut.print, ['#280 epic-run-stacks: not built, blocked by #279']);
  });

  test('skipped records packet or glossary reason with no gh calls, and next settles it when wave waits', async (t) => {
    const s281 = story(281, 'bad-packet — needs shape');
    const s282 = story(282, 'good-story — ready');
    const r = setupRepo(t, { issues: [epicIssue(278, [s281, s282]), s281, s282] });

    printed(await r.epic(['start', '278']));
    printed(await r.epic(['next', '278']));

    const callsBeforeSkip = r.gh.calls().length;
    const skipped = printed(await r.epic(['skipped', '278', '281', '--why', 'packet']));
    assert.equal(r.gh.calls().length, callsBeforeSkip, 'skipped reads nothing from gh');
    assert.deepEqual(skipped.print, []);
    assert.equal(skipped.then, null);

    printed(await r.epic(['picked', '278', '282']));
    const waitOut = printed(await r.epic(['next', '278']));
    assert.equal(waitOut.then, 'wait');
    assert.deepEqual(waitOut.print, ['#281 bad-packet: not built, its packet is not complete']);
    assert.equal(byKey(waitOut, '281').state, 'not-ready');
    assert.equal(byKey(waitOut, '281').reason, 'its packet is not complete');
    assert.equal(byKey(waitOut, '282').line, null);
  });

  test('next does not change a story pull-request field when it discovers a newly opened PR', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton', { paths: ['a.ts'] });
    const s280 = story(280, 'epic-run-stacks — stacks', { blockedBy: [{ number: 279 }], paths: ['b.ts'] });
    const r = setupRepo(t, { issues: [epicIssue(278, [s279, s280]), s279, s280] });

    const startOut = printed(await r.epic(['start', '278']));
    assert.equal(byKey(startOut, '279')['pull-request'], null);
    printed(await r.epic(['picked', '278', '279']));

    r.updateWorld((w) => {
      w.prs.push({ number: 290, state: 'OPEN', isDraft: false, headRefName: 'epic-run-skeleton', baseRefName: 'main' });
    });
    const nextOut = printed(await r.epic(['next', '278']));
    assert.equal(byKey(nextOut, '279')['pull-request'], null);
  });

  test('picked prints the Resumed line when the story branch existed at start, and rejects settled or started stories', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — settled');
    const s282 = story(282, 'epic-run-resume — running lets-go on the epic again goes on with its unfinished stories', {
      assignees: ['octocat'],
      status: 'In Progress',
    });
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s279, s282]), s279, s282],
      prs: [{ number: 290, state: 'OPEN', isDraft: false, headRefName: 'epic-run-skeleton' }],
    });
    r.pushToOrigin('epic-run-resume');

    printed(await r.epic(['start', '278']));
    const resumed = printed(await r.epic(['picked', '278', '282']));
    assert.deepEqual(resumed.print, [
      'Resumed #282: epic-run-resume — running lets-go on the epic again goes on with its unfinished stories, started in an earlier run, under #278.',
    ]);

    const rawBefore = r.recordRaw('278');
    failedWith(await r.epic(['picked', '278', '279']), 2);
    failedWith(await r.epic(['picked', '278', '282']), 2);
    failedWith(await r.epic(['skipped', '278', '279', '--why', 'glossary']), 2);
    failedWith(await r.epic(['skipped', '278', '282', '--why', 'glossary']), 2);
    assert.equal(r.recordRaw('278'), rawBefore);
  });

  test('when start settled every story and moved a base, start gives then end, and next gives then end, wave null and empty print', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton');
    const s280 = story(280, 'epic-run-stacks — stacks');
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s279, s280]), s279, s280],
      prs: [
        { number: 290, state: 'MERGED', headRefName: 'epic-run-skeleton', baseRefName: 'main' },
        { number: 291, state: 'OPEN', isDraft: false, headRefName: 'epic-run-stacks', baseRefName: 'epic-run-skeleton' },
      ],
    });

    assert.equal(printed(await r.epic(['start', '278'])).then, 'end');
    assert.deepEqual(prEdits(r), [['pr', 'edit', '291', '--base', 'main']]);

    const nextOut = printed(await r.epic(['next', '278']));
    assert.equal(nextOut.then, 'end');
    assert.equal(nextOut.wave, null);
    assert.deepEqual(nextOut.print, []);
  });
});

describe('the limit on delegates', () => {
  const userConfig = (r: EpicRepo) => join(r.xdg, 'lets', 'config.yaml');
  // JSON is YAML, so a config is written as the object it holds.
  function writeTeam(path: string, team: object, version = 5): void {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify({ version, team })}\n`);
  }
  const keys = (line: EpicLine) => line.candidates?.map(({ key }) => key) ?? null;
  const ready = (r: EpicRepo, number: number, headRefName: string) =>
    r.updateWorld((w) => { w.prs.push({ number, state: 'OPEN', isDraft: false, headRefName, baseRefName: 'main' }); });

  /** An epic run on 278 that has started, with `team` in the user's lets config, when given. */
  async function begun(t: TestContext, team: object | null, stories: MockIssue[]): Promise<EpicRepo> {
    const r = setupRepo(t, { issues: [epicIssue(278, stories), ...stories] });
    if (team !== null) writeTeam(userConfig(r), team);
    printed(await r.epic(['start', '278']));
    return r;
  }
  const wave = (...numbers: number[]) => numbers.map((number) => story(number, `story-${number} — one of the wave`));

  /** Checks that `next` refused the config at `path`: exit 2, `named` after the path on stderr, no gh call, and the record as it was. */
  async function refusesConfig(r: EpicRepo, path: string, ...named: string[]): Promise<void> {
    const record = r.recordRaw('278');
    const calls = r.gh.calls().length;
    const result = await r.epic(['next', '278']);
    failedWith(result, 2, path);
    // Only after the path, so a short value such as 0 cannot match the random temporary path.
    const message = result.stderr.slice(result.stderr.indexOf(path) + path.length);
    for (const text of named) assert.ok(message.includes(text), `${text} in ${result.stderr}`);
    assert.equal(r.gh.calls().length, calls, 'next reads nothing from gh');
    assert.equal(r.recordRaw('278'), record);
  }

  test('a limit of 2 in a wave of three gives the first two, and the third is ready and waits', async (t) => {
    const r = await begun(t, { limit: 2 }, wave(280, 281, 282));
    const first = printed(await r.epic(['next', '278']));
    assert.deepEqual(keys(first), ['280', '281']);
    assert.equal(first.then, 'pick');
    assert.equal(byKey(first, '282').state, 'ready');
    printed(await r.epic(['picked', '278', '280']));
    assert.deepEqual(keys(printed(await r.epic(['next', '278']))), ['281']);
  });

  test('the free place goes to the first ready story in rank order, not in the epic order', async (t) => {
    const [s280, s281] = wave(280, 281);
    const r = await begun(t, { limit: 1 }, [s280, { ...s281, priority: 'Must' }]);
    assert.deepEqual(keys(printed(await r.epic(['next', '278']))), ['281']);
  });

  test('with every place taken, next waits and settles nothing, also after a child asks, until a story settles', async (t) => {
    const r = await begun(t, { limit: 2 }, [...wave(280, 281, 282), story(283, 'story-283 — blocked', { blockedBy: [{ number: 263 }] })]);
    printed(await r.epic(['next', '278']));
    printed(await r.epic(['picked', '278', '280']));
    printed(await r.epic(['picked', '278', '281']));
    const waits = async () => {
      const line = printed(await r.epic(['next', '278']));
      assert.deepEqual([line.then, line.candidates, line.print, line.wave], ['wait', null, [], 1]);
      assert.deepEqual([byKey(line, '282').state, byKey(line, '282').line], ['ready', null]);
      assert.deepEqual([byKey(line, '283').state, byKey(line, '283').line], ['blocked', null]);
    };
    await waits();

    writeFileSync(join(r.root, '.workspace', 'lets-go', 'story-281-story-report.json'), '{"outcome":"needs-input","questions":[{"question":"Which?"}]}\n');
    failedWith(await r.epic(['settle', '278', '281', '--child', '0']), 2);
    await waits();

    ready(r, 311, 'story-281');
    printed(await r.epic(['settle', '278', '281', '--done']));
    const freed = printed(await r.epic(['next', '278']));
    assert.deepEqual([freed.then, keys(freed), freed.wave], ['pick', ['282'], 1]);
  });

  test('a skipped candidate gives its place to the next ready story, and has no line yet', async (t) => {
    const r = await begun(t, { limit: 1 }, wave(281, 282));
    assert.deepEqual(keys(printed(await r.epic(['next', '278']))), ['281']);
    printed(await r.epic(['skipped', '278', '281', '--why', 'packet']));
    const after = printed(await r.epic(['next', '278']));
    assert.deepEqual(keys(after), ['282']);
    assert.equal(byKey(after, '281').line, null);
  });

  test('with every place taken, a story is settled only once it is no longer ready', async (t) => {
    const r = await begun(t, { limit: 1 }, wave(280, 283));
    printed(await r.epic(['next', '278']));
    printed(await r.epic(['picked', '278', '280']));
    const waiting = printed(await r.epic(['next', '278']));
    assert.deepEqual([waiting.then, waiting.candidates, waiting.print], ['wait', null, []]);

    r.updateWorld((w) => { w.issues['283'].blockedBy = [{ number: 263 }]; });
    const blocked = printed(await r.epic(['next', '278']));
    assert.deepEqual([blocked.then, blocked.print], ['wait', ['#283 story-283: not built, blocked by #263']]);
  });

  test('next reads the limit at each call: a higher one frees a place, and a lower one stops no story', async (t) => {
    const r = await begun(t, { limit: 2 }, wave(280, 281, 282, 283));
    printed(await r.epic(['next', '278']));
    printed(await r.epic(['picked', '278', '280']));
    printed(await r.epic(['picked', '278', '281']));
    writeTeam(userConfig(r), { limit: 3 });
    assert.deepEqual(keys(printed(await r.epic(['next', '278']))), ['282']);
    writeTeam(userConfig(r), { limit: 1 });
    const lowered = printed(await r.epic(['next', '278']));
    assert.deepEqual([lowered.then, lowered.candidates, lowered.print], ['wait', null, []]);
    for (const key of ['280', '281']) assert.deepEqual([byKey(lowered, key).state, byKey(lowered, key).line], ['started', null], key);
  });

  test('the repository\'s limit wins over the user\'s, and with no limit in either file next gives the whole wave', async (t) => {
    const r = await begun(t, null, wave(280, 281, 282));
    const offered = async () => keys(printed(await r.epic(['next', '278'])));
    const repoConfig = join(r.root, '.lets', 'config.yaml');
    assert.deepEqual(await offered(), ['280', '281', '282'], 'no config file');
    writeTeam(userConfig(r), { limit: 1 });
    assert.deepEqual(await offered(), ['280'], 'the user\'s limit');
    writeTeam(repoConfig, { limit: 2 });
    assert.deepEqual(await offered(), ['280', '281'], 'the repository\'s limit');
    writeTeam(userConfig(r), { default: { selection: 'Prefer claude.' } });
    writeTeam(repoConfig, { limit: null });
    assert.deepEqual(await offered(), ['280', '281', '282'], 'a null limit');
  });

  test('from start to end, no more stories run than the limit, every place is used, and each story gets one line', async (t) => {
    for (const limit of [1, 3]) {
      const numbers = [280, 281, 282, 283];
      const r = await begun(t, { limit }, wave(...numbers));
      const running: string[] = [];
      let most = 0;
      // Each story takes one pick and at most one wait.
      for (let calls = 0; ; calls++) {
        assert.ok(calls <= 2 * numbers.length, `the run ends, with a limit of ${limit}`);
        const line = printed(await r.epic(['next', '278']));
        if (line.then === 'end') break;
        if (line.then === 'pick') {
          const offered = keys(line)!;
          assert.ok(offered.length > 0 && offered.length <= limit - running.length, `${offered} with ${running} running, and a limit of ${limit}`);
          printed(await r.epic(['picked', '278', offered[0]]));
          running.push(offered[0]);
          most = Math.max(most, running.length);
        } else {
          assert.equal(line.then, 'wait');
          assert.ok(running.length > 0, 'next waits only while a story runs');
          printed(await r.epic(['settle', '278', running.shift()!, '--stopped', 'x']));
        }
      }
      assert.equal(most, limit);
      const { print } = printed(await r.epic(['lines', '278']));
      assert.deepEqual(print.toSorted(), numbers.map((number) => `#${number} story-${number}: stopped: x`));
    }
  });

  test('a limit, a text of a role or a version that is not valid stops next before it reads gh', async (t) => {
    const r = await begun(t, { limit: 0 }, wave(280, 281));
    await refusesConfig(r, userConfig(r), 'team.limit', '0');
    writeTeam(userConfig(r), { limit: 2, roles: { build: { instructions: 42 } } });
    await refusesConfig(r, userConfig(r), 'team.roles.build.instructions', '42');
    writeTeam(userConfig(r), { limit: 2 }, 4);
    await refusesConfig(r, userConfig(r), 'version must be 5, got 4');
    writeTeam(userConfig(r), { limit: 2 });
    writeTeam(join(r.root, '.lets', 'config.yaml'), { limit: '2' });
    await refusesConfig(r, join(r.root, '.lets', 'config.yaml'), 'team.limit', '"2"');
  });

  test('a limit that becomes bad during the run stops next only: every other call still works', async (t) => {
    const r = await begun(t, { limit: 'all' }, wave(280, 281));
    printed(await r.epic(['picked', '278', '280']));
    stackLine(await r.epic(['stack', '278', '280']));
    printed(await r.epic(['skipped', '278', '281', '--why', 'packet']));
    await refusesConfig(r, userConfig(r), 'team.limit', 'all');
    const line = '#280 story-280: stopped: the user stopped it';
    assert.deepEqual(printed(await r.epic(['settle', '278', '280', '--stopped', 'the user stopped it'])).print, [line]);
    assert.deepEqual(printed(await r.epic(['lines', '278'])).print, [line]);
  });

  test('the help names team.limit, and it is a key that next reads', async (t) => {
    const r = await begun(t, { limit: 1 }, wave(280, 281));
    const help = await r.epic(['--help']);
    assert.equal(help.code, 0, help.output);
    assert.match(help.stdout, /\bteam\.limit\b/);
    assert.deepEqual(keys(printed(await r.epic(['next', '278']))), ['280']);
  });
});

describe('settle options, child files, dependents and worktrees', () => {
  test('settle --done handles draft, merged, closed, no PR, no change name, built and stacked', async (t) => {
    const s280 = story(280, 'story-draft — draft');
    const s281 = story(281, 'story-merged — merged');
    const s282 = story(282, 'story-closed — closed');
    const s283 = story(283, 'story-none — none');
    const s284 = story(284, 'No kebab name here');
    const s285 = story(285, 'story-stacked — stacked');
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s280, s281, s282, s283, s284, s285]), s280, s281, s282, s283, s284, s285],
    });

    printed(await r.epic(['start', '278']));
    r.updateWorld((w) => {
      w.prs.push(
        { number: 310, state: 'OPEN', isDraft: true, headRefName: 'story-draft' },
        { number: 311, state: 'MERGED', headRefName: 'story-merged' },
        { number: 312, state: 'CLOSED', headRefName: 'story-closed' },
        { number: 315, state: 'OPEN', isDraft: false, headRefName: 'story-stacked', baseRefName: 'story-draft' },
      );
    });

    const draft = printed(await r.epic(['settle', '278', '280', '--done', '--worktree', '.workspace/lets-go/worktrees/story-draft']));
    assert.deepEqual(draft.print, [
      '#280 story-draft: stopped: the story run reported done, but the pull request is a draft; its worktree is at .workspace/lets-go/worktrees/story-draft',
    ]);
    assert.equal(byKey(draft, '280').state, 'started');

    const merged = printed(await r.epic(['settle', '278', '281', '--done']));
    assert.deepEqual(merged.print, ['#281 story-merged: stopped: the story run reported done, but the pull request is merged']);

    const closed = printed(await r.epic(['settle', '278', '282', '--done']));
    assert.deepEqual(closed.print, ['#282 story-closed: stopped: the story run reported done, but the pull request is closed']);

    const none = printed(await r.epic(['settle', '278', '283', '--done']));
    assert.deepEqual(none.print, ['#283 story-none: stopped: the story run reported done, but the branch has no pull request']);

    const callsBeforeNoName = r.gh.calls().length;
    const noName = printed(await r.epic(['settle', '278', '284', '--done']));
    assert.equal(r.gh.calls().length, callsBeforeNoName, 'settle --done on no-change-name reads nothing from gh');
    assert.deepEqual(noName.print, ['#284 No kebab name here: stopped: the story run reported done, but the branch has no pull request']);

    const stacked = printed(await r.epic(['settle', '278', '285', '--done']));
    assert.deepEqual(stacked.print, [`#285 story-stacked: ${PR_URL(315)}, stacked on #280`]);
    assert.equal(byKey(stacked, '285').state, 'stacked');
  });

  test('settle --taken, --blocked and --on-different-branches format lines and exit 4 when no open blocker', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton');
    const s280 = story(280, 'epic-run-stacks — stacks', { blockedBy: [{ number: 279 }] });
    const s283 = story(283, 'epic-run-waves — waves');
    const s284 = story(284, 'blocker-a — a');
    const s285 = story(285, 'blocker-b — b');
    const s286 = story(286, 'diff-branches — diff', { blockedBy: [{ number: 284 }, { number: 285 }] });
    const s287 = story(287, 'met-by-then — all met', { blockedBy: [{ number: 279 }] });
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s279, s280, s283, s284, s285, s286, s287]), s279, s280, s283, s284, s285, s286, s287],
      prs: [{ number: 290, state: 'OPEN', isDraft: true, headRefName: 'epic-run-skeleton' }],
    });

    printed(await r.epic(['start', '278']));

    const taken = printed(await r.epic(['settle', '278', '283', '--taken', 'octocat,hubot']));
    assert.deepEqual(taken.print, ['#283 epic-run-waves: not built, taken by octocat and hubot']);
    assert.equal(byKey(taken, '283').state, 'not-ready');
    assert.equal(byKey(taken, '283').reason, 'taken by octocat and hubot');

    const blocked = printed(await r.epic(['settle', '278', '280', '--blocked']));
    assert.deepEqual(blocked.print, ['#280 epic-run-stacks: not built, blocked by #279']);
    assert.equal(byKey(blocked, '280').state, 'blocked');

    // When every open blocker has become met by the time --blocked runs, it names every open blocker
    r.updateWorld((w) => {
      w.prs.find((p) => p.number === 290)!.isDraft = false;
    });
    const metByThen = printed(await r.epic(['settle', '278', '287', '--blocked']));
    assert.deepEqual(metByThen.print, ['#287 met-by-then: not built, blocked by #279']);

    const diff = printed(await r.epic(['settle', '278', '286', '--on-different-branches']));
    assert.deepEqual(diff.print, ['#286 diff-branches: not built, blocked by #284 and #285, on different branches']);
    assert.equal(byKey(diff, '286').state, 'blocked');

    // --blocked and --on-different-branches on a story with no open blocker exit 4
    const rawBefore = r.recordRaw('278');
    failedWith(await r.epic(['settle', '278', '284', '--blocked']), 4);
    failedWith(await r.epic(['settle', '278', '284', '--on-different-branches']), 4);
    assert.equal(r.recordRaw('278'), rawBefore);
  });

  test('settle --child reads report and meta files for exit 0, 2, 4, 6 and rejects exit 3 or needs-input', async (t) => {
    const stories = [
      story(284, 'child-done — done'),
      story(285, 'child-failed-step — failed step'),
      story(286, 'child-failed-other — failed other'),
      story(287, 'child-missing-report — missing'),
      story(288, 'child-timeout — timeout'),
      story(289, 'child-empty-meta — empty meta'),
      story(290, 'child-no-session — exit 3'),
      story(291, 'child-needs-input — needs input'),
      story(292, 'child-stopped-reason — already prefixed'),
      story(293, 'child-bad-json — malformed report'),
    ];
    const r = setupRepo(t, { issues: [epicIssue(278, stories), ...stories] });
    printed(await r.epic(['start', '278']));

    const ws = join(r.root, '.workspace', 'lets-go');
    mkdirSync(ws, { recursive: true });
    r.updateWorld((w) => {
      w.prs.push({ number: 400, state: 'OPEN', isDraft: false, headRefName: 'child-done', baseRefName: 'main' });
    });
    writeFileSync(join(ws, 'child-done-story-report.json'), '{"outcome":"done","evidence":[]}\n');
    writeFileSync(join(ws, 'child-failed-step-story-report.json'), '{"outcome":"failed","reason":"failed at review build: the review found two blockers"}\n');
    writeFileSync(join(ws, 'child-failed-other-story-report.json'), '{"outcome":"failed","reason":"the final message has no step-report block"}\n');
    writeFileSync(join(ws, 'child-timeout-story-meta.txt'), 'first line\nthe step did not finish in 600 minutes\n\n');
    writeFileSync(join(ws, 'child-empty-meta-story-meta.txt'), '\n  \n');
    writeFileSync(join(ws, 'child-needs-input-story-report.json'), '{"outcome":"needs-input","questions":[{"question":"Which?"}]}\n');
    writeFileSync(join(ws, 'child-stopped-reason-story-report.json'), '{"outcome":"failed","reason":"stopped: records disagree"}\n');
    writeFileSync(join(ws, 'child-bad-json-story-report.json'), 'not valid json\n');

    const wt = '.workspace/lets-go/worktrees/child-failed-step';
    assert.deepEqual(printed(await r.epic(['settle', '278', '284', '--child', '0'])).print, [
      `#284 child-done: ${PR_URL(400)}`,
    ]);
    assert.deepEqual(printed(await r.epic(['settle', '278', '285', '--child', '0', '--worktree', wt])).print, [
      `#285 child-failed-step: failed at review build: the review found two blockers; its worktree is at ${wt}`,
    ]);
    assert.deepEqual(printed(await r.epic(['settle', '278', '286', '--child', '0', '--worktree', wt])).print, [
      `#286 child-failed-other: stopped: the final message has no step-report block; its worktree is at ${wt}`,
    ]);
    assert.deepEqual(printed(await r.epic(['settle', '278', '287', '--child', '0'])).print, [
      '#287 child-missing-report: stopped: the story run\'s report cannot be read: .workspace/lets-go/child-missing-report-story-report.json',
    ]);
    assert.deepEqual(printed(await r.epic(['settle', '278', '288', '--child', '6', '--worktree', wt])).print, [
      `#288 child-timeout: stopped: the step did not finish in 600 minutes; its worktree is at ${wt}`,
    ]);
    assert.deepEqual(printed(await r.epic(['settle', '278', '289', '--child', '4'])).print, [
      '#289 child-empty-meta: stopped: the story run ended with exit 4, and its meta file holds no error',
    ]);
    assert.deepEqual(printed(await r.epic(['settle', '278', '292', '--child', '0'])).print, [
      '#292 child-stopped-reason: stopped: records disagree',
    ]);
    assert.deepEqual(printed(await r.epic(['settle', '278', '293', '--child', '0'])).print, [
      '#293 child-bad-json: stopped: the story run\'s report cannot be read: .workspace/lets-go/child-bad-json-story-report.json',
    ]);

    const rawBefore = r.recordRaw('278');
    failedWith(await r.epic(['settle', '278', '290', '--child', '3']), 2);
    failedWith(await r.epic(['settle', '278', '291', '--child', '0']), 2);
    assert.equal(r.recordRaw('278'), rawBefore);
  });

  test('a base move that fails in start stops its story, settles no dependent, and next gives its dependent', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton');
    const s280 = story(280, 'epic-run-stacks — stacks');
    const s281 = story(281, 'epic-run-after — after stacks', { blockedBy: [{ number: 280 }] });
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s279, s280, s281]), s279, s280, s281],
      prs: [
        { number: 290, state: 'MERGED', headRefName: 'epic-run-skeleton', baseRefName: 'main' },
        { number: 291, state: 'OPEN', isDraft: false, headRefName: 'epic-run-stacks', baseRefName: 'epic-run-skeleton' },
      ],
    });
    failGh(r, { sub: 'edit', stderr: 'GraphQL: Resource not accessible\n' });

    const out = printed(await r.epic(['start', '278']));
    assert.deepEqual(prEdits(r), [['pr', 'edit', '291', '--base', 'main']]);
    assert.deepEqual(out.print, [
      `#279 epic-run-skeleton: merged, ${PR_URL(290)}`,
      'The base of pull request #291 could not be moved from epic-run-skeleton to main.',
      '#280 epic-run-stacks: stopped: GraphQL: Resource not accessible',
    ]);
    assert.equal(byKey(out, '280').state, 'started');
    assert.equal(byKey(out, '280')['pull-request']?.base, 'epic-run-skeleton');
    assert.equal(byKey(out, '281').line, null);
    assert.equal(out.then, 'next');

    const nextOut = printed(await r.epic(['next', '278']));
    assert.equal(nextOut.then, 'pick');
    assert.deepEqual(nextOut.candidates?.map((c) => c.key), ['281']);
  });

  test('a stop reason of several lines is joined into one line', async (t) => {
    const s283 = story(283, 'epic-run-waves — waves');
    const r = setupRepo(t, { issues: [epicIssue(278, [s283]), s283] });
    printed(await r.epic(['start', '278']));

    const settled = printed(await r.epic(['settle', '278', '283', '--stopped', "fatal: couldn't find remote ref x\r\n  hint: check the branch\n"]));
    assert.deepEqual(settled.print, ["#283 epic-run-waves: stopped: fatal: couldn't find remote ref x hint: check the branch"]);
  });

  test('a stop reads its dependents again, so a link removed since the start settles no story', async (t) => {
    const s391 = story(391, 'story-391 — root failure');
    const s392 = story(392, 'story-392 — link removed', { blockedBy: [{ number: 391 }] });
    const s393 = story(393, 'story-393 — through 392', { blockedBy: [{ number: 392 }] });
    const r = setupRepo(t, { issues: [epicIssue(278, [s391, s392, s393]), s391, s392, s393] });
    printed(await r.epic(['start', '278']));
    r.updateWorld((w) => {
      w.issues['392'].blockedBy = [];
    });

    const settled = printed(await r.epic(['settle', '278', '391', '--failed', 'build', '--reason', 'tests fail on main']));
    assert.deepEqual(settled.print, ['#391 story-391: failed at build: tests fail on main']);
  });

  test('a stop settles transitive dependents in epic order, ignores outside-epic and foreign-repo links, and --taken settles no dependent', async (t) => {
    const s391 = story(391, 'story-391 — root failure');
    const s392 = story(392, 'story-392 — direct dep', { blockedBy: [{ number: 391 }] });
    const s393 = story(393, 'story-393 — transitive dep', { blockedBy: [{ number: 392 }] });
    const s394 = story(394, 'story-394 — independent');
    const s395 = story(395, 'story-395 — outside link', { blockedBy: [{ number: 263 }] });
    const s396 = story(396, 'story-396 — foreign same key', { blockedBy: [{ number: 391, repo: 'other-org/tools' }] });
    const s397 = story(397, 'story-397 — taken story');
    const s398 = story(398, 'story-398 — dep of taken', { blockedBy: [{ number: 397 }] });
    const s399 = story(399, 'story-399 — settled before stop', { blockedBy: [{ number: 391 }] });
    const s400 = story(400, 'story-400 — dep through settled', { blockedBy: [{ number: 399 }] });
    const outside263 = story(263, 'outside-263 — outside', { blockedBy: [{ number: 391 }] });

    const r = setupRepo(t, {
      issues: [epicIssue(278, [s391, s392, s393, s394, s395, s396, s397, s398, s399, s400]), s391, s392, s393, s394, s395, s396, s397, s398, s399, s400, outside263],
    });
    printed(await r.epic(['start', '278']));
    // Settle #399 before #391 stops, so the link through #399 makes no dependent
    printed(await r.epic(['settle', '278', '399', '--taken', 'hubot']));

    const wt = '.workspace/lets-go/worktrees/story-391';
    const settled = printed(await r.epic(['settle', '278', '391', '--failed', 'build', '--reason', 'tests fail on main', '--worktree', wt]));
    assert.deepEqual(settled.print, [
      `#391 story-391: failed at build: tests fail on main; its worktree is at ${wt}`,
      '#392 story-392: not built, it depends on #391, which did not finish',
      '#393 story-393: not built, it depends on #391, which did not finish',
    ]);
    assert.equal(byKey(settled, '391').state, 'started');
    assert.equal(byKey(settled, '391').reason, null);
    assert.equal(byKey(settled, '392').state, 'blocked');
    assert.equal(byKey(settled, '392').reason, 'it depends on #391, which did not finish');
    assert.equal(byKey(settled, '393').state, 'blocked');
    assert.equal(byKey(settled, '394').line, null);
    assert.equal(byKey(settled, '395').line, null);
    assert.equal(byKey(settled, '396').line, null);
    assert.equal(byKey(settled, '400').line, null);

    // --taken produces a `not built` line, so it settles no dependents
    const takenOut = printed(await r.epic(['settle', '278', '397', '--taken', 'octocat']));
    assert.deepEqual(takenOut.print, ['#397 story-397: not built, taken by octocat']);
    assert.equal(byKey(takenOut, '398').line, null);
  });

  test('a built or stacked story removes only a worktree strictly inside .workspace/lets-go/worktrees/ and keeps its branch', async (t) => {
    const s279 = story(279, 'wt-relative — rel');
    const s280 = story(280, 'wt-absolute — abs');
    const s281 = story(281, 'wt-dirty — dirty');
    const s282 = story(282, 'wt-outside — outside');
    const s283 = story(283, 'wt-sibling — sibling');
    const s284 = story(284, 'wt-symlink — symlink');
    const s285 = story(285, 'wt-stacked — stacked');
    const s286 = story(286, 'wt-root-dir — root itself');
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s279, s280, s281, s282, s283, s284, s285, s286]), s279, s280, s281, s282, s283, s284, s285, s286],
    });
    printed(await r.epic(['start', '278']));

    const wtRoot = join(r.root, '.workspace', 'lets-go', 'worktrees');
    const siblingRoot = join(r.root, '.workspace', 'lets-go', 'worktrees-old');
    const outsideDir = join(dirname(r.root), 'story-checkout');
    mkdirSync(wtRoot, { recursive: true });
    mkdirSync(siblingRoot, { recursive: true });

    const wtRel = join(wtRoot, 'wt-relative');
    const wtAbs = join(wtRoot, 'wt-absolute');
    const wtDirty = join(wtRoot, 'wt-dirty');
    const wtSibling = join(siblingRoot, 'wt-sibling');
    const wtStacked = join(wtRoot, 'wt-stacked');
    r.g('worktree', 'add', '--quiet', '-b', 'wt-relative', wtRel, 'main');
    r.g('worktree', 'add', '--quiet', '-b', 'wt-absolute', wtAbs, 'main');
    r.g('worktree', 'add', '--quiet', '-b', 'wt-dirty', wtDirty, 'main');
    writeFileSync(join(wtDirty, 'untracked.txt'), 'keep me\n');
    r.g('worktree', 'add', '--quiet', '-b', 'wt-outside', outsideDir, 'main');
    r.g('worktree', 'add', '--quiet', '-b', 'wt-sibling', wtSibling, 'main');
    r.g('worktree', 'add', '--quiet', '-b', 'wt-stacked', wtStacked, 'main');
    const wtLink = join(wtRoot, 'link');
    symlinkSync(outsideDir, wtLink);

    r.updateWorld((w) => {
      w.prs.push(
        { number: 501, state: 'OPEN', isDraft: false, headRefName: 'wt-relative', baseRefName: 'main' },
        { number: 502, state: 'OPEN', isDraft: false, headRefName: 'wt-absolute', baseRefName: 'main' },
        { number: 503, state: 'OPEN', isDraft: false, headRefName: 'wt-dirty', baseRefName: 'main' },
        { number: 504, state: 'OPEN', isDraft: false, headRefName: 'wt-outside', baseRefName: 'main' },
        { number: 505, state: 'OPEN', isDraft: false, headRefName: 'wt-sibling', baseRefName: 'main' },
        { number: 506, state: 'OPEN', isDraft: false, headRefName: 'wt-symlink', baseRefName: 'main' },
        { number: 507, state: 'OPEN', isDraft: false, headRefName: 'wt-stacked', baseRefName: 'wt-relative' },
        { number: 508, state: 'OPEN', isDraft: false, headRefName: 'wt-root-dir', baseRefName: 'main' },
      );
    });

    // 1. Relative path inside .workspace/lets-go/worktrees/ -> removed, branch kept
    const relOut = printed(await r.epic(['settle', '278', '279', '--done', '--worktree', '.workspace/lets-go/worktrees/wt-relative']));
    assert.deepEqual(relOut.print, [`#279 wt-relative: ${PR_URL(501)}`]);
    assert.equal(existsSync(wtRel), false);
    assert.equal(r.g('branch', '--list', '--format=%(refname:short)', 'wt-relative'), 'wt-relative');

    // 2. Absolute path -> removed
    const absOut = printed(await r.epic(['settle', '278', '280', '--done', '--worktree', wtAbs]));
    assert.deepEqual(absOut.print, [`#280 wt-absolute: ${PR_URL(502)}`]);
    assert.equal(existsSync(wtAbs), false);
    assert.equal(r.g('branch', '--list', '--format=%(refname:short)', 'wt-absolute'), 'wt-absolute');

    // 3. Untracked file -> removal fails without --force, worktree kept, error on line
    const dirtyOut = printed(await r.epic(['settle', '278', '281', '--done', '--worktree', '.workspace/lets-go/worktrees/wt-dirty']));
    assert.equal(existsSync(wtDirty), true);
    assert.match(dirtyOut.print[0], new RegExp(`^#281 wt-dirty: ${PR_URL(503).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}; its worktree at \\.workspace/lets-go/worktrees/wt-dirty could not be removed: .+`));

    // 4. Outside worktree -> kept, no ending
    const outsideOut = printed(await r.epic(['settle', '278', '282', '--done', '--worktree', '../story-checkout']));
    assert.deepEqual(outsideOut.print, [`#282 wt-outside: ${PR_URL(504)}`]);
    assert.equal(existsSync(outsideDir), true);

    // 5. Sibling folder -> kept, no ending
    const siblingOut = printed(await r.epic(['settle', '278', '283', '--done', '--worktree', '.workspace/lets-go/worktrees-old/wt-sibling']));
    assert.deepEqual(siblingOut.print, [`#283 wt-sibling: ${PR_URL(505)}`]);
    assert.equal(existsSync(wtSibling), true);

    // 6. Symlink escaping worktrees folder -> kept, no ending
    const linkOut = printed(await r.epic(['settle', '278', '284', '--done', '--worktree', '.workspace/lets-go/worktrees/link']));
    assert.deepEqual(linkOut.print, [`#284 wt-symlink: ${PR_URL(506)}`]);
    assert.equal(existsSync(outsideDir), true);

    // 7. Stacked story removes its worktree too
    const stackedOut = printed(await r.epic(['settle', '278', '285', '--done', '--worktree', '.workspace/lets-go/worktrees/wt-stacked']));
    assert.deepEqual(stackedOut.print, [`#285 wt-stacked: ${PR_URL(507)}, stacked on #279`]);
    assert.equal(existsSync(wtStacked), false);

    // 8. The worktrees folder itself is not removed
    const rootDirOut = printed(await r.epic(['settle', '278', '286', '--done', '--worktree', '.workspace/lets-go/worktrees']));
    assert.deepEqual(rootDirOut.print, [`#286 wt-root-dir: ${PR_URL(508)}`]);
    assert.equal(existsSync(wtRoot), true);
  });
});

describe('stack', () => {
  const s279 = story(279, 'epic-run-skeleton — skeleton');
  const s280 = story(280, 'epic-run-stacks — stacks', { blockedBy: blockedBy(s279) });
  const PR290: MockPr = { number: 290, state: 'OPEN', isDraft: false, headRefName: 'epic-run-skeleton', baseRefName: 'main' };
  const PR291: MockPr = { number: 291, state: 'OPEN', isDraft: false, headRefName: 'epic-run-stacks', baseRefName: 'main' };
  const PR292: MockPr = { number: 292, state: 'OPEN', isDraft: true, headRefName: 'epic-run-failures', baseRefName: 'epic-run-stacks' };
  const MOVED_292 = 'Moved the base of pull request #292 from epic-run-stacks to main: pull request #291 merged epic-run-stacks into main.';

  /** A repository whose epic #278 holds `stories`, with each of `branches` on origin, after `start` and `picked` of `pick`. */
  async function pickedRun(
    t: TestContext,
    { stories, pick, prs = [], branches = [] }: { stories: MockIssue[]; pick: string; prs?: MockPr[]; branches?: string[] },
  ): Promise<EpicRepo> {
    const r = setupRepo(t, { issues: [epicIssue(278, stories), ...stories], prs });
    for (const branch of branches) r.pushToOrigin(branch, { [`${branch}.txt`]: `${branch}\n` });
    printed(await r.epic(['start', '278']));
    printed(await r.epic(['picked', '278', pick]));
    return r;
  }

  /** Puts `branch` on origin with one commit on top of `below`, or at the same commit when `commit` is false. */
  function branchOn(r: EpicRepo, branch: string, below: string, commit = true): void {
    runRealGit(r.origin, 'branch', branch, below);
    if (commit) r.pushToOrigin(branch, { [`${branch}.txt`]: `${branch}\n` });
  }

  /** #281, a resumed story with a branch and its draft pull request #292 on epic-run-stacks. */
  const resumed281 = (t: TestContext, { stories = [], blockers = [], prs }: { stories?: MockIssue[]; blockers?: MockIssue['blockedBy']; prs: MockPr[] }) => {
    const s281 = story(281, 'epic-run-failures — failures', { assignees: ['octocat'], status: 'In Progress', blockedBy: blockers });
    const [before, after] = [stories.filter((s) => s.number < 281), stories.filter((s) => s.number > 281)];
    return pickedRun(t, { stories: [...before, s281, ...after], pick: '281', prs, branches: ['epic-run-failures'] });
  };

  describe('a story with no open pull request', () => {
    test('one met blocker: fetches its branch, prints the Stacks on line, and leaves the story started', async (t) => {
      const r = await pickedRun(t, { stories: [s279, s280], pick: '280', prs: [PR290], branches: ['epic-run-skeleton'] });
      const out = stackLine(await r.epic(['stack', '278', '280']));
      assert.deepEqual(out.stack, stackedOn('279', 'epic-run-skeleton', 290));
      assert.deepEqual(out.print, ['Stacks on #279: epic-run-skeleton, pull request #290.']);
      assert.deepEqual(gitCalls(r, 'fetch'), [['fetch', 'origin', 'epic-run-skeleton']]);
      assert.equal(byKey(out, '280').state, 'started');
      assert.equal(byKey(out, '280').line, null);
      assert.deepEqual(prEdits(r), []);
      noOtherMutation(r);
    });

    test('a story with no blocker and no branch is not stacked, and fetches nothing', async (t) => {
      const r = await pickedRun(t, { stories: [s279], pick: '279' });
      const out = stackLine(await r.epic(['stack', '278', '279']));
      assert.deepEqual(out.stack, NOT_STACKED);
      assert.deepEqual(out.print, []);
      assert.deepEqual(gitCalls(r, 'fetch'), []);
      assert.equal(byKey(out, '279').line, null);
    });

    test('the blockers come from an item read in this call, so a blocker closed since the start stacks nothing', async (t) => {
      const r = await pickedRun(t, { stories: [s279, s280], pick: '280' });
      r.updateWorld((w) => {
        w.issues['280'].blockedBy = [{ number: 279, title: s279.title, state: 'CLOSED' }];
      });
      const out = stackLine(await r.epic(['stack', '278', '280']));
      assert.deepEqual(out.stack, NOT_STACKED);
      assert.deepEqual(out.print, []);
    });

    test('a resumed story with a branch and no pull request stacks on its met blocker', async (t) => {
      const s281 = story(281, 'epic-run-failures — failures');
      const s282 = story(282, 'epic-run-resume — resume', { assignees: ['octocat'], status: 'In Progress', blockedBy: blockedBy(s281) });
      const r = await pickedRun(t, {
        stories: [s281, s282],
        pick: '282',
        prs: [{ ...PR292, isDraft: false, baseRefName: 'main' }],
        branches: ['epic-run-failures', 'epic-run-resume'],
      });
      const out = stackLine(await r.epic(['stack', '278', '282']));
      assert.deepEqual(out.stack, stackedOn('281', 'epic-run-failures', 292));
      assert.deepEqual(out.print, ['Stacks on #281: epic-run-failures, pull request #292.']);
    });

    test('a pull request from a fork with the story\'s branch name is dropped, so the stack rule decides', async (t) => {
      const r = await pickedRun(t, {
        stories: [s279, s280],
        pick: '280',
        prs: [PR290, { ...PR291, isCrossRepository: true }],
        branches: ['epic-run-skeleton', 'epic-run-stacks'],
      });
      const out = stackLine(await r.epic(['stack', '278', '280']));
      assert.deepEqual(out.stack, stackedOn('279', 'epic-run-skeleton', 290));
      assert.equal(byKey(out, '280')['pull-request'], null);
    });
  });

  describe('the base among several blockers', () => {
    const s281 = story(281, 'epic-run-failures — failures', { blockedBy: blockedBy(s279, s280) });

    test('two blockers on one stack: the base is the one whose branch contains the other', async (t) => {
      const r = await pickedRun(t, {
        stories: [s279, s280, s281],
        pick: '281',
        prs: [PR290, { ...PR291, baseRefName: 'epic-run-skeleton' }],
        branches: ['epic-run-skeleton'],
      });
      branchOn(r, 'epic-run-stacks', 'epic-run-skeleton');
      const out = stackLine(await r.epic(['stack', '278', '281']));
      assert.deepEqual(out.stack, stackedOn('280', 'epic-run-stacks', 291));
      assert.deepEqual(out.print, ['Stacks on #280: epic-run-stacks, pull request #291.']);
      assert.deepEqual(gitCalls(r, 'fetch').sort(), [['fetch', 'origin', 'epic-run-skeleton'], ['fetch', 'origin', 'epic-run-stacks']]);
    });

    test('two blockers on the same commit: the base is the first in the epic order, whatever the item\'s order', async (t) => {
      const s284 = story(284, 'blocker-a — a');
      const s285 = story(285, 'blocker-b — b');
      const s287 = story(287, 'same-commit — both', { blockedBy: blockedBy(s285, s284) });
      const r = await pickedRun(t, {
        stories: [s284, s285, s287],
        pick: '287',
        prs: [{ number: 294, state: 'OPEN', headRefName: 'blocker-a' }, { number: 295, state: 'OPEN', headRefName: 'blocker-b' }],
        branches: ['blocker-a'],
      });
      branchOn(r, 'blocker-b', 'blocker-a', false);
      const out = stackLine(await r.epic(['stack', '278', '287']));
      assert.deepEqual(out.stack, stackedOn('284', 'blocker-a', 294));
      assert.deepEqual(out.print, ['Stacks on #284: blocker-a, pull request #294.']);
    });

    test('two blockers on different branches settle the story and none of its dependents', async (t) => {
      const s284 = story(284, 'blocker-a — a');
      const s285 = story(285, 'blocker-b — b');
      const s286 = story(286, 'diff-branches — diff', { blockedBy: blockedBy(s284, s285) });
      const s288 = story(288, 'after-diff — after', { blockedBy: blockedBy(s286) });
      const r = await pickedRun(t, {
        stories: [s284, s285, s286, s288],
        pick: '286',
        prs: [{ number: 294, state: 'OPEN', headRefName: 'blocker-a' }, { number: 295, state: 'OPEN', headRefName: 'blocker-b' }],
        branches: ['blocker-a', 'blocker-b'],
      });
      const out = stackLine(await r.epic(['stack', '278', '286']));
      assert.deepEqual(out.stack, SETTLED);
      assert.deepEqual(out.print, ['#286 diff-branches: not built, blocked by #284 and #285, on different branches']);
      assert.equal(byKey(out, '286').state, 'blocked');
      assert.equal(byKey(out, '286').reason, 'blocked by #284 and #285, on different branches');
      assert.equal(byKey(out, '288').line, null);
    });

    test('three blockers: a base must contain both others, and every blocker is named when none does', async (t) => {
      const s284 = story(284, 'blocker-a — a');
      const s285 = story(285, 'blocker-b — b');
      const s286 = story(286, 'blocker-c — c');
      const s287 = story(287, 'three-blockers — three', { blockedBy: blockedBy(s284, s285, s286) });
      const setup = {
        stories: [s284, s285, s286, s287],
        pick: '287',
        prs: [294, 295, 296].map((number, i): MockPr => ({ number, state: 'OPEN', headRefName: ['blocker-a', 'blocker-b', 'blocker-c'][i] })),
        branches: ['blocker-a'],
      };
      const chain = await pickedRun(t, setup);
      branchOn(chain, 'blocker-c', 'blocker-a');
      branchOn(chain, 'blocker-b', 'blocker-c');
      assert.deepEqual(stackLine(await chain.epic(['stack', '278', '287'])).stack, stackedOn('285', 'blocker-b', 295));

      // blocker-b contains blocker-a, and nothing contains blocker-c.
      const fork = await pickedRun(t, setup);
      branchOn(fork, 'blocker-b', 'blocker-a');
      branchOn(fork, 'blocker-c', 'main');
      const out = stackLine(await fork.epic(['stack', '278', '287']));
      assert.deepEqual(out.stack, SETTLED);
      assert.deepEqual(out.print, ['#287 three-blockers: not built, blocked by #284, #285 and #286, on different branches']);
    });
  });

  describe('a blocker that is not met', () => {
    test('a blocker whose pull request became a draft after the pick settles the story, and fetches nothing', async (t) => {
      const r = await pickedRun(t, { stories: [s279, s280], pick: '280', prs: [PR290], branches: ['epic-run-skeleton'] });
      r.updateWorld((w) => {
        w.prs[0].isDraft = true;
      });
      const out = stackLine(await r.epic(['stack', '278', '280']));
      assert.deepEqual(out.stack, SETTLED);
      assert.deepEqual(out.print, ['#280 epic-run-stacks: not built, blocked by #279']);
      assert.deepEqual(gitCalls(r, 'fetch'), []);
      assert.equal(byKey(out, '280').state, 'blocked');
      assert.equal(byKey(out, '280').reason, 'blocked by #279');
    });

    test('the line names each blocker that is not met, such as one with only a fork\'s pull request or one outside the epic, and no met one', async (t) => {
      const s281 = story(281, 'epic-run-failures — failures', { blockedBy: [...blockedBy(s279, s280), { number: 263 }] });
      const r = await pickedRun(t, {
        stories: [s279, s280, s281],
        pick: '281',
        prs: [PR290, { ...PR291, isCrossRepository: true }, { number: 264, state: 'OPEN', headRefName: 'story-263' }],
        branches: ['epic-run-skeleton'],
      });
      const out = stackLine(await r.epic(['stack', '278', '281']));
      assert.deepEqual(out.stack, SETTLED);
      assert.deepEqual(out.print, ['#281 epic-run-failures: not built, blocked by #280 and #263']);
      assert.deepEqual(gitCalls(r, 'fetch'), []);
    });
  });

  describe('a resumed story with a pull request', () => {
    test('a draft on a met story\'s branch stays stacked on it, with an empty print, no fetch and no edit', async (t) => {
      const r = await resumed281(t, { stories: [s279, s280], blockers: blockedBy(s280), prs: [PR291, PR292] });
      const out = stackLine(await r.epic(['stack', '278', '281']));
      assert.deepEqual(out.stack, stackedOn('280', 'epic-run-stacks', 291));
      assert.deepEqual(out.print, []);
      assert.deepEqual(gitCalls(r, 'fetch'), []);
      assert.deepEqual(prEdits(r), []);
      assert.deepEqual(byKey(out, '281')['pull-request'], { number: 292, url: PR_URL(292), state: 'OPEN', isDraft: true, base: 'epic-run-stacks' });
    });

    test('a base whose pull request merged moves to the default branch, and the story is not stacked', async (t) => {
      const r = await resumed281(t, { prs: [{ ...PR291, state: 'MERGED' }, PR292] });
      const out = stackLine(await r.epic(['stack', '278', '281']));
      assert.deepEqual(prEdits(r), [['pr', 'edit', '292', '--base', 'main']]);
      assert.deepEqual(out.stack, NOT_STACKED);
      assert.deepEqual(out.print, [MOVED_292]);
      assert.equal(byKey(out, '281')['pull-request']?.base, 'main');
      assert.equal(byKey(out, '281').state, 'started');
      assert.equal(byKey(out, '281').line, null);
      for (const sub of ['rebase', 'push', 'fetch']) assert.deepEqual(gitCalls(r, sub), [], sub);
      noOtherMutation(r);
    });

    test('a blocker that merged during the epic run moves the base, though it is still one of the stories', async (t) => {
      const r = await resumed281(t, { stories: [s280], blockers: blockedBy(s280), prs: [PR291, PR292] });
      r.updateWorld((w) => {
        w.prs.find((pr) => pr.number === 291)!.state = 'MERGED';
      });
      const out = stackLine(await r.epic(['stack', '278', '281']));
      assert.deepEqual(prEdits(r), [['pr', 'edit', '292', '--base', 'main']]);
      assert.deepEqual(out.stack, NOT_STACKED);
      assert.deepEqual(out.print, [MOVED_292]);
    });

    test('a base that cannot move prints the failed move, the stopped line and each dependent\'s line', async (t) => {
      const s281 = story(281, 'epic-run-failures — failures');
      const s282 = story(282, 'epic-run-resume — resume', { blockedBy: blockedBy(s281) });
      const r = await resumed281(t, { stories: [s282], prs: [{ ...PR291, state: 'MERGED' }, PR292] });
      failGh(r, { sub: 'edit', stderr: 'GraphQL: Resource not accessible\n' });
      const out = stackLine(await r.epic(['stack', '278', '281']));
      assert.deepEqual(out.stack, SETTLED);
      assert.deepEqual(out.print, [
        'The base of pull request #292 could not be moved from epic-run-stacks to main.',
        '#281 epic-run-failures: stopped: GraphQL: Resource not accessible',
        '#282 epic-run-resume: not built, it depends on #281, which did not finish',
      ]);
      assert.equal(byKey(out, '281')['pull-request']?.base, 'epic-run-stacks');
    });

    test('a pull request on the default branch is not stacked, even with an open blocker that is not met', async (t) => {
      for (const blockers of [[], [{ number: 263 }]]) {
        const r = await resumed281(t, { blockers, prs: [{ ...PR292, baseRefName: 'main' }] });
        const out = stackLine(await r.epic(['stack', '278', '281']));
        assert.deepEqual(out.stack, NOT_STACKED);
        assert.deepEqual(out.print, []);
        assert.deepEqual(prEdits(r), []);
        assert.equal(byKey(out, '281').line, null);
      }
    });

    test('any other base stays as it is: a branch of no story, an unmet story\'s, one merged elsewhere, one merged from a fork', async (t) => {
      const cases: [string, MockPr[]][] = [
        ['a branch of no story', [{ ...PR292, baseRefName: 'release-v2' }]],
        ['a story whose pull request is a draft', [{ ...PR291, isDraft: true }, PR292]],
        ['a story whose pull request merged into another branch', [{ ...PR291, state: 'MERGED', baseRefName: 'epic-run-skeleton' }, PR292]],
        ['a pull request that merged from a fork', [{ ...PR291, state: 'MERGED', isCrossRepository: true }, PR292]],
      ];
      for (const [label, prs] of cases) {
        const r = await resumed281(t, { stories: [s280], blockers: blockedBy(s280), prs });
        const out = stackLine(await r.epic(['stack', '278', '281']));
        assert.deepEqual(out.stack, NOT_STACKED, label);
        assert.deepEqual(out.print, [], label);
        assert.deepEqual(prEdits(r), [], label);
        assert.equal(byKey(out, '281')['pull-request']?.base, prs.at(-1)!.baseRefName, label);
      }
    });

    test('a pull request that merged or was closed after the start is not stacked, and settles nothing', async (t) => {
      for (const state of ['MERGED', 'CLOSED'] as const) {
        const r = await resumed281(t, { blockers: [{ number: 263 }], prs: [PR292] });
        r.updateWorld((w) => {
          w.prs[0].state = state;
        });
        const out = stackLine(await r.epic(['stack', '278', '281']));
        assert.deepEqual(out.stack, NOT_STACKED, state);
        assert.deepEqual(out.print, [], state);
        assert.equal(byKey(out, '281').line, null, state);
        assert.equal(byKey(out, '281')['pull-request']?.state, state);
      }
    });
  });

  describe('a read or a command that fails settles the story', () => {
    test('a branch that cannot be fetched stops the story and settles its dependents', async (t) => {
      const s281 = story(281, 'epic-run-failures — failures', { blockedBy: blockedBy(s280) });
      const r = await pickedRun(t, { stories: [s279, s280, s281], pick: '280', prs: [PR290], branches: ['epic-run-skeleton'] });
      r.gitWrap.rule({ sub: 'fetch', includes: ['epic-run-skeleton'], stderr: "fatal: couldn't find remote ref epic-run-skeleton\n" });
      const out = stackLine(await r.epic(['stack', '278', '280']));
      assert.deepEqual(out.stack, SETTLED);
      assert.deepEqual(out.print, [
        "#280 epic-run-stacks: stopped: the branch epic-run-skeleton could not be fetched: fatal: couldn't find remote ref epic-run-skeleton",
        '#281 epic-run-failures: not built, it depends on #280, which did not finish',
      ]);
      assert.equal(byKey(out, '280').state, 'started');
      assert.equal(byKey(out, '281').state, 'blocked');
    });

    test('an error is put on one line, and an empty stderr gives the exit code', async (t) => {
      const lines = await pickedRun(t, { stories: [s279, s280], pick: '280', prs: [PR290], branches: ['epic-run-skeleton'] });
      lines.gitWrap.rule({ sub: 'fetch', stderr: 'fatal: no route\n  hint: check the network\n' });
      assert.deepEqual(stackLine(await lines.epic(['stack', '278', '280'])).print, [
        '#280 epic-run-stacks: stopped: the branch epic-run-skeleton could not be fetched: fatal: no route hint: check the network',
      ]);

      const silent = await pickedRun(t, { stories: [s279, s280], pick: '280', prs: [PR290], branches: ['epic-run-skeleton'] });
      silent.gitWrap.rule({ sub: 'fetch', code: 7 });
      const out = stackLine(await silent.epic(['stack', '278', '280']));
      assert.deepEqual(out.stack, SETTLED);
      assert.equal(out.print.length, 1);
      assert.match(out.print[0], /^#280 epic-run-stacks: stopped: the branch epic-run-skeleton could not be fetched: .*\bexited\b.*\b7\b/);
    });

    test('a merge-base that exits other than 0 or 1 names the two branches', async (t) => {
      const s281 = story(281, 'epic-run-failures — failures', { blockedBy: blockedBy(s279, s280) });
      const r = await pickedRun(t, { stories: [s279, s280, s281], pick: '281', prs: [PR290, PR291], branches: ['epic-run-skeleton', 'epic-run-stacks'] });
      r.gitWrap.rule({ sub: 'merge-base', stderr: 'fatal: Not a valid commit name\n' });
      const out = stackLine(await r.epic(['stack', '278', '281']));
      assert.deepEqual(out.stack, SETTLED);
      assert.equal(out.print.length, 1);
      // The spec does not say which blocker is tried first.
      const pairs = ['epic-run-skeleton and epic-run-stacks', 'epic-run-stacks and epic-run-skeleton'];
      assert.ok(pairs.some((pair) => out.print[0] === `#281 epic-run-failures: stopped: the branches ${pair} could not be compared: fatal: Not a valid commit name`), out.print[0]);
    });

    test('a read of the story\'s branch that fails, here or on origin', async (t) => {
      const origin = await pickedRun(t, { stories: [s279, s280], pick: '280', prs: [PR290], branches: ['epic-run-skeleton'] });
      origin.gitWrap.rule({ sub: 'ls-remote', includes: ['refs/heads/epic-run-stacks'], stderr: "fatal: unable to access 'origin'\n" });
      const here = await pickedRun(t, { stories: [s279, s280], pick: '280', prs: [PR290], branches: ['epic-run-skeleton'] });
      here.gitWrap.rule({ sub: 'branch', includes: ['--list'], stderr: 'fatal: bad refs\n' });
      for (const [r, error] of [[origin, "fatal: unable to access 'origin'"], [here, 'fatal: bad refs']] as const) {
        const out = stackLine(await r.epic(['stack', '278', '280']));
        assert.deepEqual(out.stack, SETTLED);
        assert.deepEqual(out.print, [`#280 epic-run-stacks: stopped: the story's branch could not be read: ${error}`]);
      }
    });

    test('a read of the story\'s pull requests, or of the pull requests merged from its base, that fails', async (t) => {
      const cases: [PrFailure, string][] = [
        [{ sub: 'list', head: 'epic-run-failures', stderr: 'HTTP 502\n' }, "the story's pull request could not be read: HTTP 502"],
        [{ sub: 'list', head: 'epic-run-stacks', state: 'merged', stderr: 'HTTP 502\n' }, 'the merged pull requests of epic-run-stacks could not be read: HTTP 502'],
      ];
      for (const [failure, text] of cases) {
        const r = await resumed281(t, { prs: [{ ...PR291, state: 'MERGED' }, PR292] });
        failGh(r, failure);
        const out = stackLine(await r.epic(['stack', '278', '281']));
        assert.deepEqual(out.stack, SETTLED);
        assert.deepEqual(out.print, [`#281 epic-run-failures: stopped: ${text}`]);
        assert.deepEqual(prEdits(r), []);
      }
    });

    test('a read of the open pull requests that fails', async (t) => {
      const r = await pickedRun(t, { stories: [s279, s280], pick: '280', prs: [PR290], branches: ['epic-run-skeleton'] });
      failGh(r, { sub: 'list', head: null, state: 'open', stderr: 'HTTP 502\n' });
      const out = stackLine(await r.epic(['stack', '278', '280']));
      assert.deepEqual(out.stack, SETTLED);
      assert.deepEqual(out.print, ['#280 epic-run-stacks: stopped: the open pull requests could not be read: HTTP 502']);
      assert.deepEqual(gitCalls(r, 'fetch'), []);
    });
  });

  test('a run with no record, a story not picked, and one settled already exit 2, and a backlog error exits 1, with the record unchanged', async (t) => {
    const r = setupRepo(t, { issues: [epicIssue(278, [s279, s280]), s279, s280], prs: [PR290] });
    r.pushToOrigin('epic-run-skeleton');
    failedWith(await r.epic(['stack', '278', '280']), 2, 'lets go epic start 278');
    printed(await r.epic(['start', '278']));
    const started = r.recordRaw('278');
    failedWith(await r.epic(['stack', '278', '280']), 2);
    failedWith(await r.epic(['stack', '278', '279']), 2);
    assert.equal(r.recordRaw('278'), started);

    printed(await r.epic(['picked', '278', '280']));
    const picked = r.recordRaw('278');
    r.updateWorld((w) => {
      delete w.issues['280'];
    });
    const res = await r.epic(['stack', '278', '280']);
    assert.equal(res.code, 1, res.output);
    assert.equal(typeof JSON.parse(res.stdout).error, 'string', res.output);
    assert.equal(r.recordRaw('278'), picked);
  });
});

describe('lines', () => {
  test('lines prints every settled line in settled order, with no waves or Picked lines, even when gh fails', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton');
    const s391 = story(391, 'story-391 — fails');
    const s392 = story(392, 'story-392 — dep', { blockedBy: [{ number: 391 }] });
    const s394 = story(394, 'story-394 — built');
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s279, s391, s392, s394]), s279, s391, s392, s394],
      prs: [{ number: 290, state: 'OPEN', isDraft: false, headRefName: 'epic-run-skeleton', baseRefName: 'main' }],
    });

    printed(await r.epic(['start', '278']));
    printed(await r.epic(['next', '278']));
    printed(await r.epic(['picked', '278', '391']));
    assert.deepEqual(stackLine(await r.epic(['stack', '278', '391'])).print, []);
    printed(await r.epic(['settle', '278', '391', '--failed', 'build', '--reason', 'tests fail on main']));
    r.updateWorld((w) => {
      w.prs.push({ number: 395, state: 'OPEN', isDraft: false, headRefName: 'story-394', baseRefName: 'main' });
    });
    printed(await r.epic(['settle', '278', '394', '--done']));

    // Fail every gh call; lines must still succeed without calling gh
    r.prependGh([{ args: [], prefix: true, stderr: 'network down\n', code: 1 }]);
    const out = printed(await r.epic(['lines', '278']));
    assert.equal(r.gh.calls().length, 0);
    assert.equal(out.then, null);
    assert.equal(out.candidates, null);
    assert.equal(out.stack, null);
    assert.deepEqual(out.print, [
      `#279 epic-run-skeleton: ${PR_URL(290)}`,
      '#391 story-391: failed at build: tests fail on main',
      '#392 story-392: not built, it depends on #391, which did not finish',
      `#394 story-394: ${PR_URL(395)}`,
    ]);
  });
});

describe('errors and exit codes', () => {
  test('no linked Project exits 1 with no-backlog and writes no record', async (t) => {
    const r = setupRepo(t, { projects: [] });
    const res = await r.epic(['start', '278']);
    assert.equal(res.code, 1, res.output);
    assert.equal(res.stderr, '');
    assert.equal(JSON.parse(res.stdout).error, 'no-backlog');
    assert.equal(r.recordRaw('278'), null);
  });

  test('a secret setting stays redacted on exit 1 backlog errors', async (t) => {
    const secret = 'tok-8b7c6d5e';
    const p = withPlugin(t, {
      name: 'jira',
      settings: { token_env: { type: 'secret', default: 'JIRA_TOKEN' } },
      throws: { readItem: { message: `401 for token ${secret}`, code: 'backend-failed' } },
    });
    const { epic } = setupPluginRepo(t, p);

    const res = await epic(['start', 'ACME-1'], { JIRA_TOKEN: secret });
    assert.equal(res.code, 1, res.output);
    assert.equal(res.stderr, '');
    const out = JSON.parse(res.stdout);
    assert.equal(out.error, 'backend-failed');
    assert.ok(out.message.includes('<JIRA_TOKEN>'), out.message);
    assert.ok(!res.output.includes(secret), res.output);
  });

  test('a gh pr list failure during next exits 4, names gh pr list, and leaves the record unchanged', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton');
    const r = setupRepo(t, { issues: [epicIssue(278, [s279]), s279] });
    printed(await r.epic(['start', '278']));
    const rawBefore = r.recordRaw('278');

    r.prependGh([{ args: ['pr', 'list'], prefix: true, stderr: 'HTTP 502 Bad Gateway\n', code: 1 }]);
    failedWith(await r.epic(['next', '278']), 4, 'gh pr list');
    assert.equal(r.recordRaw('278'), rawBefore);
  });

  test('corrupt record JSON or wrong version exits 4 and leaves the record unchanged', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton');
    const r = setupRepo(t, { issues: [epicIssue(278, [s279]), s279] });
    printed(await r.epic(['start', '278']));

    writeFileSync(r.recordPath('278'), '{not json');
    failedWith(await r.epic(['lines', '278']), 4);
    assert.equal(r.recordRaw('278'), '{not json');

    const badVersion = JSON.stringify({ version: 99, parent: '278' });
    writeFileSync(r.recordPath('278'), badVersion);
    failedWith(await r.epic(['lines', '278']), 4);
    assert.equal(r.recordRaw('278'), badVersion);
  });

  test('a record or a child report that is a folder gives exit 4 or a stopped line, not a crash', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton');
    const s280 = story(280, 'epic-run-stacks — stacks');
    const r = setupRepo(t, { issues: [epicIssue(278, [s279, s280]), s279, s280] });
    printed(await r.epic(['start', '278']));

    mkdirSync(join(r.root, '.workspace', 'lets-go', 'epic-run-stacks-story-report.json'));
    assert.deepEqual(printed(await r.epic(['settle', '278', '280', '--child', '0'])).print, [
      '#280 epic-run-stacks: stopped: the story run\'s report cannot be read: .workspace/lets-go/epic-run-stacks-story-report.json',
    ]);

    mkdirSync(join(r.root, '.workspace', 'lets-go', 'epic-279.json'));
    failedWith(await r.epic(['lines', '279']), 4, 'epic-279.json');
  });

  test('git ls-remote failure, outside a Git repo, or unstartable gh exits 4', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton');
    const r = setupRepo(t, { issues: [epicIssue(278, [s279]), s279] });
    r.gitWrap.fail('ls-remote', 'fatal: unable to access origin\n', 128);
    failedWith(await r.epic(['start', '278']), 4);

    failedWith(await runLets(['go', 'epic', 'lines', '278'], { cwd: tempDir(t) }), 4);

    const r2 = setupRepo(t, { issues: [epicIssue(278, [s279]), s279] });
    unstartable(r2.bin, 'gh');
    failedWith(await r2.epic(['start', '278'], { env: { PATH: r2.bin } }), 4, 'gh');
  });

  test('usage errors exit 2 with stdout empty, stderr starting lets go:, and record unchanged', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton');
    const cross = { number: 5, title: 'cross — foreign', repo: 'other-org/tools' };
    const r = setupRepo(t, { issues: [epicIssue(278, [s279, cross]), s279] });
    printed(await r.epic(['start', '278']));
    const rawBefore = r.recordRaw('278');

    const cases: [string[], string][] = [
      [[], 'missing call'],
      [['bogus', '278'], 'unknown call'],
      [['start'], 'start missing parent'],
      [['start', '278', '279'], 'start extra arg'],
      [['next'], 'next missing parent'],
      [['next', '278', '279'], 'next extra arg'],
      [['lines', '278', '279'], 'lines extra arg'],
      [['picked', '278'], 'picked missing story'],
      [['picked', '278', '279', '280'], 'picked extra arg'],
      [['picked', '278', '999'], 'picked unknown story'],
      [['picked', '278', '5'], 'picked another-repository story'],
      [['stack', '278'], 'stack missing story'],
      [['stack', '278', '279', '280'], 'stack extra arg'],
      [['stack', '278', '999'], 'stack unknown story'],
      [['stack', '278', '5'], 'stack another-repository story'],
      [['stack', '278', '279'], 'stack story not picked'],
      [['skipped', '278', '279'], 'skipped missing --why'],
      [['skipped', '278', '279', '--why', 'other'], 'skipped invalid --why'],
      [['skipped', '278', '279', '--why', 'packet', '--why', 'glossary'], 'skipped doubled --why'],
      [['settle', '278', '279'], 'settle missing option'],
      [['settle', '278', '279', '--done', '--stopped', 'x'], 'settle two options'],
      [['settle', '278', '279', '--done', '--done'], 'settle doubled --done'],
      [['settle', '278', '279', '--failed', 'build'], 'settle --failed without --reason'],
      [['settle', '278', '279', '--reason', 'boom'], 'settle --reason without --failed'],
      [['settle', '278', '279', '--taken', 'octocat', '--worktree', '.workspace/lets-go/worktrees/x'], '--worktree with --taken'],
      [['settle', '278', '279', '--blocked', '--worktree', '.workspace/lets-go/worktrees/x'], '--worktree with --blocked'],
      [['settle', '278', '279', '--on-different-branches', '--worktree', '.workspace/lets-go/worktrees/x'], '--worktree with --on-different-branches'],
      [['settle', '278', '279', '--done', '--worktree', '.workspace/lets-go/worktrees/a', '--worktree', '.workspace/lets-go/worktrees/b'], 'doubled --worktree'],
      [['settle', '278', '279', '--child', '1'], 'settle invalid --child exit'],
      [['settle', '278', '279', '--child', 'abc'], 'settle non-numeric --child'],
      [['settle', '278', '999', '--done'], 'settle unknown story'],
      [['settle', '278', '5', '--done'], 'settle another-repository story'],
    ];

    for (const [args, label] of cases) {
      const res = await r.epic(args);
      assert.equal(res.code, 2, `${label}: ${res.output}`);
      assert.equal(res.stdout, '', `${label}: ${res.output}`);
      assert.match(res.stderr, /^lets go: [^\n]+\n$/, `${label}: ${res.stderr}`);
    }
    assert.equal(r.recordRaw('278'), rawBefore);

    // Record whose parent field names another epic exits 2
    const record = JSON.parse(rawBefore!);
    record.parent = '999';
    writeFileSync(r.recordPath('278'), JSON.stringify(record));
    failedWith(await r.epic(['lines', '278']), 2);
  });
});

describe('settle and the assignment record', () => {
  const WALKED = 'epic-run-skeleton-story';
  const REPORTED = 'epic-run-stacks-story';
  const WORKTREE = '.workspace/lets-go/worktrees/epic-run-skeleton';
  const settleWalked = ['settle', '278', '279', '--done', '--worktree', WORKTREE];

  /** An epic run on 278 that has started, whose two stories each have a ready pull request. */
  async function epicRun(t: TestContext): Promise<EpicRepo> {
    const stories = [story(279, 'epic-run-skeleton — first story'), story(280, 'epic-run-stacks — second story')];
    const r = setupRepo(t, { issues: [epicIssue(278, stories), ...stories] });
    printed(await r.epic(['start', '278']));
    r.updateWorld((w) => {
      w.prs.push(
        { number: 310, state: 'OPEN', isDraft: false, headRefName: 'epic-run-skeleton' },
        { number: 311, state: 'OPEN', isDraft: false, headRefName: 'epic-run-stacks' },
      );
    });
    return r;
  }
  const read = (r: EpicRepo) => readRun((args) => runLets(args, { cwd: r.root, standIns: r.bin }), '278');

  test('settle ends the hand-off of the story the epic run walked, with no outcome and no exit code, and gives the same line as with no record', async (t) => {
    const r = await epicRun(t);
    writeRun(r.root, '278', [
      started(WALKED, 101, { role: 'story' }), handedBack(WALKED, 101), started(REPORTED, 102, { role: 'story' }), handedBack(REPORTED, 102),
    ]);
    const settled = await r.epic(settleWalked);
    const line = await read(r);
    assert.deepEqual(states(line), [[WALKED, 'ended'], [REPORTED, 'handed-back']]);
    const { outcome, exit } = only(line, WALKED);
    assert.deepEqual({ outcome, exit }, { outcome: null, exit: null });

    const bare = await epicRun(t);
    const alone = await bare.epic(settleWalked);
    assert.deepEqual(printed(settled), printed(alone));
    assert.equal(recordText(bare.root, '278'), null);
  });

  test('settle changes nothing in the record for a story whose child reported, or in a closed record', async (t) => {
    const r = await epicRun(t);
    writeRun(r.root, '278', [started(REPORTED, 102, { role: 'story' }), ended(REPORTED, 102)]);
    writeFileSync(join(r.root, '.workspace', 'lets-go', `${REPORTED}-report.json`), '{"outcome":"done","evidence":[]}\n');
    const text = recordText(r.root, '278');
    assert.deepEqual(printed(await r.epic(['settle', '278', '280', '--child', '0'])).print, [`#280 epic-run-stacks: ${PR_URL(311)}`]);
    assert.equal(recordText(r.root, '278'), text);
    assert.deepEqual(states(await read(r)), [[REPORTED, 'ended']]);

    writeRun(r.root, '278', [started(WALKED, 101, { role: 'story' }), handedBack(WALKED, 101), CLOSED]);
    const closed = recordText(r.root, '278');
    printed(await r.epic(settleWalked));
    assert.equal(recordText(r.root, '278'), closed);
    assert.equal((await read(r)).state, 'closed');
  });
});
