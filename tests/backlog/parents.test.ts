// lets backlog parents, run as a program against a stand-in gh whose
// repository answers the open-issue query page by page.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import type { StandInRow } from '../support/lets.ts';
import { backlog, fail, issueList, issueNode, issuePages, LOOKUP_ONE } from './github.ts';

const MARK = 'shape-discovery';
const IN_PROGRESS = '> Discovery status: in-progress — next phase: moscow\n> Input: rewrite the backlog around a plugin model\n> Map: docs/discovery/backlog.md\n\n## Stories\n';
const FINISHED = '> Input: #180\n> Map: docs/discovery/plugins.md\n';
const url = (n: number) => `https://github.com/acme/app/issues/${n}`;
const entry = (n: number, body: string, title = `issue ${n}`) => ({ key: String(n), label: `#${n}`, title, url: url(n), body });

// lets backlog parents, with the Project lookup and row answered, after
// checking its exit code.
async function parents(t: TestContext, row: StandInRow, code = 0) {
  const b = backlog(t, [...LOOKUP_ONE, row]);
  const result = await b.lets('parents');
  assert.equal(result.code, code, result.output);
  return { out: b.json(result), calls: b.calls() };
}

test('a parent in progress and a finished epic are listed lowest number first, each with its whole body', async (t) => {
  const { out } = await parents(t, issueList({ issues: [
    issueNode(300, { body: IN_PROGRESS, labels: ['epic', MARK] }),
    issueNode(278, { body: FINISHED, labels: [MARK] }),
  ] }));
  assert.deepEqual(out, { parents: [entry(278, FINISHED), entry(300, IN_PROGRESS)], unmarked: [] });
});

test('parents reads the open issues once, every page, with the owner and name as strings', async (t) => {
  const { calls } = await parents(t, issueList({ issues: [] }));
  const reads = calls.filter((call) => call[0] === 'api' && call[2] === '--paginate');
  assert.equal(reads.length, 1);
  assert.deepEqual(reads[0].slice(0, 8), ['api', 'graphql', '--paginate', '--slurp', '-f', 'owner=acme', '-f', 'name=app']);
});

test('an ordinary issue with an Input: line in a fenced block is in neither list', async (t) => {
  const body = 'Steps to reproduce:\n\n```\nInput: empty file\n```\n';
  const { out } = await parents(t, issueList({ issues: [issueNode(310, { body })] }));
  assert.deepEqual(out, { parents: [], unmarked: [] });
});

test('an Input: line after the opening quote block does not make an issue unmarked', async (t) => {
  const body = '> A note first.\n\nThen:\n> Input: something\n';
  const { out } = await parents(t, issueList({ issues: [issueNode(311, { body })] }));
  assert.deepEqual(out, { parents: [], unmarked: [] });
});

test('an older parent without the mark is unmarked, not a parent', async (t) => {
  const body = '\n> Input: conversation, 2026-10-21\n> Map: docs/discovery/lets.md\n';
  const { out } = await parents(t, issueList({ issues: [issueNode(52, { body, title: 'Epic: Plugins' })] }));
  assert.deepEqual(out, { parents: [], unmarked: [entry(52, body, 'Epic: Plugins')] });
});

test('an older parent whose Input: line sits after the status line, in a nested quote, is unmarked', async (t) => {
  const body = '> Discovery status: in-progress\n>> Input: #77\n';
  const { out } = await parents(t, issueList({ issues: [issueNode(65, { body })] }));
  assert.deepEqual(out.unmarked.map((i: { key: string }) => i.key), ['65']);
});

test('a marked parent with no Input: line is a parent', async (t) => {
  const { out } = await parents(t, issueList({ issues: [issueNode(320, { body: 'No quote block here.', labels: [MARK] })] }));
  assert.deepEqual(out, { parents: [entry(320, 'No quote block here.')], unmarked: [] });
});

test('a closed parent is in neither list', async (t) => {
  const { out } = await parents(t, issueList({ issues: [
    issueNode(250, { body: FINISHED, labels: [MARK], state: 'CLOSED', stateReason: 'COMPLETED' }),
    issueNode(251, { body: FINISHED, state: 'CLOSED', stateReason: 'COMPLETED' }),
  ] }));
  assert.deepEqual(out, { parents: [], unmarked: [] });
});

test('no parents: both lists are empty, and the exit code is 0', async (t) => {
  const { out } = await parents(t, issueList({ issues: [issueNode(1), issueNode(2, { labels: ['bug'] })] }));
  assert.deepEqual(out, { parents: [], unmarked: [] });
});

test('a parent on the third of three pages is listed', async (t) => {
  const issues = Array.from({ length: 250 }, (_, i) => issueNode(141 + i, i === 249 ? { labels: [MARK] } : {}));
  const { out } = await parents(t, issueList({ issues }));
  assert.equal((issues.at(-1) as { number: number }).number, 390);
  assert.deepEqual(out.parents.map((p: { key: string }) => p.key), ['390']);
});

test('a page that fails is backend-failed with gh\'s error, and lists nothing', async (t) => {
  const { out } = await parents(t, issueList({ reply: fail('gh: Server Error (HTTP 502)') }), 1);
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /HTTP 502/);
  assert.equal(out.parents, undefined);
});

test('a last page that does not say it is the last is backend-failed', async (t) => {
  const pages = [[issueNode(1, { labels: [MARK] })], [issueNode(2, { labels: [MARK] })]];
  const { out } = await parents(t, issueList({ reply: issuePages(pages, { hasNext: (i) => (i === 0 ? true : undefined) }) }), 1);
  assert.equal(out.error, 'backend-failed');
  assert.equal(out.parents, undefined);
});

test('a last page that says another follows is backend-failed', async (t) => {
  const { out } = await parents(t, issueList({ reply: issuePages([[issueNode(1, { labels: [MARK] })]], { hasNext: () => true }) }), 1);
  assert.equal(out.error, 'backend-failed');
});

test('a page with no issues connection is backend-failed', async (t) => {
  const { out } = await parents(t, issueList({ reply: { stdout: '[{"data":{"repository":null}}]\n' } }), 1);
  assert.equal(out.error, 'backend-failed');
});

test('an issue with more labels than were read is backend-failed', async (t) => {
  const { out } = await parents(t, issueList({ issues: [issueNode(5, { labels: ['bug'], labelCount: 101 })] }), 1);
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /#5/);
  assert.equal(out.parents, undefined);
});
