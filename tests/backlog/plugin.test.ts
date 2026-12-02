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
import { candidate, withPlugin, write } from './plugin.ts';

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

