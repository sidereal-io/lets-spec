// The declaration file a plugin author copies, types/backlog-provider.d.ts,
// read as an author reads it: what it declares, and what its comments say
// that the types cannot. Comments are read with their line breaks and //
// markers folded into spaces.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Settings } from '../../lets/types/backlog-provider.d.ts';
import { repo } from '../support/lets.ts';

const source = readFileSync(join(repo, 'lets', 'types', 'backlog-provider.d.ts'), 'utf8');
// The text with each comment marker and run of white space as one space.
const text = source.replace(/^\s*\/\/ ?/gm, ' ').replace(/\s+/g, ' ');

// The body of the type alias name, from its = to the line that closes it.
function typeBody(name: string): string {
  const start = source.indexOf(`export type ${name} = {`);
  assert.notEqual(start, -1, `no type ${name}`);
  return source.slice(start, source.indexOf('\n};', start));
}

test('The file has no import and no reference line, so an author can copy it alone', () => {
  assert.doesNotMatch(source, /^\s*import\s/m);
  assert.doesNotMatch(source, /\/\/\/ <reference/);
});

test('The file marks the comment methods optional, and says to give both or neither', () => {
  const adapter = typeBody('Adapter');
  assert.match(adapter, /^\s*readThread\?\(key: string\): Promise<Thread>;$/m);
  assert.match(adapter, /^\s*postComment\?\(key: string, body: string\): Promise<void>;$/m);
  assert.match(text, /a plugin gives both or neither/);
  assert.match(text, /Leave both out only when the backend keeps no comments/);
});

test('The file declares the discovery methods, with no ?', () => {
  const adapter = typeBody('Adapter');
  for (const method of ['listParents', 'listIssues', 'markDiscoveryParent', 'closeNotPlanned']) assert.match(adapter, new RegExp(`^\\s*${method}\\(`, 'm'), method);
  assert.match(text, /Every open item that carries the mark, and no other/);
  assert.match(text, /cannot show it read every issue[^.]*throws an error with code 'backend-failed'/);
});

test('The file declares compareKeys, with no ?, zero only for the same key and no backend work', () => {
  assert.match(typeBody('Provider'), /^\s*compareKeys\(a: string, b: string\): number;$/m);
  assert.match(text, /zero only when a and b are the same key/);
  assert.match(text, /it does no backend work/);
});

test('The file says which association to give', () => {
  assert.match(text, /Give 'OWNER', 'MEMBER' or 'COLLABORATOR' only to an author who may shape the backlog's items/);
  assert.match(text, /Give 'NONE' to an author who may only file items or comment, such as a reporter, and to a deleted account/);
});

test('The file declares settings: name?, settings?, create\'s optional third parameter, and a secret that holds a variable\'s name', () => {
  const provider = typeBody('Provider');
  assert.match(provider, /^\s*name\?: string;$/m);
  assert.match(provider, /^\s*settings\?: Record<string, SettingDeclaration>;$/m);
  assert.match(provider, /^\s*create\(io: \{ execFile: ExecFile \}, cwd: string, settings\?: Settings\): Promise<Adapter>;$/m);
  assert.match(source, /export type SettingType = 'string' \| 'boolean' \| 'integer' \| 'secret';/);
  assert.match(text, /A secret setting holds the name of an environment variable/);
  assert.match(text, /A plugin that declares at least one setting must give a name/);
  assert.match(text, /lets refuses the name of a backlog provider it ships, such as 'github', and 'provider'/);
  assert.match(text, /A setting with no default is required/);
  assert.match(text, /must never print or log that value, return it in any field of an adapter method's result, or put it in an error message in any form/);
  assert.match(text, /parseKey and compareKeys receive no settings/);
});

test('Settings is read-only: the type check refuses a write, which throws on the frozen object create receives', () => {
  const settings: Settings = Object.freeze({ project: 'ACME' });
  // @ts-expect-error: the settings create receives are read-only.
  const write = () => { settings.project = 'OPS'; };
  assert.throws(write, TypeError);
});
