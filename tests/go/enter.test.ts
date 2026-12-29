// lets go enter, run as a program in a temporary Git repository with a real
// bare origin remote, a stand-in gh on PATH, a stand-in openspec on PATH, and
// a transparent git wrapper that logs calls and can inject failures or race
// conditions without touching the network.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { before, describe, test, type TestContext } from 'node:test';
import { ENTER_KEYS, run as enterRun, STOP_REASONS } from '../../lets/src/go/enter.ts';
import { realIo } from '../../lets/src/io.ts';
import { claimComment, fail, issue, issueState, lookup, LOOKUP_ONE, REPO } from '../backlog/github.ts';
import type { IssueState } from '../backlog/issue.ts';
import { type PluginRepo, withPlugin, write } from '../backlog/plugin.ts';
import {
  buildRelease,
  type EnvChanges,
  git,
  type LetsResult,
  pinnedEnv,
  repo,
  runLets,
  sharedState,
  type StandIn,
  type StandInRow,
  standIn,
  tempDir,
  unstartable,
} from '../support/lets.ts';
import { type GitWrapper, pushToOrigin, repoView, runRealGit, wrapGit } from './git-repo.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const EARLIER = '00000000-0000-4000-8000-000000000001';

let releaseDir = '';

before(() => {
  releaseDir = join(tempDir(), 'release');
  buildRelease(releaseDir, ['lets-standard'], ['lets-go']);
});

const row = (args: string, answer: { stdout?: string; stderr?: string; code?: number }): StandInRow => ({
  args: args.split(' '),
  prefix: true,
  ...answer,
});

interface EnterRepo {
  root: string;
  origin: string;
  bin: string;
  xdg: string;
  gh: StandIn;
  gitWrap: GitWrapper;
  state(): IssueState;
  g(...args: string[]): string;
  gIn(cwd: string, ...args: string[]): string;
  pushToOrigin(branch: string, files?: Record<string, string>, message?: string): string;
  enter(args: string[], env?: EnvChanges, opts?: { cwd?: string }): Promise<LetsResult>;
  lets(args: string[], env?: EnvChanges): Promise<LetsResult>;
}

interface SetupOptions {
  number?: number;
  login?: string;
  defaultBranch?: string;
  rows?: StandInRow[];
  rawGhRows?: StandInRow[];
  state?: Partial<IssueState>;
  files?: Record<string, string>;
}

function setupRepo(t: TestContext, options: SetupOptions = {}): EnterRepo {
  const {
    number = 149,
    login = 'octocat',
    defaultBranch = 'main',
    rows = [],
    rawGhRows,
    state = {},
    files = {},
  } = options;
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
  for (const [path, content] of Object.entries(files)) {
    write(join(root, path), content);
  }
  runRealGit(root, 'add', '.');
  runRealGit(root, 'commit', '--quiet', '-m', 'chore: start');
  runRealGit(root, 'push', '--quiet', '-u', 'origin', defaultBranch);

  const shared = sharedState(join(tmp, 'shared'), issueState(state));
  const ghRows = rawGhRows ?? [...repoView(defaultBranch), ...LOOKUP_ONE, ...rows, issue({ number, login })];
  const gh = standIn(bin, 'gh', ghRows, { shared });
  standIn(bin, 'openspec', [{ args: ['--version'], stdout: '1.3.0\n' }]);
  const gitWrap = wrapGit(bin);

  return {
    root,
    origin,
    bin,
    xdg,
    gh,
    gitWrap,
    state: () => shared.read() as IssueState,
    g: (...args) => runRealGit(root, ...args),
    gIn: (cwd, ...args) => runRealGit(cwd, ...args),
    pushToOrigin: (branch, commitFiles, message) => pushToOrigin(t, origin, branch, commitFiles, message),
    enter: (args, env = {}, opts = {}) =>
      runLets(['go', 'enter', ...args], {
        cwd: opts.cwd ?? root,
        standIns: bin,
        env: { XDG_CONFIG_HOME: xdg, WORKFLOW_RELEASE: releaseDir, ...env },
      }),
    lets: (args, env = {}) =>
      runLets(args, { cwd: root, standIns: bin, env: { XDG_CONFIG_HOME: xdg, WORKFLOW_RELEASE: releaseDir, ...env } }),
  };
}

function setupPluginRepo(t: TestContext, p: PluginRepo, { defaultBranch = 'main' } = {}) {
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
  const gh = standIn(bin, 'gh', repoView(defaultBranch));
  standIn(bin, 'openspec', [{ args: ['--version'], stdout: '1.3.0\n' }]);
  const gitWrap = wrapGit(bin);
  return {
    origin,
    bin,
    gh,
    gitWrap,
    g: (...args: string[]) => runRealGit(p.repo, ...args),
    enter: (args: string[], env: EnvChanges = {}) =>
      runLets(['go', 'enter', ...args], {
        cwd: p.repo,
        standIns: bin,
        env: { XDG_CONFIG_HOME: xdg, WORKFLOW_RELEASE: releaseDir, ...env },
      }),
  };
}

/** Parses one exit-0 `lets go enter` line and checks the seven keys in exact order. */
function printed(result: LetsResult, { allowStderr = false } = {}): Record<string, any> {
  assert.equal(result.code, 0, result.output);
  if (!allowStderr) assert.equal(result.stderr, '', result.output);
  assert.match(result.stdout, /^[^\n]*\n$/, `stdout is one line: ${result.stdout}`);
  const value = JSON.parse(result.stdout);
  assert.deepEqual(Object.keys(value), [...ENTER_KEYS], result.stdout);
  return value;
}

/** Checks an exit-2 or exit-4 failure: empty stdout and one `lets go: ` line on stderr holding each of `named`. */
function failedWith(result: LetsResult, code: 2 | 4, ...named: string[]): void {
  assert.equal(result.code, code, result.output);
  assert.equal(result.stdout, '', result.output);
  assert.match(result.stderr, /^lets go: [^\n]+\n$/, result.stderr);
  for (const part of named) assert.ok(result.stderr.includes(part), `expected ${JSON.stringify(part)} in ${result.stderr}`);
}

const postedToken = (state: IssueState) =>
  state.pages.flat().filter((c) => c.user.login === 'octocat').at(-1)?.body.split('Token: ')[1];

const hasGhWrite = (calls: string[][]) =>
  calls.some((c) =>
    (c[0] === 'issue' && c[1] === 'edit')
    || (c[0] === 'project' && c[1] === 'item-edit')
    || (c[0] === 'api' && (c.includes('POST') || c.includes('DELETE'))));

describe('output shape and creating a new branch', () => {
  test('a new branch on the default branch prints the seven keys in order, claims the issue, and creates the branch with no upstream', async (t) => {
    const r = setupRepo(t);
    const mainHead = r.g('rev-parse', 'main');

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, true);
    assert.match(out.claim, UUID);
    assert.equal(out.claim, postedToken(r.state()));
    assert.equal(out.path, null);
    assert.equal(out.schema, 'lets-minimal');
    assert.equal(out.assignees, null);
    assert.deepEqual(out.remains, []);
    assert.equal(out.stop, null);

    assert.equal(r.g('branch', '--show-current'), 'lets-go-chore');
    assert.equal(r.g('rev-parse', 'lets-go-chore'), mainHead);
    assert.equal(r.g('rev-parse', 'main'), mainHead);
    assert.notEqual(git(r.root, 'rev-parse', '--abbrev-ref', 'lets-go-chore@{upstream}').code, 0);
    assert.deepEqual(r.state().assignees, ['octocat']);
    assert.deepEqual(r.state().status, ['In Progress']);
    // gh repo view ran before any claim write.
    const ghCalls = r.gh.calls();
    const repoViewIdx = ghCalls.findIndex((c) => c[0] === 'repo' && c[1] === 'view');
    const firstWriteIdx = ghCalls.findIndex((c) => c[0] === 'issue' && c[1] === 'edit');
    assert.ok(repoViewIdx !== -1 && firstWriteIdx !== -1 && repoViewIdx < firstWriteIdx, JSON.stringify(ghCalls));
  });

  test('a new branch from --start starts at that commit with no upstream, keeps the original branch, and skips gh repo view', async (t) => {
    const r = setupRepo(t, { number: 308 });
    r.g('switch', '--quiet', '-c', 't3/d0dcada9');
    const commitC = r.g('rev-parse', 'HEAD');

    const out = printed(await r.enter(['308', '--name', 'step-strategy', '--schema', 'lets-standard', '--start', commitC]));

    assert.equal(out.created, true);
    assert.match(out.claim, UUID);
    assert.equal(out.path, null);
    assert.equal(out.schema, 'lets-standard');
    assert.equal(out.stop, null);
    assert.equal(r.g('branch', '--show-current'), 'step-strategy');
    assert.equal(r.g('rev-parse', 'step-strategy'), commitC);
    assert.equal(r.g('rev-parse', 't3/d0dcada9'), commitC);
    assert.notEqual(git(r.root, 'rev-parse', '--abbrev-ref', 'step-strategy@{upstream}').code, 0);
    assert.ok(!r.gh.calls().some((c) => c[0] === 'repo' && c[1] === 'view'), JSON.stringify(r.gh.calls()));
  });

  test('a stacked story with --base and --worktree creates the worktree off --base, keeps the checkout on main, and skips gh repo view', async (t) => {
    const r = setupRepo(t, { number: 280 });
    const blockerCommit = r.pushToOrigin('epic-run-skeleton', { 'blocker.txt': 'ok\n' });
    r.g('fetch', '--quiet', 'origin', 'epic-run-skeleton');

    const out = printed(await r.enter([
      '280', '--name', 'epic-run-stacks', '--schema', 'lets-standard',
      '--base', 'origin/epic-run-skeleton', '--worktree',
    ]));

    const expectedPath = join(r.root, '.workspace', 'lets-go', 'worktrees', 'epic-run-stacks');
    assert.equal(out.created, true);
    assert.match(out.claim, UUID);
    assert.equal(out.path, expectedPath);
    assert.equal(out.schema, 'lets-standard');
    assert.equal(out.stop, null);
    assert.ok(existsSync(expectedPath), 'worktree exists');
    assert.equal(r.gIn(expectedPath, 'branch', '--show-current'), 'epic-run-stacks');
    assert.equal(r.gIn(expectedPath, 'rev-parse', 'HEAD'), blockerCommit);
    assert.notEqual(git(expectedPath, 'rev-parse', '--abbrev-ref', 'epic-run-stacks@{upstream}').code, 0);
    assert.equal(r.g('branch', '--show-current'), 'main');
    assert.ok(!r.gh.calls().some((c) => c[0] === 'repo' && c[1] === 'view'), JSON.stringify(r.gh.calls()));
  });

  test('--base takes precedence over --start when both are given', async (t) => {
    const r = setupRepo(t, { number: 280 });
    const startCommit = r.g('rev-parse', 'HEAD');
    const baseCommit = r.pushToOrigin('epic-run-skeleton', { 'stack.txt': 'stacked\n' });
    r.g('fetch', '--quiet', 'origin', 'epic-run-skeleton');

    const out = printed(await r.enter([
      '280', '--name', 'epic-run-stacks', '--schema', 'lets-standard',
      '--start', startCommit, '--base', 'origin/epic-run-skeleton',
    ]));

    assert.equal(out.stop, null);
    assert.equal(r.g('rev-parse', 'epic-run-stacks'), baseCommit);
    assert.notEqual(baseCommit, startCommit);
  });

  test('with --worktree from a subdirectory, the worktree is created under the repository top folder', async (t) => {
    const r = setupRepo(t, { number: 279, files: { 'sub/dir/file.txt': 'x\n' } });
    const subDir = join(r.root, 'sub', 'dir');

    const out = printed(await r.enter(['279', '--name', 'epic-run-skeleton', '--schema', 'lets-standard', '--worktree'], {}, { cwd: subDir }));

    assert.equal(out.stop, null);
    assert.equal(out.path, join(r.root, '.workspace', 'lets-go', 'worktrees', 'epic-run-skeleton'));
    assert.ok(existsSync(out.path));
  });

  test('works with a backlog provider plugin key and claims through the plugin', async (t) => {
    const p = withPlugin(t, {});
    const pr = setupPluginRepo(t, p);

    const out = printed(await pr.enter(['PROJ-12', '--name', 'jira-work', '--schema', 'lets-minimal']));

    assert.equal(out.created, true);
    assert.match(out.claim, UUID);
    assert.equal(out.schema, 'lets-minimal');
    assert.equal(out.stop, null);
    assert.equal(pr.g('branch', '--show-current'), 'jira-work');
    assert.deepEqual(p.state().assignees?.['PROJ-12'], ['octocat']);
    assert.equal(p.state().status?.['PROJ-12'], 'In Progress');
  });
});

describe('branch lookup before acting', () => {
  test('a branch pushed to origin before enter runs is entered with no claim or backlog write', async (t) => {
    const r = setupRepo(t);
    const remoteCommit = r.pushToOrigin('lets-go-chore', { 'from-origin.txt': 'hi\n' });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, false);
    assert.equal(out.claim, null);
    assert.equal(out.path, null);
    assert.equal(out.schema, 'lets-minimal');
    assert.equal(out.assignees, null);
    assert.deepEqual(out.remains, []);
    assert.equal(out.stop, null);
    assert.equal(r.g('branch', '--show-current'), 'lets-go-chore');
    assert.equal(r.g('rev-parse', 'HEAD'), remoteCommit);
    assert.ok(!hasGhWrite(r.gh.calls()), JSON.stringify(r.gh.calls()));
    assert.deepEqual(r.state().assignees, []);
    assert.deepEqual(r.state().status, []);
  });

  test('a local-only branch is switched to with no claim and no git fetch', async (t) => {
    const r = setupRepo(t);
    r.g('branch', 'lets-go-chore');

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, false);
    assert.equal(out.claim, null);
    assert.equal(out.stop, null);
    assert.equal(r.g('branch', '--show-current'), 'lets-go-chore');
    assert.ok(!hasGhWrite(r.gh.calls()), JSON.stringify(r.gh.calls()));
    assert.ok(!r.gitWrap.calls().some((c) => c[0] === 'fetch'), JSON.stringify(r.gitWrap.calls()));
  });
});

describe('lost claims and failed claim writes', () => {
  test('an assigned issue stops with taken, names the assignees, and creates no branch or worktree', async (t) => {
    const r = setupRepo(t, { state: { assignees: ['octocat'] } });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.deepEqual(out, {
      created: null,
      claim: null,
      path: null,
      schema: null,
      assignees: ['octocat'],
      remains: [],
      stop: {
        reason: 'taken',
        message: '#149 is assigned to octocat, so another session has it.',
      },
    });
    assert.equal(r.g('branch', '--list', 'lets-go-chore'), '');
    assert.equal(r.g('branch', '--show-current'), 'main');
  });

  test('several assignees are joined with a comma and space, and --worktree creates no worktree', async (t) => {
    const r = setupRepo(t, { state: { assignees: ['octocat', 'hubot'] } });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal', '--worktree']));

    assert.equal(out.path, null);
    assert.deepEqual(out.assignees, ['octocat', 'hubot']);
    assert.deepEqual(out.stop, {
      reason: 'taken',
      message: '#149 is assigned to octocat, hubot, so another session has it.',
    });
    assert.ok(!existsSync(join(r.root, '.workspace', 'lets-go', 'worktrees', 'lets-go-chore')));
    assert.equal(r.g('branch', '--list', 'lets-go-chore'), '');
  });

  test('claim arbitration loss to an earlier rival stops with taken and creates no branch', async (t) => {
    const r = setupRepo(t, {
      state: {
        nextId: 200,
        rivals: [{ page: 0, comment: claimComment(EARLIER, { id: 100, login: 'winner', association: 'MEMBER' }) }],
      },
    });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, null);
    assert.equal(out.claim, null);
    assert.deepEqual(out.assignees, ['winner']);
    assert.deepEqual(out.stop, {
      reason: 'taken',
      message: '#149 is assigned to winner, so another session has it.',
    });
    assert.equal(r.g('branch', '--list', 'lets-go-chore'), '');
  });

  test('a taken issue on a non-GitHub backlog provider uses its label in the stop message', async (t) => {
    const p = withPlugin(t, { assignees: { 'PROJ-12': ['octocat'] } });
    const pr = setupPluginRepo(t, p);

    const out = printed(await pr.enter(['PROJ-12', '--name', 'jira-work', '--schema', 'lets-minimal']));

    assert.deepEqual(out.stop, {
      reason: 'taken',
      message: 'PROJ-12 is assigned to octocat, so another session has it.',
    });
    assert.equal(pr.g('branch', '--list', 'jira-work'), '');
  });

  test('a failed status write stops with claim-failed, keeps the token, releases nothing, and names status, the error, inspect and release', async (t) => {
    const r = setupRepo(t, { rows: [row('project item-edit', fail('field not found'))] });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, null);
    assert.match(out.claim, UUID);
    assert.equal(out.path, null);
    assert.equal(out.schema, null);
    assert.equal(out.assignees, null);
    assert.deepEqual(out.remains, []);
    assert.equal(out.stop.reason, 'claim-failed');
    for (const part of ['status', 'field not found', 'inspect #149', `lets backlog release 149 --claim ${out.claim}`]) {
      assert.ok(out.stop.message.includes(part), `expected ${JSON.stringify(part)} in: ${out.stop.message}`);
    }
    assert.match(out.stop.message, /Status/i);
    assert.match(out.stop.message, /assignee/i);
    assert.equal(r.g('branch', '--list', 'lets-go-chore'), '');
    // Nothing released: assignee still set.
    assert.deepEqual(r.state().assignees, ['octocat']);
  });

  test('a failed assign write stops with claim-failed, claim null, no release command, and says no claim token exists', async (t) => {
    const r = setupRepo(t, { rows: [row('issue edit 149 --add-assignee', fail('could not assign'))] });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, null);
    assert.equal(out.claim, null);
    assert.equal(out.stop.reason, 'claim-failed');
    for (const part of ['assign', 'could not assign', 'inspect #149']) {
      assert.ok(out.stop.message.includes(part), `expected ${JSON.stringify(part)} in: ${out.stop.message}`);
    }
    assert.match(out.stop.message, /no claim token/i);
    assert.ok(!out.stop.message.includes('lets backlog release'), out.stop.message);
    assert.equal(r.g('branch', '--list', 'lets-go-chore'), '');
  });

  test('a failed claim comment write stops with claim-failed, keeps the token, and gives the release command', async (t) => {
    const r = setupRepo(t, { rows: [row(`api repos/${REPO}/issues/149/comments --method POST`, fail('HTTP 502'))] });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, null);
    assert.match(out.claim, UUID);
    assert.equal(out.stop.reason, 'claim-failed');
    for (const part of ['claim', 'HTTP 502', 'inspect #149', `lets backlog release 149 --claim ${out.claim}`]) {
      assert.ok(out.stop.message.includes(part), `expected ${JSON.stringify(part)} in: ${out.stop.message}`);
    }
    assert.match(out.stop.message, /claim comment/i);
    assert.equal(r.g('branch', '--list', 'lets-go-chore'), '');
  });

  test('a failed delete-claim write on a lost race stops with claim-failed and describes what may remain', async (t) => {
    const r = setupRepo(t, {
      rows: [row(`api repos/${REPO}/issues/comments/200 --method DELETE`, fail('HTTP 500'))],
      state: {
        nextId: 200,
        rivals: [{ page: 0, comment: claimComment(EARLIER, { id: 100, login: 'winner', association: 'MEMBER' }) }],
      },
    });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, null);
    assert.equal(out.stop.reason, 'claim-failed');
    for (const part of ['delete-claim', 'HTTP 500', 'inspect #149']) {
      assert.ok(out.stop.message.includes(part), `expected ${JSON.stringify(part)} in: ${out.stop.message}`);
    }
    assert.match(out.stop.message, /claim comments/i);
    assert.match(out.stop.message, /assignee/i);
    if (out.claim !== null) assert.ok(out.stop.message.includes(`lets backlog release 149 --claim ${out.claim}`), out.stop.message);
    assert.equal(r.g('branch', '--list', 'lets-go-chore'), '');
  });

  test('a failed unassign write on a lost race stops with claim-failed and says to fix both by hand', async (t) => {
    const r = setupRepo(t, {
      rows: [row('issue edit 149 --remove-assignee', fail('HTTP 502'))],
      state: {
        nextId: 200,
        rivals: [{ page: 0, comment: claimComment(EARLIER, { id: 100, login: 'winner', association: 'MEMBER' }) }],
      },
    });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, null);
    assert.equal(out.stop.reason, 'claim-failed');
    for (const part of ['unassign', 'HTTP 502', 'inspect #149']) {
      assert.ok(out.stop.message.includes(part), `expected ${JSON.stringify(part)} in: ${out.stop.message}`);
    }
    assert.match(out.stop.message, /In Progress/i);
    assert.match(out.stop.message, /assignee/i);
    assert.equal(r.g('branch', '--list', 'lets-go-chore'), '');
  });

  test('a secret setting is redacted in a claim-failed stop message', async (t) => {
    const secret = 'tok-claim-secret-7712';
    const p = withPlugin(t, {
      name: 'jira',
      settings: { token_env: { type: 'secret', default: 'JIRA_TOKEN' } },
      throws: { setStatus: { message: `401 with token ${secret}` } },
    });
    const pr = setupPluginRepo(t, p);

    const res = await pr.enter(['PROJ-12', '--name', 'jira-work', '--schema', 'lets-minimal'], { JIRA_TOKEN: secret });
    const out = printed(res);

    assert.equal(out.stop.reason, 'claim-failed');
    assert.ok(out.stop.message.includes('<JIRA_TOKEN>'), out.stop.message);
    assert.ok(!res.output.includes(secret), res.output);
  });
});

describe('entering an existing branch and bringing it up to date', () => {
  test('a stale local branch is fetched once, switched to, and fast-forwarded to origin', async (t) => {
    const r = setupRepo(t);
    r.g('branch', 'lets-go-chore');
    r.g('push', '--quiet', 'origin', 'lets-go-chore');
    r.pushToOrigin('lets-go-chore', { 'one.txt': '1\n' }, 'chore: one');
    const latest = r.pushToOrigin('lets-go-chore', { 'two.txt': '2\n' }, 'chore: two');

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, false);
    assert.equal(out.claim, null);
    assert.equal(out.stop, null);
    assert.equal(r.g('branch', '--show-current'), 'lets-go-chore');
    assert.equal(r.g('rev-parse', 'HEAD'), latest);
    const fetches = r.gitWrap.calls().filter((c) => c.includes('fetch'));
    assert.equal(fetches.length, 1, JSON.stringify(fetches));
  });

  test('a stale branch that is already checked out is fast-forwarded in place', async (t) => {
    const r = setupRepo(t);
    r.g('switch', '--quiet', '-c', 'lets-go-chore');
    r.g('push', '--quiet', 'origin', 'lets-go-chore');
    const latest = r.pushToOrigin('lets-go-chore', { 'one.txt': '1\n' });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, false);
    assert.equal(out.stop, null);
    assert.equal(r.g('branch', '--show-current'), 'lets-go-chore');
    assert.equal(r.g('rev-parse', 'HEAD'), latest);
  });

  test('a local branch ahead of origin stays at its local commit', async (t) => {
    const r = setupRepo(t);
    r.g('switch', '--quiet', '-c', 'lets-go-chore');
    r.g('push', '--quiet', 'origin', 'lets-go-chore');
    writeFileSync(join(r.root, 'local.txt'), 'ahead\n');
    r.g('add', 'local.txt');
    r.g('commit', '--quiet', '-m', 'chore: ahead');
    const aheadCommit = r.g('rev-parse', 'HEAD');
    r.g('switch', '--quiet', 'main');

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, false);
    assert.equal(out.stop, null);
    assert.equal(r.g('branch', '--show-current'), 'lets-go-chore');
    assert.equal(r.g('rev-parse', 'HEAD'), aheadCommit);
  });

  test('a diverged branch stops with diverged and keeps its local commit', async (t) => {
    const r = setupRepo(t);
    r.g('switch', '--quiet', '-c', 'lets-go-chore');
    r.g('push', '--quiet', 'origin', 'lets-go-chore');
    writeFileSync(join(r.root, 'local.txt'), 'local\n');
    r.g('add', 'local.txt');
    r.g('commit', '--quiet', '-m', 'chore: local');
    const localCommit = r.g('rev-parse', 'HEAD');
    r.g('switch', '--quiet', 'main');
    r.pushToOrigin('lets-go-chore', { 'remote.txt': 'remote\n' }, 'chore: remote');

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, false);
    assert.equal(out.claim, null);
    assert.equal(out.schema, null);
    assert.deepEqual(out.remains, []);
    assert.deepEqual(out.stop, {
      reason: 'diverged',
      message: 'The branch lets-go-chore and origin/lets-go-chore have diverged.',
    });
    assert.equal(r.g('rev-parse', 'lets-go-chore'), localCommit);
  });

  test('a remote-only branch with --worktree adds the worktree, claims nothing, and keeps the checkout on main', async (t) => {
    const r = setupRepo(t, { number: 280 });
    const remoteCommit = r.pushToOrigin('epic-run-stacks', { 'stack.txt': 'hi\n' });

    const out = printed(await r.enter(['280', '--name', 'epic-run-stacks', '--schema', 'lets-standard', '--worktree']));

    const expectedPath = join(r.root, '.workspace', 'lets-go', 'worktrees', 'epic-run-stacks');
    assert.equal(out.created, false);
    assert.equal(out.claim, null);
    assert.equal(out.path, expectedPath);
    assert.equal(out.schema, 'lets-standard');
    assert.equal(out.stop, null);
    assert.equal(r.g('branch', '--show-current'), 'main');
    assert.equal(r.gIn(expectedPath, 'branch', '--show-current'), 'epic-run-stacks');
    assert.equal(r.gIn(expectedPath, 'rev-parse', 'HEAD'), remoteCommit);
    assert.ok(!hasGhWrite(r.gh.calls()), JSON.stringify(r.gh.calls()));
  });

  test('a clean existing worktree (ignoring .workspace/) is reused without git worktree add and fast-forwarded', async (t) => {
    const r = setupRepo(t, { number: 281 });
    const wt = join(r.root, '.workspace', 'lets-go', 'worktrees', 'epic-run-failures');
    r.g('worktree', 'add', '--quiet', '-b', 'epic-run-failures', wt, 'main');
    r.gIn(wt, 'push', '--quiet', 'origin', 'epic-run-failures');
    const latest = r.pushToOrigin('epic-run-failures', { 'updated.txt': 'new\n' });
    // Changes under .workspace/ in the worktree do not make it dirty.
    write(join(wt, '.workspace', 'lets-go', 'scratch.txt'), 'ok\n');

    const out = printed(await r.enter(['281', '--name', 'epic-run-failures', '--schema', 'lets-standard', '--worktree']));

    assert.equal(out.created, false);
    assert.equal(out.claim, null);
    assert.equal(out.path, wt);
    assert.equal(out.stop, null);
    assert.equal(r.gIn(wt, 'rev-parse', 'HEAD'), latest);
    assert.ok(!r.gitWrap.calls().some((c) => c.includes('worktree') && c.includes('add')), JSON.stringify(r.gitWrap.calls()));
  });

  test('a worktree with uncommitted changes outside .workspace/ stops with worktree-changed before any write', async (t) => {
    const r = setupRepo(t, { number: 281, files: { 'skills/lets-go/SKILL.md': 'v1\n' } });
    const wt = join(r.root, '.workspace', 'lets-go', 'worktrees', 'epic-run-failures');
    r.g('worktree', 'add', '--quiet', '-b', 'epic-run-failures', wt, 'main');
    r.gIn(wt, 'push', '--quiet', 'origin', 'epic-run-failures');
    r.pushToOrigin('epic-run-failures', { 'remote.txt': 'ahead\n' });
    writeFileSync(join(wt, 'skills/lets-go/SKILL.md'), 'edited\n');

    const out = printed(await r.enter(['281', '--name', 'epic-run-failures', '--schema', 'lets-standard', '--worktree']));

    assert.equal(out.path, wt);
    assert.equal(out.claim, null);
    assert.equal(out.schema, null);
    assert.deepEqual(out.remains, []);
    assert.deepEqual(out.stop, {
      reason: 'worktree-changed',
      message: `its worktree at ${wt} has changes that are not committed`,
    });
    assert.equal(git(wt, 'status', '--porcelain').stdout, ' M skills/lets-go/SKILL.md\n');
    assert.ok(!r.gitWrap.calls().some((c) => c.includes('fetch') || c.includes('merge')), JSON.stringify(r.gitWrap.calls()));
    assert.ok(!hasGhWrite(r.gh.calls()), JSON.stringify(r.gh.calls()));
  });
});

describe('preparing a worktree with lets sync', () => {
  test('when git ignores .agents/skills/lets-go, lets sync runs in the worktree and does not pollute stdout', async (t) => {
    const r = setupRepo(t, {
      number: 279,
      files: {
        '.gitignore': '/.agents/skills/lets-*\n/.agents/skills/openspec-*\n/openspec/schemas/lets-*\n',
        'openspec/config.yaml': 'schema: lets-standard\n',
      },
    });

    const out = printed(await r.enter(['279', '--name', 'epic-run-skeleton', '--schema', 'lets-standard', '--worktree'], {
      LETS_SPEC_SKILLS: 'ignored',
    }), { allowStderr: true });

    const wt = join(r.root, '.workspace', 'lets-go', 'worktrees', 'epic-run-skeleton');
    assert.equal(out.stop, null);
    assert.equal(out.path, wt);
    assert.ok(existsSync(join(wt, '.agents', 'skills', 'lets-go', 'SKILL.md')), 'lets sync wrote lets-go/SKILL.md in the worktree');
  });

  test('when git tracks .agents/skills/lets-go, lets sync does not run in the worktree', async (t) => {
    const r = setupRepo(t, {
      number: 279,
      files: {
        '.agents/skills/lets-go/SKILL.md': 'tracked\n',
        'openspec/config.yaml': 'schema: lets-standard\n',
      },
    });

    // A broken WORKFLOW_RELEASE would fail lets sync if it ran.
    const out = printed(await r.enter(['279', '--name', 'epic-run-skeleton', '--schema', 'lets-standard', '--worktree'], {
      WORKFLOW_RELEASE: join(r.root, 'no-such-release'),
    }));

    const wt = join(r.root, '.workspace', 'lets-go', 'worktrees', 'epic-run-skeleton');
    assert.equal(out.stop, null);
    assert.equal(out.path, wt);
    assert.ok(!existsSync(join(wt, 'AGENTS.md')), 'lets sync did not write untracked files');
  });

  test('when lets sync throws an error instead of exiting non-zero, enter stops with sync-failed and undoes its work', async (t) => {
    const r = setupRepo(t, {
      number: 279,
      files: {
        '.gitignore': '/.agents/skills/lets-*\n/.agents/skills/openspec-*\n/openspec/schemas/lets-*\n',
        'openspec/config.yaml': 'schema: lets-standard\n',
      },
    });
    const baseIo = realIo();
    const wt = join(r.root, '.workspace', 'lets-go', 'worktrees', 'epic-run-skeleton');
    const isSyncPath = (p: string) => p.startsWith(join(wt, '.agents')) || p.startsWith(join(wt, 'openspec', 'schemas'));
    const io = {
      ...baseIo,
      mkdirp(p: string) {
        if (isSyncPath(p)) throw new Error('sync exploded');
        baseIo.mkdirp(p);
      },
      copyFile(src: string, dst: string) {
        if (isSyncPath(dst)) throw new Error('sync exploded');
        baseIo.copyFile(src, dst);
      },
      writeFile(p: string, text: string) {
        if (isSyncPath(p)) throw new Error('sync exploded');
        baseIo.writeFile(p, text);
      },
      execFile(cmd: string, args: string[], options?: Parameters<typeof baseIo.execFile>[2]) {
        if (args.includes('sync')) return Promise.reject(new Error('sync exploded'));
        return baseIo.execFile(cmd, args, options);
      },
    };
    let stdout = '';
    let stderr = '';
    const env = pinnedEnv({
      PATH: `${r.bin}${delimiter}${process.env.PATH ?? ''}`,
      XDG_CONFIG_HOME: r.xdg,
      WORKFLOW_RELEASE: releaseDir,
      LETS_SPEC_SKILLS: 'ignored',
    });

    const code = await enterRun(
      { keys: ['279'], name: 'epic-run-skeleton', schema: 'lets-standard', worktree: true },
      {
        env,
        cwd: r.root,
        packageRoot: join(repo, 'lets'),
        resolvers: {} as never,
        io,
        stdout: (text) => { stdout += text; },
        stderr: (text) => { stderr += text; },
      },
    );

    const out = printed({ code, stdout, stderr, output: stdout + stderr });
    assert.equal(out.created, null);
    assert.equal(out.claim, null);
    assert.equal(out.path, null);
    assert.deepEqual(out.remains, []);
    assert.equal(out.stop.reason, 'sync-failed');
    assert.match(out.stop.message, /^lets sync failed in its worktree: [^\n]+$/);
    assert.ok(out.stop.message.includes('sync exploded'), out.stop.message);
    assert.ok(!existsSync(wt), 'worktree was removed');
    assert.equal(r.g('branch', '--list', 'epic-run-skeleton'), '');
    assert.deepEqual(r.state().assignees, []);
    assert.equal(r.state().status.at(-1), 'Todo');
  });
});

describe('schema resolution', () => {
  test('a started change keeps its schema from openspec/changes/<name>/.openspec.yaml', async (t) => {
    const r = setupRepo(t);
    r.pushToOrigin('lets-go-chore', {
      'openspec/changes/lets-go-chore/.openspec.yaml': 'schema: lets-minimal\ncreated: 2026-12-01\n',
    });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-standard']));

    assert.equal(out.stop, null);
    assert.equal(out.schema, 'lets-minimal');
  });

  test('an archived change keeps its schema from openspec/changes/archive/<YYYY-MM-DD>-<name>/.openspec.yaml', async (t) => {
    const r = setupRepo(t);
    r.pushToOrigin('lets-go-chore', {
      'openspec/changes/archive/2026-12-01-lets-go-chore/.openspec.yaml': 'schema: lets-minimal\n',
    });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-standard']));

    assert.equal(out.stop, null);
    assert.equal(out.schema, 'lets-minimal');
  });

  test('active change schema takes precedence over archived change, and non-matching archive names are ignored', async (t) => {
    const r1 = setupRepo(t);
    r1.pushToOrigin('lets-go-chore', {
      'openspec/changes/lets-go-chore/.openspec.yaml': 'schema: lets-minimal\n',
      'openspec/changes/archive/2026-12-01-lets-go-chore/.openspec.yaml': 'schema: lets-standard\n',
    });
    assert.equal(printed(await r1.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-standard'])).schema, 'lets-minimal');

    const r2 = setupRepo(t);
    r2.pushToOrigin('lets-go-chore', {
      'openspec/changes/archive/2026-12-01-lets-go-chore-extra/.openspec.yaml': 'schema: lets-minimal\n',
      'openspec/changes/archive/old-lets-go-chore/.openspec.yaml': 'schema: lets-minimal\n',
    });
    assert.equal(printed(await r2.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-standard'])).schema, 'lets-standard');
  });

  test('an archive folder with no .openspec.yaml is skipped for a later one that has it', async (t) => {
    const r = setupRepo(t);
    r.pushToOrigin('lets-go-chore', {
      'openspec/changes/archive/2026-12-01-lets-go-chore/proposal.md': '# Proposal\n',
      'openspec/changes/archive/2026-12-15-lets-go-chore/.openspec.yaml': 'schema: lets-minimal\n',
    });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-standard']));

    assert.equal(out.stop, null);
    assert.equal(out.schema, 'lets-minimal');
  });

  test('an archive folder with no .openspec.yaml falls back to --schema', async (t) => {
    const r = setupRepo(t);
    r.pushToOrigin('lets-go-chore', {
      'openspec/changes/archive/2026-12-01-lets-go-chore/proposal.md': '# Proposal\n',
    });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-standard']));

    assert.equal(out.stop, null);
    assert.equal(out.schema, 'lets-standard');
  });

  test('with --worktree, schema is read from the worktree rather than the main checkout', async (t) => {
    const r = setupRepo(t, {
      number: 279,
      files: { 'openspec/changes/epic-run-skeleton/.openspec.yaml': 'schema: lets-standard\n' },
    });
    r.pushToOrigin('epic-run-skeleton', {
      'openspec/changes/epic-run-skeleton/.openspec.yaml': 'schema: lets-minimal\n',
    });

    const out = printed(await r.enter(['279', '--name', 'epic-run-skeleton', '--schema', 'lets-standard', '--worktree']));

    assert.equal(out.stop, null);
    assert.equal(out.schema, 'lets-minimal');
  });

  test('a schema line that holds only a comment stops with schema-unreadable', async (t) => {
    const r = setupRepo(t);
    r.pushToOrigin('lets-go-chore', {
      'openspec/changes/lets-go-chore/.openspec.yaml': 'schema: # todo\n',
    });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-standard']));

    assert.equal(out.schema, null);
    assert.equal(out.stop.reason, 'schema-unreadable');
  });

  test('an .openspec.yaml with no schema line stops with schema-unreadable, names the file, and keeps an existing branch', async (t) => {
    const r = setupRepo(t);
    r.pushToOrigin('lets-go-chore', {
      'openspec/changes/lets-go-chore/.openspec.yaml': 'created: 2026-12-01\n',
    });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-standard']));

    assert.equal(out.schema, null);
    assert.equal(out.created, false);
    assert.deepEqual(out.remains, []);
    assert.equal(out.stop.reason, 'schema-unreadable');
    assert.ok(out.stop.message.includes('openspec/changes/lets-go-chore/.openspec.yaml'), out.stop.message);
    assert.equal(r.g('branch', '--list', '--format=%(refname:short)', 'lets-go-chore'), 'lets-go-chore');
  });
});

describe('undo after a failure following a write', () => {
  test('when a local branch appears after the lookup, git switch fails, the claim is released, and the branch that appeared stays', async (t) => {
    const r = setupRepo(t);
    r.gitWrap.rule({ sub: 'switch', includes: ['-c'], before: ['branch', 'lets-go-chore'], once: true });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, null);
    assert.equal(out.claim, null);
    assert.equal(out.path, null);
    assert.equal(out.schema, null);
    assert.deepEqual(out.remains, []);
    assert.equal(out.stop.reason, 'branch-failed');
    assert.match(out.stop.message, /^fatal:.*lets-go-chore/i);
    // Claim was released.
    assert.deepEqual(r.state().assignees, []);
    assert.equal(r.state().status.at(-1), 'Todo');
    // The branch that appeared before switch is still there.
    assert.equal(r.g('branch', '--list', 'lets-go-chore'), 'lets-go-chore');
    assert.equal(r.g('branch', '--show-current'), 'main');
  });

  test('when lets sync fails in a new worktree, the worktree, branch and claim are all undone', async (t) => {
    const r = setupRepo(t, {
      number: 279,
      files: {
        '.gitignore': '/.agents/skills/lets-*\n/.agents/skills/openspec-*\n/openspec/schemas/lets-*\n',
        'openspec/config.yaml': 'schema: lets-standard\n',
      },
    });
    const missingRelease = join(tempDir(t), 'no-release-folder');

    const out = printed(await r.enter(
      ['279', '--name', 'epic-run-skeleton', '--schema', 'lets-standard', '--worktree'],
      { WORKFLOW_RELEASE: missingRelease, LETS_SPEC_SKILLS: 'ignored' },
    ));

    const wt = join(r.root, '.workspace', 'lets-go', 'worktrees', 'epic-run-skeleton');
    assert.equal(out.created, null);
    assert.equal(out.claim, null);
    assert.equal(out.path, null);
    assert.equal(out.schema, null);
    assert.deepEqual(out.remains, []);
    assert.equal(out.stop.reason, 'sync-failed');
    assert.match(out.stop.message, /^lets sync failed in its worktree: [^\n]+$/);
    assert.ok(!existsSync(wt), 'new worktree was removed');
    assert.equal(r.g('branch', '--list', 'epic-run-skeleton'), '');
    assert.deepEqual(r.state().assignees, []);
    assert.equal(r.state().status.at(-1), 'Todo');
  });

  test('when release prints result: failed after a branch failure, claim and remains record the claim and the message names write, error and cleanup', async (t) => {
    const r = setupRepo(t, { rows: [row('issue edit 149 --remove-assignee', fail('HTTP 502'))] });
    r.gitWrap.rule({ sub: 'switch', includes: ['-c'], stderr: "fatal: a branch named 'lets-go-chore' already exists\n", code: 128 });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, null);
    assert.match(out.claim, UUID);
    assert.equal(out.stop.reason, 'branch-failed');
    assert.deepEqual(out.remains, [
      { what: 'the claim of #149', cleanup: `lets backlog release 149 --claim ${out.claim}` },
    ]);
    for (const part of [
      "fatal: a branch named 'lets-go-chore' already exists",
      'unassign',
      'HTTP 502',
      `lets backlog release 149 --claim ${out.claim}`,
    ]) {
      assert.ok(out.stop.message.includes(part), `expected ${JSON.stringify(part)} in: ${out.stop.message}`);
    }
    assert.match(out.stop.message, /assignee/i);
    assert.match(out.stop.message, /In Progress/i);
  });

  test('when release fails with an error after a branch failure, remains holds the claim and the message holds both errors', async (t) => {
    const tmp = tempDir(t);
    const mod = join(tmp, 'fail-second-comments.mjs');
    writeFileSync(mod, `
      export function failOnSecond({ state }) {
        if (state.posted && state.commentsReadOnce) return { stderr: 'HTTP 503\\n', code: 1 };
        if (state.posted) state.commentsReadOnce = true;
        return { stdout: JSON.stringify(state.pages) + '\\n' };
      }
    `);
    const r = setupRepo(t, {
      rows: [{
        args: ['api', `repos/${REPO}/issues/149/comments`, '--paginate', '--slurp'],
        answer: { module: mod, name: 'failOnSecond' },
      }],
    });
    r.gitWrap.rule({ sub: 'switch', includes: ['-c'], stderr: 'fatal: cannot create branch\n', code: 128 });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, null);
    assert.match(out.claim, UUID);
    assert.equal(out.stop.reason, 'branch-failed');
    assert.deepEqual(out.remains, [
      { what: 'the claim of #149', cleanup: `lets backlog release 149 --claim ${out.claim}` },
    ]);
    assert.ok(out.stop.message.includes('fatal: cannot create branch'), out.stop.message);
    assert.ok(out.stop.message.includes('HTTP 503'), out.stop.message);
  });

  test('when release prints result: not-found during undo, remains is empty, claim is null, and the message asks to inspect before a retry', async (t) => {
    const tmp = tempDir(t);
    const mod = join(tmp, 'drop-comments.mjs');
    writeFileSync(mod, `
      export function dropOnSecond({ state }) {
        if (state.posted && state.commentsReadOnce) return { stdout: '[[]]\\n' };
        if (state.posted) state.commentsReadOnce = true;
        return { stdout: JSON.stringify(state.pages) + '\\n' };
      }
    `);
    const r = setupRepo(t, {
      rows: [{
        args: ['api', `repos/${REPO}/issues/149/comments`, '--paginate', '--slurp'],
        answer: { module: mod, name: 'dropOnSecond' },
      }],
    });
    r.gitWrap.rule({ sub: 'switch', includes: ['-c'], stderr: 'fatal: cannot create branch\n', code: 128 });

    const out = printed(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));

    assert.equal(out.created, null);
    assert.equal(out.claim, null);
    assert.deepEqual(out.remains, []);
    assert.equal(out.stop.reason, 'branch-failed');
    assert.ok(out.stop.message.includes('fatal: cannot create branch'), out.stop.message);
    assert.match(out.stop.message, /inspect #149/i);
  });

  test('a branch created from a detached HEAD is undone back to the detached HEAD on schema-unreadable', async (t) => {
    const r = setupRepo(t, {
      number: 308,
      files: { 'openspec/changes/step-strategy/.openspec.yaml': 'created: 2026-12-01\n' },
    });
    const commitC = r.g('rev-parse', 'HEAD');
    r.g('checkout', '--quiet', '--detach', commitC);

    const out = printed(await r.enter(['308', '--name', 'step-strategy', '--schema', 'lets-standard', '--start', commitC]));

    assert.equal(out.created, null);
    assert.equal(out.claim, null);
    assert.equal(out.schema, null);
    assert.deepEqual(out.remains, []);
    assert.equal(out.stop.reason, 'schema-unreadable');
    assert.equal(r.g('branch', '--show-current'), '');
    assert.equal(r.g('rev-parse', 'HEAD'), commitC);
    assert.equal(r.g('branch', '--list', 'step-strategy'), '');
    assert.deepEqual(r.state().assignees, []);
    assert.equal(r.state().status.at(-1), 'Todo');
  });

  test('a reused worktree is never removed on diverged, and path stays set', async (t) => {
    const r = setupRepo(t, { number: 281 });
    const wt = join(r.root, '.workspace', 'lets-go', 'worktrees', 'epic-run-failures');
    r.g('worktree', 'add', '--quiet', '-b', 'epic-run-failures', wt, 'main');
    r.gIn(wt, 'push', '--quiet', 'origin', 'epic-run-failures');
    writeFileSync(join(wt, 'local.txt'), 'local\n');
    r.gIn(wt, 'add', 'local.txt');
    r.gIn(wt, 'commit', '--quiet', '-m', 'chore: local');
    const localCommit = r.gIn(wt, 'rev-parse', 'HEAD');
    r.pushToOrigin('epic-run-failures', { 'remote.txt': 'remote\n' }, 'chore: remote');

    const out = printed(await r.enter(['281', '--name', 'epic-run-failures', '--schema', 'lets-standard', '--worktree']));

    assert.equal(out.created, false);
    assert.equal(out.claim, null);
    assert.equal(out.path, wt);
    assert.equal(out.schema, null);
    assert.deepEqual(out.remains, []);
    assert.deepEqual(out.stop, {
      reason: 'diverged',
      message: 'The branch epic-run-failures and origin/epic-run-failures have diverged.',
    });
    assert.ok(existsSync(wt), 'reused worktree still exists');
    assert.equal(r.gIn(wt, 'rev-parse', 'HEAD'), localCommit);
  });

  test('when every undo fails after lets sync fails in a new worktree, remains lists worktree, branch and claim in reverse order', async (t) => {
    const r = setupRepo(t, {
      number: 279,
      rows: [row('issue edit 279 --remove-assignee', fail('HTTP 502'))],
      files: {
        '.gitignore': '/.agents/skills/lets-*\n/.agents/skills/openspec-*\n/openspec/schemas/lets-*\n',
        'openspec/config.yaml': 'schema: lets-standard\n',
      },
    });
    const missingRelease = join(tempDir(t), 'no-release');
    r.gitWrap.rule({ sub: 'worktree', includes: ['remove'], stderr: 'fatal: locked worktree\n', code: 128 });
    r.gitWrap.rule({ sub: 'branch', includes: ['-D'], stderr: 'fatal: checked out\n', code: 128 });

    const out = printed(await r.enter(
      ['279', '--name', 'epic-run-skeleton', '--schema', 'lets-standard', '--worktree'],
      { WORKFLOW_RELEASE: missingRelease, LETS_SPEC_SKILLS: 'ignored' },
    ));

    const wt = join(r.root, '.workspace', 'lets-go', 'worktrees', 'epic-run-skeleton');
    assert.equal(out.stop.reason, 'sync-failed');
    assert.equal(out.created, true);
    assert.match(out.claim, UUID);
    assert.equal(out.path, wt);
    assert.equal(out.remains.length, 3, JSON.stringify(out.remains));
    assert.equal(out.remains[0].cleanup, `git worktree remove --force ${wt}`);
    assert.equal(out.remains[1].cleanup, 'git branch -D epic-run-skeleton');
    assert.equal(out.remains[2].cleanup, `lets backlog release 279 --claim ${out.claim}`);
    assert.equal(out.remains[2].what, 'the claim of #279');
    for (const entry of out.remains) {
      assert.ok(out.stop.message.includes(entry.what), `message names ${entry.what}: ${out.stop.message}`);
      assert.ok(out.stop.message.includes(entry.cleanup), `message names ${entry.cleanup}: ${out.stop.message}`);
    }
  });

  test('git fetch, switch, worktree add or merge failure on an existing branch stops with git-failed and keeps the branch', async (t) => {
    // 1. git fetch fails on an existing remote branch.
    const r1 = setupRepo(t);
    r1.pushToOrigin('lets-go-chore');
    r1.gitWrap.fail('fetch', 'fatal: fetch broke\n', 128);
    const out1 = printed(await r1.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));
    assert.equal(out1.stop.reason, 'git-failed');
    assert.equal(out1.stop.message, 'fatal: fetch broke');
    assert.deepEqual(out1.remains, []);

    // 2. git worktree add fails on an existing branch.
    const r2 = setupRepo(t, { number: 280 });
    r2.pushToOrigin('epic-run-stacks');
    r2.gitWrap.rule({
      sub: 'worktree',
      includes: ['add'],
      stderr: "fatal: '.workspace/lets-go/worktrees/epic-run-stacks' already exists\n",
      code: 128,
    });
    const out2 = printed(await r2.enter(['280', '--name', 'epic-run-stacks', '--schema', 'lets-standard', '--worktree']));
    assert.equal(out2.stop.reason, 'git-failed');
    assert.equal(out2.stop.message, "fatal: '.workspace/lets-go/worktrees/epic-run-stacks' already exists");
    assert.equal(out2.path, null);
    assert.deepEqual(out2.remains, []);

    // 3. git merge --ff-only fails for a non-divergence reason on a stale branch.
    const r3 = setupRepo(t);
    r3.g('branch', 'lets-go-chore');
    r3.g('push', '--quiet', 'origin', 'lets-go-chore');
    r3.pushToOrigin('lets-go-chore', { 'next.txt': 'x\n' });
    r3.gitWrap.fail('merge', 'error: Your local changes would be overwritten by merge\n', 1);
    const out3 = printed(await r3.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']));
    assert.equal(out3.stop.reason, 'git-failed');
    assert.ok(out3.stop.message.includes('Your local changes would be overwritten by merge'), out3.stop.message);
    assert.ok(!out3.stop.message.includes('\n'), out3.stop.message);
    assert.equal(r3.g('branch', '--list', '--format=%(refname:short)', 'lets-go-chore'), 'lets-go-chore');
  });

  test('a secret setting is redacted from undo failure messages', async (t) => {
    const secret = 'tok-undo-secret-9911';
    const p = withPlugin(t, {
      name: 'jira',
      settings: { token_env: { type: 'secret', default: 'JIRA_TOKEN' } },
      throws: { unassignSelf: { message: `502 with ${secret}` } },
    });
    const pr = setupPluginRepo(t, p);
    pr.gitWrap.rule({ sub: 'switch', includes: ['-c'], stderr: 'fatal: branch exists\n', code: 128 });

    const res = await pr.enter(['PROJ-12', '--name', 'jira-work', '--schema', 'lets-minimal'], { JIRA_TOKEN: secret });
    const out = printed(res);

    assert.equal(out.stop.reason, 'branch-failed');
    assert.ok(out.stop.message.includes('<JIRA_TOKEN>'), out.stop.message);
    assert.ok(!res.output.includes(secret), res.output);
  });
});

describe('backlog errors, failed reads and usage errors', () => {
  test('no linked Project exits 1 with the no-backlog object matching lets backlog claim, and creates no branch', async (t) => {
    const r = setupRepo(t, { rawGhRows: [...repoView('main'), lookup([])] });
    const claimRes = await r.lets(['backlog', 'claim', '149']);
    assert.equal(claimRes.code, 1, claimRes.output);

    const enterRes = await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']);
    assert.equal(enterRes.code, 1, enterRes.output);
    assert.equal(enterRes.stderr, '');
    assert.deepEqual(JSON.parse(enterRes.stdout), JSON.parse(claimRes.stdout));
    assert.equal(JSON.parse(enterRes.stdout).error, 'no-backlog');
    assert.equal(r.g('branch', '--list', 'lets-go-chore'), '');
  });

  test('an unreadable claim election exits 1 with the claim field on stdout and creates no branch', async (t) => {
    const r = setupRepo(t, { state: { readsFailAfterPost: 'HTTP 502' } });

    const res = await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']);
    assert.equal(res.code, 1, res.output);
    assert.equal(res.stderr, '');
    const out = JSON.parse(res.stdout);
    assert.equal(out.error, 'backend-failed');
    assert.match(out.claim, UUID);
    assert.equal(r.g('branch', '--list', 'lets-go-chore'), '');
  });

  test('a secret setting is redacted on exit 1 backlog errors', async (t) => {
    const secret = 'tok-exit1-secret-3310';
    const p = withPlugin(t, {
      name: 'jira',
      settings: { token_env: { type: 'secret', default: 'JIRA_TOKEN' } },
      throws: { assignees: { message: `401 for ${secret}`, code: 'backend-failed' } },
    });
    const pr = setupPluginRepo(t, p);

    const res = await pr.enter(['PROJ-12', '--name', 'jira-work', '--schema', 'lets-minimal'], { JIRA_TOKEN: secret });
    assert.equal(res.code, 1, res.output);
    assert.equal(res.stderr, '');
    const out = JSON.parse(res.stdout);
    assert.equal(out.error, 'backend-failed');
    assert.ok(out.message.includes('<JIRA_TOKEN>'), out.message);
    assert.ok(!res.output.includes(secret), res.output);
  });

  test('when git ls-remote fails, enter exits 4 with stdout empty, stderr naming the error, and writes nothing to gh', async (t) => {
    const r = setupRepo(t);
    r.gitWrap.fail('ls-remote', "fatal: unable to access 'https://github.com/o/r.git/'\n", 128);

    failedWith(await r.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']), 4, 'unable to access');
    assert.ok(!hasGhWrite(r.gh.calls()), JSON.stringify(r.gh.calls()));
  });

  test('when git branch --list, gh repo view, git worktree list or git status fails before any write, enter exits 4', async (t) => {
    const r1 = setupRepo(t);
    r1.gitWrap.rule({ sub: 'branch', includes: ['--list'], stderr: 'fatal: broken refs\n', code: 128 });
    failedWith(await r1.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']), 4, 'broken refs');
    assert.ok(!hasGhWrite(r1.gh.calls()));

    const r2 = setupRepo(t, { rawGhRows: [row('repo view', fail('gh auth login')), ...LOOKUP_ONE, issue()] });
    failedWith(await r2.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal']), 4, 'gh auth login');
    assert.ok(!hasGhWrite(r2.gh.calls()));

    const r3 = setupRepo(t, { number: 281 });
    r3.pushToOrigin('epic-run-failures');
    r3.gitWrap.rule({ sub: 'worktree', includes: ['list'], stderr: 'fatal: corrupt worktrees\n', code: 128 });
    failedWith(await r3.enter(['281', '--name', 'epic-run-failures', '--schema', 'lets-standard', '--worktree']), 4, 'corrupt worktrees');

    const r4 = setupRepo(t, { number: 281 });
    const wt = join(r4.root, '.workspace', 'lets-go', 'worktrees', 'epic-run-failures');
    r4.g('worktree', 'add', '--quiet', '-b', 'epic-run-failures', wt, 'main');
    r4.gitWrap.fail('status', 'fatal: index corrupt\n', 128);
    failedWith(await r4.enter(['281', '--name', 'epic-run-failures', '--schema', 'lets-standard', '--worktree']), 4, 'index corrupt');
  });

  test('outside a Git repository or when git or gh cannot start, enter exits 4', async (t) => {
    const bin = tempDir(t);
    standIn(bin, 'gh', repoView('main'));
    failedWith(await runLets(['go', 'enter', '149', '--name', 'lets-go-chore', '--schema', 'lets-minimal'], {
      cwd: tempDir(t),
      standIns: bin,
    }), 4);

    const r1 = setupRepo(t);
    unstartable(r1.bin, 'git');
    failedWith(await r1.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal'], { PATH: r1.bin }), 4, 'git');

    const r2 = setupRepo(t);
    unstartable(r2.bin, 'gh');
    failedWith(await r2.enter(['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal'], { PATH: r2.bin }), 4, 'gh');
  });

  test('bad arguments and options exit 2 with stdout empty, stderr starting lets go:, and nothing written', async (t) => {
    const r = setupRepo(t);
    const cases: [string[], string][] = [
      [['--name', 'lets-go-chore', '--schema', 'lets-minimal'], 'no key'],
      [['', '--name', 'lets-go-chore', '--schema', 'lets-minimal'], 'empty key'],
      [['149', '150', '--name', 'lets-go-chore', '--schema', 'lets-minimal'], 'two keys'],
      [['149', '--schema', 'lets-minimal'], 'missing --name'],
      [['149', '--name', '', '--schema', 'lets-minimal'], 'empty --name'],
      [['149', '--name', 'Lets_Go', '--schema', 'lets-minimal'], 'non-kebab --name'],
      [['149', '--name', '-lead', '--schema', 'lets-minimal'], 'leading dash --name'],
      [['149', '--name', 'two--dashes', '--schema', 'lets-minimal'], 'double dash --name'],
      [['149', '--name', 'lets-go-chore'], 'missing --schema'],
      [['149', '--name', 'lets-go-chore', '--schema', ''], 'empty --schema'],
      [['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal', '--start', 'HEAD'], 'bad --start'],
      [['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal', '--start', 'a'.repeat(39)], 'short --start'],
      [['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal', '--start', 'z'.repeat(40)], 'non-hex --start'],
      [['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal', '--base', ''], 'empty --base'],
      [['149', '--name', 'lets-go-chore', '--schema', 'lets-minimal', '--base', '--orphan'], 'option --base'],
    ];

    for (const [args, label] of cases) {
      const res = await r.enter(args);
      assert.equal(res.code, 2, `${label}: ${res.output}`);
      assert.equal(res.stdout, '', `${label}: ${res.output}`);
      assert.match(res.stderr, /^lets go: [^\n]+\n$/, `${label}: ${res.stderr}`);
    }
    assert.deepEqual(r.gh.calls(), []);
    assert.equal(r.g('branch', '--list', 'lets-go-chore'), '');
    assert.equal(r.g('branch', '--list', 'Lets_Go'), '');
  });
});

describe('help', () => {
  test('lets go --help names enter', async (t) => {
    const result = await runLets(['go', '--help'], { cwd: tempDir(t) });
    assert.equal(result.code, 0, result.output);
    assert.match(result.stdout, /\benter\b/);
  });

  test('lets go enter --help names each key, option, stop reason, undo, claim arbitration and exit code', async (t) => {
    const result = await runLets(['go', 'enter', '--help'], { cwd: tempDir(t) });
    assert.equal(result.code, 0, result.output);
    const words = [
      ...ENTER_KEYS,
      '--name', '--schema', '--start', '--base', '--worktree',
      ...STOP_REASONS,
    ];
    for (const word of words) {
      const escaped = word.replace(/[-]/g, '\\-');
      assert.match(result.stdout, new RegExp(`(^|[^\\w-])${escaped}($|[^\\w-])`, 'm'), `the help names ${word}`);
    }
    for (const undo of ['git worktree remove --force', 'git branch -D', 'lets backlog release']) {
      assert.ok(result.stdout.includes(undo), `the help names ${undo}`);
    }
    const flat = result.stdout.replace(/\s+/g, ' ');
    assert.match(flat, /assigned issue gives taken before any write/i);
    assert.match(flat, /two sessions.*claim at once.*one winner.*taken/i);
    assert.match(flat, /issue comments reference/i);
    assert.match(flat, /read-lag/i);
    const exits = result.stdout.slice(result.stdout.indexOf('Exit codes:'));
    for (const code of ['0', '1', '2', '4']) {
      assert.match(exits, new RegExp(`^\\s+${code}\\s`, 'm'), `the help names exit code ${code}`);
    }
  });
});
