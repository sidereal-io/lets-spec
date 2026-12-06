// What tests/backlog/comment.test.ts cannot check through lets: a post past
// gh's 60-second limit.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from '../../../lets/src/backlog/commands.ts';
import { backlogDeps, json, LOOKUP_ONE, TIMED_OUT } from './fixtures/fake-gh.ts';

const ISSUE_149 = { number: 149, title: 'issue 149', body: '', url: 'https://github.com/acme/app/issues/149', state: 'OPEN', assignees: [], parent: null, blockedBy: [], subIssues: [] };

test('a post that times out says the write may have happened, and runs the post once', async () => {
  const t = backlogDeps([
    ...LOOKUP_ONE,
    ['issue view 149 --json', json(ISSUE_149)],
    ['project item-list', json({ items: [] })],
    ['issue comment 149', TIMED_OUT],
  ], { files: { '/repo/reply.md': 'lets-shape read this thread.\n' } });
  assert.equal(await run(['comment', '149', '--body-file', 'reply.md'], t.deps), 0);
  assert.deepEqual(t.json(), { result: 'failed', write: 'comment', message: 'timed out; the write may have happened' });
  assert.equal(t.calls().filter((args) => args[0] === 'issue' && args[1] === 'comment').length, 1);
});
