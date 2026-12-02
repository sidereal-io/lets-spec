// lets backlog create, run as a program against a stand-in gh.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import type { StandInRow } from '../support/lets.ts';
import { backlog, LOOKUP_ONE, repository } from './github.ts';
import { here, type RepoIssue, repoIssue, type RepoState, repoState } from './repository.ts';

const TITLE = 'quiet-sync — lets sync prints nothing on success';
const PACKET = '## Story\n\nlets sync prints nothing when it succeeds.\n';
const URL_390 = 'https://github.com/acme/app/issues/390';

// The gh calls that write, in order.
const WRITE = /^(issue (create|edit)|project item-(add|edit))$/;
const writes = (calls: string[][]) => calls.filter((call) => WRITE.test(call.slice(0, 2).join(' ')));
const field = (url: string, name: string, value: string) => ['project', 'item-edit', '7', '--owner', 'acme', '--url', url, '--field', name, '--value', value];
const ADD_390 = ['project', 'item-add', '7', '--owner', 'acme', '--url', URL_390];

// lets backlog create <args>, in a repository that holds packet.md and the
// issues of state, with rows before the stand-in repository, after
// checking its exit code.
async function create(t: TestContext, args: string[], { state = repoState(), rows = [] as StandInRow[], code = 0 } = {}) {
  const b = backlog(t, [...LOOKUP_ONE, ...rows, repository()], { state, files: { 'packet.md': PACKET } });
  const result = await b.lets('create', ...args);
  assert.equal(result.code, code, result.output);
  const repo = b.state() as RepoState;
  const issue = (number: number) => repo.issues.find((i) => i.number === number) as RepoIssue;
  return { b, out: b.json(result), calls: b.calls(), inputs: b.inputs(), repo, issue };
}

// The index of the first call that starts with args, or -1.
const indexOf = (calls: string[][], ...args: string[]) => calls.findIndex((call) => args.every((arg, i) => call[i] === arg));

// lets backlog create <args> in a repository that holds packet.md, with
// the Project lookup answered and nothing else.
async function usage(t: TestContext, args: string[]) {
  const b = backlog(t, LOOKUP_ONE, { files: { 'packet.md': '## Story\n' } });
  const result = await b.lets('create', ...args);
  return { result, calls: b.calls() };
}

// A usage error: exit 2, nothing on stdout, and no gh call.
function isUsageError({ result, calls }: Awaited<ReturnType<typeof usage>>) {
  assert.equal(result.code, 2, result.output);
  assert.equal(result.stdout, '');
  assert.deepEqual(calls, []);
}

test('create with an unknown Size is a usage error, and runs no gh command', async (t) => {
  isUsageError(await usage(t, ['--title', 'x — y', '--body-file', 'packet.md', '--kind', 'Story', '--size', 'Huge']));
});

for (const [option, value] of [['--kind', 'Task'], ['--priority', 'High'], ['--status', 'Done']]) {
  test(`create with ${option} ${value} is a usage error, and runs no gh command`, async (t) => {
    const args = ['--title', 'x — y', '--body-file', 'packet.md', '--kind', 'Story', option, value];
    isUsageError(await usage(t, args));
  });
}

test('create with a body file that does not exist is a usage error, and creates no issue', async (t) => {
  const run = await usage(t, ['--title', 'x — y', '--body-file', 'missing.md', '--kind', 'Chore']);
  isUsageError(run);
  assert.match(run.result.stderr, /missing\.md/);
});

for (const missing of ['--title', '--body-file', '--kind']) {
  test(`create without ${missing} is a usage error, and runs no gh command`, async (t) => {
    const all: Record<string, string> = { '--title': TITLE, '--body-file': 'packet.md', '--kind': 'Story' };
    delete all[missing];
    isUsageError(await usage(t, Object.entries(all).flat()));
  });
}

test('create with a parent GitHub does not use as a key is not-found, and runs no gh command', async (t) => {
  const { result, calls } = await usage(t, ['--title', TITLE, '--body-file', 'packet.md', '--kind', 'Story', '--parent', 'PROJ-1']);
  assert.equal(result.code, 1, result.output);
  assert.equal(JSON.parse(result.stdout).error, 'not-found');
  assert.deepEqual(calls, []);
});

test('create makes a story with every option, in order, with Status last, and returns created', async (t) => {
  const state = repoState([repoIssue(52, 'Epic: Plugin backlog', { project: { kind: 'Epic' } }), repoIssue(137, 'github-backlog-shaping — shape through lets backlog')]);
  const { out, calls, inputs, issue } = await create(t, ['--title', TITLE, '--body-file', 'packet.md', '--kind', 'Story', '--priority', 'Must', '--size', 'S', '--status', 'Todo', '--parent', '52', '--blocked-by', '137'], { state });
  assert.deepEqual(out, { result: 'created', key: '390', label: '#390', url: URL_390 });
  assert.deepEqual(writes(calls), [
    ['issue', 'create', '--title', TITLE, '--body-file', '-'],
    ADD_390,
    field(URL_390, 'Kind', 'Story'),
    field(URL_390, 'Priority', 'Must'),
    field(URL_390, 'Size', 'S'),
    ['issue', 'edit', '390', '--parent', '52'],
    ['issue', 'edit', '390', '--add-blocked-by', '137'],
    field(URL_390, 'Status', 'Todo'),
  ]);
  assert.equal(inputs[indexOf(calls, 'issue', 'create')], PACKET);
  const made = issue(390);
  assert.equal(made.title, TITLE);
  assert.equal(made.body, PACKET);
  assert.deepEqual(made.project, { kind: 'Story', priority: 'Must', size: 'S', status: 'Todo' });
  assert.equal(made.parent, 52);
  assert.deepEqual(made.blockedBy.map((b) => b.number), [137]);
});

test('create makes an epic with its Kind alone, and Priority, Size and Status unset', async (t) => {
  const { out, calls, issue } = await create(t, ['--title', 'Epic: Plugin backlog', '--body-file', 'packet.md', '--kind', 'Epic']);
  assert.equal(out.result, 'created');
  assert.deepEqual(writes(calls).slice(1), [ADD_390, field(URL_390, 'Kind', 'Epic')]);
  assert.deepEqual(issue(390).project, { kind: 'Epic' });
});

test('create marks the blockers before it sets Status', async (t) => {
  const { calls, issue } = await create(t, ['--title', TITLE, '--body-file', 'packet.md', '--kind', 'Story', '--status', 'Todo', '--blocked-by', '137'], { state: repoState([repoIssue(137, 'blocker')]) });
  const blocked = indexOf(calls, 'issue', 'edit', '390', '--add-blocked-by', '137');
  const status = calls.findIndex((call) => call.includes('Status'));
  assert.ok(blocked >= 0 && status > blocked, JSON.stringify(calls));
  assert.equal(issue(390).project?.status, 'Todo');
});

test('create assigns the signed-in user before it sets a Chore In Progress', async (t) => {
  const { out, calls, issue } = await create(t, ['--title', 'glossary-docs — define Backlog provider', '--body-file', 'packet.md', '--kind', 'Chore', '--priority', 'Should', '--size', 'XS', '--assign-self', '--status', 'In Progress']);
  assert.equal(out.result, 'created');
  const assign = indexOf(calls, 'issue', 'edit', '390', '--add-assignee', '@me');
  const status = calls.findIndex((call) => call.includes('Status'));
  assert.ok(assign >= 0 && status > assign, JSON.stringify(calls));
  assert.deepEqual(issue(390).assignees, ['octocat']);
  assert.deepEqual(issue(390).project, { kind: 'Chore', priority: 'Should', size: 'XS', status: 'In Progress' });
});

test('create sends a long body on standard input, never as an argument', async (t) => {
  const long = `${'x'.repeat(200_000)}\n`;
  const b = backlog(t, [...LOOKUP_ONE, repository()], { state: repoState(), files: { 'long.md': long } });
  const result = await b.lets('create', '--title', TITLE, '--body-file', 'long.md', '--kind', 'Story');
  assert.equal(result.code, 0, result.output);
  assert.ok(b.calls().every((call) => call.every((arg) => arg.length < 1000)));
  assert.equal((b.state() as RepoState).issues[0].body, long);
});
