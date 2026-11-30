// The keys of a backlog provider file, run as a program: key.pattern and
// key.label decide which text is a key, with no command run, and each key
// a read prints must be one a user can pass back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileBacklog, fileText } from './provider-file.ts';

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
