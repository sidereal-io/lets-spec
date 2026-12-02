// lets backlog create, run as a program against a stand-in gh.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { backlog, LOOKUP_ONE } from './github.ts';

const TITLE = 'quiet-sync — lets sync prints nothing on success';

// lets backlog create <args> in a repository that holds packet.md, with
// the Project lookup answered and nothing else.
async function usage(t: TestContext, args: string[]) {
  const b = backlog(t, LOOKUP_ONE, { files: { 'packet.md': '## Story\n' } });
  const result = await b.lets('create', ...args);
  return { result, calls: b.calls() };
}

// A usage error: exit 2, nothing on stdout, and no gh call.
function isUsageError({ result, calls }: Awaited<ReturnType<typeof usage>>) {
  assert.equal(result.code, 2, result.output);
  assert.equal(result.stdout, '');
  assert.deepEqual(calls, []);
}

test('create with an unknown Size is a usage error, and runs no gh command', async (t) => {
  isUsageError(await usage(t, ['--title', 'x — y', '--body-file', 'packet.md', '--kind', 'Story', '--size', 'Huge']));
});

for (const [option, value] of [['--kind', 'Task'], ['--priority', 'High'], ['--status', 'Done']]) {
  test(`create with ${option} ${value} is a usage error, and runs no gh command`, async (t) => {
    const args = ['--title', 'x — y', '--body-file', 'packet.md', '--kind', 'Story', option, value];
    isUsageError(await usage(t, args));
  });
}

test('create with a body file that does not exist is a usage error, and creates no issue', async (t) => {
  const run = await usage(t, ['--title', 'x — y', '--body-file', 'missing.md', '--kind', 'Chore']);
  isUsageError(run);
  assert.match(run.result.stderr, /missing\.md/);
});

for (const missing of ['--title', '--body-file', '--kind']) {
  test(`create without ${missing} is a usage error, and runs no gh command`, async (t) => {
    const all: Record<string, string> = { '--title': TITLE, '--body-file': 'packet.md', '--kind': 'Story' };
    delete all[missing];
    isUsageError(await usage(t, Object.entries(all).flat()));
  });
}

test('create with a parent GitHub does not use as a key is not-found, and runs no gh command', async (t) => {
  const { result, calls } = await usage(t, ['--title', TITLE, '--body-file', 'packet.md', '--kind', 'Story', '--parent', 'PROJ-1']);
  assert.equal(result.code, 1, result.output);
  assert.equal(JSON.parse(result.stdout).error, 'not-found');
  assert.deepEqual(calls, []);
});
