// Backlog provider settings, run as a program: a backlog provider plugin
// declares its settings, the lets config sets them under backlog.<name>,
// and lets backlog checks them, passes them to create, and shows them. The
// fake plugin reads its name and settings from its JSON, and logs the
// settings its create received, so a test sees them without a backend.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LetsResult } from '../support/lets.ts';
import { candidate, type LogEntry, type PluginRepo, withPlugin } from './plugin.ts';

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
