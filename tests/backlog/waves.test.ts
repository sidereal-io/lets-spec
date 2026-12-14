// lets backlog waves, run as a program against a stand-in gh.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { backlog, LOOKUP_ONE, REPO, waveRead } from './github.ts';

const url = (n: number, repo = REPO) => `https://github.com/${repo}/issues/${n}`;
// A blocker as gh issue view prints it, open unless said otherwise.
const blocker = (n: number, { state = 'OPEN', repo = REPO } = {}) => ({ number: n, title: `story-${n}`, state, url: url(n, repo), repository: { nameWithOwner: repo } });
const spans = (paths: string[]) => paths.map((path) => `\`${path}\``).join(', ');
const view = (n: number, paths: string[], blockedBy: unknown[] = [], changed?: string[]) => ({
  number: n, url: url(n), blockedBy: { nodes: blockedBy },
  body: `## Context\n\n- **Relevant code**: ${paths.length === 0 ? 'new' : spans(paths)} (*a section*)\n`
    + (changed === undefined ? '' : `- **Changed paths**: ${spans(changed)}\n`),
});
const keysOf = (out: { waves: { stories: { key: string }[] }[] }) => out.waves.map(({ stories }) => stories.map(({ key }) => key));

// lets backlog waves <args>, where gh answers views, in a batch.
async function waves(t: TestContext, views: ReturnType<typeof view>[], ...args: string[]) {
  const b = backlog(t, [...LOOKUP_ONE, waveRead(views)]);
  const result = await b.lets('waves', ...args);
  return { result, calls: b.calls(), out: () => b.json(result) };
}

test('waves prints two independent items in one wave', async (t) => {
  const { result } = await waves(t, [view(283, ['skills/lets-shape/SKILL.md']), view(285, ['lets/src/backlog/commands.ts'])], '--only', '283,285');
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stdout, '{"waves":[{"stories":[{"key":"283","label":"#283","waitsFor":null,"reason":null},{"key":"285","label":"#285","waitsFor":null,"reason":null}]}]}\n');
});

test('waves reads each named item once, in --only\'s order', async (t) => {
  const { result, calls } = await waves(t, [view(283, ['a/one.ts']), view(285, ['b/two.ts'])], '--only', '285,283,285');
  assert.equal(result.code, 0, result.output);
  assert.equal(calls.length, 2);
  const query = calls[1].join(' ');
  assert.deepEqual(query.match(/i\d+: issue/g), ['i285: issue', 'i283: issue']);
  assert.doesNotMatch(query, /project|assignees|subIssues|parent/i);
});

test('waves holds a key named twice once', async (t) => {
  const { out } = await waves(t, [view(283, ['a/one.ts'])], '--only', '283,283');
  assert.deepEqual(keysOf(out()), [['283']]);
});

test('waves with no --only is a usage error', async (t) => {
  const { result } = await waves(t, []);
  assert.equal(result.code, 2);
  assert.equal(result.stdout, '');
});

test('waves with an empty key is a usage error', async (t) => {
  const { result } = await waves(t, [], '--only', '283,');
  assert.equal(result.code, 2);
  assert.equal(result.stdout, '');
});

test('waves on an item that does not exist is not-found', async (t) => {
  const { result, out } = await waves(t, [
    view(283, ['a/one.ts']),
  ], '--only', '283,99999');
  assert.equal(result.code, 1, result.output);
  assert.equal(out().error, 'not-found');
});

test('waves on text that is not a key is not-found', async (t) => {
  const { result, out } = await waves(t, [view(283, ['a/one.ts'])], '--only', '283,abc');
  assert.equal(result.code, 1, result.output);
  assert.equal(out().error, 'not-found');
});

test('waves writes nothing', async (t) => {
  const { result, calls } = await waves(t, [view(1, ['a/one.ts']), view(2, ['b/two.ts'], [blocker(1)])], '--only', '1,2');
  assert.equal(result.code, 0, result.output);
  const reads = [['api', 'graphql']];
  for (const call of calls) assert.ok(reads.some((read) => read.every((arg, i) => call[i] === arg)), call.join(' '));
});

test('waves orders a chain of blockers', async (t) => {
  const { out } = await waves(t, [view(1, ['a/one.ts']), view(2, ['b/two.ts'], [blocker(1)]), view(3, ['c/three.ts'], [blocker(2)])], '--only', '1,2,3');
  assert.deepEqual(keysOf(out()), [['1'], ['2'], ['3']]);
  assert.deepEqual(out().waves[1].stories[0], { key: '2', label: '#2', waitsFor: { key: '1', label: '#1' }, reason: 'blocked by #1' });
});

test('waves orders nothing through an issue it does not name', async (t) => {
  const { out } = await waves(t, [view(1, ['a/one.ts']), view(3, ['c/three.ts'], [blocker(2)])], '--only', '1,3');
  assert.deepEqual(keysOf(out()), [['1', '3']]);
});

test('waves does not count a closed blocker', async (t) => {
  const { out } = await waves(t, [view(1, ['a/one.ts']), view(2, ['b/two.ts'], [blocker(1, { state: 'CLOSED' })])], '--only', '1,2');
  assert.deepEqual(keysOf(out()), [['1', '2']]);
});

test('waves does not count a blocker in another repository with the same number', async (t) => {
  const { out } = await waves(t, [view(7, ['a/seven.ts']), view(9, ['b/nine.ts'], [blocker(7, { repo: 'acme/lib' })])], '--only', '7,9');
  assert.deepEqual(keysOf(out()), [['7', '9']]);
});

test('waves reads the paths from each item\'s Relevant code', async (t) => {
  const { out } = await waves(t, [view(283, ['skills/lets-go/references/shape.md']), view(287, ['skills/lets-go/references/shape.md'])], '--only', '283,287');
  assert.deepEqual(out().waves[1].stories[0].reason, 'both name skills/lets-go/references/shape.md');
});

test('waves puts two items that only read the same file in one wave', async (t) => {
  const { out } = await waves(t, [
    view(321, ['lets/src/main.ts', 'lets/src/backlog/waves.ts'], [], ['lets/src/backlog/waves.ts']),
    view(328, ['lets/src/main.ts', 'lets/src/delegate/step.ts'], [], ['lets/src/delegate/step.ts']),
  ], '--only', '321,328');
  assert.deepEqual(keysOf(out()), [['321', '328']]);
});

test('waves compares an item\'s Changed paths with another item\'s Relevant code', async (t) => {
  const { out } = await waves(t, [view(5, ['lets/src/other.ts'], [], ['lets/src/main.ts']), view(6, ['lets/src/main.ts'])], '--only', '5,6');
  assert.deepEqual(out().waves[1].stories[0].reason, 'both name lets/src/main.ts');
});

test('waves batches the eight stories of #370 without reading Project items', async (t) => {
  const keys = [374, 375, 376, 377, 378, 379, 412, 413];
  const { result, calls, out } = await waves(t, keys.map((n) => view(n, [`src/${n}.ts`])), '--only', keys.join(','));
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(keysOf(out()), [keys.map(String)]);
  assert.equal(calls.length, 2);
  assert.doesNotMatch(calls[1].join(' '), /project/i);
});
