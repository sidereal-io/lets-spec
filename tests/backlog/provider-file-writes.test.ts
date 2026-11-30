// A backlog provider file's writes, run as a program: exit 0 is a
// successful write, any other exit a failed one, and complete reports its
// outcome in its output. The claim and release rules are the shared ones.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { StandInRow } from '../support/lets.ts';
import { fail, json } from './github.ts';
import { fileBacklog } from './provider-file.ts';
import { type TrackerState, trackerState } from './tracker.ts';

const TRACKER = fileURLToPath(new URL('./tracker.ts', import.meta.url));

// The row that answers every tracker call through the stand-in item, as login.
const item = (login = 'ana'): StandInRow => ({ args: [], prefix: true, answer: { module: TRACKER, name: 'answerTracker', data: login } });

// The calls tracker took that write.
const writes = (calls: string[][]) => calls.filter(([verb]) => ['post-claim', 'delete-claim', 'assign', 'unassign', 'status', 'complete'].includes(verb));

// A repository whose file's tracker answers from the stand-in item, after rows.
function tracked(t: Parameters<typeof fileBacklog>[0], rows: StandInRow[] = [], state: Partial<TrackerState> = {}) {
  return fileBacklog(t, [...rows, item()], { files: { state: trackerState(state) } });
}

test('a claim reads the login as a string, assigns, posts its claim and sets In Progress', async (t) => {
  const { b, tracker } = tracked(t);
  const result = await b.lets('claim', 'PROJ-12');
  assert.equal(result.code, 0, result.output);
  const out = b.json(result);
  assert.equal(out.result, 'claimed');
  assert.deepEqual(writes(tracker.calls()), [
    ['assign', 'PROJ-12'],
    ['post-claim', 'PROJ-12', out.claim],
    ['status', 'PROJ-12', 'In Progress'],
  ]);
  const state = b.state() as TrackerState;
  assert.deepEqual(state.assignees, ['ana']);
  assert.deepEqual(state.claims, [{ id: 1, login: 'ana', token: out.claim }]);
});

test('a release deletes its claim by ID, unassigns and sets Todo', async (t) => {
  const { b, tracker } = tracked(t);
  const { claim } = b.json(await b.lets('claim', 'PROJ-12'));
  const result = await b.lets('release', 'PROJ-12', '--claim', claim);
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(b.json(result), { result: 'released' });
  assert.deepEqual(writes(tracker.calls()).slice(3), [['delete-claim', 'PROJ-12', '1'], ['unassign', 'PROJ-12'], ['status', 'PROJ-12', 'Todo']]);
  assert.deepEqual((b.state() as TrackerState).claims, []);
});

test('a write ignores what it prints', async (t) => {
  const { b } = tracked(t, [{ args: ['assign'], prefix: true, stdout: 'not json at all\n' }]);
  assert.equal(b.json(await b.lets('claim', 'PROJ-12')).result, 'claimed');
});

test('assigning that fails is a failed write, with its standard error', async (t) => {
  const { b } = tracked(t, [{ args: ['assign'], prefix: true, ...fail('no permission\n') }]);
  const result = await b.lets('claim', 'PROJ-12');
  assert.equal(result.code, 0, result.output);
  const out = b.json(result);
  assert.equal(out.result, 'failed');
  assert.equal(out.write, 'assign');
  assert.match(out.message, /no permission/);
});

test('a write that exits non-zero with no standard error names the program and its exit code', async (t) => {
  const { b } = tracked(t, [{ args: ['status'], prefix: true, code: 4 }]);
  const out = b.json(await b.lets('claim', 'PROJ-12'));
  assert.equal(out.result, 'failed');
  assert.equal(out.write, 'status');
  assert.match(out.message, /tracker exited 4/);
});

test('a claim on a taken item is taken, and no write runs', async (t) => {
  const { b, tracker } = tracked(t, [], { assignees: ['ana'] });
  const result = await b.lets('claim', 'PROJ-12');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(b.json(result), { result: 'taken', assignees: ['ana'] });
  assert.deepEqual(writes(tracker.calls()), []);
});

const completing = (answer: Omit<StandInRow, 'args'>): StandInRow => ({ args: ['complete', 'PROJ-7'], ...answer });

test('complete reports completed and already-done as completed', async (t) => {
  for (const result of ['completed', 'already-done']) {
    const { b, tracker } = fileBacklog(t, [completing(json({ result }))]);
    const done = await b.lets('complete', 'PROJ-7');
    assert.equal(done.code, 0, done.output);
    assert.deepEqual(b.json(done), { result: 'completed' });
    assert.deepEqual(tracker.calls(), [['complete', 'PROJ-7']]);
  }
});

test('complete that reports not-found is the error not-found', async (t) => {
  const { b } = fileBacklog(t, [{ args: ['complete', 'PROJ-99'], ...json({ result: 'not-found' }) }]);
  const result = await b.lets('complete', 'PROJ-99');
  assert.equal(result.code, 1, result.output);
  assert.equal(b.json(result).error, 'not-found');
});

test('complete that cannot read the item is backend-failed, with its message', async (t) => {
  const { b } = fileBacklog(t, [completing(json({ result: 'backend-failed', message: 'token expired' }))]);
  const result = await b.lets('complete', 'PROJ-7');
  assert.equal(result.code, 1, result.output);
  const out = b.json(result);
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /token expired/);
});

test('complete that exits non-zero is a failed write, with its standard error', async (t) => {
  const { b } = fileBacklog(t, [completing(fail('close failed\n'))]);
  const result = await b.lets('complete', 'PROJ-7');
  assert.equal(result.code, 0, result.output);
  const out = b.json(result);
  assert.equal(out.result, 'failed');
  assert.match(out.message, /close failed/);
});

test('complete that prints a result lets does not know, or no JSON, is a failed write naming the file and complete', async (t) => {
  for (const [answer, field] of [[json({ result: 'closed' }), 'result'], [json({}), 'result'], [{ stdout: 'closed\n' }, '']] as const) {
    const { b, path } = fileBacklog(t, [completing(answer)]);
    const result = await b.lets('complete', 'PROJ-7');
    assert.equal(result.code, 0, result.output);
    const out = b.json(result);
    assert.equal(out.result, 'failed');
    for (const named of [path, 'complete', field]) assert.ok(out.message.includes(named), out.message);
  }
});
