// A backlog provider plugin, run as a program: the lets config names the
// fake plugin, copied into the test repository as JavaScript, by a path or
// as a package, and lets backlog runs through it. The plugin logs its load,
// each parseKey and each adapter call, so a test sees what ran.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { runLets } from '../support/lets.ts';
import { itemList, json, LOOKUP_ONE } from './github.ts';
import { candidate, withModule, withPlugin, write } from './plugin.ts';

const TWO_STORIES = { candidates: [candidate('ACME-1', { priority: 'Should' }), candidate('ACME-2', { priority: 'Must' })] };

test('a plugin path in the repository\'s lets config is found from .lets/, and ready ranks its candidates by lets\'s rules', async (t) => {
  const p = withPlugin(t, TWO_STORIES);
  const inside = join(p.repo, 'src', 'deep');
  mkdirSync(inside, { recursive: true });
  const result = await runLets(['backlog', 'ready'], { cwd: inside, env: { XDG_CONFIG_HOME: dirname(dirname(p.configFile)) } });
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result).issues.map((i: { key: string }) => i.key), ['ACME-2', 'ACME-1']);
  assert.ok(p.methods().includes('listCandidates'));
  assert.deepEqual(p.calls(), []);
});

test('a plugin path in the user\'s lets config is found from the lets config folder', async (t) => {
  const p = withPlugin(t, TWO_STORIES, { place: { userPath: 'plugins/jira.mjs' } });
  assert.equal(p.value, '../plugins/jira.mjs');
  assert.equal(p.dir, join(dirname(dirname(p.configFile)), 'plugins'));
  const result = await p.lets('ready');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result).issues.map((i: { key: string }) => i.key), ['ACME-2', 'ACME-1']);
  assert.equal(p.log()[0].event, 'load');
});

test('a plugin path with no file there is unknown-backlog-provider, naming the value, the file and the path', async (t) => {
  const p = withPlugin(t, {}, { repoConfig: 'version: 4\nbacklog:\n  provider: ./missing.mjs\n' });
  const result = await p.lets('item', '136');
  assert.equal(result.code, 1, result.output);
  const out = p.json(result);
  assert.equal(out.error, 'unknown-backlog-provider');
  for (const named of ['./missing.mjs', p.repoConfigFile, join(p.repo, '.lets', 'missing.mjs')]) assert.ok(out.message.includes(named), out.message);
  assert.deepEqual(p.log(), []);
  assert.deepEqual(p.calls(), []);
});

test('a plugin package is found from the folder of the lets config, import-only, with no Node flag', async (t) => {
  const p = withPlugin(t, TWO_STORIES, { place: { package: '@acme/lets-jira' } });
  const result = await p.lets('ready');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result).issues.map((i: { key: string }) => i.key), ['ACME-2', 'ACME-1']);
  assert.equal(p.log()[0].event, 'load');
});

test('a plugin package that is not installed is unknown-backlog-provider, naming the value, the file and github, and runs no command', async (t) => {
  const p = withPlugin(t, {}, { place: { userPath: 'unused.mjs' } });
  write(p.configFile, 'version: 4\nbacklog:\n  provider: lets-jira\n');
  const result = await p.lets('ready');
  assert.equal(result.code, 1, result.output);
  const out = p.json(result);
  assert.equal(out.error, 'unknown-backlog-provider');
  for (const named of ['lets-jira', p.configFile, 'github']) assert.ok(out.message.includes(named), out.message);
  assert.deepEqual(p.calls(), []);
  assert.deepEqual(p.log(), []);
});

test('an absolute path, a URL or a Node built-in is refused before any module loads', async (t) => {
  const p = withPlugin(t, TWO_STORIES);
  const absolute = join(p.dir, 'jira.mjs');
  for (const value of [absolute, pathToFileURL(absolute).href, 'node:fs', 'lets-jira/provider', '.\\jira.mjs']) {
    write(p.repoConfigFile, `version: 4\nbacklog:\n  provider: '${value}'\n`);
    const result = await p.lets('ready');
    assert.equal(result.code, 1, `${value}\n${result.output}`);
    const out = p.json(result);
    assert.equal(out.error, 'unknown-backlog-provider', value);
    assert.ok(out.message.includes(value), out.message);
    assert.match(out.message, /starts with \.\/ or \.\.\//, value);
  }
  assert.deepEqual(p.log(), []);
});

test('the help names the plugin in use, the file that set it and its description', async (t) => {
  const p = withPlugin(t);
  const result = await p.lets('--help');
  assert.equal(result.code, 0, result.output);
  assert.ok(result.stdout.includes(`The backlog provider is ./jira.mjs, set in ${p.repoConfigFile}: the backlog is a fake Jira project.`), result.stdout);
  assert.match(result.stdout, /path that starts with\s+\.\/ or \.\.\//);
});

test('a shipped name wins over a package of that name, which never loads', async (t) => {
  const rows = [...LOOKUP_ONE, itemList([]), { args: ['issue', 'list', '--search'], prefix: true, ...json([]) }];
  const p = withPlugin(t, TWO_STORIES, { place: { package: 'github' }, rows, repoConfig: 'version: 4\nbacklog:\n  provider: github\n' });
  const result = await p.lets('ready');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result), { issues: [] });
  assert.ok(p.calls().length > 0);
  assert.deepEqual(p.log(), []);
});

// A plugin's default export with fields replaced, as a module's source. Its
// create fails the test's command if it ever runs.
const exporting = (fields: string) => `export default { apiVersion: 1, description: 'a plugin', parseKey: () => null, create: async () => { throw new Error('create ran'); }, ${fields} };\n`;

const unusable = [
  { name: 'throws while it loads', source: 'throw new Error(\'boom\');\n', named: ['boom'] },
  { name: 'has no default export', source: 'export const provider = {};\n', named: ['no default export'] },
  { name: 'has a default export that is not an object', source: 'export default 7;\n', named: ['default export'] },
  { name: 'has apiVersion 2', source: exporting('apiVersion: 2'), named: ['apiVersion', '2', '1'] },
  { name: 'has apiVersion "1"', source: exporting('apiVersion: \'1\''), named: ['apiVersion', '"1"'] },
  { name: 'has no apiVersion', source: exporting('apiVersion: undefined'), named: ['apiVersion'] },
  { name: 'has an empty description', source: exporting('description: \'\''), named: ['description'] },
  { name: 'has no parseKey', source: exporting('parseKey: undefined'), named: ['parseKey'] },
  { name: 'has no create', source: exporting('create: undefined'), named: ['create'] },
];

for (const { name, source, named } of unusable) {
  test(`a plugin that ${name} is unknown-backlog-provider, naming the module and the fault, and runs no backend command`, async (t) => {
    const b = withModule(t, source);
    const result = await b.lets('ready');
    assert.equal(result.code, 1, result.output);
    const out = b.json(result);
    assert.equal(out.error, 'unknown-backlog-provider');
    for (const text of [b.value, ...named]) assert.ok(out.message.includes(text), `${text}: ${out.message}`);
    assert.ok(!out.message.includes('create ran'), out.message);
    assert.deepEqual(b.calls(), []);
  });
}

test('a plugin\'s unsupported apiVersion names the value found and the one this release supports', async (t) => {
  const b = withModule(t, exporting('apiVersion: 2'));
  const out = b.json(await b.lets('ready'));
  assert.equal(out.message, './plugin.mjs: apiVersion is 2, and this release supports apiVersion 1.');
});

test('key loads the plugin and calls only its parseKey, and prints one line', async (t) => {
  const p = withPlugin(t);
  const result = await p.lets('key', 'ACME-12');
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stdout, '{"key":"ACME-12","label":"ACME-12"}\n');
  assert.deepEqual(p.log().map(({ event, text }) => (text === undefined ? event : `${event} ${text}`)), ['load', 'parseKey ACME-12']);
});

test('the help and a usage error load the plugin and call no adapter method', async (t) => {
  const p = withPlugin(t);
  const help = await p.lets('--help');
  assert.equal(help.code, 0, help.output);
  const usage = await p.lets('claim');
  assert.equal(usage.code, 2, usage.output);
  assert.equal(usage.stdout, '');
  assert.deepEqual(p.log().map(({ event }) => event), ['load', 'load']);
});

test('with a plugin that throws while it loads, a usage error exits 2, the helps exit 0, and a command is unknown-backlog-provider', async (t) => {
  const b = withModule(t, 'throw new Error(\'boom\');\n');
  const usage = await b.lets('claim');
  assert.equal(usage.code, 2, usage.output);
  assert.equal(usage.stdout, '');
  const help = await b.lets('--help');
  assert.equal(help.code, 0, help.output);
  assert.match(help.stdout, /The backlog provider cannot be used: .*boom/);
  const readyHelp = await b.lets('ready', '--help');
  assert.equal(readyHelp.code, 0, readyHelp.output);
  assert.match(readyHelp.stdout, /^Usage: lets backlog ready/);
  const ready = await b.lets('ready');
  assert.equal(ready.code, 1, ready.output);
  assert.equal(b.json(ready).error, 'unknown-backlog-provider');
});
