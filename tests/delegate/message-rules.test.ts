// Rules of the messages that the build of this change added to the plan: the
// Deviations Ledger of team-messages says why for each.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse } from 'yaml';
import { recordMessage } from '../../lets/src/delegate/messages.ts';
import { Refused } from '../../lets/src/resolvers/kit/errors.ts';
import { ended, messageOf, readRun, settled, started, writeMessage, writeRun } from '../go/assignment-record.ts';
import { headings, inProcess, reportOf, section } from './in-process.ts';

const GOAL = '486';
const ID = '3f2a9c1d';
const NEXT = '77b0c1e2';

test('no message gets an id that YAML reads as a number, and no two get the same one', () => {
  let record = '';
  const io = {
    readFile: () => record, writeFile: () => {}, mkdirp: () => {}, rename: () => {}, now: () => 0,
    appendFile: (_path: string, text: string) => { record += text; },
  };
  const ids = Array.from({ length: 400 }, () => recordMessage({ record: '/r/assignments-1.jsonl' }, { from: 'coordinator', session: null, to: 'build', text: 'a' }, '/r', io));
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    assert.match(id, /^[0-9a-f]{8}$/);
    assert.equal(parse(`answers: ${id}`).answers, id);
  }
});

test('when a session that waited cannot go on, the new one also gets its earlier message, as one assignment', async (t) => {
  const PLAN = 'team-messages-plan';
  const w = inProcess(t, [new Refused('the thread t-1 is deleted')]);
  const root = w.repo.cwd;
  writeRun(root, GOAL, [
    writeMessage(root, ID, { to: 'plan' }), writeMessage(root, NEXT, { to: 'plan' }),
    started(PLAN, 101, { checkout: root, messages: [ID] }), settled(ID, 'passed-on', { session: PLAN, pid: 101 }),
    ended(PLAN, 101, { resolver: 't3', model: 'claude-opus-5-5', handle: { kind: 'thread', id: 't-1' }, outcome: 'needs-input' }),
  ]);
  reportOf(await w.run({ for: 'plan', name: PLAN, messages: [NEXT], reason: 'It is a reply.' }));
  const [asked, fresh] = w.asked.map(({ text }) => section(text, '## Messages'));
  assert.ok(!asked.includes(`TEXT ${ID}`) && asked.includes(`TEXT ${NEXT}`), asked);
  assert.ok(fresh.includes(`TEXT ${ID}`) && fresh.includes(`TEXT ${NEXT}`), fresh);
  const line = await readRun(w.repo.run, GOAL);
  assert.deepEqual(line.assignments.map(({ messages, continued }) => [messages, continued]), [[[ID], null], [[ID, NEXT], false]]);
  for (const id of [ID, NEXT]) assert.equal(messageOf(line, id).open, false);
});

test('a session goes on after a call in which every resolver declined', async (t) => {
  const TESTER = 'team-messages-test';
  const handle = { kind: 'thread', id: 't-1' };
  const w = inProcess(t);
  const root = w.repo.cwd;
  writeRun(root, GOAL, [
    started(TESTER, 101, { role: 'test', checkout: root }), ended(TESTER, 101, { resolver: 't3', model: 'claude-opus-5-5', handle }),
    writeMessage(root, ID, { to: 'test' }),
    started(TESTER, 102, { role: 'test', checkout: root, messages: [ID] }), settled(ID, 'passed-on', { session: TESTER, pid: 102 }),
    ended(TESTER, 102, { outcome: null, exit: 2 }),
  ]);
  reportOf(await w.run({ for: 'test', name: TESTER, messages: [ID], reason: 'It is about its test.' }));
  assert.deepEqual(w.asked.map((one) => one.method === 'resume' && one.handle), [handle]);
});

test('a resolver that cannot tell if it runs here gives exit 4, and records nothing', async (t) => {
  const TESTER = 'team-messages-test';
  const unused = async () => { throw new Error('t3 was asked'); };
  const w = inProcess(t, [], {
    t3: () => ({ name: 't3', detect() { throw new Error('ps gave no answer'); }, options: async () => [], run: unused, step: unused, resume: unused, finish: unused }),
  });
  const root = w.repo.cwd;
  writeRun(root, GOAL, [
    started(TESTER, 101, { role: 'test', checkout: root }), ended(TESTER, 101, { resolver: 't3', model: 'claude-opus-5-5', handle: { kind: 'thread', id: 't-1' } }),
    writeMessage(root, ID, { to: 'test' }),
  ]);
  const result = await w.run({ for: 'test', name: TESTER, messages: [ID], reason: 'It is about its test.' });
  assert.deepEqual(result, { code: 4, stdout: '', stderr: 'lets delegate: ps gave no answer\n' });
  const line = await readRun(w.repo.run, GOAL);
  assert.equal(line.assignments.length, 1);
  assert.equal(messageOf(line, ID).open, true);
});

test('the next review of a reviewer whose subagent had a message gets no message', async (t) => {
  const REVIEWER = 'team-messages-plan-review';
  const w = inProcess(t, ['(none)\n']);
  const root = w.repo.cwd;
  writeRun(root, GOAL, [
    writeMessage(root, ID, { to: 'review-plan' }), started(REVIEWER, 101, { role: 'review-plan', checkout: root, messages: [ID] }),
    settled(ID, 'passed-on', { session: REVIEWER, pid: 101 }), ended(REVIEWER, 101, { outcome: null, exit: 3 }),
  ]);
  reportOf(await w.run({ for: 'review-plan', name: REVIEWER, sourceFamily: 'claude' }));
  assert.ok(!headings(w.asked[0].text).includes('## Messages'), w.asked[0].text);
});
