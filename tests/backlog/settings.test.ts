// Backlog provider settings, run as a program: a backlog provider plugin
// declares its settings, the lets config sets them under backlog.<name>,
// and lets backlog checks them, passes them to create, and shows them. The
// fake plugin reads its name and settings from its JSON, and logs the
// settings its create received, so a test sees them without a backend.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import type { LetsResult } from '../support/lets.ts';
import { repo, runLets } from '../support/lets.ts';
import { backlog, LOOKUP_ONE, PROJECT } from './github.ts';
import { candidate, type LogEntry, type PluginRepo, withModule, withPlugin, write } from './plugin.ts';

const READY = { candidates: [candidate('ACME-1')] };

// The settings each create call received, in order.
const created = (p: PluginRepo) => p.log().filter((entry: LogEntry) => entry.event === 'create').map((entry) => entry.settings);

// Asserts that result is unknown-backlog-provider, whose message names
// each of named, and that the plugin ran no create and no adapter method.
function assertRefused(p: PluginRepo, result: LetsResult, ...named: string[]) {
  assert.equal(result.code, 1, result.output);
  const out = p.json(result);
  assert.equal(out.error, 'unknown-backlog-provider', result.output);
  for (const text of [p.value, ...named]) assert.ok(out.message.includes(text), `${text} not in ${out.message}`);
  assert.deepEqual(created(p), []);
  assert.deepEqual(p.methods(), []);
  assert.deepEqual(p.calls(), []);
}

test('Settings without a name: unknown-backlog-provider naming the module and name', async (t) => {
  const p = withPlugin(t, { ...READY, settings: { project: { type: 'string', default: 'ACME' } } });
  assertRefused(p, await p.lets('ready'), 'name');
});

test('A shipped provider\'s name: github or provider beside settings is unknown-backlog-provider naming the name', async (t) => {
  for (const name of ['github', 'provider']) {
    const p = withPlugin(t, { ...READY, name, settings: { project: { type: 'string', default: 'ACME' } } });
    assertRefused(p, await p.lets('ready'), name);
  }
});

test('A malformed name beside settings is unknown-backlog-provider naming the name', async (t) => {
  for (const name of ['Jira', 'jira_server', '1jira', '', 7]) {
    const p = withPlugin(t, { ...READY, name, settings: {} });
    assertRefused(p, await p.lets('ready'), 'name', JSON.stringify(name));
  }
});

test('A bad setting declaration: a type of number, or an integer default of "50", is unknown-backlog-provider naming the key', async (t) => {
  for (const declaration of [{ type: 'number' }, { type: 'integer', default: '50' }]) {
    const p = withPlugin(t, { ...READY, name: 'jira', settings: { page_size: declaration } });
    assertRefused(p, await p.lets('ready'), 'page_size');
  }
});

test('A default of the wrong type for each type is unknown-backlog-provider naming the key', async (t) => {
  for (const [type, fallback] of [['string', 7], ['boolean', 'true'], ['integer', 2.5], ['secret', 'not a name'], ['secret', '1TOKEN']] as const) {
    const p = withPlugin(t, { ...READY, name: 'jira', settings: { value: { type, default: fallback } } });
    assertRefused(p, await p.lets('ready'), 'value', type);
  }
});

test('A malformed setting key, a declaration that is not a mapping, or settings that is not a mapping, is unknown-backlog-provider', async (t) => {
  for (const [settings, named] of [
    [{ Project: { type: 'string' } }, 'Project'],
    [{ 'page.size': { type: 'integer' } }, 'page.size'],
    [{ _private: { type: 'string' } }, '_private'],
    [{ project: 'string' }, 'project'],
    [['project'], 'settings'],
    [null, 'settings'],
  ] as const) {
    const p = withPlugin(t, { ...READY, name: 'jira', settings });
    assertRefused(p, await p.lets('ready'), named);
  }
});

test('settings, or a declaration, that is an object but no mapping, such as a Map, is unknown-backlog-provider', async (t) => {
  const exporting = (settings: string) => `export default { apiVersion: 1, description: 'a plugin', name: 'jira', parseKey: () => null, compareKeys: () => 0, create: async () => { throw new Error('create ran'); }, settings: ${settings} };\n`;
  for (const [settings, named] of [
    ['new Map([[\'url\', { type: \'string\' }]])', 'settings'],
    ['{ url: new Map([[\'type\', \'string\']]) }', 'settings.url'],
  ] as const) {
    const b = withModule(t, exporting(settings));
    const result = await b.lets('ready');
    assert.equal(result.code, 1, result.output);
    const out = b.json(result);
    assert.equal(out.error, 'unknown-backlog-provider', result.output);
    holds(out.message, b.value, named);
    assert.ok(!out.message.includes('create ran'), out.message);
    assert.deepEqual(b.calls(), []);
  }
});

test('A secret with no default is accepted', async (t) => {
  const p = withPlugin(t, { name: 'jira', settings: { token_env: { type: 'secret' } } });
  const result = await p.lets('key', 'ACME-1');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result), { key: 'ACME-1', label: 'ACME-1' });
});

test('Every type, with a default of its type and without one, is accepted, and keys may hold _ and -', async (t) => {
  const p = withPlugin(t, {
    name: 'jira-server',
    settings: {
      project: { type: 'string', default: 'ACME' }, 'page-size': { type: 'integer', default: -50 },
      verify_tls: { type: 'boolean', default: false }, token_env: { type: 'secret', default: 'JIRA_TOKEN' },
      url: { type: 'string' },
    },
  });
  const result = await p.lets('key', 'ACME-1');
  assert.equal(result.code, 0, result.output);
});

test('A name without settings: "Jira Server" or github, with no settings, still serves ready', async (t) => {
  for (const name of ['Jira Server', 'github']) {
    const p = withPlugin(t, { ...READY, name });
    const result = await p.lets('ready');
    assert.equal(result.code, 0, result.output);
    assert.deepEqual(p.json(result).issues.map((i: { key: string }) => i.key), ['ACME-1']);
  }
});

test('A plugin with neither field serves ready', async (t) => {
  const p = withPlugin(t, READY);
  const result = await p.lets('ready');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result).issues.map((i: { key: string }) => i.key), ['ACME-1']);
});

test('Empty settings need no name', async (t) => {
  const p = withPlugin(t, { ...READY, settings: {} });
  const result = await p.lets('ready');
  assert.equal(result.code, 0, result.output);
});

// The repository's lets config that names the plugin, with yaml added
// under backlog.
const repoConfig = (p: PluginRepo, yaml = '') => write(p.repoConfigFile, `version: 4\nbacklog:\n  provider: ${p.value}\n${yaml}`);
const userConfig = (p: PluginRepo, yaml: string) => write(p.configFile, `version: 4\n${yaml}`);

const JIRA = { name: 'jira', settings: { project: { type: 'string', default: 'ACME' }, page_size: { type: 'integer', default: 50 } } };

// Runs ready, and returns the settings the one create call received.
async function readySettings(p: PluginRepo): Promise<Record<string, unknown> | undefined> {
  const result = await p.lets('ready');
  assert.equal(result.code, 0, result.output);
  const settings = created(p);
  assert.equal(settings.length, 1);
  return settings[0];
}

test('The repository overrides one setting: create receives the user\'s project and the repository\'s page_size', async (t) => {
  const p = withPlugin(t, { ...READY, ...JIRA });
  userConfig(p, 'backlog:\n  jira:\n    project: OPS\n');
  repoConfig(p, '  jira:\n    page_size: 20\n');
  assert.deepEqual(await readySettings(p), { project: 'OPS', page_size: 20 });
});

test('The repository\'s value wins', async (t) => {
  const p = withPlugin(t, { ...READY, ...JIRA });
  userConfig(p, 'backlog:\n  jira:\n    project: OPS\n');
  repoConfig(p, '  jira:\n    project: WEB\n');
  assert.deepEqual(await readySettings(p), { project: 'WEB', page_size: 50 });
});

test('A null in the repository\'s lets config keeps the user\'s value', async (t) => {
  const p = withPlugin(t, { ...READY, ...JIRA });
  userConfig(p, 'backlog:\n  jira:\n    project: OPS\n');
  repoConfig(p, '  jira:\n    project: null\n');
  assert.deepEqual(await readySettings(p), { project: 'OPS', page_size: 50 });
});

test('No file sets a setting: create receives the default', async (t) => {
  const p = withPlugin(t, { ...READY, ...JIRA });
  assert.deepEqual(await readySettings(p), { project: 'ACME', page_size: 50 });
});

test('create receives every declared setting, as a frozen object', async (t) => {
  const p = withPlugin(t, { ...READY, name: 'jira', settings: { url: { type: 'string' }, ...JIRA.settings } });
  repoConfig(p, '  jira:\n    url: https://jira.example.com\n');
  assert.deepEqual(await readySettings(p), { url: 'https://jira.example.com', project: 'ACME', page_size: 50 });
  assert.equal(JSON.stringify(created(p)[0]), '{"url":"https://jira.example.com","project":"ACME","page_size":50}');
  assert.equal(p.log().find((entry) => entry.event === 'create')!.frozen, true);
});

test('A plugin without settings: create receives an empty object, and ready lists its issues', async (t) => {
  const p = withPlugin(t, READY);
  repoConfig(p, '  jira:\n    project: OPS\n');
  assert.deepEqual(await readySettings(p), {});
  assert.deepEqual(p.json(await p.lets('ready')).issues.map((i: { key: string }) => i.key), ['ACME-1']);
});

test('A null section, or a null key, counts as unset, with or without a backlog mapping in the user\'s lets config', async (t) => {
  for (const user of [null, 'backlog: {}\n', 'backlog:\n  jira: {}\n']) {
    for (const yaml of ['  jira: null\n', '  jira:\n    project: null\n    page_size: null\n']) {
      const p = withPlugin(t, { ...READY, ...JIRA });
      if (user !== null) userConfig(p, user);
      repoConfig(p, yaml);
      assert.deepEqual(await readySettings(p), { project: 'ACME', page_size: 50 }, `${user}\n${yaml}`);
    }
  }
});

test('An unknown key does not stop a command: create receives no board', async (t) => {
  const p = withPlugin(t, { ...READY, name: 'jira', settings: { project: { type: 'string', default: 'ACME' } } });
  repoConfig(p, '  jira:\n    board: 12\n');
  assert.deepEqual(await readySettings(p), { project: 'ACME' });
  assert.deepEqual(p.json(await p.lets('ready')).issues.map((i: { key: string }) => i.key), ['ACME-1']);
});

test('Another provider\'s settings are ignored', async (t) => {
  const p = withPlugin(t, { ...READY, ...JIRA });
  userConfig(p, 'backlog:\n  ops:\n    project: 7\n  github:\n    project: Roadmap\n');
  assert.deepEqual(await readySettings(p), { project: 'ACME', page_size: 50 });
});

// Runs args, and returns the bad-backlog-settings error it printed, once
// it checked that the command exited 1 and the plugin's create never ran.
async function badSettings(p: PluginRepo, ...args: string[]): Promise<{ message: string; faults: { key: string; message: string }[] }> {
  return badResult(p, await p.lets(...args));
}

// What badSettings checks, for a result the test ran itself.
function badResult(p: PluginRepo, result: LetsResult): { message: string; faults: { key: string; message: string }[] } {
  assert.equal(result.code, 1, result.output);
  const out = p.json(result);
  assert.equal(out.error, 'bad-backlog-settings', result.output);
  assert.deepEqual(Object.keys(out), ['error', 'message', 'faults']);
  assert.deepEqual(created(p), []);
  assert.deepEqual(p.methods(), []);
  assert.deepEqual(p.calls(), []);
  for (const fault of out.faults) assert.ok(out.message.includes(fault.message), out.message);
  return out;
}

// Asserts that text holds each of named.
function holds(text: string, ...named: string[]) {
  for (const part of named) assert.ok(text.includes(part), `${part} not in ${text}`);
}

const PAGE_SIZE = { name: 'jira', settings: { page_size: { type: 'integer', default: 50 } } };

test('A string for an integer: bad-backlog-settings with one fault naming .lets/config.yaml, integer and "20"', async (t) => {
  const p = withPlugin(t, { ...READY, ...PAGE_SIZE });
  repoConfig(p, '  jira:\n    page_size: "20"\n');
  const { faults } = await badSettings(p, 'ready');
  assert.equal(faults.length, 1);
  assert.equal(faults[0].key, 'backlog.jira.page_size');
  holds(faults[0].message, p.repoConfigFile, 'integer', '"20"');
});

test('A string for a boolean: a fault naming the user\'s lets config file and boolean', async (t) => {
  const p = withPlugin(t, { ...READY, name: 'jira', settings: { verify_tls: { type: 'boolean', default: true } }, items: { 'ACME-1': {} } });
  userConfig(p, 'backlog:\n  jira:\n    verify_tls: "yes"\n');
  const { faults } = await badSettings(p, 'item', 'ACME-1');
  assert.deepEqual(faults.map((f) => f.key), ['backlog.jira.verify_tls']);
  holds(faults[0].message, p.configFile, 'boolean', '"yes"');
});

test('A wrong type for a string, and a number with a fraction for an integer, quote the value', async (t) => {
  const p = withPlugin(t, { ...READY, name: 'jira', settings: { project: { type: 'string' }, page_size: { type: 'integer' } } });
  repoConfig(p, '  jira:\n    project: 7\n    page_size: 2.5\n');
  const { faults } = await badSettings(p, 'ready');
  assert.deepEqual(faults.map((f) => f.key), ['backlog.jira.project', 'backlog.jira.page_size']);
  holds(faults[0].message, 'string', '7');
  holds(faults[1].message, 'integer', '2.5');
});

test('A list that holds itself: one fault naming .lets/config.yaml, integer and a list', async (t) => {
  const p = withPlugin(t, { ...READY, ...PAGE_SIZE });
  repoConfig(p, '  jira:\n    page_size: &loop [*loop]\n');
  const { faults } = await badSettings(p, 'ready');
  assert.equal(faults.length, 1);
  holds(faults[0].message, p.repoConfigFile, 'integer', 'a list');
});

test('A mapping for an integer: a fault that says a mapping', async (t) => {
  const p = withPlugin(t, { ...READY, ...PAGE_SIZE });
  repoConfig(p, '  jira:\n    page_size: { size: 20 }\n');
  const { faults } = await badSettings(p, 'ready');
  holds(faults[0].message, 'integer', 'a mapping');
  assert.ok(!faults[0].message.includes('size: 20') && !faults[0].message.includes('"size"'), faults[0].message);
});

test('A number that is not finite: a fault naming integer and .nan, .inf or -.inf, never null', async (t) => {
  for (const [yaml, named] of [['.nan', '.nan'], ['.inf', '.inf'], ['-.inf', '-.inf']]) {
    const p = withPlugin(t, { ...READY, ...PAGE_SIZE });
    repoConfig(p, `  jira:\n    page_size: ${yaml}\n`);
    const { faults } = await badSettings(p, 'ready');
    assert.equal(faults.length, 1);
    holds(faults[0].message, p.repoConfigFile, 'integer', named);
    assert.ok(!faults[0].message.includes('null'), faults[0].message);
  }
});

test('A number that is not finite is a wrong type for a string and a boolean too', async (t) => {
  const p = withPlugin(t, { ...READY, name: 'jira', settings: { project: { type: 'string', default: 'ACME' }, verify_tls: { type: 'boolean', default: true } } });
  repoConfig(p, '  jira:\n    project: .inf\n    verify_tls: .nan\n');
  const { faults } = await badSettings(p, 'ready');
  holds(faults[0].message, 'string', '.inf');
  holds(faults[1].message, 'boolean', '.nan');
});

test('The provider\'s section is not a mapping: exactly one fault, for backlog.jira, and none for its required url', async (t) => {
  const p = withPlugin(t, { ...READY, name: 'jira', settings: { url: { type: 'string' } } });
  repoConfig(p, '  jira: https://jira.example.com\n');
  const { faults } = await badSettings(p, 'ready');
  assert.deepEqual(faults.map((f) => f.key), ['backlog.jira']);
  holds(faults[0].message, p.repoConfigFile);
});

test('A tagged value YAML builds as an object, such as a !!timestamp, is no mapping: it replaces the user\'s section, and gives the one fault for backlog.jira', async (t) => {
  for (const value of ['!!timestamp 2026-12-08', '!!set { a: null }', '!!omap [ project: WEB ]']) {
    const p = withPlugin(t, { ...READY, ...JIRA });
    userConfig(p, 'backlog:\n  jira:\n    project: OPS\n');
    repoConfig(p, `  jira: ${value}\n`);
    const { faults } = await badSettings(p, 'ready');
    assert.deepEqual(faults.map((f) => f.key), ['backlog.jira'], value);
    holds(faults[0].message, p.repoConfigFile, 'a value of another kind');
    const check = await p.as('octocat', 'settings', '--check', {});
    assert.deepEqual(badResult(p, check).faults.map((f) => f.key), ['backlog.jira'], value);
  }
});

test('A required setting nobody set: a fault that says it is required, and create is not called', async (t) => {
  const p = withPlugin(t, { ...READY, name: 'jira', settings: { url: { type: 'string' } } });
  const { faults } = await badSettings(p, 'ready');
  assert.deepEqual(faults.map((f) => f.key), ['backlog.jira.url']);
  holds(faults[0].message, 'required');
});

test('A required setting that is set: ready calls create with its url', async (t) => {
  const p = withPlugin(t, { ...READY, name: 'jira', settings: { url: { type: 'string' } } });
  repoConfig(p, '  jira:\n    url: https://jira.example.com\n');
  assert.deepEqual(await readySettings(p), { url: 'https://jira.example.com' });
});

test('Several faults: url, then page_size, in the order the plugin declares them', async (t) => {
  const p = withPlugin(t, { ...READY, name: 'jira', settings: { url: { type: 'string' }, page_size: { type: 'integer' } } });
  repoConfig(p, '  jira:\n    page_size: "20"\n');
  const { message, faults } = await badSettings(p, 'ready');
  assert.deepEqual(faults.map((f) => f.key), ['backlog.jira.url', 'backlog.jira.page_size']);
  holds(message, '2');
});

test('Every command that builds the adapter fails on a bad setting, before any backend command', async (t) => {
  const p = withPlugin(t, { ...READY, name: 'jira', settings: { url: { type: 'string' } } });
  write(`${p.repo}/body.md`, 'body');
  for (const args of [['item', 'ACME-1'], ['claim', 'ACME-1'], ['release', 'ACME-1', '--claim', 'x'], ['complete', 'ACME-1'], ['where'], ['parents'], ['list'],
    ['find', 'word'], ['waves', '--only', 'ACME-1'], ['add', 'ACME-1'], ['create', '--title', 'T', '--body-file', 'body.md', '--kind', 'Story'],
    ['supersede', 'ACME-1', '--by', 'ACME-2', '--reason', 'r'], ['thread', 'ACME-1'], ['comment', 'ACME-1', '--body-file', 'body.md']]) {
    const { faults } = await badSettings(p, ...args);
    assert.deepEqual(faults.map((f) => f.key), ['backlog.jira.url'], args.join(' '));
  }
});

test('key still answers', async (t) => {
  const p = withPlugin(t, { name: 'jira', settings: { url: { type: 'string' } } });
  const result = await p.lets('key', 'ACME-12');
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stdout, '{"key":"ACME-12","label":"ACME-12"}\n');
});

test('The help still answers', async (t) => {
  const p = withPlugin(t, { name: 'jira', settings: { url: { type: 'string' } } });
  const result = await p.lets('--help');
  assert.equal(result.code, 0, result.output);
});

test('A usage error stays a usage error', async (t) => {
  const p = withPlugin(t, { name: 'jira', settings: { url: { type: 'string' } } });
  const result = await p.lets('claim');
  assert.equal(result.code, 2, result.output);
  assert.equal(result.stdout, '');
});

test('A key that is not the provider\'s is still not-found first', async (t) => {
  const p = withPlugin(t, { name: 'jira', settings: { url: { type: 'string' } } });
  const result = await p.lets('item', '136');
  assert.equal(result.code, 1, result.output);
  assert.equal(p.json(result).error, 'not-found');
});

test('A plugin\'s unmarked does not fail for a bad setting', async (t) => {
  const p = withPlugin(t, { name: 'jira', settings: { url: { type: 'string' } } });
  const result = await p.lets('unmarked');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result), { unmarked: [] });
});

test('A key under backlog.github, or a backlog.github that is not a mapping, stops no GitHub command', async (t) => {
  for (const yaml of ['  github:\n    project: Roadmap\n', '  github: disabled\n']) {
    const b = backlog(t, LOOKUP_ONE, { repoConfig: `version: 4\nbacklog:\n${yaml}` });
    const result = await b.lets('where');
    assert.equal(result.code, 0, result.output);
    assert.equal(b.json(result).title, PROJECT.title);
  }
});

const TOKEN = { name: 'jira', settings: { token_env: { type: 'secret', default: 'JIRA_TOKEN' } } };

test('The default variable is set: create receives its value, and neither stdout nor stderr holds it', async (t) => {
  const p = withPlugin(t, { ...READY, ...TOKEN });
  const result = await p.as('octocat', 'ready', { JIRA_TOKEN: 's3cr3t' });
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(created(p), [{ token_env: 's3cr3t' }]);
  assert.ok(!result.output.includes('s3cr3t'), result.output);
});

test('The config names another variable: create receives that variable\'s value', async (t) => {
  const p = withPlugin(t, { ...READY, ...TOKEN });
  repoConfig(p, '  jira:\n    token_env: OPS_JIRA_TOKEN\n');
  const result = await p.as('octocat', 'ready', { JIRA_TOKEN: undefined, OPS_JIRA_TOKEN: 't0k3n' });
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(created(p), [{ token_env: 't0k3n' }]);
  assert.ok(!result.output.includes('t0k3n'), result.output);
});

test('The variable is unset: claim fails with a fault naming JIRA_TOKEN, and create is not called', async (t) => {
  const p = withPlugin(t, { ...READY, ...TOKEN });
  const { faults } = badResult(p, await p.as('octocat', 'claim', 'ACME-1', { JIRA_TOKEN: undefined }));
  assert.deepEqual(faults.map((f) => f.key), ['backlog.jira.token_env']);
  holds(faults[0].message, 'JIRA_TOKEN', 'unset');
});

test('An empty variable is unset too', async (t) => {
  const p = withPlugin(t, { ...READY, ...TOKEN });
  const { faults } = badResult(p, await p.as('octocat', 'ready', { JIRA_TOKEN: '' }));
  holds(faults[0].message, 'JIRA_TOKEN', 'unset');
});

test('A variable name the environment only inherits, such as constructor, is unset', async (t) => {
  const p = withPlugin(t, { ...READY, ...TOKEN });
  repoConfig(p, '  jira:\n    token_env: constructor\n');
  const { faults } = badResult(p, await p.as('octocat', 'ready', { JIRA_TOKEN: 'unused', constructor: undefined }));
  assert.deepEqual(faults.map((f) => f.key), ['backlog.jira.token_env']);
  holds(faults[0].message, 'constructor', 'unset', p.repoConfigFile);
});

test('A secret that is not a variable name: a fault naming .lets/config.yaml that never quotes the value', async (t) => {
  const p = withPlugin(t, { ...READY, ...TOKEN });
  repoConfig(p, '  jira:\n    token_env: abc 123\n');
  const result = await p.as('octocat', 'ready', { JIRA_TOKEN: 'unused' });
  const { faults } = badResult(p, result);
  assert.deepEqual(faults.map((f) => f.key), ['backlog.jira.token_env']);
  holds(faults[0].message, p.repoConfigFile, 'must name an environment variable');
  assert.ok(!result.output.includes('abc 123'), result.output);
});

test('A secret\'s value of another type, .nan included, is a fault that quotes nothing', async (t) => {
  for (const [yaml, hidden] of [['.nan', ['.nan', 'NaN']], ['12345', ['12345']], ['true', ['true']], ['[tok-a1]', ['tok-a1', 'a list']]] as const) {
    const p = withPlugin(t, { ...READY, ...TOKEN });
    repoConfig(p, `  jira:\n    token_env: ${yaml}\n`);
    const result = await p.as('octocat', 'ready', { JIRA_TOKEN: 'unused' });
    const { faults } = badResult(p, result);
    holds(faults[0].message, p.repoConfigFile, 'must name an environment variable');
    for (const text of hidden) assert.ok(!faults[0].message.includes(text), `${text} in ${faults[0].message}`);
  }
});

test('A secret with no default: a fault that says it is required', async (t) => {
  const p = withPlugin(t, { ...READY, name: 'jira', settings: { token_env: { type: 'secret' } } });
  const { faults } = badResult(p, await p.as('octocat', 'ready', { JIRA_TOKEN: 'set-but-unnamed' }));
  assert.deepEqual(faults.map((f) => f.key), ['backlog.jira.token_env']);
  holds(faults[0].message, 'required');
});

const TOK = 'tok-9f3e2a71';

// Asserts that result printed error, with a message that holds
// <JIRA_TOKEN>, that neither stdout nor stderr holds any of hidden, and
// that it exited 1.
function assertRedacted(p: { json(result: LetsResult): any }, result: LetsResult, error: string, ...hidden: string[]) {
  assert.equal(result.code, 1, result.output);
  const out = p.json(result);
  assert.equal(out.error, error, result.output);
  holds(out.message, '<JIRA_TOKEN>');
  for (const text of hidden) assert.ok(!result.output.includes(text), `${text} in ${result.output}`);
}

test('A plugin\'s error holds the secret: listCandidates\'s backend-failed message prints <JIRA_TOKEN>', async (t) => {
  const p = withPlugin(t, { ...READY, ...TOKEN, throws: { listCandidates: { message: `401 for token ${TOK}`, code: 'backend-failed' } } });
  assertRedacted(p, await p.as('octocat', 'ready', { JIRA_TOKEN: TOK }), 'backend-failed', TOK);
});

test('create throws the secret: its backend-failed message prints <JIRA_TOKEN>', async (t) => {
  const p = withPlugin(t, { ...READY, ...TOKEN, throws: { create: { message: `login failed for ${TOK}`, code: 'backend-failed' } } });
  assertRedacted(p, await p.as('octocat', 'ready', { JIRA_TOKEN: TOK }), 'backend-failed', TOK);
});

test('create throws the secret in a plain error: it prints as backend-failed with <JIRA_TOKEN>', async (t) => {
  const p = withPlugin(t, { ...READY, ...TOKEN, throws: { create: { message: `login failed for ${TOK}` } } });
  assertRedacted(p, await p.as('octocat', 'ready', { JIRA_TOKEN: TOK }), 'backend-failed', TOK);
});

test('Two secrets that overlap: denied xyz123abc prints denied <JIRA_TOKEN><JIRA_USER>', async (t) => {
  const p = withPlugin(t, {
    ...READY, name: 'jira',
    settings: { token_env: { type: 'secret', default: 'JIRA_TOKEN' }, user_env: { type: 'secret', default: 'JIRA_USER' } },
    throws: { listCandidates: { message: 'denied xyz123abc', code: 'backend-failed' } },
  });
  const result = await p.as('octocat', 'ready', { JIRA_TOKEN: 'xyz123', JIRA_USER: '123abc' });
  assert.equal(result.code, 1, result.output);
  assert.deepEqual(p.json(result), { error: 'backend-failed', message: 'denied <JIRA_TOKEN><JIRA_USER>' });
  assert.equal(result.stderr, '');
});

test('A failed write holds the secret: claim\'s failed assign prints <JIRA_TOKEN>', async (t) => {
  const p = withPlugin(t, { ...READY, ...TOKEN, throws: { assignSelf: { message: `403 for token ${TOK}` } } });
  const result = await p.as('octocat', 'claim', 'ACME-1', { JIRA_TOKEN: TOK });
  assert.equal(result.code, 0, result.output);
  const out = p.json(result);
  assert.equal(out.result, 'failed');
  assert.equal(out.write, 'assign');
  holds(out.message, '<JIRA_TOKEN>');
  assert.ok(!result.output.includes(TOK), result.output);
});

test('A failed close holds the secret: complete prints { result: failed, message } with <JIRA_TOKEN> and no write', async (t) => {
  const p = withPlugin(t, { ...READY, ...TOKEN, throws: { complete: { message: `500 for token ${TOK}` } } });
  const result = await p.as('octocat', 'complete', 'ACME-1', { JIRA_TOKEN: TOK });
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result), { result: 'failed', message: '500 for token <JIRA_TOKEN>' });
  assert.ok(!result.output.includes(TOK), result.output);
});

// A plugin module named jira that declares token_env, a secret whose
// default is JIRA_TOKEN, and whose create is body.
const tokenPlugin = (create: string) => `export default {
  apiVersion: 1, description: 'a plugin', name: 'jira',
  settings: { token_env: { type: 'secret', default: 'JIRA_TOKEN' } },
  parseKey: (text) => (/^ACME-[0-9]+$/.test(text) ? { key: text, label: text } : null),
  compareKeys: (a, b) => (a < b ? -1 : a > b ? 1 : 0),
  create: ${create},
};\n`;

// Runs lets backlog args in b's repository with env added.
const runIn = (b: { repo: string; configFile: string }, env: Record<string, string | undefined>, ...args: string[]) =>
  runLets(['backlog', ...args], { cwd: b.repo, env: { XDG_CONFIG_HOME: dirname(dirname(b.configFile)), ...env } });

test('A secret with a line break: neither line reaches stdout or stderr when an adapter getter throws it', async (t) => {
  const b = withModule(t, tokenPlugin('async (io, cwd, settings) => ({ get listCandidates() { throw new Error(settings.token_env); } })'));
  const result = await runIn(b, { JIRA_TOKEN: 'private-header\nprivate-body' }, 'ready');
  assertRedacted(b, result, 'backend-failed', 'private-header', 'private-body');
});

test('An escaped secret: a token holding a quote that create returns is removed as JSON escapes it', async (t) => {
  const b = withModule(t, tokenPlugin('async (io, cwd, settings) => settings.token_env'));
  const result = await runIn(b, { JIRA_TOKEN: 'tok"9f3e' }, 'ready');
  assertRedacted(b, result, 'backend-failed', '9f3e');
  const { message } = b.json(result);
  assert.ok(!message.includes('tok"9f3e') && !message.includes('tok\\"9f3e'), message);
});

test('A short secret leaves a key alone: a secret of 1 beside the ready key ACME-1', async (t) => {
  const p = withPlugin(t, { ...READY, ...TOKEN });
  const result = await p.as('octocat', 'ready', { JIRA_TOKEN: '1' });
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result).issues.map((i: { key: string }) => i.key), ['ACME-1']);
});

test('A secret is removed from the message of a not-found error too, and from no other field', async (t) => {
  const p = withPlugin(t, { ...READY, ...TOKEN });
  const result = await p.as('octocat', 'item', 'ACME-1', { JIRA_TOKEN: 'ACME' });
  assert.equal(result.code, 1, result.output);
  assert.deepEqual(p.json(result), { error: 'not-found', message: '<JIRA_TOKEN>-1 does not exist' });
});

// Runs lets backlog settings with env, and returns what it printed, once
// it checked that it exited 0 and ran no create, adapter method or gh.
async function shownSettings(p: PluginRepo, env: Record<string, string | undefined> = {}, ...args: string[]): Promise<{ provider: string; settings: Record<string, unknown>[] }> {
  const result = await p.as('octocat', 'settings', ...args, env);
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(created(p), []);
  assert.deepEqual(p.methods(), []);
  assert.deepEqual(p.calls(), []);
  return p.json(result);
}

test('Defaults and overrides: settings shows each setting in order, with its type, value and where it came from', async (t) => {
  const p = withPlugin(t, { ...READY, name: 'jira', settings: { url: { type: 'string' }, project: { type: 'string', default: 'ACME' }, token_env: { type: 'secret', default: 'JIRA_TOKEN' } } });
  repoConfig(p, '  jira:\n    url: https://jira.example.com\n');
  const result = await p.as('octocat', 'settings', { JIRA_TOKEN: 's3cr3t' });
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result), {
    provider: './jira.mjs',
    settings: [
      { key: 'url', type: 'string', value: 'https://jira.example.com', from: p.repoConfigFile },
      { key: 'project', type: 'string', value: 'ACME', from: 'default' },
      { key: 'token_env', type: 'secret', value: 'JIRA_TOKEN', from: 'default', set: true },
    ],
  });
  assert.ok(!result.output.includes('s3cr3t'), result.output);
  assert.deepEqual(created(p), []);
  assert.deepEqual(p.methods(), []);
});

test('settings shows a required setting nobody set as null, and an unset secret variable as set false', async (t) => {
  const p = withPlugin(t, { name: 'jira', settings: { url: { type: 'string' }, token_env: { type: 'secret', default: 'JIRA_TOKEN' }, user_env: { type: 'secret' }, verify_tls: { type: 'boolean', default: true } } });
  userConfig(p, 'backlog:\n  jira:\n    verify_tls: false\n');
  const { settings } = await shownSettings(p, { JIRA_TOKEN: undefined });
  assert.deepEqual(settings, [
    { key: 'url', type: 'string', value: null, from: 'default' },
    { key: 'token_env', type: 'secret', value: 'JIRA_TOKEN', from: 'default', set: false },
    { key: 'user_env', type: 'secret', value: null, from: 'default', set: false },
    { key: 'verify_tls', type: 'boolean', value: false, from: p.configFile },
  ]);
});

test('A bad value is shown, not refused: page_size "20" from .lets/config.yaml', async (t) => {
  const p = withPlugin(t, PAGE_SIZE);
  repoConfig(p, '  jira:\n    page_size: "20"\n');
  const { settings } = await shownSettings(p);
  assert.deepEqual(settings, [{ key: 'page_size', type: 'integer', value: '20', from: p.repoConfigFile }]);
});

test('A list is shown as null: a list that holds itself prints one JSON object', async (t) => {
  const p = withPlugin(t, PAGE_SIZE);
  repoConfig(p, '  jira:\n    page_size: &loop [*loop]\n');
  const { settings } = await shownSettings(p);
  assert.deepEqual(settings, [{ key: 'page_size', type: 'integer', value: null, from: p.repoConfigFile }]);
});

test('A number that is not finite is shown as null, from the file, not default', async (t) => {
  const p = withPlugin(t, PAGE_SIZE);
  repoConfig(p, '  jira:\n    page_size: .inf\n');
  const { settings } = await shownSettings(p);
  assert.deepEqual(settings, [{ key: 'page_size', type: 'integer', value: null, from: p.repoConfigFile }]);
});

test('A pasted token is not shown: value null, set false, from the user\'s lets config', async (t) => {
  const p = withPlugin(t, { name: 'jira', settings: { token_env: { type: 'secret' } } });
  userConfig(p, 'backlog:\n  jira:\n    token_env: abc 123\n');
  const result = await p.as('octocat', 'settings', { JIRA_TOKEN: undefined });
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result).settings, [{ key: 'token_env', type: 'secret', value: null, from: p.configFile, set: false }]);
  assert.ok(!result.output.includes('abc 123'), result.output);
});

test('settings with a section that is not a mapping shows every setting as unset', async (t) => {
  const p = withPlugin(t, { name: 'jira', settings: { url: { type: 'string' }, project: { type: 'string', default: 'ACME' } } });
  repoConfig(p, '  jira: https://jira.example.com\n');
  const { settings } = await shownSettings(p);
  assert.deepEqual(settings, [
    { key: 'url', type: 'string', value: null, from: 'default' },
    { key: 'project', type: 'string', value: 'ACME', from: 'default' },
  ]);
});

test('A plugin with no settings field shows no settings', async (t) => {
  const p = withPlugin(t, { name: 'Jira Server' });
  assert.deepEqual(await shownSettings(p), { provider: './jira.mjs', settings: [] });
});

test('GitHub: settings prints {"provider":"github","settings":[]} and runs no gh command, with no linked Project', async (t) => {
  for (const config of [undefined, 'version: 4\nbacklog:\n  github:\n    project: Roadmap\n']) {
    const b = backlog(t, [], { repoConfig: config });
    const result = await b.lets('settings');
    assert.equal(result.code, 0, result.output);
    assert.equal(result.stdout, '{"provider":"github","settings":[]}\n');
    assert.deepEqual(b.calls(), []);
  }
});

test('A provider lets cannot use: settings returns unknown-backlog-provider', async (t) => {
  const b = backlog(t, [], { repoConfig: 'version: 4\nbacklog:\n  provider: ./missing.mjs\n' });
  const result = await b.lets('settings');
  assert.equal(result.code, 1, result.output);
  assert.equal(b.json(result).error, 'unknown-backlog-provider');
});

const PROJECT_ONLY = { name: 'jira', settings: { project: { type: 'string', default: 'ACME' } } };

test('A null section in the repository\'s lets config: settings --check prints {"provider":"github","settings":[]}, with or without a backlog mapping in the user\'s', async (t) => {
  for (const user of [undefined, 'version: 4\nbacklog: {}\n']) {
    const b = backlog(t, [], { config: user, repoConfig: 'version: 4\nbacklog:\n  github: null\n' });
    const result = await b.lets('settings', '--check');
    assert.equal(result.code, 0, result.output);
    assert.equal(result.stdout, '{"provider":"github","settings":[]}\n');
    assert.deepEqual(b.calls(), []);
  }
});

test('A null unknown key in the repository\'s lets config: settings --check reports no fault, with or without a jira mapping in the user\'s', async (t) => {
  for (const user of [null, 'backlog:\n  jira: {}\n']) {
    const p = withPlugin(t, PROJECT_ONLY);
    if (user !== null) userConfig(p, user);
    repoConfig(p, '  jira:\n    board: null\n');
    const { settings } = await shownSettings(p, {}, '--check');
    assert.deepEqual(settings, [{ key: 'project', type: 'string', value: 'ACME', from: 'default' }]);
  }
});

test('Another provider\'s settings are ignored by settings --check, and GitHub still reads its Project', async (t) => {
  const b = backlog(t, LOOKUP_ONE, { config: 'version: 4\nbacklog:\n  jira:\n    project: 7\n' });
  const check = await b.lets('settings', '--check');
  assert.equal(check.code, 0, check.output);
  assert.equal(check.stdout, '{"provider":"github","settings":[]}\n');
  const where = await b.lets('where');
  assert.equal(where.code, 0, where.output);
  assert.equal(b.json(where).title, PROJECT.title);
});

test('The check reports an unknown key: backlog.jira.board names .lets/config.yaml, says jira declares no such setting, and never quotes its value', async (t) => {
  const p = withPlugin(t, PROJECT_ONLY);
  repoConfig(p, '  jira:\n    board: tok-quiet-77\n');
  const result = await p.as('octocat', 'settings', '--check', {});
  const { faults } = badResult(p, result);
  assert.deepEqual(faults.map((f) => f.key), ['backlog.jira.board']);
  holds(faults[0].message, p.repoConfigFile, 'jira backlog provider declares no such setting');
  assert.ok(!result.output.includes('tok-quiet-77'), result.output);
});

test('Every fault at once: url, token_env and board, in that order, with no backend command', async (t) => {
  const p = withPlugin(t, { name: 'jira', settings: { url: { type: 'string' }, token_env: { type: 'secret', default: 'JIRA_TOKEN' } } });
  repoConfig(p, '  jira:\n    board: 12\n');
  const { faults } = badResult(p, await p.as('octocat', 'settings', '--check', { JIRA_TOKEN: undefined }));
  assert.deepEqual(faults.map((f) => f.key), ['backlog.jira.url', 'backlog.jira.token_env', 'backlog.jira.board']);
});

test('An unknown key that holds a dot: the fault for legacy.flag names the user\'s file, and the fault for legacy names .lets/config.yaml', async (t) => {
  const p = withPlugin(t, PROJECT_ONLY);
  userConfig(p, 'backlog:\n  jira:\n    "legacy.flag": true\n');
  repoConfig(p, '  jira:\n    legacy:\n      flag: false\n');
  const { faults } = badResult(p, await p.as('octocat', 'settings', '--check', {}));
  assert.equal(faults.length, 2);
  const flag = faults.find((f) => f.key === 'backlog.jira.legacy.flag')!;
  const legacy = faults.find((f) => f.key === 'backlog.jira.legacy')!;
  holds(flag.message, p.configFile);
  assert.ok(!flag.message.includes(p.repoConfigFile), flag.message);
  holds(legacy.message, p.repoConfigFile);
});

test('No fault: settings --check prints the same object settings prints', async (t) => {
  const p = withPlugin(t, { name: 'jira', settings: { url: { type: 'string' }, page_size: { type: 'integer', default: 50 }, token_env: { type: 'secret', default: 'JIRA_TOKEN' } } });
  repoConfig(p, '  jira:\n    url: https://jira.example.com\n    page_size: 20\n');
  const env = { JIRA_TOKEN: 'tok-a' };
  const plain = await p.as('octocat', 'settings', env);
  const checked = await p.as('octocat', 'settings', '--check', env);
  assert.equal(checked.code, 0, checked.output);
  assert.equal(checked.stdout, plain.stdout);
  assert.deepEqual(created(p), []);
});

test('The GitHub check reports a key under backlog.github as its one fault', async (t) => {
  const b = backlog(t, [], { repoConfig: 'version: 4\nbacklog:\n  github:\n    project: Roadmap\n' });
  const result = await b.lets('settings', '--check');
  assert.equal(result.code, 1, result.output);
  const out = b.json(result);
  assert.equal(out.error, 'bad-backlog-settings');
  assert.deepEqual(out.faults.map((f: { key: string }) => f.key), ['backlog.github.project']);
  assert.deepEqual(b.calls(), []);
});

test('The GitHub check reports a backlog.github that is not a mapping as one fault, for backlog.github', async (t) => {
  const b = backlog(t, [], { repoConfig: 'version: 4\nbacklog:\n  github: disabled\n' });
  const result = await b.lets('settings', '--check');
  assert.equal(result.code, 1, result.output);
  const out = b.json(result);
  assert.deepEqual(out.faults.map((f: { key: string }) => f.key), ['backlog.github']);
  assert.ok(!out.faults[0].message.includes('disabled'), out.faults[0].message);
  assert.deepEqual(b.calls(), []);
});

test('A variable name the environment only inherits: settings --check names constructor and says it is unset', async (t) => {
  const p = withPlugin(t, { name: 'jira', settings: { token_env: { type: 'secret' } } });
  repoConfig(p, '  jira:\n    token_env: constructor\n');
  const { faults } = badResult(p, await p.as('octocat', 'settings', '--check', { constructor: undefined }));
  assert.deepEqual(faults.map((f) => f.key), ['backlog.jira.token_env']);
  holds(faults[0].message, 'constructor', 'unset');
});

test('A number that is not finite for a secret: settings --check says it must name an environment variable, and never names .nan', async (t) => {
  const p = withPlugin(t, { name: 'jira', settings: { token_env: { type: 'secret' } } });
  repoConfig(p, '  jira:\n    token_env: .nan\n');
  const { faults } = badResult(p, await p.as('octocat', 'settings', '--check', {}));
  holds(faults[0].message, p.repoConfigFile, 'must name an environment variable');
  assert.ok(!faults[0].message.includes('.nan') && !faults[0].message.includes('NaN'), faults[0].message);
});

test('A maintainer looks up a plugin\'s settings: the README\'s lets config section has a backlog.<name> example, settings --check and the secret rule', () => {
  const readme = readFileSync(join(repo, 'README.md'), 'utf8');
  const start = readme.indexOf('### Set up delegation');
  const end = readme.indexOf('### The resolvers');
  assert.ok(start !== -1 && end > start, 'the lets config section is missing');
  const section = readme.slice(start, end);
  holds(section, '`backlog.<name>`', '`lets backlog settings --check`');
  assert.match(section, /```yaml\nversion: 4\nbacklog:\n(?: {2}provider: [^\n]+\n)? {2}jira:\n {4}[a-z_]+: [^\n]+\n/);
  assert.match(section.replace(/\s+/g, ' '), /A secret setting, such as `token_env`, holds the name of an environment variable, never the secret\./);
});
