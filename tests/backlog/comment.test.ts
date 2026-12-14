// lets backlog comment, run as a program against a stand-in gh and issue.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import type { StandInRow } from '../support/lets.ts';
import type { IssueState } from './issue.ts';
import { backlog, fail, issue, issueState, LOOKUP_ONE } from './github.ts';

const REPLY = 'lets-shape read this thread.\n\nDismissed: andrewduckett, 2026-11-04: the parser stays where it is.\n';

// lets backlog comment <key> --body-file <file>, on the stand-in issue
// `number`, with rows before it and files in the repository, after
// checking its exit code.
async function postComment(t: TestContext, { key = '149', number = 149, file = '.workspace/reply.md', rows = [] as StandInRow[], files = { '.workspace/reply.md': REPLY } as Record<string, string>, code = 0 } = {}) {
  const b = backlog(t, [...LOOKUP_ONE, ...rows, issue({ number })], { state: issueState(), files });
  const result = await b.lets('comment', key, '--body-file', file);
  assert.equal(result.code, code, result.output);
  const calls = b.calls();
  return { result, b, calls, posts: calls.filter((call) => call[0] === 'issue' && call[1] === 'comment'), state: b.state() as IssueState };
}

test('comment posts the file\'s text as one comment, and returns posted', async (t) => {
  const { result, b, posts, state } = await postComment(t);
  assert.deepEqual(b.json(result), { result: 'posted' });
  assert.deepEqual(posts, [['issue', 'comment', '149', '--body-file', '-']]);
  // The newest comment holds exactly the file's text.
  assert.equal(state.pages.flat().at(-1)!.body, REPLY);
});

test('comment with a body file that does not exist is a usage error, and runs no gh command', async (t) => {
  const { result, calls } = await postComment(t, { file: 'missing.md', code: 2 });
  assert.equal(result.stdout, '');
  assert.deepEqual(calls, []);
});

test('comment without --body-file is a usage error, and runs no gh command', async (t) => {
  const b = backlog(t, [...LOOKUP_ONE, issue()], { state: issueState() });
  const result = await b.lets('comment', '149');
  assert.equal(result.code, 2, result.output);
  assert.equal(result.stdout, '');
  assert.deepEqual(b.calls(), []);
});

test('a refused post returns failed with comment and gh\'s error, exits 0, and is not retried', async (t) => {
  const { result, b, posts } = await postComment(t, { rows: [{ args: ['issue', 'comment', '149'], prefix: true, ...fail('HTTP 403: Resource not accessible by integration') }] });
  assert.deepEqual(b.json(result), { result: 'failed', write: 'comment', message: 'HTTP 403: Resource not accessible by integration' });
  assert.equal(posts.length, 1);
});

test('comment on an issue that does not exist is not-found, and runs no gh issue comment', async (t) => {
  const { result, b, posts } = await postComment(t, {
    key: '999',
    rows: [{ args: ['api', 'graphql', '-F', 'number=999'], prefix: true, ...fail('GraphQL: Could not resolve to an issue or pull request with the number of 999. (repository.issue)') }],
    code: 1,
  });
  assert.equal(b.json(result).error, 'not-found');
  assert.deepEqual(posts, []);
});
