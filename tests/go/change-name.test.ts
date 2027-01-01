// lets go change-name, run as a program in a temporary Git repository with a
// real bare origin, a stand-in gh, and a git wrapper that can make one git
// command fail. The expected values come from the go-change-name spec.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { fail, itemRead, json, lookup, LOOKUP_ONE, PROJECT, REPO, selectFields, thread, threadPages } from '../backlog/github.ts';
import { item as pluginItem, withPlugin } from '../backlog/plugin.ts';
import { type LetsResult, runLets, snapshot, type StandIn, type StandInRow, standIn, tempDir } from '../support/lets.ts';
import { type GitWrapper, pushToOrigin, repoView, runRealGit, wrapGit } from './git-repo.ts';

const PR_410 = 'https://github.com/acme/app/pull/410';

/** The row for `gh pr view <name>` when gh finds no pull request. */
const noPr = (name: string): StandInRow => ({
  args: ['pr', 'view', name], prefix: true, ...fail(`no pull requests found for branch "${name}"\n`),
});

/** The row for `gh pr view <name>` when gh finds pull request 410 in `state`. */
const pr410 = (name: string, state: string): StandInRow => ({
  args: ['pr', 'view', name], prefix: true,
  ...json({ number: 410, url: PR_410, state, closedAt: state === 'OPEN' ? null : '2026-12-10T10:00:00Z' }),
});

/** The rows that read open issue `number` with `title` from the backlog. */
const issueRows = (number: number, title: string): StandInRow[] => [
  ...LOOKUP_ONE,
  itemRead(number, {
    number, title, body: `body of ${number}`, url: `https://github.com/${REPO}/issues/${number}`, state: 'OPEN',
    assignees: [], parent: null, blockedBy: [], subIssues: [],
  }, [{ project: { url: PROJECT.url }, ...selectFields({ kind: 'Story', size: 'S', status: 'Todo' }) }]),
];

/** The rows of the backlog's title search over the open issues, which finds `issues`. */
const searchRows = (issues: { number: number; title: string }[] = []): StandInRow[] => [
  ...LOOKUP_ONE,
  { args: ['issue', 'list', '--state', 'open', '--search'], prefix: true, ...json(issues) },
];

interface Repo {
  root: string;
  origin: string;
  readonly gh: StandIn;
  git: GitWrapper;
  /** Replaces the stand-in gh with one that gives `rows`, with no calls yet. */
  answer(rows: StandInRow[]): void;
  lets(...args: string[]): Promise<LetsResult>;
  changeName(...args: string[]): Promise<LetsResult>;
}

/** Makes `root` a repository on `main`, pushed to a new bare origin, with a stand-in gh that gives `rows`. */
function setup(t: TestContext, rows: StandInRow[], { root = tempDir(t), xdg = tempDir(t) }: { root?: string; xdg?: string } = {}): Repo {
  const tmp = tempDir(t);
  const origin = join(tmp, 'origin.git');
  const bin = join(tmp, 'bin');
  for (const dir of [origin, bin]) mkdirSync(dir);
  runRealGit(origin, 'init', '--quiet', '--bare', '--initial-branch', 'main');
  runRealGit(root, 'init', '--quiet');
  runRealGit(root, 'symbolic-ref', 'HEAD', 'refs/heads/main');
  runRealGit(root, 'remote', 'add', 'origin', origin);
  writeFileSync(join(root, 'README.md'), 'app\n');
  runRealGit(root, 'add', '.');
  runRealGit(root, 'commit', '--quiet', '-m', 'chore: start');
  runRealGit(root, 'push', '--quiet', '-u', 'origin', 'main');

  let gh = standIn(bin, 'gh', [...repoView('main'), ...rows]);
  const lets = (...args: string[]) => runLets(args, { cwd: root, standIns: bin, env: { XDG_CONFIG_HOME: xdg } });
  return {
    root,
    origin,
    get gh() { return gh; },
    git: wrapGit(bin),
    answer(next) { gh = standIn(bin, 'gh', [...repoView('main'), ...next]); },
    lets,
    changeName: (...args) => lets('go', 'change-name', ...args),
  };
}

/** The line of a run that succeeded: exit 0, an empty stderr and one JSON line on stdout. */
function printed(result: LetsResult): Record<string, any> {
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /^[^\n]+\n$/, `stdout is one line: ${result.stdout}`);
  return JSON.parse(result.stdout);
}

/** Checks a failed run: exit `code`, an empty stdout and one `lets go: ` line on stderr, which it returns without its newline. */
function failed(result: LetsResult, code: 2 | 4): string {
  assert.equal(result.code, code, result.output);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^lets go: [^\n]+\n$/, result.stderr);
  return result.stderr.slice(0, -1);
}

/** Each call that asked gh for a pull request. */
const prReads = (gh: StandIn) => gh.calls().filter(([command]) => command === 'pr');

describe('options', () => {
  test('neither option, both options and an option given twice exit 2, name both options, and read nothing', async (t) => {
    const r = setup(t, []);
    for (const args of [
      [],
      ['--issue', '429', '--name', 'test-writer-step'],
      ['--issue', '429', '--issue', '430'],
      ['--name', 'test-writer-step', '--name', 'test-step'],
    ]) {
      const line = failed(await r.changeName(...args), 2);
      assert.ok(line.includes('--issue') && line.includes('--name'), `${args.join(' ')}: ${line}`);
    }
    assert.deepEqual(r.gh.calls(), []);
  });

  test('a name that is not lower-case kebab-case exits 2 with the name, and gh is not run', async (t) => {
    const r = setup(t, []);
    for (const name of ['Test_Writer', 'Test-writer', 'test writer', 'test--writer', 'test-writer-']) {
      const line = failed(await r.changeName('--name', name), 2);
      assert.equal(line, `lets go: a change name is lower-case kebab-case, such as test-writer-step: ${name}`);
    }
    assert.deepEqual(r.gh.calls(), []);
  });

  test('neither form changes a file, a branch, the backlog or a pull request', async (t) => {
    const r = setup(t, [...issueRows(374, 'test-step — the test writer writes the failing tests'), ...searchRows(), pr410('test-step', 'CLOSED')]);
    const state = () => [snapshot(r.root), ...[r.root, r.origin].map((dir) => runRealGit(dir, 'for-each-ref')), runRealGit(r.root, 'status', '--porcelain', '--branch')];
    const before = state();
    printed(await r.changeName('--issue', '374'));
    printed(await r.changeName('--name', 'test-step'));
    assert.deepEqual(state(), before);
    for (const call of r.gh.calls()) {
      const words = call.slice(0, 2).join(' ');
      assert.ok(['api graphql', 'repo view', 'pr view', 'issue list'].includes(words), `gh ${call.join(' ')} only reads`);
      assert.ok(!call.some((arg) => /\bmutation\b/.test(arg)), `gh ${call.join(' ')} only reads`);
    }
  });
});

describe('--issue', () => {
  const TITLE = 'test-step — the test writer writes the failing tests';

  test('a closed pull request: the line holds it, and rename is true', async (t) => {
    const r = setup(t, [...issueRows(374, TITLE), pr410('test-step', 'CLOSED')]);
    const result = await r.changeName('--issue', '374');
    printed(result);
    assert.equal(result.stdout, `{"issue":"374","name":"test-step","pull-request":{"number":410,"url":"${PR_410}","state":"CLOSED"},"rename":true}\n`);
  });

  test('a merged pull request: rename is true', async (t) => {
    const r = setup(t, [...issueRows(374, TITLE), pr410('test-step', 'MERGED')]);
    assert.deepEqual(printed(await r.changeName('--issue', '374')), {
      issue: '374', name: 'test-step', 'pull-request': { number: 410, url: PR_410, state: 'MERGED' }, rename: true,
    });
  });

  test('an open pull request: rename is false', async (t) => {
    const r = setup(t, [...issueRows(374, TITLE), pr410('test-step', 'OPEN')]);
    assert.deepEqual(printed(await r.changeName('--issue', '374')), {
      issue: '374', name: 'test-step', 'pull-request': { number: 410, url: PR_410, state: 'OPEN' }, rename: false,
    });
  });

  test('no pull request: pull-request is null, and rename is false', async (t) => {
    const r = setup(t, [...issueRows(374, 'test-writer-step — the test writer writes the failing tests'), noPr('test-writer-step')]);
    const result = await r.changeName('--issue', '374');
    printed(result);
    assert.equal(result.stdout, '{"issue":"374","name":"test-writer-step","pull-request":null,"rename":false}\n');
  });

  test('a title with no change name: name and pull-request are null, and gh is not asked for a pull request', async (t) => {
    const r = setup(t, []);
    for (const title of ['Fix the typo in the README', 'Fix_typo — the README', 'fix the typo — the README', 'fix-typo - the README']) {
      r.answer(issueRows(375, title));
      const result = await r.changeName('--issue', '375');
      printed(result);
      assert.equal(result.stdout, '{"issue":"375","name":null,"pull-request":null,"rename":false}\n', title);
      assert.deepEqual(prReads(r.gh), [], title);
    }
  });

  test('a key of another backlog provider is printed as lets backlog prints it', async (t) => {
    const p = withPlugin(t, { items: { 'ACME-12': pluginItem('ACME-12', { title: TITLE, kind: 'Story' }) } });
    const r = setup(t, [pr410('test-step', 'CLOSED')], { root: p.repo, xdg: dirname(dirname(p.configFile)) });
    assert.deepEqual(printed(await r.changeName('--issue', 'ACME-12')), {
      issue: 'ACME-12', name: 'test-step', 'pull-request': { number: 410, url: PR_410, state: 'CLOSED' }, rename: true,
    });
  });
});

describe('--name', () => {
  const NAME = 'test-writer-step';

  test('a free name: every place is empty, and usable is true', async (t) => {
    const r = setup(t, [...searchRows(), noPr(NAME)]);
    const result = await r.changeName('--name', NAME);
    printed(result);
    assert.equal(result.stdout, '{"name":"test-writer-step","pull-request":null,"change-branch":{"here":false,"origin":false},"issues":[],"usable":true}\n');
  });

  test('a pull request in any state has the name: usable is false', async (t) => {
    const r = setup(t, []);
    for (const state of ['CLOSED', 'MERGED', 'OPEN']) {
      r.answer([...searchRows(), pr410('test-step', state)]);
      assert.deepEqual(printed(await r.changeName('--name', 'test-step')), {
        name: 'test-step', 'pull-request': { number: 410, url: PR_410, state }, 'change-branch': { here: false, origin: false }, issues: [], usable: false,
      });
    }
  });

  test('a branch on origin only has the name: usable is false', async (t) => {
    const r = setup(t, [...searchRows(), noPr(NAME)]);
    pushToOrigin(t, r.origin, NAME);
    const line = printed(await r.changeName('--name', NAME));
    assert.deepEqual(line['change-branch'], { here: false, origin: true });
    assert.equal(line.usable, false);
  });

  test('a branch here only has the name: usable is false', async (t) => {
    const r = setup(t, [...searchRows(), noPr(NAME)]);
    runRealGit(r.root, 'branch', NAME);
    const line = printed(await r.changeName('--name', NAME));
    assert.deepEqual(line['change-branch'], { here: true, origin: false });
    assert.equal(line.usable, false);
  });

  test('branches whose names only hold the name do not count', async (t) => {
    const r = setup(t, [...searchRows(), noPr(NAME)]);
    for (const branch of [`${NAME}-two`, `feature/${NAME}`]) {
      runRealGit(r.root, 'branch', branch);
      pushToOrigin(t, r.origin, branch);
    }
    const line = printed(await r.changeName('--name', NAME));
    assert.deepEqual(line['change-branch'], { here: false, origin: false });
    assert.equal(line.usable, true);
  });

  test('another open issue has the name: issues lists it, and usable is false', async (t) => {
    const title = 'test-writer-step — the test writer reads the specs';
    const r = setup(t, [...searchRows([{ number: 380, title }]), noPr(NAME)]);
    const line = printed(await r.changeName('--name', NAME));
    assert.deepEqual(line.issues, [{ key: '380', label: '#380', title }]);
    assert.equal(line.usable, false);
  });

  test('open issues whose titles only hold the same words do not count', async (t) => {
    const r = setup(t, [...searchRows([
      { number: 381, title: 'test-writer-step-two — more' },
      { number: 382, title: 'rename-step — test-writer-step — more' },
      { number: 383, title: 'test-writer-step fails' },
    ]), noPr(NAME)]);
    const line = printed(await r.changeName('--name', NAME));
    assert.deepEqual(line.issues, []);
    assert.equal(line.usable, true);
  });
});

describe('failures', () => {
  test('no backlog exits 1 with the object lets backlog prints', async (t) => {
    const r = setup(t, [lookup([]), noPr('test-writer-step')]);
    for (const [args, backlog] of [
      [['--issue', '374'], ['item', '374']],
      [['--name', 'test-writer-step'], ['find', 'test-writer-step']],
    ]) {
      const expected = JSON.parse((await r.lets('backlog', ...backlog)).stdout);
      const result = await r.changeName(...args);
      assert.equal(result.code, 1, result.output);
      const object = JSON.parse(result.stdout);
      assert.equal(object.error, 'no-backlog');
      assert.deepEqual(object, expected);
    }
  });

  test('a gh pr view that fails for another reason than no pull request exits 4', async (t) => {
    const r = setup(t, [
      ...issueRows(374, 'test-step — the test writer writes the failing tests'), ...searchRows(),
      { args: ['pr', 'view', 'test-step'], prefix: true, ...fail('error connecting to api.github.com\n') },
    ]);
    failed(await r.changeName('--issue', '374'), 4);
    failed(await r.changeName('--name', 'test-step'), 4);
  });

  test('a git read that fails exits 4', async (t) => {
    for (const command of ['ls-remote', 'branch']) {
      const r = setup(t, [...searchRows(), noPr('test-writer-step')]);
      r.git.fail(command, `fatal: ${command} failed\n`);
      failed(await r.changeName('--name', 'test-writer-step'), 4);
    }
  });
});

test('an issue shaped again after its pull request closed gets a new change name, and lets go request then takes it', async (t) => {
  const edited = thread(threadPages([[]], { issue: { createdAt: '2026-11-01T10:00:00Z', lastEditedAt: '2026-12-12T10:00:00Z' } }));
  const pullRequests = [pr410('test-step', 'CLOSED'), noPr('test-writer-step')];
  const r = setup(t, [...issueRows(374, 'test-step — the test writer'), ...searchRows(), ...pullRequests, edited]);
  assert.equal(printed(await r.lets('go', 'request', '--', '374')).stop.reason, 'reshaped');

  assert.equal(printed(await r.changeName('--issue', '374')).rename, true);
  assert.equal(printed(await r.changeName('--name', 'test-step')).usable, false);
  assert.equal(printed(await r.changeName('--name', 'test-writer-step')).usable, true);

  r.answer([...issueRows(374, 'test-writer-step — the test writer'), ...searchRows(), ...pullRequests, edited]);
  const line = printed(await r.lets('go', 'request', '--', '374'));
  assert.equal(line.name, 'test-writer-step');
  assert.equal(line.stop, null);
  assert.equal(printed(await r.changeName('--issue', '374')).rename, false);
});

// The help words come from the go-change-name spec, not from the command's
// own constants.
describe('help', () => {
  /** Matches `word` alone, not as part of a longer kebab-case word. */
  const alone = (word: string) => new RegExp(`(^|[^\\w-])${word.replace(/-/g, '\\-')}($|[^\\w-])`, 'm');

  test('lets go --help names change-name', async (t) => {
    const result = await runLets(['go', '--help'], { cwd: tempDir(t) });
    assert.equal(result.code, 0, result.output);
    assert.match(result.stdout, alone('change-name'));
  });

  test('lets go change-name --help names the options, the seven keys, CLOSED, MERGED and the exit codes', async (t) => {
    const result = await runLets(['go', 'change-name', '--help'], { cwd: tempDir(t) });
    assert.equal(result.code, 0, result.output);
    const words = ['--issue', '--name', 'issue', 'name', 'pull-request', 'rename', 'change-branch', 'issues', 'usable', 'CLOSED', 'MERGED'];
    for (const word of words) assert.match(result.stdout, alone(word), `the help names ${word}`);
    const exits = result.stdout.slice(result.stdout.indexOf('Exit codes:'));
    for (const code of ['0', '1', '2', '4']) assert.match(exits, new RegExp(`^\\s+${code}\\s`, 'm'), `the help names exit code ${code}`);
  });
});
