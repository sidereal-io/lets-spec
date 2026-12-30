// lets go epic, run as a program in a temporary Git repository with a real
// bare origin remote, a stand-in gh on PATH answered from a shared EpicWorld,
// and a transparent git wrapper that logs calls and injects failures.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ENTRY_KEYS, EPIC_KEYS, type EpicLine, run as epicRun } from '../../lets/src/go/epic.ts';
import { realIo } from '../../lets/src/io.ts';
import { PROJECT, REPO } from '../backlog/github.ts';
import { item as pluginItem, type PluginRepo, withPlugin } from '../backlog/plugin.ts';
import { type EnvChanges, type LetsResult, runLets, sharedState, type StandIn, type StandInRow, standIn, tempDir, unstartable } from '../support/lets.ts';
import type { EpicWorld, MockIssue, MockPr } from './epic-gh.ts';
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

describe('output shape and read-only invariant', () => {
  test('the keys of the line are printed in order, with stories in the epic order', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — first story');
    const s280 = story(280, 'epic-run-stacks — second story');
    const r = setupRepo(t, { issues: [epicIssue(278, [s279, s280]), s279, s280] });

    const out = printed(await r.epic(['start', '278']));
    assert.equal(out.parent, '278');
    assert.deepEqual(out.stories.map((s) => s.key), ['279', '280']);
    assert.equal(out.wave, 1);
    assert.equal(out.candidates, null);
    assert.deepEqual(out['base-moves'], []);
    assert.deepEqual(out.print, []);
    assert.equal(out.then, 'next');
  });

  test('start and next make no GitHub mutation and write no file except the record', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — first story');
    const s280 = story(280, 'epic-run-stacks — second story');
    const r = setupRepo(t, { issues: [epicIssue(278, [s279, s280]), s279, s280] });

    printed(await r.epic(['start', '278']));
    printed(await r.epic(['next', '278']));

    assert.ok(existsSync(r.recordPath('278')), 'record written');
    assert.equal(r.g('status', '--porcelain', '--', ':!.workspace'), '');
    for (const call of r.gh.calls()) {
      assert.notEqual(call.slice(0, 2).join(' '), 'issue edit', JSON.stringify(call));
      assert.notEqual(call.slice(0, 2).join(' '), 'pr edit', JSON.stringify(call));
      assert.notEqual(call.slice(0, 2).join(' '), 'project item-edit', JSON.stringify(call));
      if (call[0] === 'api') {
        assert.ok(!call.includes('POST') && !call.includes('PATCH') && !call.includes('DELETE'), JSON.stringify(call));
        const query = call.find((arg) => arg.startsWith('query=')) ?? '';
        assert.doesNotMatch(query, /\bmutation\b/, JSON.stringify(call));
      }
    }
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

  test('a ready story whose base merged into default branch goes into base-moves and no wave', async (t) => {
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
    assert.deepEqual(startOut.print, [`#279 epic-run-skeleton: merged, ${PR_URL(290)}`]);
    assert.deepEqual(startOut['base-moves'], [{ key: '280', 'pull-request': 291, base: 'main' }]);
    assert.equal(startOut.then, 'move-bases');
    assert.equal(byKey(startOut, '280').state, 'built');
    assert.equal(byKey(startOut, '280').line, null);

    // next before settle exits 2 and keeps the record unchanged
    const rawBefore = r.recordRaw('278');
    failedWith(await r.epic(['next', '278']), 2);
    assert.equal(r.recordRaw('278'), rawBefore);

    // After gh pr edit moved the base to main, settle --done gives built line and next omits #280 from waves
    r.updateWorld((w) => {
      w.prs.find((p) => p.number === 291)!.baseRefName = 'main';
    });
    const settled = printed(await r.epic(['settle', '278', '280', '--done']));
    assert.deepEqual(settled.print, [`#280 epic-run-stacks: ${PR_URL(291)}`]);
    assert.deepEqual(settled['base-moves'], []);

    const nextOut = printed(await r.epic(['next', '278']));
    assert.ok(nextOut.print.includes('Wave 1: #283'), JSON.stringify(nextOut.print));
    assert.ok(!nextOut.print.some((l) => l.includes('#280')), JSON.stringify(nextOut.print));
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

  test('when only base-moves stories were left, next after settle gives then end, wave null, and empty print', async (t) => {
    const s279 = story(279, 'epic-run-skeleton — skeleton');
    const s280 = story(280, 'epic-run-stacks — stacks');
    const r = setupRepo(t, {
      issues: [epicIssue(278, [s279, s280]), s279, s280],
      prs: [
        { number: 290, state: 'MERGED', headRefName: 'epic-run-skeleton', baseRefName: 'main' },
        { number: 291, state: 'OPEN', isDraft: false, headRefName: 'epic-run-stacks', baseRefName: 'epic-run-skeleton' },
      ],
    });

    printed(await r.epic(['start', '278']));
    r.updateWorld((w) => {
      w.prs.find((p) => p.number === 291)!.baseRefName = 'main';
    });
    printed(await r.epic(['settle', '278', '280', '--done']));

    const nextOut = printed(await r.epic(['next', '278']));
    assert.equal(nextOut.then, 'end');
    assert.equal(nextOut.wave, null);
    assert.deepEqual(nextOut.print, []);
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

  test('a base move that stops settles no dependent, and its dependent can still be picked', async (t) => {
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
    assert.deepEqual(printed(await r.epic(['start', '278']))['base-moves'], [{ key: '280', 'pull-request': 291, base: 'main' }]);

    const settled = printed(await r.epic(['settle', '278', '280', '--stopped', 'GraphQL: Resource not accessible']));
    assert.deepEqual(settled.print, ['#280 epic-run-stacks: stopped: GraphQL: Resource not accessible']);
    assert.equal(byKey(settled, '281').line, null);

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
    assert.deepEqual(out['base-moves'], []);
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
