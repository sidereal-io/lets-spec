// A backlog provider file is checked whole before any command it names
// runs, run as a program. Each fault is unknown-backlog-provider, naming
// the file and the dotted key at fault. The stand-ins log every call, so a
// test sees that none ran.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backlog } from './github.ts';
import { fileBacklog, fileText, PROGRAM, selectFile } from './provider-file.ts';

// Runs lets backlog <args> against a file with text, in .lets/jira.yaml,
// and checks it is unknown-backlog-provider, names the file and each of
// named, and ran no command. Returns the message.
async function broken(t: Parameters<typeof fileBacklog>[0], text: string, args: string[], named: string[]) {
  const b = backlog(t, [], { repoConfig: selectFile('jira.yaml'), repoFiles: { 'jira.yaml': text } });
  const tracker = b.standIn(PROGRAM, []);
  const result = await b.lets(...args);
  assert.equal(result.code, 1, result.output);
  const out = b.json(result);
  assert.equal(out.error, 'unknown-backlog-provider', out.message);
  for (const name of [`${b.repo}/.lets/jira.yaml`, ...named]) assert.ok(out.message.includes(name), `${name} not in: ${out.message}`);
  assert.deepEqual(tracker.calls(), []);
  assert.deepEqual(b.calls(), []);
  return out.message as string;
}

test('a missing primitive names the file and the primitive, and runs no command', async (t) => {
  await broken(t, fileText((file) => delete file.primitives.claims), ['ready'], ['primitives.claims']);
});

test('a misspelled primitive names the file and the entry', async (t) => {
  await broken(t, fileText((file) => { file.primitives.claim = file.primitives.claims; }), ['item', '7'], ['primitives.claim']);
});

test('a read with no output mapping names its output', async (t) => {
  await broken(t, fileText((file) => delete file.primitives['read-item'].output), ['find', 'typo'], ['primitives.read-item.output']);
});

test('complete with no output mapping names its output', async (t) => {
  await broken(t, fileText((file) => delete file.primitives.complete.output), ['ready'], ['primitives.complete.output']);
});

test('a read that names an item with no found path names its found', async (t) => {
  await broken(t, fileText((file) => delete file.primitives.claims.found), ['ready'], ['primitives.claims.found']);
});

test('a write with an output mapping names that output', async (t) => {
  await broken(t, fileText((file) => { file.primitives['assign-self'].output = 'ok'; }), ['ready'], ['primitives.assign-self.output']);
});

test('a field with no mapping names the field, and runs no command', async (t) => {
  await broken(t, fileText((file) => delete file.primitives['read-item'].output.size), ['ready'], ['primitives.read-item.output.size']);
});

test('the wrong version names the file and says the version must be 1', async (t) => {
  const message = await broken(t, fileText((file) => { file.version = 2; }), ['ready'], ['version']);
  assert.match(message, /must be 1/);
});

test('a placeholder the primitive does not take names its command', async (t) => {
  await broken(t, fileText((file) => { file.primitives['signed-in-login'].command = [PROGRAM, 'login', '{key}']; }), ['ready'], ['primitives.signed-in-login.command']);
});

test('a value that holds itself through a YAML alias is a fault like any other', async (t) => {
  const description = fileText().replace(/"description": "[^"]*"/, '"description": &a [*a]');
  const message = await broken(t, description, ['ready'], ['description']);
  assert.match(message, /holds itself/);
  const output = fileText().replace(/("signed-in-login": \{[^}]*"output": )"[^"]*"/, '$1&o [*o]');
  assert.notEqual(output, fileText());
  assert.match(await broken(t, output, ['ready'], ['primitives.signed-in-login.output']), /holds itself/);
});

test('each other fault in the file names the key at fault', async (t) => {
  const cases: [string, (file: any) => void, string][] = [
    ['an empty command', (file) => { file.primitives['search-titles'].command = []; }, 'primitives.search-titles.command'],
    ['a command that is not a list', (file) => { file.primitives['search-titles'].command = 'tracker find'; }, 'primitives.search-titles.command'],
    ['a command with a number', (file) => { file.primitives['search-titles'].command = [PROGRAM, 7]; }, 'primitives.search-titles.command'],
    ['an unknown placeholder', (file) => { file.primitives['search-titles'].command = [PROGRAM, '{word}']; }, 'primitives.search-titles.command'],
    ['an unclosed placeholder', (file) => { file.primitives['search-titles'].command = [PROGRAM, '{words']; }, 'primitives.search-titles.command'],
    ['a lone closing brace', (file) => { file.primitives['search-titles'].command = [PROGRAM, 'a}b']; }, 'primitives.search-titles.command'],
    ['a key pattern that does not compile', (file) => { file.key.pattern = '[A-Z'; }, 'key.pattern'],
    ['a key label without {key}', (file) => { file.key.label = '#'; }, 'key.label'],
    ['no description', (file) => delete file.description, 'description'],
    ['no key', (file) => delete file.key, 'key'],
    ['a key with another entry', (file) => { file.key.lable = '{key}'; }, 'key.lable'],
    ['no primitives mapping', (file) => { file.primitives = []; }, 'primitives'],
    ['an entry that is not a mapping', (file) => { file.primitives['assign-self'] = [PROGRAM]; }, 'primitives.assign-self'],
    ['an entry with another key', (file) => { file.primitives['assign-self'].shell = true; }, 'primitives.assign-self.shell'],
    ['found on a read that names no item', (file) => { file.primitives['search-titles'].found = 'found'; }, 'primitives.search-titles.found'],
    ['a found that is not a path', (file) => { file.primitives['read-item'].found = 'a..b'; }, 'primitives.read-item.found'],
    ['a field that is not in the shape', (file) => { file.primitives['read-item'].output.closed = 'closed'; }, 'primitives.read-item.output.closed'],
    ['a list mapped to a mapping without list', (file) => { file.primitives['list-candidates'].output = file.primitives['list-candidates'].output.each; }, 'primitives.list-candidates.output.key'],
    ['a candidate field missing', (file) => delete file.primitives['list-candidates'].output.each.created, 'primitives.list-candidates.output.each.created'],
    ['a parent without at', (file) => { file.primitives['read-item'].output.parent = file.primitives['read-item'].output.parent.as; }, 'primitives.read-item.output.parent.key'],
    ['a string result mapped to a mapping', (file) => { file.primitives['signed-in-login'].output = { login: 'login' }; }, 'primitives.signed-in-login.output'],
    ['a path that is empty', (file) => { file.primitives.complete.output.result = ''; }, 'primitives.complete.output.result'],
    ['another top-level key', (file) => { file.extra = 1; }, 'extra'],
  ];
  for (const [name, change, key] of cases) {
    await t.test(name, async (t) => {
      await broken(t, fileText(change), ['ready'], [`: ${key} `]);
    });
  }
});

test('a file that is not YAML, or not a mapping, names the file', async (t) => {
  for (const text of ['primitives: [\n', '- 1\n', '']) {
    await broken(t, text, ['ready'], []);
  }
});

test('a missing file names the full path lets looked for', async (t) => {
  const b = backlog(t, [], { repoConfig: selectFile('jira.yaml') });
  const tracker = b.standIn(PROGRAM, []);
  const result = await b.lets('ready');
  assert.equal(result.code, 1, result.output);
  const out = b.json(result);
  assert.equal(out.error, 'unknown-backlog-provider');
  assert.ok(out.message.includes(`${b.repo}/.lets/jira.yaml`), out.message);
  assert.deepEqual(tracker.calls(), []);
  assert.deepEqual(b.calls(), []);
});

test('a usage error with a broken file still exits 2, with nothing on stdout', async (t) => {
  const { b, tracker } = fileBacklog(t, [], { text: fileText((file) => delete file.primitives) });
  const result = await b.lets('item');
  assert.equal(result.code, 2, result.output);
  assert.equal(result.stdout, '');
  assert.deepEqual(tracker.calls(), []);
});

test('{{ and }} are literal braces, and a complete file loads', async (t) => {
  const { b, tracker } = fileBacklog(t, [], { text: fileText((file) => { file.primitives['search-titles'].command = [PROGRAM, 'find', '{{owner}}/{words}}}']; }) });
  const result = await b.lets('--help');
  assert.equal(result.code, 0, result.output);
  assert.match(result.stdout, /a test backlog in tracker/);
  assert.deepEqual(tracker.calls(), []);
});
