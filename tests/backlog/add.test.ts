// lets backlog add, run as a program against a stand-in gh.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import type { StandInRow } from '../support/lets.ts';
import { backlog, LOOKUP_ONE, repository } from './github.ts';
import { type RepoIssue, repoIssue, type RepoState, repoState } from './repository.ts';

const URL_391 = 'https://github.com/acme/app/issues/391';

// lets backlog add <key> against a repository that holds the issues of
// state, with rows before the stand-in repository, after checking its exit code.
async function add(t: TestContext, key: string, state: RepoState, { rows = [] as StandInRow[], code = 0 } = {}) {
  const b = backlog(t, [...LOOKUP_ONE, ...rows, repository()], { state });
  const result = await b.lets('add', key);
  assert.equal(result.code, code, result.output);
  const repo = b.state() as RepoState;
  return { out: b.json(result), calls: b.calls(), issue: (n: number) => repo.issues.find((i) => i.number === n) as RepoIssue };
}

const projectCalls = (calls: string[][]) => calls.filter((call) => call[0] === 'project' && call[1] !== 'item-list');

test('add puts an issue not on the Project on it, with no field set', async (t) => {
  const { out, calls, issue } = await add(t, '391', repoState([repoIssue(391, 'crash — lets sync crashes')]));
  assert.deepEqual(out, { result: 'added' });
  assert.deepEqual(projectCalls(calls), [['project', 'item-add', '7', '--owner', 'acme', '--url', URL_391]]);
  assert.deepEqual(issue(391).project, {});
});

test('add on an issue already on the Project returns added, and leaves its Status', async (t) => {
  const state = repoState([repoIssue(390, 'quiet-sync — outcome', { project: { kind: 'Story', status: 'In Progress' } })]);
  const { out, calls, issue } = await add(t, '390', state);
  assert.deepEqual(out, { result: 'added' });
  assert.ok(!calls.some((call) => call[1] === 'item-edit' || (call[0] === 'issue' && call[1] === 'edit')));
  assert.deepEqual(issue(390).project, { kind: 'Story', status: 'In Progress' });
});

test('a failed add returns failed with add and gh\'s error, and exit code 0', async (t) => {
  const { out } = await add(t, '391', repoState([repoIssue(391, 'x')]), { rows: [{ args: ['project', 'item-add'], prefix: true, stderr: 'HTTP 502', code: 1 }] });
  assert.deepEqual(out, { result: 'failed', write: 'add', message: 'HTTP 502' });
});

test('add of an issue that does not exist is not-found, and writes nothing', async (t) => {
  const { out, calls } = await add(t, '999', repoState(), { code: 1 });
  assert.equal(out.error, 'not-found');
  assert.deepEqual(projectCalls(calls), []);
});
