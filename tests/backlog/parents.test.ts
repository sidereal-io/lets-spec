// lets backlog parents, run as a program against a stand-in gh whose
// repository answers the labelled open-issue query page by page.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import type { StandInRow } from '../support/lets.ts';
import { backlog, fail, issueList, issueNode, issuePages, LOOKUP_ONE } from './github.ts';

const MARK = 'lets-shape-discovery';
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

test('a parent in progress and a finished epic are listed lowest number first, each with its whole body, and nothing else', async (t) => {
  const { out } = await parents(t, issueList({ issues: [
    issueNode(300, { body: IN_PROGRESS, labels: ['epic', MARK] }),
    issueNode(278, { body: FINISHED, labels: [MARK] }),
  ] }));
  assert.deepEqual(out, { parents: [entry(278, FINISHED), entry(300, IN_PROGRESS)] });
});

test('parents reads only the open issues with the label, every page, with the owner and name as strings, and no search', async (t) => {
  const { calls } = await parents(t, issueList({ issues: [] }));
  const reads = calls.filter((call) => call[0] === 'api' && call[2] === '--paginate');
  assert.equal(reads.length, 1);
  assert.deepEqual(reads[0].slice(0, 8), ['api', 'graphql', '--paginate', '--slurp', '-f', 'owner=acme', '-f', 'name=app']);
  const query = reads[0].find((arg) => arg.startsWith('query='))!;
  assert.match(query, new RegExp(`issues\\(first: 100, after: \\$endCursor, states: \\[OPEN\\], labels: \\["${MARK}"\\]`));
  assert.doesNotMatch(query, /\bsearch\b/);
  assert.equal(calls.filter((call) => call[0] === 'issue' || call[0] === 'search').length, 0);
});

test('an ordinary issue with an Input: line in a fenced block is not listed', async (t) => {
  const body = 'Steps to reproduce:\n\n```\nInput: empty file\n```\n';
  const { out } = await parents(t, issueList({ issues: [issueNode(310, { body })] }));
  assert.deepEqual(out, { parents: [] });
});

test('an older parent without the mark is not listed', async (t) => {
  const body = '> Input: conversation, 2026-10-21\n> Map: docs/discovery/lets.md\n';
  const { out } = await parents(t, issueList({ issues: [issueNode(52, { body, title: 'Epic: Plugins' })] }));
  assert.deepEqual(out, { parents: [] });
});

test('a marked parent with no Input: line is a parent', async (t) => {
  const { out } = await parents(t, issueList({ issues: [issueNode(320, { body: 'No quote block here.', labels: [MARK] })] }));
  assert.deepEqual(out, { parents: [entry(320, 'No quote block here.')] });
});

test('a closed parent is not listed', async (t) => {
  const { out } = await parents(t, issueList({ issues: [issueNode(250, { body: FINISHED, labels: [MARK], state: 'CLOSED', stateReason: 'COMPLETED' })] }));
  assert.deepEqual(out, { parents: [] });
});

test('no parents: the list is empty, and the exit code is 0', async (t) => {
  const { out } = await parents(t, issueList({ issues: [issueNode(1), issueNode(2, { labels: ['bug'] })] }));
  assert.deepEqual(out, { parents: [] });
});

test('a parent on the third of three pages is listed', async (t) => {
  const issues = Array.from({ length: 250 }, (_, i) => issueNode(141 + i, { labels: [MARK] }));
  const { out } = await parents(t, issueList({ issues }));
  assert.equal(out.parents.length, 250);
  assert.equal(out.parents.at(-1).key, '390');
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
