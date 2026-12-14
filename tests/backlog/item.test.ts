// lets backlog item, run as a program against a stand-in gh.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import type { StandInRow } from '../support/lets.ts';
import { backlog, fail, itemRead, LOOKUP_ONE, PROJECT, REPO, selectFields } from './github.ts';

const url = (n: number) => `https://github.com/${REPO}/issues/${n}`;

const issue = (number: number, extra: Record<string, unknown> = {}) => ({
  number, title: `story-${number} — outcome`, body: `body of ${number}`, url: url(number), state: 'OPEN',
  assignees: [], parent: null, blockedBy: [], subIssues: [], ...extra,
});

const membership = (fields: Record<string, string>, url = PROJECT.url) => ({ project: { url }, ...selectFields(fields) });
const rows = (raw: ReturnType<typeof issue>, memberships: object[]) => [...LOOKUP_ONE, itemRead(raw.number, raw, memberships)];

// lets backlog item <key>, and the JSON it printed, after checking its exit code.
async function item(t: TestContext, table: StandInRow[], key: string, code = 0) {
  const b = backlog(t, table);
  const result = await b.lets('item', key);
  assert.equal(result.code, code, result.output);
  return { out: b.json(result), calls: b.calls() };
}

test('item reads a shaped story with its Project fields, parent and blockers', async (t) => {
  const { out, calls } = await item(t, rows(issue(136, {
    parent: { id: 'I_52', number: 52, title: 'backlog-providers — epic', body: '## Shared decisions\n- D1', url: url(52), state: 'OPEN' },
    blockedBy: { nodes: [{ id: 'I_135', number: 135, title: 'contract', url: url(135), state: 'CLOSED', repository: { nameWithOwner: REPO } }], totalCount: 1 },
  }), [
    membership({ kind: 'Story', priority: 'Must', size: 'M', status: 'In Progress' }),
    membership({ kind: 'Chore', priority: 'Could', status: 'Todo' }, 'https://github.com/users/other/projects/7'),
  ]), '136');
  assert.deepEqual(out, {
    key: '136', label: '#136', title: 'story-136 — outcome', body: 'body of 136', url: url(136), state: 'OPEN',
    kind: 'Story', priority: 'Must', size: 'M', status: 'In Progress',
    assignees: [],
    blockedBy: [{ key: '135', label: '#135', title: 'contract', state: 'CLOSED', url: url(135) }],
    parent: { key: '52', label: '#52', title: 'backlog-providers — epic', url: url(52), body: '## Shared decisions\n- D1' },
    subIssues: [],
    closedSubIssues: [],
    reference: 'Closes #136',
  });
  assert.equal(calls.length, 2);
  const query = calls[1].join(' ');
  assert.match(query, /projectItems\(/);
  assert.match(query, /parent \{[^}]*body/);
  assert.equal(query.match(/fieldValueByName/g)?.length, 4);
  assert.doesNotMatch(query, /fieldValues\(/);
});

test('item returns each assignee\'s login', async (t) => {
  const { out } = await item(t, rows(issue(192, { assignees: [{ id: 'U1', login: 'octocat', name: 'Octo' }] }), [membership({ kind: 'Story', priority: 'Must', status: 'Todo' })]), '192');
  assert.deepEqual(out.assignees, ['octocat']);
});

test('item returns an epic\'s open sub-issues only', async (t) => {
  const { out } = await item(t, rows(issue(52, {
    subIssues: { nodes: [
      { number: 135, title: 'closed one', state: 'CLOSED', url: url(135) },
      { number: 136, title: 'open one', state: 'OPEN', url: url(136) },
      { number: 137, title: 'open two', state: 'OPEN', url: url(137) },
    ], totalCount: 3 },
  }), [membership({ kind: 'Epic', priority: 'Must', status: 'Todo' })]), '52');
  assert.equal(out.kind, 'Epic');
  assert.deepEqual(out.subIssues, [{ key: '136', label: '#136', title: 'open one', url: url(136) }, { key: '137', label: '#137', title: 'open two', url: url(137) }]);
});

test('item returns an epic\'s closed sub-issues apart from its open ones', async (t) => {
  const { out } = await item(t, rows(issue(52, {
    subIssues: { nodes: [
      { number: 135, title: 'closed one', state: 'CLOSED', url: url(135) },
      { number: 136, title: 'open one', state: 'OPEN', url: url(136) },
    ], totalCount: 2 },
  }), [membership({ kind: 'Epic', priority: 'Must', status: 'Todo' })]), '52');
  assert.deepEqual(out.closedSubIssues, [{ key: '135', label: '#135', title: 'closed one', url: url(135) }]);
});

test('an epic with no sub-issues returns two empty lists', async (t) => {
  const { out } = await item(t, rows(issue(60), [membership({ kind: 'Epic', priority: 'Must', status: 'Todo' })]), '60');
  assert.deepEqual([out.subIssues, out.closedSubIssues], [[], []]);
});

test('an epic whose sub-issues are all closed lists them as closed only', async (t) => {
  const { out } = await item(t, rows(issue(61, {
    subIssues: { nodes: [
      { number: 62, title: 'first', state: 'CLOSED', url: url(62) },
      { number: 63, title: 'second', state: 'CLOSED', url: url(63) },
    ], totalCount: 2 },
  }), [membership({ kind: 'Epic', priority: 'Must', status: 'Todo' })]), '61');
  assert.deepEqual([out.subIssues, out.closedSubIssues], [[], [
    { key: '62', label: '#62', title: 'first', url: url(62) },
    { key: '63', label: '#63', title: 'second', url: url(63) },
  ]]);
});

test('an issue not on the Project has null for every Project field', async (t) => {
  const { out } = await item(t, rows(issue(200), []), '200');
  assert.equal(out.title, 'story-200 — outcome');
  assert.equal(out.body, 'body of 200');
  assert.deepEqual([out.kind, out.priority, out.size, out.status], [null, null, null, null]);
});

test('an unset field is null', async (t) => {
  const { out } = await item(t, rows(issue(9), [membership({ kind: 'Chore', status: 'Todo' })]), '9');
  assert.deepEqual([out.kind, out.priority, out.size, out.status], ['Chore', null, null, 'Todo']);
  assert.equal(out.parent, null);
});

test('a missing issue is not-found, and exits 1', async (t) => {
  const { out } = await item(t, [
    ...LOOKUP_ONE,
    { args: ['api', 'graphql', '-F', 'number=99999'], prefix: true, ...fail('GraphQL: Could not resolve to an issue or pull request with the number of 99999. (repository.issue)') },
  ], '99999', 1);
  assert.equal(out.error, 'not-found');
});

test('another failure of the read is backend-failed', async (t) => {
  const { out } = await item(t, [...LOOKUP_ONE, { args: ['api', 'graphql', '-F', 'number=9'], prefix: true, ...fail('HTTP 502: Bad Gateway') }], '9', 1);
  assert.deepEqual(out, { error: 'backend-failed', message: 'HTTP 502: Bad Gateway' });
});

test('item writes nothing', async (t) => {
  const { calls } = await item(t, rows(issue(9), []), '9');
  const reads = [['api', 'graphql']];
  for (const call of calls) assert.ok(reads.some((read) => read.every((arg, i) => call[i] === arg)), call.join(' '));
});

test('a parent in another repository keeps its URL and body', async (t) => {
  const parentUrl = 'https://github.com/acme/other/issues/52';
  const { out, calls } = await item(t, rows(issue(136, { parent: { number: 52, title: 'other epic', body: 'their decisions', url: parentUrl, state: 'OPEN', repository: { nameWithOwner: 'acme/other' } } }), [membership({ kind: 'Story' })]), '136');
  assert.deepEqual(out.parent, { key: '52', label: 'acme/other#52', title: 'other epic', url: parentUrl, body: 'their decisions' });
  assert.ok(!calls.some((call) => call[0] === 'issue' && call[1] === 'view' && call[2] === '52'), JSON.stringify(calls));
});

test('a blocker or sub-issue in another repository keeps its URL', async (t) => {
  const other = (n: number) => `https://github.com/acme/lib/issues/${n}`;
  const { out } = await item(t, rows(issue(52, {
    blockedBy: { nodes: [{ number: 7, title: 'lib fix', state: 'OPEN', url: other(7) }], totalCount: 1 },
    subIssues: { nodes: [{ number: 8, title: 'lib story', state: 'OPEN', url: other(8) }], totalCount: 1 },
  }), [membership({ kind: 'Epic' })]), '52');
  assert.deepEqual(out.blockedBy, [{ key: '7', label: 'acme/lib#7', title: 'lib fix', state: 'OPEN', url: other(7) }]);
  assert.deepEqual(out.subIssues, [{ key: '8', label: 'acme/lib#8', title: 'lib story', url: other(8) }]);
});

test('a failed GraphQL read of the parent fails the whole item', async (t) => {
  const { out } = await item(t, [...LOOKUP_ONE, {
    args: ['api', 'graphql', '-F', 'number=136'], prefix: true, ...fail('Could not resolve to an issue with the number of 52. (repository.issue.parent)'),
  }], '136', 1);
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /parent/);
});

test('item with a key GitHub does not use is not-found, and runs no gh command', async (t) => {
  for (const key of ['PROJ-12', 'abc', '0']) {
    const { out, calls } = await item(t, [...LOOKUP_ONE], key, 1);
    assert.equal(out.error, 'not-found', key);
    assert.match(out.message, new RegExp(key), key);
    assert.deepEqual(calls, [], key);
  }
});

test('item #149 reads issue 149', async (t) => {
  const { out, calls } = await item(t, rows(issue(149), []), '#149');
  assert.equal(out.key, '149');
  assert.equal(out.label, '#149');
  assert.deepEqual(calls[1].slice(0, 4), ['api', 'graphql', '-F', 'number=149']);
});

test('a blocker in another repository on a GitHub Enterprise host is labelled with its repository', async (t) => {
  const ghe = (repo: string, n: number) => `https://acme.ghe.com/${repo}/issues/${n}`;
  const { out } = await item(t, rows(issue(52, {
    url: ghe(REPO, 52),
    blockedBy: { nodes: [{ number: 7, title: 'lib fix', state: 'OPEN', url: ghe('acme/lib', 7) }, { number: 6, title: 'own fix', state: 'OPEN', url: ghe(REPO, 6) }], totalCount: 2 },
  }), [membership({ kind: 'Epic' })]), '52');
  assert.deepEqual(out.blockedBy.map((b: { label: string }) => b.label), ['acme/lib#7', '#6']);
});

test('item returns the work item reference of an issue of this repository', async (t) => {
  // item checks that the exit code is 0.
  const { out } = await item(t, rows(issue(261), [membership({ kind: 'Story' })]), '261');
  assert.equal(out.label, '#261');
  assert.equal(out.reference, 'Closes #261');
});

test('item returns the work item reference of an issue whose URL names another repository', async (t) => {
  const { out } = await item(t, rows(issue(12, { url: 'https://github.com/acme/lib/issues/12' }), [membership({ kind: 'Story' })]), '12');
  assert.equal(out.label, 'acme/lib#12');
  assert.equal(out.reference, 'Closes acme/lib#12');
});

test('an unreadable parent names its URL and fails the item', async (t) => {
  const parent = { number: 52, url: 'https://github.com/acme/private/issues/52' };
  const { out } = await item(t, rows(issue(136, { parent }), []), '136', 1);
  assert.equal(out.error, 'backend-failed');
  assert.ok(out.message.includes(parent.url));
});

test('a missing parent identified only in GraphQL stdout does not make the child missing', async (t) => {
  const { out } = await item(t, [...LOOKUP_ONE, {
    args: ['api', 'graphql', '-F', 'number=136'], prefix: true,
    ...fail('gh: Could not resolve to an issue with the number of 52.'),
    stdout: JSON.stringify([{ errors: [{ path: ['repository', 'issue', 'parent'] }] }]),
  }], '136', 1);
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /parent.*52/);
});
