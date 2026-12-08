// Backlog provider settings, run as a program: a backlog provider plugin
// declares its settings, the lets config sets them under backlog.<name>,
// and lets backlog checks them, passes them to create, and shows them. The
// fake plugin reads its name and settings from its JSON, and logs the
// settings its create received, so a test sees them without a backend.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LetsResult } from '../support/lets.ts';
import { backlog, LOOKUP_ONE, PROJECT } from './github.ts';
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
