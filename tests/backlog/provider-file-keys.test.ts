// The keys of a backlog provider file, run as a program: key.pattern and
// key.label decide which text is a key, with no command run, and each key
// a read prints must be one a user can pass back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { StandInRow } from '../support/lets.ts';
import { json } from './github.ts';
import { candidate, fileBacklog, fileText, item } from './provider-file.ts';

const withKey = (pattern: string, label: string) => fileText((file) => { file.key = { pattern, label }; });

test('a Jira key is its own key and label, and lets backlog key runs no command', async (t) => {
  const { b, tracker } = fileBacklog(t, [], { text: withKey('[A-Z]+-[1-9][0-9]*', '{key}') });
  const result = await b.lets('key', 'PROJ-12');
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stdout, '{"key":"PROJ-12","label":"PROJ-12"}\n');
  assert.deepEqual(tracker.calls(), []);
  assert.deepEqual(b.calls(), []);
});

test('with a capture group, group 1 is the key, and the label holds it', async (t) => {
  const { b, tracker } = fileBacklog(t, [], { text: withKey('#?([1-9][0-9]*)', '#{key}') });
  for (const text of ['#7', '7']) {
    const result = await b.lets('key', text);
    assert.equal(result.code, 0, result.output);
    assert.equal(result.stdout, '{"key":"7","label":"#7"}\n');
  }
  assert.deepEqual(tracker.calls(), []);
});

test('the label holds the key as it is, even a key with a $', async (t) => {
  const { b } = fileBacklog(t, [], { text: withKey('COST-.+', 'Ticket {key}') });
  const result = await b.lets('key', 'COST-$&');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(b.json(result), { key: 'COST-$&', label: 'Ticket COST-$&' });
});

test('the pattern matches only the whole text', async (t) => {
  const { b } = fileBacklog(t, [], { text: withKey('[A-Z]+-[1-9][0-9]*', '{key}') });
  for (const text of ['xPROJ-12', 'PROJ-12x', 'PROJ-0']) {
    const result = await b.lets('key', '--', text);
    assert.equal(result.code, 0, result.output);
    assert.deepEqual(b.json(result), { key: null, label: null }, text);
  }
});

test('text that is not a key is not-found, and runs no command', async (t) => {
  const { b, tracker } = fileBacklog(t, [], { text: withKey('[A-Z]+-[1-9][0-9]*', '{key}') });
  for (const args of [['item', '12'], ['claim', '12'], ['release', '12', '--claim', 'x'], ['complete', '12']]) {
    const result = await b.lets(...args);
    assert.equal(result.code, 1, result.output);
    assert.equal(b.json(result).error, 'not-found', args.join(' '));
  }
  assert.deepEqual(tracker.calls(), []);
  assert.deepEqual(b.calls(), []);
});

test('a key a read prints that does not parse to itself is backend-failed, naming the file, the primitive and the key', async (t) => {
  const { b, path } = fileBacklog(t, [{ args: ['list'], prefix: true, ...json({ items: [candidate({ key: 'PROJ-12', label: 'PROJ-12' })] }) }], { text: withKey('PROJ-([0-9]+)', 'PROJ-{key}') });
  const result = await b.lets('ready');
  assert.equal(result.code, 1, result.output);
  const out = b.json(result);
  assert.equal(out.error, 'backend-failed');
  for (const named of [path, 'list-candidates', 'PROJ-12']) assert.ok(out.message.includes(named), out.message);
});

test('a key with white space at its start is backend-failed, naming the key', async (t) => {
  const { b, path } = fileBacklog(t, [{ args: ['list'], prefix: true, ...json({ items: [candidate({ key: ' PROJ-12' })] }) }], { text: withKey(' ?PROJ-[0-9]+', '{key}') });
  const result = await b.lets('ready');
  assert.equal(result.code, 1, result.output);
  const out = b.json(result);
  assert.equal(out.error, 'backend-failed');
  for (const named of [path, 'list-candidates', ' PROJ-12']) assert.ok(out.message.includes(named), out.message);
});

test('a key that holds a comma is backend-failed, naming the key', async (t) => {
  const blocker = { key: 'A,B', label: 'A,B', title: 'Blocker', url: 'https://tracker.example/A', state: 'OPEN' };
  const { b, path } = fileBacklog(t, [{ args: ['item', 'X'], ...json({ found: true, item: item({ key: 'X', blockedBy: [blocker] }) }) }], { text: withKey('.+', '{key}') });
  const result = await b.lets('item', 'X');
  assert.equal(result.code, 1, result.output);
  const out = b.json(result);
  assert.equal(out.error, 'backend-failed');
  for (const named of [path, 'read-item', 'A,B']) assert.ok(out.message.includes(named), out.message);
});

test('every key a read prints is checked: blockers, parent, sub-issues and search results, and an empty key', async (t) => {
  const related = (key: string) => ({ key, label: key, title: 'T', url: `https://tracker.example/${key}`, state: 'OPEN', body: '' });
  const cases: [StandInRow, string[], string][] = [
    [{ args: ['list'], prefix: true, ...json({ items: [candidate({ blockers: ['PROJ-2', 'bad'] })] }) }, ['ready'], 'list-candidates'],
    [{ args: ['item'], prefix: true, ...json({ found: true, item: item({ parent: related('bad') }) }) }, ['item', 'PROJ-12'], 'read-item'],
    [{ args: ['item'], prefix: true, ...json({ found: true, item: item({ subIssues: [related('bad')] }) }) }, ['item', 'PROJ-12'], 'read-item'],
    [{ args: ['item'], prefix: true, ...json({ found: true, item: item({ key: 'PROJ-13' }) }) }, ['item', 'PROJ-12'], ''],
    [{ args: ['item'], prefix: true, ...json({ found: true, item: item({ blockedBy: [related('')] }) }) }, ['item', 'PROJ-12'], 'read-item'],
    [{ args: ['find'], prefix: true, ...json({ issues: [{ key: 'bad', label: 'bad', title: 'T' }] }) }, ['find', 'x'], 'search-titles'],
  ];
  for (const [row, args, primitive] of cases) {
    const { b } = fileBacklog(t, [row]);
    const result = await b.lets(...args);
    if (primitive === '') {
      // A read may print another item's key, if it is in the right form.
      assert.equal(result.code, 0, result.output);
      continue;
    }
    assert.equal(result.code, 1, result.output);
    const out = b.json(result);
    assert.equal(out.error, 'backend-failed', JSON.stringify(row));
    assert.ok(out.message.includes(primitive), out.message);
  }
});
