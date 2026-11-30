// A backlog provider file's reads, run as a program: lets runs each
// command with no shell, reads its JSON by the paths the file names, and
// turns a failed command or unreadable output into backend-failed. The
// stand-in tracker logs each call's arguments and prints JSON.
import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { standIn, type StandInRow } from '../support/lets.ts';
import { backlog, fail, json } from './github.ts';
import { candidate, fileBacklog, fileText, item, PROGRAM, selectFile } from './provider-file.ts';

const list = (items: unknown[]): StandInRow => ({ args: ['list'], prefix: true, ...json({ items }) });
const claimsOf = (claims: unknown[]): StandInRow => ({ args: ['claims'], prefix: true, ...json({ found: true, claims }) });

// The calls tracker took that write.
const writes = (calls: string[][]) => calls.filter(([verb]) => ['post-claim', 'delete-claim', 'assign', 'unassign', 'status', 'complete'].includes(verb));

// The error lets printed, after checking the exit code is 1.
function error(b: { json(result: unknown): any }, result: { code: number; output: string }) {
  assert.equal(result.code, 1, result.output);
  return b.json(result);
}

test('a complete file: ready runs list-candidates in the repository, and prints the issues', async (t) => {
  const { b, tracker } = fileBacklog(t, [list([candidate()])]);
  const result = await b.lets('ready');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(b.json(result), {
    issues: [{ key: 'PROJ-1', label: 'PROJ-1', title: 'First', url: 'https://tracker.example/PROJ-1', kind: 'Story', priority: 'Must', size: 'S' }],
  });
  assert.deepEqual(tracker.calls(), [['list', 'false', 'false']]);
  assert.deepEqual(tracker.cwds(), [b.repo]);
  assert.deepEqual(b.calls(), []);
});

test('ready --met-blockers and --started pass true for {blocked} and {started}', async (t) => {
  const { b, tracker } = fileBacklog(t, [list([])]);
  assert.equal((await b.lets('ready', '--met-blockers', 'PROJ-2', '--started', 'PROJ-3')).code, 0);
  assert.deepEqual(tracker.calls(), [['list', 'true', 'true']]);
});

test('search words stay one argument, and no shell runs', async (t) => {
  const { b, tracker } = fileBacklog(t, [{ args: ['find'], prefix: true, ...json({ issues: [] }) }]);
  writeFileSync(join(b.repo, 'keep'), 'kept\n');
  const result = await b.lets('find', 'fix', '; rm -rf .');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(tracker.calls(), [['find', 'fix ; rm -rf .']]);
  assert.ok(existsSync(join(b.repo, 'keep')));
});

test('a program that Node refuses to start is backend-failed', async (t) => {
  const text = fileText((file) => { file.primitives['read-item'].command = ['', '{key}']; });
  const b = backlog(t, [], { repoConfig: selectFile('providers/jira.yaml'), repoFiles: { 'providers/jira.yaml': text } });
  const out = error(b, await b.lets('item', 'PROJ-12'));
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /read-item: {2}could not start/);
});

test('{dir} is the folder that holds the backlog provider file', async (t) => {
  const text = fileText((file) => { file.primitives['read-item'].command = ['{dir}/jira.sh', '{key}']; });
  const b = backlog(t, [], { repoConfig: selectFile('providers/jira.yaml'), repoFiles: { 'providers/jira.yaml': text } });
  const jira = standIn(join(b.repo, '.lets', 'providers'), 'jira.sh', [{ args: ['PROJ-12'], ...json({ found: true, item: item() }) }]);
  const result = await b.lets('item', 'PROJ-12');
  assert.equal(result.code, 0, result.output);
  assert.equal(b.json(result).key, 'PROJ-12');
  assert.deepEqual(jira.calls(), [['PROJ-12']]);
});

test('a nested path reads a field', async (t) => {
  const text = fileText((file) => { file.primitives['read-item'].output.priority = 'item.fields.priority.name'; });
  const { b } = fileBacklog(t, [{ args: ['item', 'PROJ-12'], ...json({ found: true, item: item({ fields: { priority: { name: 'Must' } } }) }) }], { text });
  const result = await b.lets('item', 'PROJ-12');
  assert.equal(result.code, 0, result.output);
  assert.equal(b.json(result).priority, 'Must');
});

test('a field that may be null is null with nothing at its path', async (t) => {
  const text = fileText((file) => { file.primitives['read-item'].output.size = 'item.fields.size.name'; });
  const { b } = fileBacklog(t, [{ args: ['item', 'PROJ-12'], ...json({ found: true, item: item({ fields: {} }) }) }], { text });
  const result = await b.lets('item', 'PROJ-12');
  assert.equal(result.code, 0, result.output);
  assert.equal(b.json(result).size, null);
});

test('a parent with nothing at its path is null, and one that is there is read', async (t) => {
  const parent = { key: 'PROJ-1', label: 'PROJ-1', title: 'Epic', url: 'https://tracker.example/PROJ-1', body: 'Epic body' };
  const { b } = fileBacklog(t, [
    { args: ['item', 'PROJ-12'], ...json({ found: true, item: { ...item(), parent: undefined } }) },
    { args: ['item', 'PROJ-13'], ...json({ found: true, item: item({ key: 'PROJ-13', label: 'PROJ-13', parent }) }) },
  ]);
  assert.equal(b.json(await b.lets('item', 'PROJ-12')).parent, null);
  assert.deepEqual(b.json(await b.lets('item', 'PROJ-13')).parent, parent);
});

test('a list with nothing at its path is backend-failed, and no write runs', async (t) => {
  const text = fileText((file) => { file.primitives.assignees.output = 'fields.assignee'; });
  const { b, tracker, path } = fileBacklog(t, [claimsOf([]), { args: ['assignees'], prefix: true, ...json({ found: true, fields: {} }) }], { text });
  const out = error(b, await b.lets('claim', 'PROJ-12'));
  assert.equal(out.error, 'backend-failed');
  for (const named of [path, 'assignees', 'fields.assignee']) assert.ok(out.message.includes(named), out.message);
  assert.deepEqual(writes(tracker.calls()), []);
});

test('an empty backlog is no issues', async (t) => {
  const { b } = fileBacklog(t, [list([])]);
  const result = await b.lets('ready');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(b.json(result), { issues: [] });
});

test('a missing title is backend-failed, naming the file, list-candidates and title', async (t) => {
  const text = fileText((file) => { file.primitives['list-candidates'].output.each.title = 'summary'; });
  const { b, path } = fileBacklog(t, [list([candidate()])], { text });
  const out = error(b, await b.lets('ready'));
  assert.equal(out.error, 'backend-failed');
  for (const named of [path, 'list-candidates', 'title']) assert.ok(out.message.includes(named), out.message);
});

test('a field of the wrong type is backend-failed, naming the field', async (t) => {
  const cases: [Record<string, unknown>, string][] = [
    [{ free: 'yes' }, 'free'],
    [{ blockers: 'PROJ-2' }, 'blockers'],
    [{ blockers: [7] }, 'blockers'],
    [{ kind: 7 }, 'kind'],
    [{ created: null }, 'created'],
  ];
  for (const [partial, field] of cases) {
    const { b } = fileBacklog(t, [list([candidate(partial)])]);
    const out = error(b, await b.lets('ready'));
    assert.equal(out.error, 'backend-failed', field);
    assert.ok(out.message.includes(field), out.message);
  }
});

test('two claims that JSON reads as one ID are backend-failed, and nothing is claimed', async (t) => {
  const claims = '{"found":true,"claims":[{"id":9007199254740992,"login":"ana","token":"a"},{"id":9007199254740993,"login":"bo","token":"b"}]}\n';
  const { b, tracker, path } = fileBacklog(t, [{ args: ['claims'], prefix: true, stdout: claims }]);
  const result = await b.lets('claim', 'PROJ-7');
  assert.doesNotMatch(result.stdout, /"result":"claimed"/);
  const out = error(b, result);
  assert.equal(out.error, 'backend-failed');
  for (const named of [path, 'claims', 'id']) assert.ok(out.message.includes(named), out.message);
  assert.deepEqual(writes(tracker.calls()), []);
});

test('two claims with the same safe ID are backend-failed', async (t) => {
  const { b, path } = fileBacklog(t, [claimsOf([{ id: 4, login: 'ana', token: 'a' }, { id: 4, login: 'bo', token: 'b' }])]);
  const out = error(b, await b.lets('claim', 'PROJ-7'));
  assert.equal(out.error, 'backend-failed');
  for (const named of [path, 'claims', 'id']) assert.ok(out.message.includes(named), out.message);
});

test('output that is not JSON is backend-failed, naming the file and the primitive', async (t) => {
  const { b, path } = fileBacklog(t, [{ args: ['find'], prefix: true, stdout: 'no results\n' }]);
  const out = error(b, await b.lets('find', 'typo'));
  assert.equal(out.error, 'backend-failed');
  for (const named of [path, 'search-titles']) assert.ok(out.message.includes(named), out.message);
});

test('an item the read reports not found is not-found', async (t) => {
  const { b } = fileBacklog(t, [{ args: ['item', 'PROJ-99'], ...json({ found: false }) }]);
  assert.equal(error(b, await b.lets('item', 'PROJ-99')).error, 'not-found');
});

test('a claim on an item that does not exist is not-found, and no write runs', async (t) => {
  const { b, tracker } = fileBacklog(t, [{ args: ['claims', 'PROJ-99'], ...json({ found: false }) }]);
  assert.equal(error(b, await b.lets('claim', 'PROJ-99')).error, 'not-found');
  assert.deepEqual(writes(tracker.calls()), []);
});

test('no answer at the found path, or one that is not a boolean, is backend-failed naming found', async (t) => {
  for (const printed of [{ item: item() }, { found: 'yes', item: item() }]) {
    const { b, path } = fileBacklog(t, [{ args: ['item', 'PROJ-12'], ...json(printed) }]);
    const out = error(b, await b.lets('item', 'PROJ-12'));
    assert.equal(out.error, 'backend-failed');
    for (const named of [path, 'read-item', 'found']) assert.ok(out.message.includes(named), out.message);
  }
});

test('a read that exits 1 is backend-failed, with its standard error', async (t) => {
  const { b } = fileBacklog(t, [{ args: ['list'], prefix: true, ...fail('token expired\n') }]);
  const out = error(b, await b.lets('ready'));
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /token expired/);
});

test('exit code 3 is a failure, not a missing item', async (t) => {
  const { b } = fileBacklog(t, [{ args: ['item'], prefix: true, code: 3 }]);
  const out = error(b, await b.lets('item', 'PROJ-12'));
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, new RegExp(`${PROGRAM} exited 3`));
});

test('a program that is not on PATH is backend-failed, naming it', async (t) => {
  const text = fileText((file) => { file.primitives['read-item'].command = ['no-such-tracker-program', 'item', '{key}']; });
  const { b } = fileBacklog(t, [], { text });
  const out = error(b, await b.lets('item', 'PROJ-12'));
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /no-such-tracker-program/);
});
