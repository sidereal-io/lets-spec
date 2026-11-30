// The GitHub example backlog provider file, run as it ships, against the
// same stand-in gh as the github backlog provider built into lets: each
// command runs once with each, in a repository of its own, and the two
// print the same JSON. A claim's token is new each run, so the test sets
// it aside before comparing, and checks it was posted and releases.
import assert from 'node:assert/strict';
import { cpSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { repo, type StandInRow } from '../support/lets.ts';
import { type Backlog, backlog, fail, issue, issueState, itemList, json, LOOKUP_ONE, REPO } from './github.ts';
import type { IssueState } from './issue.ts';

const EXAMPLE = join(repo, 'examples', 'backlog-provider-files', 'github');
const SELECT = 'version: 4\nbacklog:\n  provider: config\n  file: github/backlog.yaml\n';

const url = (number: number, owner = REPO) => `https://github.com/${owner}/issues/${number}`;
const created = (number: number) => new Date(Date.UTC(2026, 0, 1) + number * 60_000).toISOString();

// Two repositories with the same stand-in gh, rows, and the same state:
// one with the built-in github backlog provider, one with the example.
function both(t: TestContext, rows: StandInRow[], state?: IssueState): { builtIn: Backlog; example: Backlog } {
  const builtIn = backlog(t, rows, { state });
  const example = backlog(t, rows, { state, repoConfig: SELECT });
  cpSync(EXAMPLE, join(example.repo, '.lets', 'github'), { recursive: true });
  return { builtIn, example };
}

// Runs lets backlog <args> with each, and returns the two JSON outputs,
// after checking both exit with code.
async function run(pair: { builtIn: Backlog; example: Backlog }, code: number, ...args: string[]) {
  const outs = [];
  for (const b of [pair.builtIn, pair.example]) {
    const result = await b.lets(...args);
    assert.equal(result.code, code, `${b === pair.builtIn ? 'built in' : 'example'}: lets backlog ${args.join(' ')}\n${result.output}`);
    outs.push(b.json(result));
  }
  return outs as [any, any];
}

// A Project item as gh project item-list prints it.
const projectItem = (number: number, fields: Record<string, string>, owner = REPO) => ({
  id: `PVTI_${number}`, title: `story-${number}`, content: { type: 'Issue', number, title: `story-${number}`, url: url(number, owner), repository: owner, body: '' }, ...fields,
});
const blocker = (number: number, owner = REPO, state = 'OPEN') => ({ number, state, title: `story-${number}`, url: url(number, owner) });
const search = (query: string, value: unknown): StandInRow => ({ args: ['issue', 'list', '--search', query], prefix: true, ...json(value) });

const READY_ROWS: StandInRow[] = [
  ...LOOKUP_ONE,
  itemList([
    projectItem(149, { kind: 'Story', priority: 'Must', size: 'S', status: 'Todo' }),
    projectItem(150, { kind: 'Story', priority: 'Should', size: 'M', status: 'Todo' }),
    projectItem(279, { kind: 'Story', priority: 'Must', status: 'In Progress' }),
    projectItem(280, { kind: 'Story', priority: 'Must', size: 'S', status: 'Todo' }),
    projectItem(281, { kind: 'Story', priority: 'Could', status: 'In Progress' }),
    projectItem(282, { kind: 'Chore', priority: 'Must', status: 'Todo' }),
    projectItem(283, { kind: 'Epic', priority: 'Must', status: 'Todo' }),
    projectItem(900, { kind: 'Story', priority: 'Must', status: 'Todo' }, 'acme/other'),
  ]),
  search('is:open no:assignee -is:blocked', [149, 150, 283].map((number) => ({ number, createdAt: created(number) }))),
  search('is:open no:assignee is:blocked', [
    { number: 280, createdAt: created(280), blockedBy: { nodes: [blocker(279)], totalCount: 1 } },
    { number: 282, createdAt: created(282), blockedBy: [blocker(12, 'acme/other')] },
  ]),
  search('is:open assignee:@me', [{ number: 281, createdAt: created(281), blockedBy: { nodes: [blocker(270, REPO, 'CLOSED')], totalCount: 1 } }]),
];

test('ready prints the same issues with the built-in provider and the example, with --met-blockers and --started', async (t) => {
  const pair = both(t, READY_ROWS);
  for (const args of [[], ['--met-blockers', '279'], ['--started', '281'], ['--met-blockers', '279,12', '--started', '281']]) {
    const [builtIn, example] = await run(pair, 0, 'ready', ...args);
    assert.ok(builtIn.issues.length > 0, args.join(' '));
    assert.deepEqual(example, builtIn, args.join(' '));
  }
  const [, met] = await run(pair, 0, 'ready', '--met-blockers', '279', '--started', '281');
  assert.deepEqual(met.issues.map(({ key }: { key: string }) => key), ['149', '280', '150', '281']);
});

test('item prints the same issue with the built-in provider and the example, and a missing issue is not-found', async (t) => {
  const view = (which: string | number, value: ReturnType<typeof json>): StandInRow => ({ args: ['issue', 'view', String(which)], prefix: true, ...value });
  const pair = both(t, [
    ...LOOKUP_ONE,
    view(136, json({
      number: 136, title: 'story-136', body: 'body of 136', url: url(136), state: 'OPEN',
      assignees: [{ login: 'octocat' }],
      parent: { number: 52, title: 'epic', url: url(52), state: 'OPEN' },
      blockedBy: { nodes: [blocker(135, REPO, 'CLOSED'), blocker(9, 'acme/other')], totalCount: 2 },
      subIssues: { nodes: [{ number: 137, title: 'child', url: url(137), state: 'OPEN' }, { number: 138, title: 'done', url: url(138), state: 'CLOSED' }] },
    })),
    view(url(52), json({ number: 52, title: 'the epic', body: '## Shared decisions' })),
    view(99, fail('GraphQL: Could not resolve to an issue or pull request with the number of 99. (repository.issue)')),
    itemList([projectItem(136, { kind: 'Story', priority: 'Must', size: 'M', status: 'In Progress' })]),
  ]);
  const [builtIn, example] = await run(pair, 0, 'item', '136');
  assert.equal(builtIn.parent.key, '52');
  assert.deepEqual(example, builtIn);
  const [missingBuiltIn, missingExample] = await run(pair, 1, 'item', '99');
  assert.equal(missingBuiltIn.error, 'not-found');
  assert.equal(missingExample.error, 'not-found');
});

test('find prints the same issues with the built-in provider and the example', async (t) => {
  const pair = both(t, [...LOOKUP_ONE, { args: ['issue', 'list', '--state', 'open', '--search', 'fix typo in:title'], prefix: true, ...json([{ number: 7, title: 'Fix the typo' }, { number: 8, title: 'Fix a typo' }]) }]);
  const [builtIn, example] = await run(pair, 0, 'find', 'fix', 'typo');
  assert.equal(builtIn.issues.length, 2);
  assert.deepEqual(example, builtIn);
});

// The token of each claim comment on the stand-in issue.
const tokens = (state: IssueState) => state.pages.flat().map(({ body }) => /Token: (.*)$/.exec(body)?.[1]);

test('claim and release do the same with the built-in provider and the example', async (t) => {
  const pair = both(t, [...LOOKUP_ONE, issue()], issueState());
  const [builtIn, example] = await run(pair, 0, 'claim', '149');
  for (const [b, out] of [[pair.builtIn, builtIn], [pair.example, example]] as const) {
    assert.equal(out.result, 'claimed');
    assert.deepEqual(tokens(b.state()), [out.claim]);
  }
  assert.deepEqual({ ...example, claim: '' }, { ...builtIn, claim: '' });
  assert.deepEqual({ ...pair.example.state(), pages: [] }, { ...pair.builtIn.state(), pages: [] });

  const released = [];
  for (const [b, out] of [[pair.builtIn, builtIn], [pair.example, example]] as const) {
    const result = await b.lets('release', '149', '--claim', out.claim);
    assert.equal(result.code, 0, result.output);
    released.push(b.json(result));
  }
  assert.deepEqual(released, [{ result: 'released' }, { result: 'released' }]);
  assert.deepEqual(pair.example.state(), pair.builtIn.state());
  assert.deepEqual(pair.example.state().status, ['In Progress', 'Todo']);
});

test('a claim on a taken issue is the same with the built-in provider and the example', async (t) => {
  const pair = both(t, [...LOOKUP_ONE, issue()], issueState({ assignees: ['hubot'] }));
  const [builtIn, example] = await run(pair, 0, 'claim', '149');
  assert.deepEqual(builtIn, { result: 'taken', assignees: ['hubot'] });
  assert.deepEqual(example, builtIn);
});

test('complete does the same with the built-in provider and the example', async (t) => {
  const pair = both(t, [
    { args: ['issue', 'view', '99'], prefix: true, ...fail('GraphQL: Could not resolve to an issue or pull request with the number of 99. (repository.issue)') },
    ...LOOKUP_ONE,
    issue(),
  ], issueState());
  for (let i = 0; i < 2; i++) {
    const [builtIn, example] = await run(pair, 0, 'complete', '149');
    assert.deepEqual(builtIn, { result: 'completed' });
    assert.deepEqual(example, builtIn);
  }
  assert.equal(pair.example.state().state, 'CLOSED');
  const [builtIn, example] = await run(pair, 1, 'complete', '99');
  assert.equal(builtIn.error, 'not-found');
  assert.deepEqual(example, builtIn);
});
