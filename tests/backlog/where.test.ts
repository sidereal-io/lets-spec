// lets backlog where, run as a program against a stand-in gh.
import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import type { StandInRow } from '../support/lets.ts';
import { backlog, lookup, PROJECT } from './github.ts';

async function where(t: TestContext, rows: StandInRow[], code: number) {
  const b = backlog(t, rows);
  const result = await b.lets('where');
  assert.equal(result.code, code, result.output);
  return { out: b.json(result), calls: b.calls() };
}

test('where names the one Project and the repository\'s issues page, with no call after the lookup', async (t) => {
  const { out, calls } = await where(t, [lookup([PROJECT])], 0);
  assert.deepEqual(out, { title: 'Backlog', url: 'https://github.com/users/acme/projects/7', issuesUrl: 'https://github.com/acme/app/issues' });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].slice(0, 2), ['api', 'graphql']);
});

test('where builds the issues page on the Project\'s host', async (t) => {
  const { out } = await where(t, [lookup([{ ...PROJECT, url: 'https://ghe.acme.test/orgs/acme/projects/7' }])], 0);
  assert.equal(out.issuesUrl, 'https://ghe.acme.test/acme/app/issues');
});

test('where with no Project is no-backlog, and names lets-setup-backlog', async (t) => {
  const { out } = await where(t, [lookup([])], 1);
  assert.equal(out.error, 'no-backlog');
  assert.match(out.message, /lets-setup-backlog/);
});

test('where with two Projects is several-backlogs, with each Project', async (t) => {
  const { out } = await where(t, [lookup([PROJECT, { ...PROJECT, number: 8, title: 'Roadmap', url: 'https://github.com/users/acme/projects/8' }])], 1);
  assert.equal(out.error, 'several-backlogs');
  assert.deepEqual(out.projects.map((p: { title: string }) => p.title), ['Backlog', 'Roadmap']);
});
