// lets backlog list, run as a program against a stand-in gh whose
// repository answers the all-issue query page by page.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import type { StandInRow } from '../support/lets.ts';
import { backlog, fail, issueList, issueNode, issuePages, itemList, LOOKUP_ONE } from './github.ts';

const url = (n: number) => `https://github.com/acme/app/issues/${n}`;

// lets backlog list, with the Project lookup and rows answered, after
// checking its exit code.
async function list(t: TestContext, rows: StandInRow[], code = 0) {
  const b = backlog(t, [...LOOKUP_ONE, ...rows]);
  const result = await b.lets('list');
  assert.equal(result.code, code, result.output);
  return { out: b.json(result), calls: b.calls() };
}

test('a shipped story, a superseded one and an open one, under one parent', async (t) => {
  const { out } = await list(t, [issueList({ issues: [
    issueNode(300, { title: 'Epic: Search', body: '> Input: #180\n', labels: ['shape-discovery'] }),
    issueNode(303, { state: 'OPEN', assignees: ['octocat'], parent: 300, body: 'open story' }),
    issueNode(301, { state: 'CLOSED', stateReason: 'COMPLETED', parent: 300, body: 'shipped' }),
    issueNode(302, { state: 'CLOSED', stateReason: 'NOT_PLANNED', parent: 300, body: 'superseded' }),
  ] })]);
  const under300 = { key: '300', label: '#300' };
  assert.deepEqual(out, { issues: [
    { key: '300', label: '#300', title: 'Epic: Search', url: url(300), state: 'OPEN', closedAs: null, body: '> Input: #180\n', assignees: [], parent: null },
    { key: '301', label: '#301', title: 'issue 301', url: url(301), state: 'CLOSED', closedAs: 'completed', body: 'shipped', assignees: [], parent: under300 },
    { key: '302', label: '#302', title: 'issue 302', url: url(302), state: 'CLOSED', closedAs: 'not-planned', body: 'superseded', assignees: [], parent: under300 },
    { key: '303', label: '#303', title: 'issue 303', url: url(303), state: 'OPEN', closedAs: null, body: 'open story', assignees: ['octocat'], parent: under300 },
  ] });
});

test('list asks for open and closed issues in one paged read, and reads no Project', async (t) => {
  const { calls } = await list(t, [issueList({ issues: [] })]);
  assert.equal(calls.filter((call) => call.includes('--paginate')).length, 1);
  assert.equal(calls.filter((call) => call[0] === 'project').length, 0);
});

test('a duplicate is not-planned', async (t) => {
  const { out } = await list(t, [issueList({ issues: [issueNode(304, { state: 'CLOSED', stateReason: 'DUPLICATE' })] })]);
  assert.equal(out.issues[0].closedAs, 'not-planned');
});

test('a closed issue with no reason is completed', async (t) => {
  const { out } = await list(t, [issueList({ issues: [issueNode(306, { state: 'CLOSED', stateReason: null })] })]);
  assert.equal(out.issues[0].closedAs, 'completed');
});

test('an issue not on the Project is listed', async (t) => {
  const { out } = await list(t, [itemList([]), issueList({ issues: [issueNode(305)] })]);
  assert.deepEqual(out.issues.map((i: { key: string }) => i.key), ['305']);
});

test('a parent in another repository is labelled with its repository', async (t) => {
  const node = { ...issueNode(307), parent: { number: 12, url: 'https://github.com/other/repo/issues/12' } };
  const { out } = await list(t, [issueList({ issues: [node] })]);
  assert.deepEqual(out.issues[0].parent, { key: '12', label: 'other/repo#12' });
});

test('620 issues over seven pages are all listed, lowest number first', async (t) => {
  const issues = Array.from({ length: 620 }, (_, i) => issueNode(i + 1, { state: i % 3 === 0 ? 'CLOSED' : 'OPEN', stateReason: i % 3 === 0 ? 'COMPLETED' : null }));
  const { out } = await list(t, [issueList({ issues })]);
  assert.equal(out.issues.length, 620);
  assert.deepEqual(out.issues.map((i: { key: string }) => Number(i.key)), Array.from({ length: 620 }, (_, i) => i + 1));
});

test('a page that fails is backend-failed with gh\'s error, and lists nothing', async (t) => {
  const { out } = await list(t, [issueList({ reply: fail('gh: Server Error (HTTP 502)') })], 1);
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /HTTP 502/);
  assert.equal(out.issues, undefined);
});

test('a last page that does not say it is the last is backend-failed', async (t) => {
  const { out } = await list(t, [issueList({ reply: issuePages([[issueNode(1)]], { hasNext: () => undefined }) })], 1);
  assert.equal(out.error, 'backend-failed');
  assert.equal(out.issues, undefined);
});

test('an issue with more assignees than were read is backend-failed', async (t) => {
  const { out } = await list(t, [issueList({ issues: [issueNode(8, { assignees: ['octocat'], assigneeCount: 101 })] })], 1);
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /#8/);
});
