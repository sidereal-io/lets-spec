// lets go request, run as a program in a temporary Git repository with a
// real bare origin remote, a stand-in gh on PATH, and a transparent git
// wrapper that logs calls and can simulate fetch or ls-remote failures
// without touching the network.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { accessSync, chmodSync, constants, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { REQUEST_KEYS } from '../../lets/src/go/request.ts';
import { fail, itemList, itemRead, json, lookup, LOOKUP_ONE, PROJECT, REPO, selectFields, thread, threadPages } from '../backlog/github.ts';
import { candidate, item as pluginItem, type PluginRepo, withPlugin, write } from '../backlog/plugin.ts';
import { type EnvChanges, git, type LetsResult, pinnedEnv, runLets, type StandIn, type StandInRow, standIn, tempDir, unstartable } from '../support/lets.ts';

const ISSUE_URL = (n: number, repo = REPO) => `https://github.com/${repo}/issues/${n}`;
const PR_URL = (n: number, repo = REPO) => `https://github.com/${repo}/pull/${n}`;

function findRealGit(): string {
  for (const folder of (process.env.PATH ?? '').split(delimiter).filter((f) => f !== '')) {
    const candidate = join(folder, 'git');
    try {
      accessSync(candidate, constants.X_OK);
      if (statSync(candidate).isFile()) return resolve(candidate);
    } catch {}
  }
  throw new Error('git is not on PATH');
}

const REAL_GIT = findRealGit();

/** Stand-in rows for `gh repo view` reporting `branch` as the default branch. */
function repoView(branch = 'main'): StandInRow[] {
  return [
    { args: ['repo', 'view', '--json', 'defaultBranchRef', '--jq', '.defaultBranchRef.name'], stdout: `${branch}\n` },
    { args: ['repo', 'view', '--jq', '.defaultBranchRef.name', '--json', 'defaultBranchRef'], stdout: `${branch}\n` },
    { args: ['repo', 'view', '--json', 'defaultBranchRef', '-q', '.defaultBranchRef.name'], stdout: `${branch}\n` },
    { args: ['repo', 'view', '--json', 'defaultBranchRef'], prefix: true, stdout: `${JSON.stringify({ defaultBranchRef: { name: branch } })}\n` },
  ];
}

/** Stand-in row for `gh pr view <name>` when no pull request exists. */
const noPr = (name: string): StandInRow => ({
  args: ['pr', 'view', name], prefix: true,
  stderr: `no pull requests found for branch "${name}"\n`, code: 1,
});

/** Stand-in row for `gh pr view <name>` returning `value` as JSON. */
const prView = (name: string, value: Record<string, unknown>): StandInRow => ({
  args: ['pr', 'view', name], prefix: true,
  stdout: `${JSON.stringify(value)}\n`,
});

/** Stand-in row for `lets backlog find` (`gh issue list --state open --search ...`). */
const findRow = (issues: { number: number; title: string }[]): StandInRow => ({
  args: ['issue', 'list', '--state', 'open', '--search'], prefix: true,
  ...json(issues),
});

/** Raw GitHub GraphQL issue node for `itemRead`. */
function rawIssue(number: number, title: string, extra: Record<string, unknown> = {}) {
  return {
    number,
    title,
    body: `body of ${number}`,
    url: ISSUE_URL(number),
    state: 'OPEN',
    assignees: [],
    parent: null,
    blockedBy: [],
    subIssues: [],
    ...extra,
  };
}

/** Membership on the default Project with the given fields. */
const membership = (fields: Record<string, string>) => ({ project: { url: PROJECT.url }, ...selectFields(fields) });

/** Ready list item node for `itemList`. */
function readyItem(number: number, { title = `story-${number} — outcome`, priority = 'Must', kind = 'Story', status = 'Todo', size = 'S' }: { title?: string; priority?: string; kind?: string; status?: string; size?: string } = {}) {
  return {
    id: `PVTI_${number}`,
    title,
    content: { type: 'Issue', number, title, url: ISSUE_URL(number), repository: REPO, body: '' },
    kind,
    priority,
    size,
    status,
  };
}

/** Rows for `lets backlog ready` returning the given issues in creation-time order. */
function readyRows(items: { number: number; title?: string; priority?: string; kind?: string; status?: string; size?: string }[], created?: Record<number, string>): StandInRow[] {
  const at = (n: number) => created?.[n] ?? new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString();
  return [
    itemList(items.map((spec) => readyItem(spec.number, spec))),
    {
      args: ['issue', 'list', '--search', 'is:open no:assignee -is:blocked'],
      prefix: true,
      ...json(items.map(({ number }) => ({ number, createdAt: at(number) }))),
    },
  ];
}

interface GitWrapper {
  calls(): string[][];
  fail(subcommand: string, stderr: string, code?: number): void;
}

/** Writes a transparent `git` wrapper in `bin` that logs args and delegates to the real `git`. */
function wrapGit(bin: string): GitWrapper {
  const logFile = join(bin, '.git.log');
  const failFile = join(bin, '.git.fail.json');
  const script = join(bin, 'git');
  writeFileSync(failFile, '{}');
  writeFileSync(script, `#!${process.execPath}
const fs = process.getBuiltinModule('node:fs');
const { spawnSync } = process.getBuiltinModule('node:child_process');
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(logFile)}, JSON.stringify(args) + '\\n');
const fails = JSON.parse(fs.readFileSync(${JSON.stringify(failFile)}, 'utf8'));
const sub = args.find((a) => !a.startsWith('-'));
if (sub && Object.hasOwn(fails, sub)) {
  const f = fails[sub];
  if (f.stderr) process.stderr.write(f.stderr);
  process.exit(f.code ?? 128);
}
const res = spawnSync(${JSON.stringify(REAL_GIT)}, args, { stdio: 'inherit' });
if (res.error) {
  process.stderr.write(res.error.message + '\\n');
  process.exit(127);
}
process.exit(res.status ?? 1);
`);
  chmodSync(script, 0o755);
  return {
    calls: () => existsSync(logFile)
      ? readFileSync(logFile, 'utf8').split('\n').filter((l) => l !== '').map((l) => JSON.parse(l))
      : [],
    fail(subcommand, stderr, code = 128) {
      const current = JSON.parse(readFileSync(failFile, 'utf8'));
      current[subcommand] = { stderr, code };
      writeFileSync(failFile, JSON.stringify(current));
    },
  };
}

interface RequestRepo {
  root: string;
  origin: string;
  bin: string;
  xdg: string;
  gh: StandIn;
  gitWrap: GitWrapper;
  answer(rows: StandInRow[]): void;
  /** Runs real git in `root` (does not log into `gitWrap`). */
  g(...args: string[]): string;
  /** Pushes a new commit onto `branch` in `origin` from a separate clone, without changing `root`. Returns the full commit hash. */
  pushToOrigin(branch: string, files?: Record<string, string>, message?: string): string;
  /** Runs `lets go request <args>` in `root`. */
  request(args?: string[], env?: EnvChanges): Promise<LetsResult>;
  /** Runs any `lets <args>` in `root` with the same stand-ins and XDG config. */
  lets(args: string[], env?: EnvChanges): Promise<LetsResult>;
}

/** A temporary Git repository on `defaultBranch` with a real bare `origin` remote and stand-in `gh`. */
function setupRepo(t: TestContext, rows: StandInRow[], { defaultBranch = 'main', repoConfig, userConfig }: { defaultBranch?: string; repoConfig?: string; userConfig?: string } = {}): RequestRepo {
  const tmp = tempDir(t);
  const origin = join(tmp, 'origin.git');
  const root = join(tmp, 'work');
  const bin = join(tmp, 'bin');
  const xdg = join(tmp, 'xdg');
  for (const dir of [origin, root, bin, xdg]) mkdirSync(dir);

  const runGit = (cwd: string, ...args: string[]) => {
    const res = spawnSync(REAL_GIT, args, { cwd, env: pinnedEnv(), encoding: 'utf8' });
    assert.equal(res.status, 0, `git ${args.join(' ')} in ${cwd}: ${res.stderr}`);
    return res.stdout.trim();
  };

  runGit(origin, 'init', '--quiet', '--bare', '--initial-branch', defaultBranch);
  runGit(root, 'init', '--quiet', '--initial-branch', defaultBranch);
  runGit(root, 'remote', 'add', 'origin', origin);
  writeFileSync(join(root, 'README.md'), 'app\n');
  runGit(root, 'add', '.');
  runGit(root, 'commit', '--quiet', '-m', 'chore: start');
  runGit(root, 'push', '--quiet', '-u', 'origin', defaultBranch);

  if (repoConfig !== undefined) write(join(root, '.lets', 'config.yaml'), repoConfig);
  if (userConfig !== undefined) write(join(xdg, 'lets', 'config.yaml'), userConfig);

  let gh = standIn(bin, 'gh', [...repoView(defaultBranch), ...rows]);
  const gitWrap = wrapGit(bin);

  return {
    root,
    origin,
    bin,
    xdg,
    get gh() { return gh; },
    gitWrap,
    answer(next) { gh = standIn(bin, 'gh', [...repoView(defaultBranch), ...next]); },
    g: (...args) => runGit(root, ...args),
    pushToOrigin(branch, files = { 'remote.txt': `${branch}-${Date.now()}\n` }, message = `chore: update ${branch}`) {
      const clone = tempDir(t);
      runGit(clone, 'clone', '--quiet', origin, '.');
      const exists = spawnSync(REAL_GIT, ['show-ref', '--verify', '--quiet', `refs/remotes/origin/${branch}`], { cwd: clone, env: pinnedEnv() }).status === 0;
      if (exists) runGit(clone, 'switch', '--quiet', branch);
      else runGit(clone, 'switch', '--quiet', '-c', branch);
      for (const [path, content] of Object.entries(files)) {
        mkdirSync(dirname(join(clone, path)), { recursive: true });
        writeFileSync(join(clone, path), content);
      }
      runGit(clone, 'add', '.');
      runGit(clone, 'commit', '--quiet', '-m', message);
      runGit(clone, 'push', '--quiet', 'origin', branch);
      return runGit(clone, 'rev-parse', 'HEAD');
    },
    request: (args = [], env = {}) => runLets(['go', 'request', ...args], { cwd: root, standIns: bin, env: { XDG_CONFIG_HOME: xdg, ...env } }),
    lets: (args, env = {}) => runLets(args, { cwd: root, standIns: bin, env: { XDG_CONFIG_HOME: xdg, ...env } }),
  };
}

/** Parses one exit-0 `lets go request` line and checks the twelve keys in exact order. */
function printed(result: LetsResult): Record<string, any> {
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /^[^\n]*\n$/, `stdout is one line: ${result.stdout}`);
  const value = JSON.parse(result.stdout);
  assert.deepEqual(Object.keys(value), [...REQUEST_KEYS], result.stdout);
  return value;
}

/** Checks an exit-2 or exit-4 failure: empty stdout and one `lets go: ` line on stderr holding each of `named`. */
function failedWith(result: LetsResult, code: 2 | 4, ...named: string[]): void {
  assert.equal(result.code, code, result.output);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^lets go: [^\n]+\n$/, result.stderr);
  for (const part of named) assert.ok(result.stderr.includes(part), `expected ${JSON.stringify(part)} in ${result.stderr}`);
}

/** Prepares a `PluginRepo` with a bare `origin` remote and a stand-in `gh` answering `repoView` + `rows`, and runs `lets go request`. */
function setupPluginRepo(t: TestContext, p: PluginRepo, rows: StandInRow[] = []): { run: (args?: string[], env?: EnvChanges) => Promise<LetsResult>; gh: StandIn; gitWrap: GitWrapper } {
  const origin = tempDir(t);
  const bin = tempDir(t);
  const xdg = dirname(dirname(p.configFile));
  const runGit = (cwd: string, ...args: string[]) => {
    const res = spawnSync(REAL_GIT, args, { cwd, env: pinnedEnv(), encoding: 'utf8' });
    assert.equal(res.status, 0, `git ${args.join(' ')} in ${cwd}: ${res.stderr}`);
  };
  runGit(origin, 'init', '--quiet', '--bare', '--initial-branch', 'main');
  runGit(p.repo, 'symbolic-ref', 'HEAD', 'refs/heads/main');
  runGit(p.repo, 'remote', 'add', 'origin', origin);
  writeFileSync(join(p.repo, 'README.md'), 'app\n');
  runGit(p.repo, 'add', '.');
  runGit(p.repo, 'commit', '--quiet', '-m', 'chore: start');
  runGit(p.repo, 'push', '--quiet', '-u', 'origin', 'main');
  const gh = standIn(bin, 'gh', [...repoView('main'), ...rows]);
  const gitWrap = wrapGit(bin);
  return {
    gh,
    gitWrap,
    run: (args = [], env = {}) => runLets(['go', 'request', ...args], { cwd: p.repo, standIns: bin, env: { XDG_CONFIG_HOME: xdg, ...env } }),
  };
}

describe('output shape and read-only invariant', () => {
  test('an issue on the default branch prints the twelve keys in order and matches lets backlog item', async (t) => {
    const issue149 = rawIssue(149, 'lets-go-chore — lets-go runs a chore');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(149, issue149, [membership({ kind: 'Chore', priority: 'Should', size: 'S', status: 'Todo' })]),
      noPr('lets-go-chore'),
    ]);
    const itemRes = await r.lets(['backlog', 'item', '149']);
    assert.equal(itemRes.code, 0, itemRes.output);
    const expectedItem = JSON.parse(itemRes.stdout);

    const out = printed(await r.request(['--', '149']));
    assert.deepEqual(out, {
      default: 'main',
      branch: 'main',
      'at-default': true,
      start: null,
      request: 'issue',
      issue: expectedItem,
      name: 'lets-go-chore',
      blockers: [],
      'change-branch': { here: false, origin: false },
      'pull-request': null,
      candidates: null,
      stop: null,
    });
  });

  test('the command writes nothing to the working tree, HEAD, branches, backlog or pull request', async (t) => {
    const issue149 = rawIssue(149, 'lets-go-chore — lets-go runs a chore');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(149, issue149, [membership({ kind: 'Chore', priority: 'Should', size: 'S', status: 'Todo' })]),
      noPr('lets-go-chore'),
    ]);
    const headBefore = r.g('rev-parse', 'HEAD');
    const branchesBefore = r.g('branch', '--format=%(refname:short)');

    printed(await r.request(['--', '149']));

    assert.equal(r.g('status', '--porcelain'), '');
    assert.equal(r.g('rev-parse', 'HEAD'), headBefore);
    assert.equal(r.g('branch', '--format=%(refname:short)'), branchesBefore);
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

describe('classifying the rest of the request', () => {
  test('a number with a hash and surrounding whitespace is read as an issue', async (t) => {
    const issue149 = rawIssue(149, 'lets-go-chore — lets-go runs a chore');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(149, issue149, [membership({ kind: 'Chore' })]),
      noPr('lets-go-chore'),
    ]);
    const out = printed(await r.request(['--', '  #149  ']));
    assert.equal(out.request, 'issue');
    assert.equal(out.issue.key, '149');
  });

  test('one word that is not a key is an idea and does not ask gh for an item', async (t) => {
    const r = setupRepo(t, [...LOOKUP_ONE]);
    const out = printed(await r.request(['--', 'refactor']));
    assert.equal(out.request, 'idea');
    assert.equal(out.issue, null);
    assert.equal(out.name, null);
    assert.equal(out.blockers, null);
    assert.equal(out['change-branch'], null);
    assert.equal(out['pull-request'], null);
    assert.equal(out.candidates, null);
    assert.equal(out.stop, null);
    assert.ok(!r.gh.calls().some((c) => c[0] === 'api' && c[1] === 'graphql'), JSON.stringify(r.gh.calls()));
  });

  test('one word that is not a key succeeds with no Project linked and no graphql call', async (t) => {
    const r = setupRepo(t, [lookup([])]);
    const out = printed(await r.request(['--', 'refactor']));
    assert.equal(out.request, 'idea');
    assert.equal(out.stop, null);
    assert.ok(!r.gh.calls().some((c) => c[0] === 'api' && c[1] === 'graphql'), JSON.stringify(r.gh.calls()));
  });

  test('one word that is not a key resolves no plugin setting and runs no create', async (t) => {
    const p = withPlugin(t, { name: 'jira', settings: { url: { type: 'string' } } });
    const { run } = setupPluginRepo(t, p);
    const out = printed(await run(['--', 'refactor']));
    assert.equal(out.request, 'idea');
    assert.equal(out.stop, null);
    assert.deepEqual(p.log().filter((e) => e.event === 'create'), []);
    assert.deepEqual(p.methods(), []);
  });

  test('one word with an apostrophe is an idea', async (t) => {
    const r = setupRepo(t, []);
    const out = printed(await r.request(['--', "can't"]));
    assert.equal(out.request, 'idea');
    assert.equal(out.stop, null);
  });

  test('several words on the default branch need no backlog provider', async (t) => {
    const r = setupRepo(t, [], { repoConfig: 'version: 4\nbacklog:\n  provider: no-such-provider\n' });
    const out = printed(await r.request(['--', 'add a --quiet flag to lets sync']));
    assert.equal(out.request, 'idea');
    assert.equal(out.issue, null);
    assert.equal(out.stop, null);
  });

  test('no argument and whitespace-only argument are next', async (t) => {
    const r = setupRepo(t, [...LOOKUP_ONE, ...readyRows([])]);
    assert.equal(printed(await r.request()).request, 'next');
    assert.equal(printed(await r.request(['--', '   \t  '])).request, 'next');
  });

  test('a key of another backlog provider plugin is read as an issue', async (t) => {
    const proj12 = pluginItem('PROJ-12', { title: 'jira-work — do work', kind: 'Story', status: 'Todo' });
    const p = withPlugin(t, { items: { 'PROJ-12': proj12 } });
    const { run } = setupPluginRepo(t, p, [noPr('jira-work')]);
    const out = printed(await run(['--', 'PROJ-12']));
    assert.equal(out.request, 'issue');
    assert.equal(out.issue.key, 'PROJ-12');
    assert.equal(out.name, 'jira-work');
    assert.equal(out.stop, null);
  });
});

describe('checkout at the default branch decision', () => {
  test('a clean T3 Code worktree at origin/main has at-default true and start equal to HEAD', async (t) => {
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      // An issue whose title mentions the branch without starting with "<branch> — " is not a match.
      findRow([{ number: 99, title: 'other-change — mentions t3/d0dcada9' }]),
      ...readyRows([]),
    ]);
    r.g('switch', '--quiet', '-c', 't3/d0dcada9');
    const head = r.g('rev-parse', 'HEAD');

    const out = printed(await r.request());
    assert.equal(out.branch, 't3/d0dcada9');
    assert.equal(out['at-default'], true);
    assert.equal(out.start, head);
    assert.equal(out.request, 'next');
    assert.equal(out.stop, null);
    assert.ok(r.gitWrap.calls().some((c) => c[0] === 'fetch' && c.includes('origin') && c.includes('main')), JSON.stringify(r.gitWrap.calls()));
  });

  test('a detached HEAD at origin/main has branch null, at-default true, start equal to HEAD, and skips the title search', async (t) => {
    const r = setupRepo(t, [...LOOKUP_ONE, ...readyRows([])]);
    const head = r.g('rev-parse', 'HEAD');
    r.g('checkout', '--quiet', '--detach', head);

    const out = printed(await r.request());
    assert.equal(out.branch, null);
    assert.equal(out['at-default'], true);
    assert.equal(out.start, head);
    assert.ok(!r.gh.calls().some((c) => c[0] === 'issue' && c[1] === 'list' && c.includes('--state') && c.includes('open')), JSON.stringify(r.gh.calls()));
  });

  test('changes only in .workspace/ and ignored files keep at-default true', async (t) => {
    const r = setupRepo(t, [...LOOKUP_ONE, findRow([]), ...readyRows([])]);
    writeFileSync(join(r.root, '.gitignore'), 'ignored.log\n');
    r.g('add', '.gitignore');
    r.g('commit', '--quiet', '-m', 'chore: ignore');
    r.g('push', '--quiet', 'origin', 'main');
    r.g('switch', '--quiet', '-c', 't3/d0dcada9');
    const head = r.g('rev-parse', 'HEAD');
    write(join(r.root, '.workspace', 'notes.md'), 'scratch\n');
    writeFileSync(join(r.root, 'ignored.log'), 'ignored\n');

    const out = printed(await r.request());
    assert.equal(out['at-default'], true);
    assert.equal(out.start, head);
  });

  test('an uncommitted edit outside .workspace/ sets at-default false, start null, and runs no git fetch', async (t) => {
    const r = setupRepo(t, [...LOOKUP_ONE, findRow([])]);
    r.g('switch', '--quiet', '-c', 't3/d0dcada9');
    write(join(r.root, 'openspec', 'discovery.md'), 'edited\n');

    const out = printed(await r.request(['--', 'an idea']));
    assert.equal(out['at-default'], false);
    assert.equal(out.start, null);
    assert.equal(out.stop.reason, 'idea-needs-default-branch');
    assert.ok(!r.gitWrap.calls().some((c) => c[0] === 'fetch'), JSON.stringify(r.gitWrap.calls()));
  });

  test('a clean checkout behind origin/main has at-default false and start null', async (t) => {
    const r = setupRepo(t, [...LOOKUP_ONE, findRow([])]);
    r.g('switch', '--quiet', '-c', 't3/d0dcada9');
    r.pushToOrigin('main', { 'ahead.txt': 'new\n' }, 'chore: advance main');

    const out = printed(await r.request(['--', 'an idea']));
    assert.equal(out['at-default'], false);
    assert.equal(out.start, null);
    assert.equal(out.stop.reason, 'idea-needs-default-branch');
  });

  test('a change branch sets at-default false and runs no git status and no git fetch', async (t) => {
    const issue149 = rawIssue(149, 'lets-go-chore — lets-go runs a chore');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      findRow([{ number: 149, title: 'lets-go-chore — lets-go runs a chore' }]),
      itemRead(149, issue149, [membership({ kind: 'Chore' })]),
      noPr('lets-go-chore'),
    ]);
    r.g('switch', '--quiet', '-c', 'lets-go-chore');

    const out = printed(await r.request());
    assert.equal(out['at-default'], false);
    assert.equal(out.start, null);
    assert.ok(!r.gitWrap.calls().some((c) => c[0] === 'status'), JSON.stringify(r.gitWrap.calls()));
    assert.ok(!r.gitWrap.calls().some((c) => c[0] === 'fetch'), JSON.stringify(r.gitWrap.calls()));
  });

  test('the default branch with uncommitted changes has at-default true and runs no title search or git fetch', async (t) => {
    const r = setupRepo(t, []);
    writeFileSync(join(r.root, 'README.md'), 'edited\n');

    const out = printed(await r.request(['--', 'add a --quiet flag']));
    assert.equal(out['at-default'], true);
    assert.equal(out.start, null);
    assert.ok(!r.gh.calls().some((c) => c[0] === 'issue' && c[1] === 'list'), JSON.stringify(r.gh.calls()));
    assert.ok(!r.gitWrap.calls().some((c) => c[0] === 'fetch'), JSON.stringify(r.gitWrap.calls()));
  });

  test('a later call with --start keeps at-default true and start unchanged without searching titles or fetching', async (t) => {
    const issue152 = rawIssue(152, 'lets-go-story — build a story');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(152, issue152, [membership({ kind: 'Story' })]),
      noPr('lets-go-story'),
    ]);
    r.g('switch', '--quiet', '-c', 't3/d0dcada9');
    const startCommit = r.g('rev-parse', 'HEAD');
    r.pushToOrigin('main', { 'ahead.txt': 'later\n' }, 'chore: move main');
    write(join(r.root, 'openspec', 'discovery.md'), 'shape edits\n');

    const out = printed(await r.request(['--start', startCommit, '--', '152']));
    assert.equal(out['at-default'], true);
    assert.equal(out.start, startCommit);
    assert.equal(out.issue.key, '152');
    assert.equal(out.stop, null);
    assert.ok(!r.gh.calls().some((c) => c[0] === 'issue' && c[1] === 'list'), JSON.stringify(r.gh.calls()));
    assert.ok(!r.gitWrap.calls().some((c) => c[0] === 'fetch'), JSON.stringify(r.gitWrap.calls()));
  });

  test('--start that is not a 40-hex-digit commit hash exits 2 and names --start', async (t) => {
    const r = setupRepo(t, []);
    for (const bad of ['HEAD', 'a'.repeat(39), 'a'.repeat(41), 'z'.repeat(40)]) {
      failedWith(await r.request(['--start', bad, '--', '152']), 2, '--start');
    }
  });
});

describe('outside the default branch', () => {
  test('an idea on a change branch stops with idea-needs-default-branch', async (t) => {
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      findRow([{ number: 149, title: 'lets-go-chore — lets-go runs a chore' }]),
    ]);
    r.g('switch', '--quiet', '-c', 'lets-go-chore');

    const out = printed(await r.request(['--', 'fix the typo in the README']));
    assert.equal(out['at-default'], false);
    assert.equal(out.request, 'idea');
    assert.equal(out.issue, null);
    assert.equal(out.name, null);
    assert.equal(out.blockers, null);
    assert.equal(out['change-branch'], null);
    assert.equal(out['pull-request'], null);
    assert.equal(out.candidates, null);
    assert.deepEqual(out.stop, {
      reason: 'idea-needs-default-branch',
      message: 'An idea needs the default branch. Run lets-go with the idea in a checkout at the default branch.',
    });
  });

  test('nothing on a change branch with one match reads that issue and keeps request next', async (t) => {
    const issue149 = rawIssue(149, 'lets-go-chore — lets-go runs a chore');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      findRow([{ number: 149, title: 'lets-go-chore — lets-go runs a chore' }]),
      itemRead(149, issue149, [membership({ kind: 'Chore' })]),
      noPr('lets-go-chore'),
    ]);
    r.g('switch', '--quiet', '-c', 'lets-go-chore');

    const out = printed(await r.request());
    assert.equal(out.request, 'next');
    assert.equal(out.issue.key, '149');
    assert.equal(out.name, 'lets-go-chore');
    assert.equal(out.candidates, null);
    assert.equal(out.stop, null);
  });

  test('two open issues matching the branch stop with several-change-issues', async (t) => {
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      findRow([
        { number: 149, title: 'lets-go-chore — first' },
        { number: 150, title: 'lets-go-chore — second' },
      ]),
    ]);
    r.g('switch', '--quiet', '-c', 'lets-go-chore');

    const out = printed(await r.request());
    assert.equal(out.issue, null);
    assert.deepEqual(out.stop, {
      reason: 'several-change-issues',
      message: 'Several open issues\' titles start with "lets-go-chore — ": #149, #150. lets-go needs the issue number.',
    });
  });

  test('nothing on a branch with no matching issue stops with no-change-issue', async (t) => {
    const r = setupRepo(t, [...LOOKUP_ONE, findRow([])]);
    r.g('switch', '--quiet', '-c', 'fix-typo');
    writeFileSync(join(r.root, 'README.md'), 'dirty\n');

    const out = printed(await r.request());
    assert.equal(out.issue, null);
    assert.deepEqual(out.stop, {
      reason: 'no-change-issue',
      message: 'No open issue\'s title starts with "fix-typo — ". lets-go runs in a checkout at the default branch or on a change\'s branch, and needs the issue number on a change\'s branch.',
    });
  });

  test('an issue that does not match the branch stops with issue-branch-mismatch and reads no item', async (t) => {
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      findRow([{ number: 200, title: 'step-strategy — another issue' }]),
    ]);
    r.g('switch', '--quiet', '-c', 'step-strategy');

    const out = printed(await r.request(['--', '149']));
    assert.equal(out.issue, null);
    assert.deepEqual(out.stop, {
      reason: 'issue-branch-mismatch',
      message: '#149 and the branch step-strategy do not match: the issue\'s title does not start with "step-strategy — ".',
    });
    assert.ok(!r.gh.calls().some((c) => c.includes('number=149')), JSON.stringify(r.gh.calls()));
  });

  test('on a detached HEAD outside the default branch, stop messages name the branch HEAD', async (t) => {
    const r = setupRepo(t, [...LOOKUP_ONE]);
    const head = r.g('rev-parse', 'HEAD');
    r.g('checkout', '--quiet', '--detach', head);
    writeFileSync(join(r.root, 'README.md'), 'dirty\n');

    const nextOut = printed(await r.request());
    assert.equal(nextOut.branch, null);
    assert.equal(nextOut['at-default'], false);
    assert.deepEqual(nextOut.stop, {
      reason: 'no-change-issue',
      message: 'No open issue\'s title starts with "HEAD — ". lets-go runs in a checkout at the default branch or on a change\'s branch, and needs the issue number on a change\'s branch.',
    });

    const issueOut = printed(await r.request(['--', '149']));
    assert.deepEqual(issueOut.stop, {
      reason: 'issue-branch-mismatch',
      message: '#149 and the branch HEAD do not match: the issue\'s title does not start with "HEAD — ".',
    });
  });
});

describe('next in a checkout at the default branch', () => {
  test('lists ready candidates in lets backlog ready order without reading an item, branch or pull request', async (t) => {
    const readyData = readyRows([
      { number: 152, title: 'lets-go-story — story', priority: 'Should' },
      { number: 149, title: 'lets-go-chore — chore', priority: 'Must' },
    ]);
    const r = setupRepo(t, [...LOOKUP_ONE, ...readyData]);
    const expected = JSON.parse((await r.lets(['backlog', 'ready'])).stdout).issues;

    const out = printed(await r.request());
    assert.equal(out.request, 'next');
    assert.deepEqual(out.candidates, expected);
    assert.deepEqual(out.candidates.map((c: { key: string }) => c.key), ['149', '152']);
    assert.equal(out.issue, null);
    assert.equal(out.name, null);
    assert.equal(out.blockers, null);
    assert.equal(out['change-branch'], null);
    assert.equal(out['pull-request'], null);
    assert.equal(out.stop, null);
    assert.ok(!r.gitWrap.calls().some((c) => c[0] === 'ls-remote'), JSON.stringify(r.gitWrap.calls()));
    assert.ok(!r.gh.calls().some((c) => c[0] === 'pr'), JSON.stringify(r.gh.calls()));
  });

  test('--exclude leaves named keys out of candidates', async (t) => {
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      ...readyRows([
        { number: 149, title: 'lets-go-chore — chore', priority: 'Must' },
        { number: 152, title: 'lets-go-story — story', priority: 'Should' },
      ]),
    ]);
    const out = printed(await r.request(['--exclude', '149']));
    assert.deepEqual(out.candidates.map((c: { key: string }) => c.key), ['152']);
  });

  test('when nothing is ready, candidates is [] and stop is null', async (t) => {
    const r = setupRepo(t, [...LOOKUP_ONE, ...readyRows([])]);
    const out = printed(await r.request());
    assert.deepEqual(out.candidates, []);
    assert.equal(out.stop, null);
  });

  test('--exclude with an issue or an idea exits 2 and names --exclude', async (t) => {
    const r = setupRepo(t, [...LOOKUP_ONE]);
    failedWith(await r.request(['--exclude', '149', '--', '152']), 2, '--exclude');
    failedWith(await r.request(['--exclude', '149', '--', 'an idea']), 2, '--exclude');
  });
});

describe('issue, blockers and change branch', () => {
  test('a started change on origin only reports here false and origin true', async (t) => {
    const issue149 = rawIssue(149, 'lets-go-chore — lets-go runs a chore');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(149, issue149, [membership({ kind: 'Chore' })]),
      noPr('lets-go-chore'),
    ]);
    r.pushToOrigin('lets-go-chore');

    const out = printed(await r.request(['--', '149']));
    assert.deepEqual(out['change-branch'], { here: false, origin: true });
  });

  test('on the change branch with no remote branch reports here true and origin false', async (t) => {
    const issue149 = rawIssue(149, 'lets-go-chore — lets-go runs a chore');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      findRow([{ number: 149, title: 'lets-go-chore — lets-go runs a chore' }]),
      itemRead(149, issue149, [membership({ kind: 'Chore' })]),
      noPr('lets-go-chore'),
    ]);
    r.g('switch', '--quiet', '-c', 'lets-go-chore');

    const out = printed(await r.request());
    assert.deepEqual(out['change-branch'], { here: true, origin: false });
  });

  test('blockers keeps only OPEN entries in order, and does not stop when the change branch exists', async (t) => {
    const issue152 = rawIssue(152, 'lets-go-story — story', {
      blockedBy: {
        nodes: [
          { number: 149, title: 'open blocker', url: ISSUE_URL(149), state: 'OPEN', repository: { nameWithOwner: REPO } },
          { number: 150, title: 'closed blocker', url: ISSUE_URL(150), state: 'CLOSED', repository: { nameWithOwner: REPO } },
        ],
        totalCount: 2,
      },
    });
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(152, issue152, [membership({ kind: 'Story' })]),
      noPr('lets-go-story'),
    ]);
    r.pushToOrigin('lets-go-story');

    const out = printed(await r.request(['--', '152']));
    assert.deepEqual(out.blockers, [{ key: '149', label: '#149', title: 'open blocker', state: 'OPEN', url: ISSUE_URL(149) }]);
    assert.equal(out.stop, null);
  });

  test('an epic sets change-branch and pull-request to null and runs no git ls-remote and no gh pr view', async (t) => {
    const epic278 = rawIssue(278, 'epic-run — build an epic');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(278, epic278, [membership({ kind: 'Epic' })]),
    ]);

    const out = printed(await r.request(['--', '278']));
    assert.equal(out.issue.key, '278');
    assert.equal(out['change-branch'], null);
    assert.equal(out['pull-request'], null);
    assert.equal(out.stop, null);
    assert.ok(!r.gitWrap.calls().some((c) => c[0] === 'ls-remote'), JSON.stringify(r.gitWrap.calls()));
    assert.ok(!r.gh.calls().some((c) => c[0] === 'pr' && c[1] === 'view'), JSON.stringify(r.gh.calls()));
  });

  test('a title with no lower-case kebab-case change name sets name, change-branch and pull-request to null', async (t) => {
    for (const [num, title] of [[160, 'Fix the README'], [161, 'UpperCase — not kebab']] as const) {
      const r = setupRepo(t, [
        ...LOOKUP_ONE,
        itemRead(num, rawIssue(num, title), [membership({ kind: 'Chore' })]),
      ]);
      const out = printed(await r.request(['--', String(num)]));
      assert.equal(out.name, null, title);
      assert.equal(out['change-branch'], null, title);
      assert.equal(out['pull-request'], null, title);
      assert.equal(out.stop, null, title);
      assert.ok(!r.gitWrap.calls().some((c) => c[0] === 'ls-remote'), title);
      assert.ok(!r.gh.calls().some((c) => c[0] === 'pr' && c[1] === 'view'), title);
    }
  });
});

describe('merged and closed pull requests', () => {
  test('a merged pull request stops with merged, prints no closedAt, and reads no thread', async (t) => {
    const issue202 = rawIssue(202, 'lets-go-one-rule-once — one rule once');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(202, issue202, [membership({ kind: 'Story' })]),
      prView('lets-go-one-rule-once', { number: 214, url: PR_URL(214), state: 'MERGED', closedAt: '2026-12-01T10:00:00Z' }),
    ]);

    const out = printed(await r.request(['--', '202']));
    assert.deepEqual(out['pull-request'], { number: 214, url: PR_URL(214), state: 'MERGED' });
    assert.deepEqual(out.stop, {
      reason: 'merged',
      message: `The change lets-go-one-rule-once is merged, in ${PR_URL(214)}. The run is finished.`,
    });
    assert.ok(!r.gh.calls().some((c) => c.some((arg) => arg.startsWith('query=') && arg.includes('comments('))), JSON.stringify(r.gh.calls()));
  });

  test('a rejected change whose branch was deleted stops with rejected', async (t) => {
    const issue149 = rawIssue(149, 'lets-go-chore — lets-go runs a chore');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(149, issue149, [membership({ kind: 'Chore' })]),
      prView('lets-go-chore', { number: 170, url: PR_URL(170), state: 'CLOSED', closedAt: '2026-12-10T10:00:00Z' }),
      thread(threadPages([[]], { issue: { createdAt: '2026-11-01T10:00:00Z', lastEditedAt: '2026-12-01T10:00:00Z' } })),
    ]);

    const out = printed(await r.request(['--', '149']));
    assert.deepEqual(out['change-branch'], { here: false, origin: false });
    assert.deepEqual(out.stop, {
      reason: 'rejected',
      message: `The change lets-go-chore was rejected: its pull request ${PR_URL(170)} is closed. There is nothing to resume.`,
    });
  });

  test('a story edited after its pull request closed stops with reshaped', async (t) => {
    const issue149 = rawIssue(149, 'lets-go-chore — lets-go runs a chore');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(149, issue149, [membership({ kind: 'Story' })]),
      prView('lets-go-chore', { number: 170, url: PR_URL(170), state: 'CLOSED', closedAt: '2026-12-10T10:00:00Z' }),
      thread(threadPages([[]], { issue: { createdAt: '2026-11-01T10:00:00Z', lastEditedAt: '2026-12-12T10:00:00Z' } })),
    ]);

    const out = printed(await r.request(['--', '149']));
    assert.deepEqual(out.stop, {
      reason: 'reshaped',
      message: `#149 was shaped again after its pull request ${PR_URL(170)} closed. Give the issue a new change name with the lets-shape skill: change the part of its title before " — ". Then run lets-go again.`,
    });
  });

  test('compares lastEditedAt and closedAt as points in time across timezone offsets', async (t) => {
    const issue149 = rawIssue(149, 'lets-go-chore — lets-go runs a chore');
    // 2026-12-11T00:00:00+01:00 is 2026-12-10T23:00:00Z, which is earlier than 2026-12-10T23:30:00Z.
    const earlier = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(149, issue149, [membership({ kind: 'Story' })]),
      prView('lets-go-chore', { number: 170, url: PR_URL(170), state: 'CLOSED', closedAt: '2026-12-10T23:30:00Z' }),
      thread(threadPages([[]], { issue: { createdAt: '2026-11-01T10:00:00Z', lastEditedAt: '2026-12-11T00:00:00+01:00' } })),
    ]);
    assert.equal(printed(await earlier.request(['--', '149'])).stop.reason, 'rejected');

    // Equal timestamps do not count as edited after close.
    const equal = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(149, issue149, [membership({ kind: 'Story' })]),
      prView('lets-go-chore', { number: 170, url: PR_URL(170), state: 'CLOSED', closedAt: '2026-12-10T23:00:00Z' }),
      thread(threadPages([[]], { issue: { createdAt: '2026-11-01T10:00:00Z', lastEditedAt: '2026-12-11T00:00:00+01:00' } })),
    ]);
    assert.equal(printed(await equal.request(['--', '149'])).stop.reason, 'rejected');

    // 2026-12-10T23:00:00Z is later than 2026-12-10T23:30:00+01:00 (22:30:00Z).
    const later = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(149, issue149, [membership({ kind: 'Story' })]),
      prView('lets-go-chore', { number: 170, url: PR_URL(170), state: 'CLOSED', closedAt: '2026-12-10T23:30:00+01:00' }),
      thread(threadPages([[]], { issue: { createdAt: '2026-11-01T10:00:00Z', lastEditedAt: '2026-12-10T23:00:00Z' } })),
    ]);
    assert.equal(printed(await later.request(['--', '149'])).stop.reason, 'reshaped');
  });

  test('an issue created after the pull request closed with lastEditedAt null stops with reshaped', async (t) => {
    const issue188 = rawIssue(188, 'lets-go-chore — new take');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(188, issue188, [membership({ kind: 'Story' })]),
      prView('lets-go-chore', { number: 170, url: PR_URL(170), state: 'CLOSED', closedAt: '2026-12-10T10:00:00Z' }),
      thread(threadPages([[]], { issue: { createdAt: '2026-12-15T10:00:00Z', lastEditedAt: null } })),
    ]);

    const out = printed(await r.request(['--', '188']));
    assert.equal(out.stop.reason, 'reshaped');
  });

  test('a closed pull request with a backlog provider that keeps no comments stops with rejected', async (t) => {
    const acme12 = pluginItem('ACME-12', { title: 'lets-go-chore — chore', kind: 'Chore' });
    const p = withPlugin(t, { items: { 'ACME-12': acme12 }, leaveOut: ['readThread', 'postComment'] });
    const { run } = setupPluginRepo(t, p, [
      prView('lets-go-chore', { number: 170, url: PR_URL(170), state: 'CLOSED', closedAt: '2026-12-10T10:00:00Z' }),
    ]);

    const out = printed(await run(['--', 'ACME-12']));
    assert.equal(out.stop.reason, 'rejected');
  });

  test('an open pull request does not stop and reads no thread', async (t) => {
    const issue149 = rawIssue(149, 'lets-go-chore — lets-go runs a chore');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(149, issue149, [membership({ kind: 'Chore' })]),
      prView('lets-go-chore', { number: 171, url: PR_URL(171), state: 'OPEN', closedAt: null }),
    ]);

    const out = printed(await r.request(['--', '149']));
    assert.deepEqual(out['pull-request'], { number: 171, url: PR_URL(171), state: 'OPEN' });
    assert.equal(out.stop, null);
    assert.ok(!r.gh.calls().some((c) => c.some((arg) => arg.startsWith('query=') && arg.includes('comments('))), JSON.stringify(r.gh.calls()));
  });

  test('a merged or closed pull request stops the run before an open blocker does', async (t) => {
    const issue152 = rawIssue(152, 'lets-go-story — story', {
      blockedBy: {
        nodes: [{ number: 149, title: 'blocker', url: ISSUE_URL(149), state: 'OPEN', repository: { nameWithOwner: REPO } }],
        totalCount: 1,
      },
    });
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(152, issue152, [membership({ kind: 'Story' })]),
      prView('lets-go-story', { number: 214, url: PR_URL(214), state: 'MERGED', closedAt: '2026-12-01T10:00:00Z' }),
    ]);

    const out = printed(await r.request(['--', '152']));
    assert.equal(out.stop.reason, 'merged');
  });
});

describe('open blockers', () => {
  test('a blocked story with no branch stops with blocked', async (t) => {
    const issue152 = rawIssue(152, 'lets-go-story — story', {
      blockedBy: {
        nodes: [{ number: 149, title: 'blocker', url: ISSUE_URL(149), state: 'OPEN', repository: { nameWithOwner: REPO } }],
        totalCount: 1,
      },
    });
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(152, issue152, [membership({ kind: 'Story' })]),
      noPr('lets-go-story'),
    ]);

    const out = printed(await r.request(['--', '152']));
    assert.deepEqual(out.stop, {
      reason: 'blocked',
      message: 'Open issues block #152: #149. Stack its branch on a blocker\'s branch by hand.',
    });
  });

  test('a blocked epic stops with blocked and change-branch null', async (t) => {
    const epic278 = rawIssue(278, 'epic-run — epic', {
      blockedBy: {
        nodes: [{ number: 263, title: 'prereq', url: ISSUE_URL(263), state: 'OPEN', repository: { nameWithOwner: REPO } }],
        totalCount: 1,
      },
    });
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(278, epic278, [membership({ kind: 'Epic' })]),
    ]);

    const out = printed(await r.request(['--', '278']));
    assert.equal(out['change-branch'], null);
    assert.deepEqual(out.stop, {
      reason: 'blocked',
      message: 'Open issues block #278: #263. Stack its branch on a blocker\'s branch by hand.',
    });
  });

  test('a blocked issue with no change name stops with blocked', async (t) => {
    const issue160 = rawIssue(160, 'Fix the README', {
      blockedBy: {
        nodes: [
          { number: 149, title: 'first', url: ISSUE_URL(149), state: 'OPEN', repository: { nameWithOwner: REPO } },
          { number: 150, title: 'second', url: ISSUE_URL(150), state: 'OPEN', repository: { nameWithOwner: REPO } },
        ],
        totalCount: 2,
      },
    });
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(160, issue160, [membership({ kind: 'Story' })]),
    ]);

    const out = printed(await r.request(['--', '160']));
    assert.equal(out.name, null);
    assert.equal(out['change-branch'], null);
    assert.deepEqual(out.stop, {
      reason: 'blocked',
      message: 'Open issues block #160: #149, #150. Stack its branch on a blocker\'s branch by hand.',
    });
  });

  test('a blocked story whose branch exists on origin does not stop', async (t) => {
    const issue152 = rawIssue(152, 'lets-go-story — story', {
      blockedBy: {
        nodes: [{ number: 149, title: 'blocker', url: ISSUE_URL(149), state: 'OPEN', repository: { nameWithOwner: REPO } }],
        totalCount: 1,
      },
    });
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(152, issue152, [membership({ kind: 'Story' })]),
      noPr('lets-go-story'),
    ]);
    r.pushToOrigin('lets-go-story');

    const out = printed(await r.request(['--', '152']));
    assert.equal(out.blockers.length, 1);
    assert.equal(out.blockers[0].key, '149');
    assert.equal(out.stop, null);
  });

  test('a blocker in another repository appears by its repository-qualified label', async (t) => {
    const issue152 = rawIssue(152, 'lets-go-story — story', {
      blockedBy: {
        nodes: [{ number: 7, title: 'lib fix', url: ISSUE_URL(7, 'acme/lib'), state: 'OPEN', repository: { nameWithOwner: 'acme/lib' } }],
        totalCount: 1,
      },
    });
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(152, issue152, [membership({ kind: 'Story' })]),
      noPr('lets-go-story'),
    ]);

    const out = printed(await r.request(['--', '152']));
    assert.deepEqual(out.stop, {
      reason: 'blocked',
      message: 'Open issues block #152: acme/lib#7. Stack its branch on a blocker\'s branch by hand.',
    });
  });
});

describe('backlog errors, failed reads and usage errors', () => {
  test('no linked Project exits 1 with the no-backlog object on stdout', async (t) => {
    const r = setupRepo(t, [lookup([])]);
    r.g('switch', '--quiet', '-c', 'fix-typo');

    const findRes = await r.lets(['backlog', 'find', 'fix-typo']);
    assert.equal(findRes.code, 1, findRes.output);

    const reqRes = await r.request();
    assert.equal(reqRes.code, 1, reqRes.output);
    assert.equal(reqRes.stderr, '');
    assert.deepEqual(JSON.parse(reqRes.stdout), JSON.parse(findRes.stdout));
    assert.equal(JSON.parse(reqRes.stdout).error, 'no-backlog');
  });

  test('several linked Projects exit 1 and keep the projects field', async (t) => {
    const p1 = { number: 7, title: 'Backlog A', url: 'https://github.com/users/acme/projects/7', owner: 'acme' };
    const p2 = { number: 8, title: 'Backlog B', url: 'https://github.com/users/acme/projects/8', owner: 'acme' };
    const r = setupRepo(t, [lookup([p1, p2])]);

    const res = await r.request();
    assert.equal(res.code, 1, res.output);
    assert.equal(res.stderr, '');
    const out = JSON.parse(res.stdout);
    assert.equal(out.error, 'several-backlogs');
    assert.deepEqual(out.projects, [{ title: 'Backlog A', url: p1.url }, { title: 'Backlog B', url: p2.url }]);
  });

  test('a secret setting stays redacted in backlog errors', async (t) => {
    const secret = 'tok-9f3e2a71';
    const p = withPlugin(t, {
      name: 'jira',
      settings: { token_env: { type: 'secret', default: 'JIRA_TOKEN' } },
      candidates: [candidate('ACME-1')],
      throws: { listCandidates: { message: `401 for token ${secret}`, code: 'backend-failed' } },
    });
    const { run } = setupPluginRepo(t, p);

    const res = await run([], { JIRA_TOKEN: secret });
    assert.equal(res.code, 1, res.output);
    assert.equal(res.stderr, '');
    const out = JSON.parse(res.stdout);
    assert.equal(out.error, 'backend-failed');
    assert.ok(out.message.includes('<JIRA_TOKEN>'), out.message);
    assert.ok(!res.output.includes(secret), res.output);
  });

  test('when git fetch origin <default> fails, it exits 4 with stdout empty and stderr naming the error', async (t) => {
    const r = setupRepo(t, [...LOOKUP_ONE, findRow([])]);
    r.g('switch', '--quiet', '-c', 't3/d0dcada9');
    r.gitWrap.fail('fetch', "fatal: unable to access 'https://github.com/o/r.git/'\n", 128);

    failedWith(await r.request(), 4, 'unable to access');
  });

  test('when gh repo view fails, it exits 4 and holds gh stderr', async (t) => {
    const r = setupRepo(t, []);
    // Replace gh directly so repo view fails.
    standIn(r.bin, 'gh', [{ args: ['repo', 'view'], prefix: true, stderr: 'gh auth login\n', code: 1 }]);

    failedWith(await r.request(['--', '149']), 4, 'gh auth login');
  });

  test('when git ls-remote fails, it exits 4 and names git ls-remote', async (t) => {
    const issue149 = rawIssue(149, 'lets-go-chore — lets-go runs a chore');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(149, issue149, [membership({ kind: 'Chore' })]),
    ]);
    r.gitWrap.fail('ls-remote', "fatal: unable to access 'https://github.com/o/r.git/'\n", 128);

    failedWith(await r.request(['--', '149']), 4, 'git ls-remote', 'unable to access');
  });

  test('when gh pr view fails for a reason other than no pull request, it exits 4 and names gh pr view', async (t) => {
    const issue149 = rawIssue(149, 'lets-go-chore — lets-go runs a chore');
    const r = setupRepo(t, [
      ...LOOKUP_ONE,
      itemRead(149, issue149, [membership({ kind: 'Chore' })]),
      { args: ['pr', 'view', 'lets-go-chore'], prefix: true, ...fail('HTTP 502: Bad Gateway\n') },
    ]);

    failedWith(await r.request(['--', '149']), 4, 'gh pr view', 'HTTP 502');
  });

  test('when gh pr view prints a closed or merged pull request without a valid closedAt, or malformed fields, it exits 4 and names gh pr view', async (t) => {
    const issue149 = rawIssue(149, 'lets-go-chore — lets-go runs a chore');
    const badPrs: Record<string, unknown>[] = [
      { number: 170, url: PR_URL(170), state: 'CLOSED', closedAt: null },
      { number: 170, url: PR_URL(170), state: 'MERGED', closedAt: 'not-a-date' },
      { number: 170.5, url: PR_URL(170), state: 'OPEN', closedAt: null },
      { number: 170, url: 123, state: 'OPEN', closedAt: null },
      { number: 170, url: PR_URL(170), closedAt: null },
    ];
    for (const bad of badPrs) {
      const r = setupRepo(t, [
        ...LOOKUP_ONE,
        itemRead(149, issue149, [membership({ kind: 'Chore' })]),
        prView('lets-go-chore', bad),
      ]);
      failedWith(await r.request(['--', '149']), 4, 'gh pr view');
    }
  });

  test('outside a Git repository, it exits 4', async (t) => {
    const bin = tempDir(t);
    standIn(bin, 'gh', repoView('main'));
    failedWith(await runLets(['go', 'request'], { cwd: tempDir(t), standIns: bin }), 4);
  });

  test('when git or gh cannot start, it exits 4', async (t) => {
    // Only the stand-ins on PATH, so execvp does not fall through to the real gh or git after ENOENT.
    const r1 = setupRepo(t, []);
    unstartable(r1.bin, 'gh');
    failedWith(await r1.request(['--', '149'], { PATH: r1.bin }), 4, 'gh');

    const r2 = setupRepo(t, []);
    unstartable(r2.bin, 'git');
    failedWith(await r2.request(['--', '149'], { PATH: r2.bin }), 4, 'git');
  });

  test('two arguments exit 2 with stdout empty', async (t) => {
    const r = setupRepo(t, []);
    failedWith(await r.request(['--', '149', '152']), 2);
  });
});

describe('help', () => {
  test('lets go --help names request', async (t) => {
    const result = await runLets(['go', '--help'], { cwd: tempDir(t) });
    assert.equal(result.code, 0, result.output);
    assert.match(result.stdout, /\brequest\b/);
  });

  test('lets go request --help names each key, option, request value, stop reason and exit code', async (t) => {
    const result = await runLets(['go', 'request', '--help'], { cwd: tempDir(t) });
    assert.equal(result.code, 0, result.output);
    const words = [
      'default', 'branch', 'at-default', 'start', 'request', 'issue', 'name', 'blockers', 'change-branch', 'pull-request', 'candidates', 'stop',
      '--start', '--exclude', 'idea', 'next',
      'idea-needs-default-branch', 'no-change-issue', 'several-change-issues', 'issue-branch-mismatch', 'merged', 'reshaped', 'rejected', 'blocked',
    ];
    for (const word of words) {
      const escaped = word.replace(/[-]/g, '\\-');
      assert.match(result.stdout, new RegExp(`(^|[^\\w-])${escaped}($|[^\\w-])`, 'm'), `the help names ${word}`);
    }
    const exits = result.stdout.slice(result.stdout.indexOf('Exit codes:'));
    for (const code of ['0', '1', '2', '4']) assert.match(exits, new RegExp(`^\\s+${code}\\s`, 'm'), `the help names exit code ${code}`);
  });
});
