// lets backlog edit, run as a program against a stand-in gh.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { backlog, LOOKUP_ONE } from './github.ts';

// lets backlog edit <args> in a repository that holds folded.md, with the
// Project lookup answered and nothing else.
async function usage(t: TestContext, args: string[]) {
  const b = backlog(t, LOOKUP_ONE, { files: { 'folded.md': '## Story\n' } });
  const result = await b.lets('edit', ...args);
  return { result, calls: b.calls() };
}

test('edit with no option is a usage error, and runs no gh command', async (t) => {
  const { result, calls } = await usage(t, ['390']);
  assert.equal(result.code, 2, result.output);
  assert.equal(result.stdout, '');
  assert.deepEqual(calls, []);
});

test('edit with an unknown Priority is a usage error, and runs no gh command', async (t) => {
  const { result, calls } = await usage(t, ['390', '--priority', 'High']);
  assert.equal(result.code, 2, result.output);
  assert.equal(result.stdout, '');
  assert.deepEqual(calls, []);
});

test('edit with a body file that does not exist is a usage error, and runs no gh command', async (t) => {
  const { result, calls } = await usage(t, ['390', '--body-file', 'missing.md']);
  assert.equal(result.code, 2, result.output);
  assert.deepEqual(calls, []);
});

test('edit with a blocker GitHub does not use as a key is not-found, and runs no gh command', async (t) => {
  const { result, calls } = await usage(t, ['390', '--blocked-by', '137,PROJ-2']);
  assert.equal(result.code, 1, result.output);
  assert.equal(JSON.parse(result.stdout).error, 'not-found');
  assert.deepEqual(calls, []);
});
