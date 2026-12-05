// lets backlog thread, run as a program against a stand-in gh: the issue's
// creation time, its body's last edit time and every comment, oldest first.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { type Answer, backlog, fail, json, LOOKUP_ONE, thread, threadComment, threadPages } from './github.ts';

// lets backlog thread <key>, with the thread query answered by answer,
// after checking its exit code.
async function readThread(t: TestContext, answer: Answer, { key = '149', code = 0 } = {}) {
  const b = backlog(t, [...LOOKUP_ONE, thread(answer)]);
  const result = await b.lets('thread', key);
  assert.equal(result.code, code, result.output);
  return { out: b.json(result), calls: b.calls() };
}

const MEMBER = threadComment({ url: 'https://github.com/acme/app/issues/149#issuecomment-1', body: 'Split the parser out.' });
const APP = threadComment({
  url: 'https://github.com/acme/app/issues/149#issuecomment-2',
  author: { __typename: 'Bot', login: 'lets-ci' },
  authorAssociation: 'NONE',
  createdAt: '2026-11-04T10:00:00Z',
  body: 'CI passed.',
});
const GHOST = threadComment({
  url: 'https://github.com/acme/app/issues/149#issuecomment-3',
  author: null,
  authorAssociation: 'NONE',
  createdAt: '2026-11-04T11:00:00Z',
  body: 'Old note.',
});

test('thread returns a maintainer, a bot and a deleted account in order, as GitHub holds them', async (t) => {
  const { out, calls } = await readThread(t, threadPages([[MEMBER, APP, GHOST]]));
  assert.deepEqual(out, {
    createdAt: '2026-11-03T10:00:00Z',
    lastEditedAt: null,
    comments: [
      { url: 'https://github.com/acme/app/issues/149#issuecomment-1', author: 'andrewduckett', bot: false, association: 'MEMBER', createdAt: '2026-11-04T09:00:00Z', lastEditedAt: null, body: 'Split the parser out.' },
      { url: 'https://github.com/acme/app/issues/149#issuecomment-2', author: 'lets-ci', bot: true, association: 'NONE', createdAt: '2026-11-04T10:00:00Z', lastEditedAt: null, body: 'CI passed.' },
      { url: 'https://github.com/acme/app/issues/149#issuecomment-3', author: null, bot: false, association: 'NONE', createdAt: '2026-11-04T11:00:00Z', lastEditedAt: null, body: 'Old note.' },
    ],
  });
  // GitHub serves the command, so the whole thread above is the answer, no
  // error: unsupported. The read writes nothing: the lookup and the thread
  // query are the only gh calls.
  assert.equal(calls.length, 2);
  const [, read] = calls;
  assert.deepEqual(read.slice(0, 10), ['api', 'graphql', '--paginate', '--slurp', '-F', 'owner=acme', '-F', 'name=app', '-F', 'number=149']);
});

test('thread gives an edited comment its last edit time, and a body never edited a null lastEditedAt', async (t) => {
  const edited = threadComment({ lastEditedAt: '2026-11-05T08:00:00Z' });
  const { out } = await readThread(t, threadPages([[edited]], { issue: { createdAt: '2026-11-03T10:00:00Z', lastEditedAt: null } }));
  assert.equal(out.createdAt, '2026-11-03T10:00:00Z');
  assert.equal(out.lastEditedAt, null);
  assert.equal(out.comments[0].lastEditedAt, '2026-11-05T08:00:00Z');
});

test('thread gives the body\'s last edit time when the body was edited', async (t) => {
  const { out } = await readThread(t, threadPages([[]], { issue: { lastEditedAt: '2026-11-04T12:00:00Z' } }));
  assert.equal(out.lastEditedAt, '2026-11-04T12:00:00Z');
});

test('thread on an issue with no comments returns an empty list', async (t) => {
  const { out } = await readThread(t, threadPages([[]]));
  assert.deepEqual(out.comments, []);
});

test('thread on an issue that does not exist is not-found', async (t) => {
  const { out } = await readThread(t, fail('GraphQL: Could not resolve to an Issue with the number of 999. (repository.issue)'), { key: '999', code: 1 });
  assert.equal(out.error, 'not-found');
});

test('thread reads a thread of two pages, 100 and 50, as 150 comments, oldest first', async (t) => {
  const comment = (n: number) => threadComment({ url: `https://github.com/acme/app/issues/149#issuecomment-${n}`, body: `comment ${n}` });
  const first = Array.from({ length: 100 }, (_, i) => comment(i + 1));
  const second = Array.from({ length: 50 }, (_, i) => comment(i + 101));
  const { out } = await readThread(t, threadPages([first, second]));
  assert.equal(out.comments.length, 150);
  assert.deepEqual(out.comments.map((c: { body: string }) => c.body), Array.from({ length: 150 }, (_, i) => `comment ${i + 1}`));
});

test('a page that cannot be read is backend-failed, with gh\'s error, and no comments', async (t) => {
  const { out } = await readThread(t, fail('gh: HTTP 502: Bad Gateway (https://api.github.com/graphql)'), { code: 1 });
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /HTTP 502/);
  assert.equal(out.comments, undefined);
});

const incomplete: [string, Answer][] = [
  ['a last page that still says hasNextPage', threadPages([[threadComment()]], { hasNext: () => true })],
  ['a last page with no hasNextPage', threadPages([[threadComment()], [threadComment()]], { hasNext: (i) => (i === 0 ? true : undefined) })],
  ['an empty list of pages', json([])],
];

for (const [name, answer] of incomplete) {
  test(`${name} is backend-failed, and no comments`, async (t) => {
    const { out } = await readThread(t, answer, { code: 1 });
    assert.equal(out.error, 'backend-failed');
    assert.equal(out.comments, undefined);
  });
}

test('thread with a key GitHub does not use is not-found, and runs no gh command', async (t) => {
  const b = backlog(t, [...LOOKUP_ONE, thread(threadPages([[]]))]);
  const result = await b.lets('thread', 'PROJ-12');
  assert.equal(result.code, 1, result.output);
  assert.equal(b.json(result).error, 'not-found');
  assert.deepEqual(b.calls(), []);
});
