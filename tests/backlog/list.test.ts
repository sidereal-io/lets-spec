// lets backlog list, run as a program against a stand-in gh whose
// repository answers the all-issue query page by page.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import type { StandInRow } from '../support/lets.ts';
import { backlog, fail, issueList, issueNode, issuePages, itemList, LOOKUP_ONE } from './github.ts';

const url = (n: number) => `https://github.com/acme/app/issues/${n}`;
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const keys = (out: { issues: { key: string }[] }) => out.issues.map((i) => Number(i.key));

// lets backlog list <args>, with the Project lookup and rows answered,
// after checking its exit code.
async function list(t: TestContext, rows: StandInRow[], { args = [] as string[], code = 0 } = {}) {
  const b = backlog(t, [...LOOKUP_ONE, ...rows]);
  const result = await b.lets('list', ...args);
  assert.equal(result.code, code, result.output);
  return { out: b.json(result), calls: b.calls() };
}

test('a shipped story, a superseded one and an open one, under one parent, with no body', async (t) => {
  const { out } = await list(t, [issueList({ issues: [
    issueNode(300, { title: 'Epic: Search', body: '> Input: #180\n', labels: ['lets-shape-discovery'] }),
    issueNode(303, { state: 'OPEN', assignees: ['octocat'], parent: 300, body: 'open story' }),
    issueNode(301, { state: 'CLOSED', stateReason: 'COMPLETED', parent: 300, body: 'shipped' }),
    issueNode(302, { state: 'CLOSED', stateReason: 'NOT_PLANNED', parent: 300, body: 'superseded' }),
  ] })]);
  const under300 = { key: '300', label: '#300' };
  assert.deepEqual(out, {
    issues: [
      { key: '300', label: '#300', title: 'Epic: Search', url: url(300), state: 'OPEN', closedAs: null, assignees: [], parent: null },
      { key: '301', label: '#301', title: 'issue 301', url: url(301), state: 'CLOSED', closedAs: 'completed', assignees: [], parent: under300 },
      { key: '302', label: '#302', title: 'issue 302', url: url(302), state: 'CLOSED', closedAs: 'not-planned', assignees: [], parent: under300 },
      { key: '303', label: '#303', title: 'issue 303', url: url(303), state: 'OPEN', closedAs: null, assignees: ['octocat'], parent: under300 },
    ],
    next: null,
    total: 4,
  });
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
  assert.deepEqual(keys(out), [305]);
});

test('a parent in another repository is labelled with its repository', async (t) => {
  const node = { ...issueNode(307), parent: { number: 12, url: 'https://github.com/other/repo/issues/12' } };
  const { out } = await list(t, [issueList({ issues: [node] })]);
  assert.deepEqual(out.issues[0].parent, { key: '12', label: 'other/repo#12' });
});

test('the first page holds #1 to #100, lowest number first, with next 100 and total 250', async (t) => {
  const issues = range(1, 250).reverse().map((n) => issueNode(n));
  const { out } = await list(t, [issueList({ issues })]);
  assert.deepEqual(keys(out), range(1, 100));
  assert.equal(out.next, '100');
  assert.equal(out.total, 250);
});

test('the last page, after 200, holds #201 to #250, with next null', async (t) => {
  const { out } = await list(t, [issueList({ issues: range(1, 250).map((n) => issueNode(n)) })], { args: ['--after', '200'] });
  assert.deepEqual(keys(out), range(201, 250));
  assert.equal(out.next, null);
  assert.equal(out.total, 250);
});

test('#40 and #100 deleted between two pages: after 100 holds #101 to #200, with next 200 and total 248', async (t) => {
  const issues = range(1, 250).filter((n) => n !== 40 && n !== 100).map((n) => issueNode(n));
  const { out } = await list(t, [issueList({ issues })], { args: ['--after', '100'] });
  assert.deepEqual(keys(out), range(101, 200));
  assert.equal(out.next, '200');
  assert.equal(out.total, 248);
});

test('after the last issue, the page is empty, with next null, and the exit code is 0', async (t) => {
  const { out } = await list(t, [issueList({ issues: range(1, 250).map((n) => issueNode(n)) })], { args: ['--after', '250'] });
  assert.deepEqual(out.issues, []);
  assert.equal(out.next, null);
});

test('an --after that is not a key is not-found, and runs no gh command', async (t) => {
  const { out, calls } = await list(t, [issueList({ issues: [] })], { args: ['--after', 'PROJ-1'], code: 1 });
  assert.equal(out.error, 'not-found');
  assert.deepEqual(calls, []);
});

test('bodies that name a term: each match lists the terms its body holds, whatever their case, in the order given', async (t) => {
  const { out } = await list(t, [issueList({ issues: [
    issueNode(301, { body: 'Change waves.ts only.' }),
    issueNode(302, { body: 'Lets Backlog Waves sorts them, in waves.ts.' }),
    issueNode(303, { body: 'Nothing here.' }),
  ] })], { args: ['--match', 'waves.ts', '--match', 'lets backlog waves'] });
  assert.deepEqual(out, {
    issues: [
      { key: '301', label: '#301', title: 'issue 301', state: 'OPEN', matches: ['waves.ts'] },
      { key: '302', label: '#302', title: 'issue 302', state: 'OPEN', matches: ['waves.ts', 'lets backlog waves'] },
    ],
    next: null,
    total: 2,
  });
});

test('a term matches whatever the case of its letters, also where lower case depends on the letter\'s place', async (t) => {
  const { out } = await list(t, [issueList({ issues: [
    issueNode(301, { body: 'ΟΣ' }),
    issueNode(302, { body: 'Straße' }),
  ] })], { args: ['--match', 'Σ', '--match', 'STRASSE'] });
  assert.deepEqual(out.issues.map(({ key, matches }: { key: string; matches: string[] }) => [key, matches]), [['301', ['Σ']], ['302', ['STRASSE']]]);
});

test('matches over two pages follow the same cursor', async (t) => {
  const issues = range(1, 200).map((n) => issueNode(n, { body: n <= 150 ? 'see waves.ts' : 'other' }));
  const first = await list(t, [issueList({ issues })], { args: ['--match', 'waves.ts'] });
  assert.deepEqual(keys(first.out), range(1, 100));
  assert.equal(first.out.next, '100');
  assert.equal(first.out.total, 150);
  const second = await list(t, [issueList({ issues })], { args: ['--match', 'waves.ts', '--after', first.out.next] });
  assert.deepEqual(keys(second.out), range(101, 150));
  assert.equal(second.out.next, null);
});

test('an empty term is a usage error: exit 2, nothing on stdout, and no gh command', async (t) => {
  const b = backlog(t, [...LOOKUP_ONE, issueList({ issues: [] })]);
  const result = await b.lets('list', '--match', '');
  assert.equal(result.code, 2, result.output);
  assert.equal(result.stdout, '');
  assert.deepEqual(b.calls(), []);
});

test('620 issues over seven pages: after 600 holds #601 to #620, with next null and total 620', async (t) => {
  const issues = range(1, 620).map((n) => issueNode(n, { state: n % 3 === 1 ? 'CLOSED' : 'OPEN', stateReason: n % 3 === 1 ? 'COMPLETED' : null }));
  const { out } = await list(t, [issueList({ issues })], { args: ['--after', '600'] });
  assert.deepEqual(keys(out), range(601, 620));
  assert.equal(out.next, null);
  assert.equal(out.total, 620);
});

test('a page that fails is backend-failed with gh\'s error, and lists nothing', async (t) => {
  const { out } = await list(t, [issueList({ reply: fail('gh: Server Error (HTTP 502)') })], { code: 1 });
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /HTTP 502/);
  assert.equal(out.issues, undefined);
});

test('a last page that does not say it is the last is backend-failed', async (t) => {
  const { out } = await list(t, [issueList({ reply: issuePages([[issueNode(1)]], { hasNext: () => undefined }) })], { code: 1 });
  assert.equal(out.error, 'backend-failed');
  assert.equal(out.issues, undefined);
});

test('an issue with more assignees than were read is backend-failed', async (t) => {
  const { out } = await list(t, [issueList({ issues: [issueNode(8, { assignees: ['octocat'], assigneeCount: 101 })] })], { code: 1 });
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /#8/);
});
