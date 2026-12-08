// lets backlog supersede, run as a program against a stand-in gh and issue.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import type { StandInRow } from '../support/lets.ts';
import type { IssueState } from './issue.ts';
import { backlog, fail, issue, issueState, json, LOOKUP_ONE } from './github.ts';

const REASON = 'merged into the plugin story';

// lets backlog supersede <args>, on the stand-in issue 302, with rows
// before it, after checking its exit code.
async function supersede(t: TestContext, args: string[], { rows = [] as StandInRow[], state = {} as Partial<IssueState>, code = 0 } = {}) {
  const b = backlog(t, [...LOOKUP_ONE, ...rows, issue({ number: 302 })], { state: issueState(state) });
  const result = await b.lets('supersede', ...args);
  assert.equal(result.code, code, result.output);
  return { result, calls: b.calls(), state: b.state() as IssueState };
}

const closes = (calls: string[][]) => calls.filter((args) => args[0] === 'issue' && args[1] === 'close');
const comments = (state: IssueState) => state.pages.flat().map((c) => c.body);

test('an open story is closed as not planned, with the reason as its newest comment', async (t) => {
  const { result, calls, state } = await supersede(t, ['302', '--by', '391', '--reason', REASON]);
  assert.deepEqual(JSON.parse(result.stdout), { result: 'closed' });
  assert.equal(state.state, 'CLOSED');
  assert.deepEqual(comments(state), [`Superseded by #391: ${REASON}`]);
  assert.deepEqual(closes(calls), [['issue', 'close', '302', '--reason', 'not planned', '--comment', `Superseded by #391: ${REASON}`]]);
  assert.equal(calls.filter((args) => args[0] === 'project').length, 0);
});

test('--by takes a key with its #, and the reason names its label', async (t) => {
  const { state } = await supersede(t, ['302', '--by', '#391', '--reason', 'merged']);
  assert.deepEqual(comments(state), ['Superseded by #391: merged']);
});

test('a story closed already gets no close and no comment, and returns closed', async (t) => {
  const { result, calls, state } = await supersede(t, ['302', '--by', '391', '--reason', REASON], { state: { state: 'CLOSED' } });
  assert.deepEqual(JSON.parse(result.stdout), { result: 'closed' });
  assert.deepEqual(closes(calls), []);
  assert.deepEqual(comments(state), []);
});

test('a state read of {} is backend-failed, and runs no gh issue close', async (t) => {
  const rows = [{ args: ['issue', 'view', '302', '--json', 'state'], ...json({}) }];
  const { result, calls } = await supersede(t, ['302', '--by', '391', '--reason', 'merged'], { rows, code: 1 });
  assert.equal(JSON.parse(result.stdout).error, 'backend-failed');
  assert.deepEqual(closes(calls), []);
});

for (const [name, reason] of [['a line break', 'merged\ninto #391'], ['a carriage return', 'merged\rinto #391'], ['nothing', '']]) {
  test(`a reason with ${name} is a usage error, and runs no gh command`, async (t) => {
    const { result, calls } = await supersede(t, ['302', '--by', '391', '--reason', reason], { code: 2 });
    assert.equal(result.stdout, '');
    assert.deepEqual(calls, []);
  });
}

for (const missing of ['--by', '--reason']) {
  test(`supersede without ${missing} is a usage error, and runs no gh command`, async (t) => {
    const all: Record<string, string> = { '--by': '391', '--reason': 'merged' };
    delete all[missing];
    const { result, calls } = await supersede(t, ['302', ...Object.entries(all).flat()], { code: 2 });
    assert.equal(result.stdout, '');
    assert.deepEqual(calls, []);
  });
}

test('a --by that is not a key is not-found, and runs no gh command', async (t) => {
  const { result, calls } = await supersede(t, ['302', '--by', 'PROJ-1', '--reason', 'merged'], { code: 1 });
  assert.equal(JSON.parse(result.stdout).error, 'not-found');
  assert.deepEqual(calls, []);
});

test('an issue that does not exist is not-found, and nothing is closed', async (t) => {
  const rows = [{ args: ['issue', 'view', '999'], prefix: true, ...fail('GraphQL: Could not resolve to an issue or pull request with the number of 999. (repository.issue)') }];
  const { result, calls } = await supersede(t, ['999', '--by', '391', '--reason', 'merged'], { rows, code: 1 });
  assert.equal(JSON.parse(result.stdout).error, 'not-found');
  assert.deepEqual(closes(calls), []);
});

test('a refused close is write: close with gh\'s error, and the exit code is 0', async (t) => {
  const rows = [{ args: ['issue', 'close', '302'], prefix: true, ...fail('GraphQL: Resource not accessible by integration (closeIssue)') }];
  const { result, state } = await supersede(t, ['302', '--by', '391', '--reason', 'merged'], { rows });
  const out = JSON.parse(result.stdout);
  assert.equal(out.result, 'failed');
  assert.equal(out.write, 'close');
  assert.match(out.message, /Resource not accessible by integration/);
  assert.equal(state.state, 'OPEN');
});
