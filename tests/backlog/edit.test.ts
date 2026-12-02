// lets backlog edit, run as a program against a stand-in gh.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import type { StandInRow } from '../support/lets.ts';
import { backlog, LOOKUP_ONE, repository } from './github.ts';
import { here, type RepoIssue, repoIssue, type RepoState, repoState } from './repository.ts';

const FOLDED = '## Story\n\n- **Relevant code**: `lets/src/sync/`\n';
const URL_390 = 'https://github.com/acme/app/issues/390';
const WRITE = /^(issue (create|edit)|project item-(add|edit))$/;
const writes = (calls: string[][]) => calls.filter((call) => WRITE.test(call.slice(0, 2).join(' ')));
const field = (url: string, name: string, value: string) => ['project', 'item-edit', '7', '--owner', 'acme', '--url', url, '--field', name, '--value', value];
const STORY_390 = () => repoIssue(390, 'quiet-sync — lets sync prints nothing on success', {
  body: 'old body', project: { kind: 'Story', priority: 'Must', size: 'S', status: 'In Progress' },
});

// lets backlog edit <args>, in a repository that holds folded.md and the
// issues of state, with rows before the stand-in repository, after
// checking its exit code.
async function edit(t: TestContext, args: string[], { state = repoState([STORY_390()]), rows = [] as StandInRow[], code = 0 } = {}) {
  const b = backlog(t, [...LOOKUP_ONE, ...rows, repository()], { state, files: { 'folded.md': FOLDED } });
  const result = await b.lets('edit', ...args);
  assert.equal(result.code, code, result.output);
  const repo = b.state() as RepoState;
  return { out: b.json(result), calls: b.calls(), inputs: b.inputs(), issue: (n: number) => repo.issues.find((i) => i.number === n) as RepoIssue };
}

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

test('edit with a body file alone writes the body, and leaves the title and every field', async (t) => {
  const { out, calls, inputs, issue } = await edit(t, ['390', '--body-file', 'folded.md']);
  assert.deepEqual(out, { result: 'edited', key: '390', label: '#390', url: URL_390 });
  assert.deepEqual(writes(calls), [['issue', 'edit', '390', '--body-file', '-']]);
  assert.equal(inputs[calls.findIndex((call) => call[1] === 'edit')], FOLDED);
  assert.equal(issue(390).body, FOLDED);
  assert.equal(issue(390).title, STORY_390().title);
  assert.deepEqual(issue(390).project, STORY_390().project);
});

test('edit with a title and a body writes both in one gh issue edit', async (t) => {
  const { calls, issue } = await edit(t, ['390', '--title', 'quiet-sync — lets sync is quiet', '--body-file', 'folded.md']);
  assert.deepEqual(writes(calls), [['issue', 'edit', '390', '--title', 'quiet-sync — lets sync is quiet', '--body-file', '-']]);
  assert.equal(issue(390).title, 'quiet-sync — lets sync is quiet');
});

test('edit with a Priority alone writes that field, and no other field, title or body', async (t) => {
  const { out, calls, issue } = await edit(t, ['390', '--priority', 'Should']);
  assert.equal(out.result, 'edited');
  assert.deepEqual(writes(calls), [['project', 'item-add', '7', '--owner', 'acme', '--url', URL_390], field(URL_390, 'Priority', 'Should')]);
  assert.deepEqual(issue(390).project, { ...STORY_390().project, priority: 'Should' });
  assert.equal(issue(390).body, 'old body');
});

test('edit puts an issue not yet on the backlog on it, then sets its fields', async (t) => {
  const url = 'https://github.com/acme/app/issues/391';
  const { out, calls, issue } = await edit(t, ['391', '--kind', 'Bug', '--priority', 'Must', '--size', 'S', '--status', 'Todo'], { state: repoState([repoIssue(391, 'crash — lets sync crashes')]) });
  assert.equal(out.result, 'edited');
  assert.deepEqual(writes(calls), [
    ['project', 'item-add', '7', '--owner', 'acme', '--url', url],
    field(url, 'Kind', 'Bug'), field(url, 'Priority', 'Must'), field(url, 'Size', 'S'), field(url, 'Status', 'Todo'),
  ]);
  assert.deepEqual(issue(391).project, { kind: 'Bug', priority: 'Must', size: 'S', status: 'Todo' });
});

test('edit adds only the blockers not already in place', async (t) => {
  const state = repoState([repoIssue(137, 'a'), repoIssue(138, 'b'), { ...STORY_390(), blockedBy: [here(137, 'a')] }]);
  const { calls, issue } = await edit(t, ['390', '--blocked-by', '137,138'], { state });
  assert.deepEqual(writes(calls), [['issue', 'edit', '390', '--add-blocked-by', '138']]);
  assert.deepEqual(issue(390).blockedBy.map((b) => b.number), [137, 138]);
});

test('edit adds a blocker of this repository that shares its number with a blocker in another', async (t) => {
  const other = { number: 137, url: 'https://github.com/acme/lib/issues/137', title: 'lib', state: 'OPEN' as const };
  const state = repoState([repoIssue(137, 'app'), { ...STORY_390(), blockedBy: [other] }]);
  const { calls, issue } = await edit(t, ['390', '--blocked-by', '137'], { state });
  assert.deepEqual(writes(calls), [['issue', 'edit', '390', '--add-blocked-by', '137']]);
  assert.deepEqual(issue(390).blockedBy.map((b) => b.url), [other.url, URL_390.replace('390', '137')]);
});

test('edit writes no parent already in place, and adds no field write for it', async (t) => {
  const state = repoState([repoIssue(52, 'parent'), { ...STORY_390(), parent: 52 }]);
  const { out, calls } = await edit(t, ['390', '--parent', '52'], { state });
  assert.equal(out.result, 'edited');
  assert.deepEqual(writes(calls), []);
});

test('edit of an issue that does not exist is not-found, and writes nothing', async (t) => {
  const { out, calls } = await edit(t, ['999', '--priority', 'Must'], { code: 1 });
  assert.equal(out.error, 'not-found');
  assert.deepEqual(writes(calls), []);
});

test('a failed body write returns failed with edit and the issue, and writes no field after it', async (t) => {
  const { out, calls } = await edit(t, ['390', '--body-file', 'folded.md', '--priority', 'Should'], { rows: [{ args: ['issue', 'edit', '390', '--body-file'], prefix: true, stderr: 'HTTP 502', code: 1 }] });
  assert.deepEqual(out, { result: 'failed', write: 'edit', message: 'HTTP 502', key: '390', label: '#390', url: URL_390 });
  assert.deepEqual(writes(calls).length, 1);
});
