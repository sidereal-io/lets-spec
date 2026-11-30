// The file-based example backlog provider file, run as it ships: the test
// copies examples/backlog-provider-files/file/ into a repository's .lets/,
// selects it from .lets/config.yaml, and runs lets backlog against it. No
// gh command runs. The user is $BACKLOG_USER.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { repo } from '../support/lets.ts';
import { backlog } from './github.ts';

const EXAMPLE = join(repo, 'examples', 'backlog-provider-files', 'file');
const SELECT = 'version: 4\nbacklog:\n  provider: config\n  file: backlog/backlog.yaml\n';

// One item of the backlog file, an open, unassigned Todo Must story created
// on day key, with partial on top.
function entry(key: string, partial: Record<string, unknown> = {}) {
  return {
    key, title: `Item ${key}`, body: '', state: 'OPEN', kind: 'Story', priority: 'Must', size: 'S', status: 'Todo',
    assignees: [], blockedBy: [], parent: null, created: `2026-01-${key.padStart(2, '0')}T00:00:00Z`, ...partial,
  };
}

// A repository with the example in .lets/backlog/, as the user ana. With
// items, backlog.json holds them in place of the sample.
function example(t: TestContext, items?: unknown[]) {
  const b = backlog(t, [], { repoConfig: SELECT, env: { BACKLOG_USER: 'ana' } });
  const dir = join(b.repo, '.lets', 'backlog');
  cpSync(EXAMPLE, dir, { recursive: true });
  const file = join(dir, 'backlog.json');
  const reset = (list: unknown[]) => writeFileSync(file, JSON.stringify({ nextClaimId: 1, items: list, claims: [] }));
  if (items !== undefined) reset(items);
  return { b, dir, file, reset, read: () => JSON.parse(readFileSync(file, 'utf8')) };
}

// The JSON lets printed, after checking the exit code.
async function lets(b: ReturnType<typeof backlog>, code: number, ...args: string[]) {
  const result = await b.lets(...args);
  assert.equal(result.code, code, result.output);
  return b.json(result);
}

test('the sample backlog: ready lists the free story, and --met-blockers the one it blocks', async (t) => {
  const { b } = example(t);
  const ready = await lets(b, 0, 'ready');
  assert.deepEqual(ready.issues.map((issue: { label: string }) => issue.label), ['#2']);
  const met = await lets(b, 0, 'ready', '--met-blockers', '2');
  assert.deepEqual(met.issues.map((issue: { label: string }) => issue.label), ['#2', '#3']);
  assert.deepEqual(b.calls(), []);
});

test('ready ranks a file\'s items, and leaves out an item someone else has', async (t) => {
  const { b, dir, file } = example(t, [
    entry('1', { priority: 'Should' }),
    entry('2'),
    entry('3'),
    entry('4', { assignees: ['bo'], created: '2025-12-01T00:00:00Z' }),
  ]);
  const ready = await lets(b, 0, 'ready');
  assert.deepEqual(ready.issues.map((issue: { key: string }) => issue.key), ['2', '3', '1']);
  // The script prints null blockers for the item bo has, even asked for
  // the blocked and the started items.
  const listed = spawnSync(process.execPath, [join(dir, 'backlog.ts'), file, 'list', 'true', 'true'], { encoding: 'utf8', env: { ...process.env, BACKLOG_USER: 'ana' } });
  assert.equal(listed.status, 0, listed.stderr);
  const four = JSON.parse(listed.stdout).items.find((item: { key: string }) => item.key === '4');
  assert.equal(four.free, false);
  assert.equal(four.mine, false);
  assert.equal(four.blockers, null);
  assert.deepEqual(b.calls(), []);
});

test('an item whose blocker is missing from the backlog is never ready, whatever blockers are met', async (t) => {
  const { b } = example(t, [entry('7', { blockedBy: ['99'] }), entry('8', { blockedBy: ['99'], assignees: ['ana'], status: 'In Progress' })]);
  assert.deepEqual((await lets(b, 0, 'ready', '--met-blockers', '99')).issues, []);
  assert.deepEqual((await lets(b, 0, 'ready', '--met-blockers', '99', '--started', '8')).issues, []);
  assert.deepEqual(b.calls(), []);
});

test('item reads an item with its blockers, parent and sub-items, and a missing one is not-found', async (t) => {
  const { b } = example(t);
  const three = await lets(b, 0, 'item', '#3');
  assert.equal(three.key, '3');
  assert.equal(three.label, '#3');
  assert.equal(three.priority, 'Should');
  assert.deepEqual(three.blockedBy.map(({ key, label, state }: Record<string, string>) => ({ key, label, state })), [{ key: '2', label: '#2', state: 'OPEN' }]);
  assert.equal(three.parent.key, '1');
  const one = await lets(b, 0, 'item', '1');
  assert.equal(one.size, null);
  assert.deepEqual(one.subIssues.map(({ key }: { key: string }) => key), ['2', '3']);
  assert.deepEqual(one.closedSubIssues, []);
  assert.equal((await lets(b, 1, 'item', '99')).error, 'not-found');
  assert.deepEqual(b.calls(), []);
});

test('find searches the open titles, and key answers from the file alone', async (t) => {
  const { b } = example(t);
  assert.deepEqual(await lets(b, 0, 'find', 'lock'), { issues: [{ key: '3', label: '#3', title: 'Write the backlog file under a lock' }] });
  assert.deepEqual(await lets(b, 0, 'key', '#7'), { key: '7', label: '#7' });
  assert.deepEqual(b.calls(), []);
});

test('claim and release write the backlog file', async (t) => {
  const { b, read } = example(t);
  const claimed = await lets(b, 0, 'claim', '2');
  assert.equal(claimed.result, 'claimed');
  let state = read();
  const two = () => state.items.find((item: { key: string }) => item.key === '2');
  assert.deepEqual(two().assignees, ['ana']);
  assert.equal(two().status, 'In Progress');
  assert.deepEqual(state.claims, [{ id: 1, item: '2', login: 'ana', token: claimed.claim }]);
  assert.deepEqual(await lets(b, 0, 'release', '2', '--claim', claimed.claim), { result: 'released' });
  state = read();
  assert.deepEqual(two().assignees, []);
  assert.equal(two().status, 'Todo');
  assert.deepEqual(state.claims, []);
  // A deleted claim's ID is never given again.
  assert.equal(state.nextClaimId, 2);
  assert.deepEqual(b.calls(), []);
});

test('complete closes an item once, and a missing one is not-found', async (t) => {
  const { b, file, read } = example(t);
  assert.deepEqual(await lets(b, 0, 'complete', '2'), { result: 'completed' });
  assert.equal(read().items.find((item: { key: string }) => item.key === '2').state, 'CLOSED');
  // A done item and a missing one leave the file as it is: no write.
  const written = statSync(file).ino;
  assert.deepEqual(await lets(b, 0, 'complete', '2'), { result: 'completed' });
  assert.equal((await lets(b, 1, 'complete', '99')).error, 'not-found');
  assert.equal(statSync(file).ino, written);
  assert.deepEqual(b.calls(), []);
});

test('a write that fails gives the lock back, and complete reports a backlog it cannot read as backend-failed', async (t) => {
  const { b, dir, file } = example(t);
  const lock = join(dir, 'backlog.json.lock');
  const assign = spawnSync(process.execPath, [join(dir, 'backlog.ts'), file, 'assign', '99'], { encoding: 'utf8', env: { ...process.env, BACKLOG_USER: 'ana' } });
  assert.equal(assign.status, 1);
  assert.match(assign.stderr, /no item has the key 99/);
  assert.equal(existsSync(lock), false);
  writeFileSync(file, '{ not json');
  const out = await lets(b, 1, 'complete', '2');
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /is not JSON/);
  assert.equal(existsSync(lock), false);
  assert.deepEqual(b.calls(), []);
});

test('waves puts an item after its open blocker', async (t) => {
  const { b } = example(t);
  const { waves } = await lets(b, 0, 'waves', '--only', '3,2');
  assert.deepEqual(waves.map(({ stories }: { stories: { key: string }[] }) => stories.map(({ key }) => key)), [['2'], ['3']]);
  assert.equal(waves[1].stories[0].waitsFor.key, '2');
  assert.deepEqual(b.calls(), []);
});

test('two claims at once on one item: exactly one wins, and the file holds only its claim and assignment', async (t) => {
  const { b, dir, reset, read } = example(t);
  const bo = b.session([], { BACKLOG_USER: 'bo' });
  for (let round = 1; round <= 5; round++) {
    reset([entry('7')]);
    const results = await Promise.all([b.lets('claim', '7'), bo.lets('claim', '7')]);
    const outs = results.map((result) => {
      assert.equal(result.code, 0, `round ${round}: ${result.output}`);
      return b.json(result);
    });
    const winners = outs.flatMap((out, i) => (out.result === 'claimed' ? [{ login: ['ana', 'bo'][i], token: out.claim }] : []));
    assert.equal(winners.length, 1, `round ${round}: ${JSON.stringify(outs)}`);
    const [winner] = winners;
    const state = read();
    assert.deepEqual(state.items[0].assignees, [winner.login], `round ${round}`);
    assert.deepEqual(state.claims.map(({ login, token }: Record<string, string>) => ({ login, token })), [winner], `round ${round}`);
    assert.equal(existsSync(join(dir, 'backlog.json.lock')), false);
  }
  assert.deepEqual(b.calls(), []);
  assert.deepEqual(bo.calls(), []);
});
