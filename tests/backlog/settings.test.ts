// Backlog provider settings, run as a program: a backlog provider plugin
// declares its settings, the lets config sets them under backlog.<name>,
// and lets backlog checks them, passes them to create, and shows them. The
// fake plugin reads its name and settings from its JSON, and logs the
// settings its create received, so a test sees them without a backend.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LetsResult } from '../support/lets.ts';
import { candidate, type LogEntry, type PluginRepo, withPlugin, write } from './plugin.ts';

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
