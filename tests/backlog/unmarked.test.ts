// lets backlog unmarked, run as a program against a stand-in gh whose
// repository answers the open-issue query page by page.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import type { StandInRow } from '../support/lets.ts';
import { backlog, fail, issueList, issueNode, issuePages, LOOKUP_ONE } from './github.ts';

const MARK = 'lets-shape-discovery';
const url = (n: number) => `https://github.com/acme/app/issues/${n}`;
const entry = (n: number, body: string, title = `issue ${n}`) => ({ key: String(n), label: `#${n}`, title, url: url(n), body });

// lets backlog unmarked, with the Project lookup and row answered, after
// checking its exit code.
async function unmarked(t: TestContext, row: StandInRow, code = 0) {
  const b = backlog(t, [...LOOKUP_ONE, row]);
  const result = await b.lets('unmarked');
  assert.equal(result.code, code, result.output);
  return { out: b.json(result), calls: b.calls() };
}

test('an older parent without the mark is unmarked, with its whole body, and nothing else is printed', async (t) => {
  const body = '\n> Input: conversation, 2026-10-21\n> Map: docs/discovery/lets.md\n';
  const { out } = await unmarked(t, issueList({ issues: [issueNode(52, { body, title: 'Epic: Plugins' })] }));
  assert.deepEqual(out, { unmarked: [entry(52, body, 'Epic: Plugins')] });
});

test('unmarked reads every open issue once, every page, with its labels and no label filter', async (t) => {
  const { calls } = await unmarked(t, issueList({ issues: [] }));
  const reads = calls.filter((call) => call[0] === 'api' && call[2] === '--paginate');
  assert.equal(reads.length, 1);
  assert.deepEqual(reads[0].slice(0, 8), ['api', 'graphql', '--paginate', '--slurp', '-f', 'owner=acme', '-f', 'name=app']);
  const query = reads[0].find((arg) => arg.startsWith('query='))!;
  assert.match(query, /issues\(first: 100, after: \$endCursor, states: \[OPEN\], orderBy/);
  assert.match(query, /labels\(first: 100\) \{ totalCount nodes \{ name \} \}/);
});

test('a marked parent is not unmarked', async (t) => {
  const body = '> Input: rewrite the backlog around a plugin model\n';
  const { out } = await unmarked(t, issueList({ issues: [issueNode(300, { body, labels: [MARK] })] }));
  assert.deepEqual(out, { unmarked: [] });
});

test('an Input: line in a fenced block is not unmarked', async (t) => {
  const body = 'Steps to reproduce:\n\n```\nInput: empty file\n```\n';
  const { out } = await unmarked(t, issueList({ issues: [issueNode(310, { body })] }));
  assert.deepEqual(out, { unmarked: [] });
});

test('an Input: line after the opening quote block is not unmarked', async (t) => {
  const body = '> A note first.\n\nThen:\n> Input: something\n';
  const { out } = await unmarked(t, issueList({ issues: [issueNode(311, { body })] }));
  assert.deepEqual(out, { unmarked: [] });
});

test('an Input: line after the status line, in a nested quote, is unmarked', async (t) => {
  const body = '> Discovery status: in-progress\n>> Input: #77\n';
  const { out } = await unmarked(t, issueList({ issues: [issueNode(65, { body })] }));
  assert.deepEqual(out.unmarked.map((i: { key: string }) => i.key), ['65']);
});

test('a closed older parent is not unmarked', async (t) => {
  const { out } = await unmarked(t, issueList({ issues: [issueNode(251, { body: '> Input: #180\n', state: 'CLOSED', stateReason: 'COMPLETED' })] }));
  assert.deepEqual(out, { unmarked: [] });
});

test('unmarked issues come lowest number first, from every page', async (t) => {
  const issues = Array.from({ length: 250 }, (_, i) => issueNode(390 - i, i === 0 || i === 249 ? { body: '> Input: x\n' } : {}));
  const { out } = await unmarked(t, issueList({ issues }));
  assert.deepEqual(out.unmarked.map((i: { key: string }) => i.key), ['141', '390']);
});

test('a page that fails is backend-failed with gh\'s error, and lists nothing', async (t) => {
  const { out } = await unmarked(t, issueList({ reply: fail('gh: Server Error (HTTP 502)') }), 1);
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /HTTP 502/);
  assert.equal(out.unmarked, undefined);
});

test('a last page that does not say it is the last is backend-failed', async (t) => {
  const pages = [[issueNode(1)], [issueNode(2, { body: '> Input: x\n' })]];
  const { out } = await unmarked(t, issueList({ reply: issuePages(pages, { hasNext: (i) => (i === 0 ? true : undefined) }) }), 1);
  assert.equal(out.error, 'backend-failed');
  assert.equal(out.unmarked, undefined);
});

test('an issue with more labels than were read is backend-failed', async (t) => {
  const { out } = await unmarked(t, issueList({ issues: [issueNode(5, { labels: ['bug'], labelCount: 101 })] }), 1);
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /#5/);
  assert.equal(out.unmarked, undefined);
});
