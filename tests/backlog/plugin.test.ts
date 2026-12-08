// A backlog provider plugin, run as a program: the lets config names the
// fake plugin, copied into the test repository as JavaScript, by a path or
// as a package, and lets backlog runs through it. The plugin logs its load,
// each parseKey and each adapter call, so a test sees what ran.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { runLets, sharedState, tempDir } from '../support/lets.ts';
import { itemList, json, LOOKUP_ONE } from './github.ts';
import { candidate, item, withModule, withPlugin, write } from './plugin.ts';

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
const exporting = (fields: string) => `export default { apiVersion: 1, description: 'a plugin', parseKey: () => null, compareKeys: () => 0, create: async () => { throw new Error('create ran'); }, ${fields} };\n`;

const unusable = [
  { name: 'throws while it loads', source: 'throw new Error(\'boom\');\n', named: ['boom'] },
  { name: 'throws a value with no prototype while it loads', source: 'throw Object.create(null);\n', named: ['cannot be read'] },
  { name: 'has no default export', source: 'export const provider = {};\n', named: ['no default export'] },
  { name: 'has a default export that is not an object', source: 'export default 7;\n', named: ['default export'] },
  { name: 'has apiVersion 2', source: exporting('apiVersion: 2'), named: ['apiVersion', '2', '1'] },
  { name: 'has apiVersion "1"', source: exporting('apiVersion: \'1\''), named: ['apiVersion', '"1"'] },
  { name: 'has no apiVersion', source: exporting('apiVersion: undefined'), named: ['apiVersion'] },
  { name: 'has an empty description', source: exporting('description: \'\''), named: ['description'] },
  { name: 'has no parseKey', source: exporting('parseKey: undefined'), named: ['parseKey'] },
  { name: 'has no create', source: exporting('create: undefined'), named: ['create'] },
  { name: 'has no compareKeys', source: exporting('compareKeys: undefined'), named: ['compareKeys'] },
  { name: 'has a compareKeys that is not a function', source: exporting('compareKeys: 1'), named: ['compareKeys'] },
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

test('a parseKey that throws a value with no prototype is backend-failed, naming the module and parseKey', async (t) => {
  const b = withModule(t, exporting('parseKey: () => { throw Object.create(null); }'));
  const result = await b.lets('key', 'ACME-12');
  assert.equal(result.code, 1, result.output);
  assert.deepEqual(b.json(result), { error: 'backend-failed', message: './plugin.mjs: parseKey: the error cannot be read' });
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

// The error lets backlog printed, after checking it exited 1.
async function failsWith(p: ReturnType<typeof withPlugin>, args: string[], error: string, named: string[]): Promise<string> {
  const result = await p.lets(...args);
  assert.equal(result.code, 1, result.output);
  const out = p.json(result);
  assert.equal(out.error, error, out.message);
  for (const text of named) assert.ok(out.message.includes(text), `${text}: ${out.message}`);
  return out.message;
}

test('a title that is not a string is backend-failed, naming the module, readItem and title', async (t) => {
  const p = withPlugin(t, { items: { 'ACME-12': item('ACME-12', { title: 42 }) } });
  await failsWith(p, ['item', 'ACME-12'], 'backend-failed', ['./jira.mjs', 'readItem', 'title']);
});

test('an adapter with a method missing is backend-failed when create returns, naming the module and the method', async (t) => {
  const p = withPlugin(t, { leaveOut: ['claims'] });
  await failsWith(p, ['claim', 'ACME-12'], 'backend-failed', ['./jira.mjs', 'claims']);
  assert.deepEqual(p.methods(), []);
});

test('a state that is neither OPEN nor CLOSED is backend-failed, naming the module, readItem and state', async (t) => {
  const blocker = { key: 'ACME-1', label: 'ACME-1', title: 'issue ACME-1', url: 'https://jira.example/ACME-1', state: 'Open' };
  const p = withPlugin(t, { items: { 'ACME-12': item('ACME-12', { blockedBy: [blocker] }) } });
  await failsWith(p, ['item', 'ACME-12'], 'backend-failed', ['./jira.mjs', 'readItem', 'state']);
  const closed = withPlugin(t, { items: { 'ACME-12': item('ACME-12', { state: 'Done' }) } });
  await failsWith(closed, ['item', 'ACME-12'], 'backend-failed', ['readItem', 'state']);
});

test('waves keeps a plugin\'s open blocker', async (t) => {
  const blocker = { key: 'ACME-1', label: 'ACME-1', title: 'issue ACME-1', url: 'https://jira.example/ACME-1', state: 'OPEN' };
  const p = withPlugin(t, {
    items: {
      'ACME-1': item('ACME-1', { body: '- **Relevant code**: `src/a.ts`\n' }),
      'ACME-2': item('ACME-2', { body: '- **Relevant code**: `src/b.ts`\n', blockedBy: [blocker] }),
    },
  });
  const result = await p.lets('waves', '--only', 'ACME-1,ACME-2');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result).waves, [
    { stories: [{ key: 'ACME-1', label: 'ACME-1', waitsFor: null, reason: null }] },
    { stories: [{ key: 'ACME-2', label: 'ACME-2', waitsFor: { key: 'ACME-1', label: 'ACME-1' }, reason: 'blocked by ACME-1' }] },
  ]);
});

test('a field the declaration file does not give, such as a bigint, never reaches the output', async (t) => {
  const p = withPlugin(t, { items: { 'ACME-12': item('ACME-12') }, extra: ['readItem'] });
  const result = await p.lets('item', 'ACME-12');
  assert.equal(result.code, 0, result.output);
  assert.ok(!result.stdout.includes('jiraId'), result.stdout);
  assert.equal(p.json(result).key, 'ACME-12');
});

test('a result field from createIssue never changes the result lets sets', async (t) => {
  const created = { key: 'ACME-100', label: 'ACME-100', url: 'https://jira.example/ACME-100', set: [], result: 'oops' };
  const p = withPlugin(t, { created });
  write(join(p.repo, 'body.md'), 'The body.\n');
  const result = await p.lets('create', '--title', 'New work', '--body-file', 'body.md', '--kind', 'Story');
  assert.equal(result.code, 0, result.output);
  assert.ok(!result.stdout.includes('oops'), result.stdout);
  assert.deepEqual(p.json(result), { result: 'created', key: 'ACME-100', label: 'ACME-100', url: 'https://jira.example/ACME-100' });
});

const keyCases: [string, string, Record<string, unknown>, string[], string[]][] = [
  ['an empty key from listCandidates', 'ready', { candidates: [candidate('')] }, ['listCandidates'], []],
  ['a key with a comma from listCandidates', 'ready', { candidates: [candidate('OPS,42')] }, ['listCandidates', 'OPS,42'], []],
  ['a key with a NUL character from listCandidates', 'ready', { candidates: [candidate('OPS\u000042')] }, ['listCandidates'], []],
  ['a blocker key with white space from listCandidates', 'ready', { candidates: [candidate('ACME-1', { free: false, blockers: ['ACME-2 '] })] }, ['listCandidates'], []],
  ['a parent key with white space at one end from readItem', 'item', { items: { 'ACME-12': item('ACME-12', { parent: { key: ' ACME-1', label: 'ACME-1', title: 't', url: 'u', body: '' } }) } }, ['readItem', 'parent.key'], ['ACME-12']],
  ['a key with a comma from parseKey', 'item', { parsed: { 'ACME-12': { key: 'ACME,12', label: 'ACME-12' } } }, ['parseKey'], ['ACME-12']],
];

for (const [name, command, fake, named, args] of keyCases) {
  test(`${name} is backend-failed, naming the module, the method and the key`, async (t) => {
    const p = withPlugin(t, fake);
    await failsWith(p, [command, ...args], 'backend-failed', ['./jira.mjs', ...named]);
  });
}

const claimCases: [string, unknown[], string[]][] = [
  ['two claims with one id', [{ id: 7, login: 'alice', token: 'a' }, { id: 7, login: 'bob', token: 'b' }], ['./jira.mjs', 'claims', '7']],
  ['an id that is not a safe integer', [{ id: 2 ** 53, login: 'alice', token: 'a' }], ['claims', 'id']],
  ['an id that is not a whole number', [{ id: 1.5, login: 'alice', token: 'a' }], ['claims', 'id']],
  ['an id that is a string', [{ id: '7', login: 'alice', token: 'a' }], ['claims', 'id']],
  ['a login that is not a string', [{ id: 7, login: null, token: 'a' }], ['claims', 'login']],
];

for (const [name, claims, named] of claimCases) {
  test(`a claims answer with ${name} is backend-failed, and the claim runs no write`, async (t) => {
    const p = withPlugin(t, { claims: { 'ACME-12': claims as never } });
    await failsWith(p, ['claim', 'ACME-12'], 'backend-failed', named);
    assert.deepEqual(p.methods(), ['claims']);
  });
}

const blockerCases: [string, Record<string, unknown>, string[]][] = [
  ['blockers on a free candidate', candidate('ACME-1', { blockers: ['ACME-3'] }), ['--met-blockers', 'ACME-3']],
  ['blockers nobody asked for', candidate('ACME-1', { free: false, blockers: [] }), []],
  ['a mine candidate when the started items were not asked for', candidate('ACME-1', { free: false, mine: true }), []],
  ['a candidate both free and mine', candidate('ACME-1', { mine: true }), ['--started', 'ACME-1']],
  ['an empty blockers on a candidate that is not mine', candidate('ACME-1', { free: false, blockers: [] }), ['--met-blockers', 'ACME-3']],
  ['blockers on a candidate that is not mine, when only the started items were asked for', candidate('ACME-1', { free: false, blockers: ['ACME-3'] }), ['--started', 'ACME-9']],
];

for (const [name, given, options] of blockerCases) {
  test(`${name} is backend-failed, naming the candidate`, async (t) => {
    const p = withPlugin(t, { candidates: [given] });
    await failsWith(p, ['ready', ...options], 'backend-failed', ['./jira.mjs', 'listCandidates', 'ACME-1']);
  });
}

test('candidates that keep the meaning of blockers pass, and ready applies its rules to them', async (t) => {
  const p = withPlugin(t, {
    candidates: [
      candidate('ACME-1', { priority: 'Must' }),
      candidate('ACME-2', { free: false, blockers: ['ACME-3'] }),
      candidate('ACME-4', { free: false, mine: true, blockers: [], status: 'In Progress' }),
      candidate('ACME-5', { free: false, blockers: null }),
    ],
  });
  const result = await p.lets('ready', '--met-blockers', 'ACME-3', '--started', 'ACME-4');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result).issues.map((i: { key: string }) => i.key), ['ACME-1', 'ACME-2', 'ACME-4']);
});

test('a plugin that finds several backlogs keeps the projects, each with its title and url only', async (t) => {
  const projects = [{ title: 'Ops', url: 'https://jira.example/ops', id: 1 }, { title: 'Web', url: 'https://jira.example/web' }];
  const p = withPlugin(t, { throws: { create: { message: '2 boards match', code: 'several-backlogs', projects } } });
  const result = await p.lets('where');
  assert.equal(result.code, 1, result.output);
  assert.equal(result.stdout, '{"error":"several-backlogs","message":"2 boards match","projects":[{"title":"Ops","url":"https://jira.example/ops"},{"title":"Web","url":"https://jira.example/web"}]}\n');
});

test('a several-backlogs error with no projects is backend-failed, naming the module and projects', async (t) => {
  const p = withPlugin(t, { throws: { create: { message: '2 boards match', code: 'several-backlogs' } } });
  await failsWith(p, ['where'], 'backend-failed', ['./jira.mjs', 'projects']);
  const bad = withPlugin(t, { throws: { create: { message: '2 boards match', code: 'several-backlogs', projects: [{ title: 'Ops' }] } } });
  await failsWith(bad, ['where'], 'backend-failed', ['./jira.mjs', 'projects']);
});

test('a read that throws not-found keeps its code and message', async (t) => {
  const p = withPlugin(t, { items: {} });
  const result = await p.lets('item', 'ACME-99');
  assert.equal(result.code, 1, result.output);
  assert.deepEqual(p.json(result), { error: 'not-found', message: 'ACME-99 does not exist' });
});

test('a read that throws a plain error is backend-failed, naming the module and holding the message', async (t) => {
  const p = withPlugin(t, { throws: { listCandidates: { message: 'HTTP 503' } } });
  await failsWith(p, ['ready'], 'backend-failed', ['./jira.mjs', 'HTTP 503']);
});

test('a write that throws a plain error is a failed write', async (t) => {
  const p = withPlugin(t, { throws: { assignSelf: { message: 'HTTP 403' } } });
  const result = await p.lets('claim', 'ACME-12');
  assert.equal(result.code, 0, result.output);
  const out = p.json(result);
  assert.equal(out.result, 'failed');
  assert.equal(out.write, 'assign');
  assert.match(out.message, /HTTP 403/);
});

test('a write that throws an error with a code after the claim is posted is a failed write, with the claim token', async (t) => {
  const p = withPlugin(t, { throws: { setStatus: { message: 'HTTP 503', code: 'backend-failed' } } });
  const result = await p.lets('claim', 'ACME-12');
  assert.equal(result.code, 0, result.output);
  const out = p.json(result);
  assert.equal(out.result, 'failed');
  assert.equal(out.write, 'status');
  assert.match(out.message, /HTTP 503/);
  assert.equal(out.claim, p.state().claims!['ACME-12'][0].token);
});

test('complete that cannot read whether the item is done is that error', async (t) => {
  const p = withPlugin(t, { throws: { complete: { message: 'HTTP 503', code: 'backend-failed' } } });
  const result = await p.lets('complete', 'ACME-12');
  assert.equal(result.code, 1, result.output);
  assert.deepEqual(p.json(result), { error: 'backend-failed', message: 'HTTP 503' });
});

test('complete that cannot close the item is a failed write', async (t) => {
  const p = withPlugin(t, { throws: { complete: { message: 'HTTP 504' } } });
  const result = await p.lets('complete', 'ACME-12');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result), { result: 'failed', message: 'HTTP 504' });
});

test('complete whose close times out through lets\'s execFile is a failed write that may have happened', async (t) => {
  const p = withPlugin(t, { close: { cmd: 'sleep', args: ['5'], timeoutMs: 300 } });
  const result = await p.lets('complete', 'ACME-12');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result), { result: 'failed', message: 'timed out; the write may have happened' });
  assert.equal(p.state().completed, undefined);
});

test('two sessions, as two users, that claim one item at once through a plugin have one winner', async (t) => {
  const gates = sharedState(tempDir(t));
  const p = withPlugin(t, { hold: { dir: gates.dir, gate: 'assignees' } });
  const runs = [p.as('alice', 'claim', 'ACME-12'), p.as('bob', 'claim', 'ACME-12')];
  // Both have read that nobody is assigned before either assigns itself.
  await gates.waiting('assignees', 2);
  gates.open('assignees');
  const out = await Promise.all(runs.map(async (run) => {
    const result = await run;
    assert.equal(result.code, 0, result.output);
    return p.json(result);
  }));
  assert.equal(p.methods().filter((method) => method === 'postClaim').length, 2);
  const winner = out.findIndex((o) => o.result === 'claimed');
  assert.notEqual(winner, -1, JSON.stringify(out));
  assert.equal(out.filter((o) => o.result === 'claimed').length, 1, JSON.stringify(out));
  assert.deepEqual(out[1 - winner], { result: 'taken', assignees: [['alice', 'bob'][winner]] });
  // The plugin answers claims newest first: the winner posted the lowest ID.
  const first = p.log().find((entry) => entry.event === 'posted' && entry.id === 1);
  assert.equal(first?.login, ['alice', 'bob'][winner]);
});

test('a claims read that cannot show it saw every claim is that error, and the claim runs no write', async (t) => {
  const p = withPlugin(t, { throws: { claims: { message: 'claims read was incomplete', code: 'backend-failed' } } });
  const result = await p.lets('claim', 'ACME-12');
  assert.equal(result.code, 1, result.output);
  assert.deepEqual(p.json(result), { error: 'backend-failed', message: 'claims read was incomplete' });
  assert.deepEqual(p.methods(), ['claims']);
});

// A valid thread for a plugin's readThread: one comment by a maintainer.
const THREAD = {
  createdAt: '2026-11-03T10:00:00Z',
  lastEditedAt: null,
  comments: [{ url: 'https://jira.example/ACME-12#c1', author: 'alice', bot: false, association: 'MEMBER', createdAt: '2026-11-04T09:00:00Z', lastEditedAt: null, body: 'Split the parser out.' }],
};
const NO_COMMENTS = ['readThread', 'postComment'];

test('a plugin with no comment methods still reads an item', async (t) => {
  const p = withPlugin(t, { items: { 'ACME-12': item('ACME-12') }, leaveOut: NO_COMMENTS });
  const result = await p.lets('item', 'ACME-12');
  assert.equal(result.code, 0, result.output);
  assert.equal(p.json(result).key, 'ACME-12');
});

test('a plugin with no comment methods asked for a thread is unsupported, naming the module and readThread', async (t) => {
  const p = withPlugin(t, { items: { 'ACME-12': item('ACME-12') }, leaveOut: NO_COMMENTS });
  await failsWith(p, ['thread', 'ACME-12'], 'unsupported', ['./jira.mjs', 'readThread']);
  assert.deepEqual(p.methods(), []);
});

test('a plugin with no comment methods asked to post is unsupported, naming the module and postComment, and its adapter gets no call', async (t) => {
  const p = withPlugin(t, { items: { 'ACME-12': item('ACME-12') }, leaveOut: NO_COMMENTS });
  write(join(p.repo, 'reply.md'), 'lets-shape read this thread.\n');
  await failsWith(p, ['comment', 'ACME-12', '--body-file', 'reply.md'], 'unsupported', ['./jira.mjs', 'postComment']);
  assert.deepEqual(p.methods(), []);
  assert.equal(p.state().comments, undefined);
});

test('a plugin with readThread and no postComment is backend-failed on any command, naming the module and postComment', async (t) => {
  const p = withPlugin(t, { leaveOut: ['postComment'] });
  await failsWith(p, ['ready'], 'backend-failed', ['./jira.mjs', 'postComment']);
  assert.deepEqual(p.methods(), []);
});

test('a readThread that is not a function is backend-failed, naming the module and readThread', async (t) => {
  const p = withPlugin(t, { threads: { 'ACME-12': THREAD }, values: { readThread: 42 } });
  await failsWith(p, ['thread', 'ACME-12'], 'backend-failed', ['./jira.mjs', 'readThread']);
  assert.deepEqual(p.methods(), []);
});

test('a plugin with both comment methods reads the thread and posts a comment', async (t) => {
  const p = withPlugin(t, { items: { 'ACME-12': item('ACME-12') }, threads: { 'ACME-12': THREAD } });
  const read = await p.lets('thread', 'ACME-12');
  assert.equal(read.code, 0, read.output);
  assert.deepEqual(p.json(read), THREAD);
  write(join(p.repo, 'reply.md'), 'lets-shape read this thread.\n');
  const posted = await p.lets('comment', 'ACME-12', '--body-file', 'reply.md');
  assert.equal(posted.code, 0, posted.output);
  assert.deepEqual(p.json(posted), { result: 'posted' });
  assert.deepEqual(p.state().comments, { 'ACME-12': ['lets-shape read this thread.\n'] });
});

// THREAD with its first comment's fields replaced by `fields`.
const firstComment = (fields: Record<string, unknown>) => ({ ...THREAD, comments: [{ ...THREAD.comments[0], ...fields }] });

const threadCases: [string, unknown, string][] = [
  ['a bot flag that is not a boolean', firstComment({ bot: 'no' }), 'comments[0].bot'],
  ['an empty edit time', { ...THREAD, lastEditedAt: '' }, 'lastEditedAt'],
  ['a creation time with no time zone', { ...THREAD, createdAt: '2026-11-03T10:00:00' }, 'createdAt'],
  ['a comment\'s creation time that is a date alone', firstComment({ createdAt: '2026-11-04' }), 'comments[0].createdAt'],
  ['a creation time on a day the month does not have', { ...THREAD, createdAt: '2026-02-30T08:00:00Z' }, 'createdAt'],
  ['a comment\'s edit time at hour 24', firstComment({ lastEditedAt: '2026-11-04T24:00:00Z' }), 'comments[0].lastEditedAt'],
  ['an author that is neither a string nor null', firstComment({ author: { login: 'alice' } }), 'comments[0].author'],
  ['comments that are not a list', { ...THREAD, comments: {} }, 'comments'],
];

for (const [name, thread, field] of threadCases) {
  test(`a thread with ${name} is backend-failed, naming the module, readThread and ${field}`, async (t) => {
    const p = withPlugin(t, { threads: { 'ACME-12': thread } });
    const message = await failsWith(p, ['thread', 'ACME-12'], 'backend-failed', ['./jira.mjs', 'readThread', field]);
    assert.ok(!message.includes('Split the parser out'), message);
  });
}

test('a thread keeps the plugin\'s order, and an offset time zone passes', async (t) => {
  const later = { ...THREAD.comments[0], url: 'https://jira.example/ACME-12#c2', createdAt: '2026-11-05T09:00:00+01:00', body: 'second' };
  const earlier = { ...THREAD.comments[0], url: 'https://jira.example/ACME-12#c1', createdAt: '2026-11-04T09:00:00Z', body: 'first' };
  const p = withPlugin(t, { threads: { 'ACME-12': { ...THREAD, comments: [later, earlier] } } });
  const result = await p.lets('thread', 'ACME-12');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result).comments.map((c: { body: string }) => c.body), ['second', 'first']);
});

test('a field the declaration file does not give, on a thread\'s comment, never reaches the output', async (t) => {
  const p = withPlugin(t, { threads: { 'ACME-12': { ...firstComment({ jiraId: 'ACME-C-1' }), sprint: 7 } } });
  const result = await p.lets('thread', 'ACME-12');
  assert.equal(result.code, 0, result.output);
  assert.ok(!result.stdout.includes('jiraId'), result.stdout);
  assert.ok(!result.stdout.includes('sprint'), result.stdout);
  assert.deepEqual(p.json(result), THREAD);
});

test('a thread read that throws not-found keeps its code and message', async (t) => {
  const p = withPlugin(t, { threads: {} });
  const result = await p.lets('thread', 'ACME-99');
  assert.equal(result.code, 1, result.output);
  assert.deepEqual(p.json(result), { error: 'not-found', message: 'ACME-99 does not exist' });
});

test('a post on an item that does not exist is not-found, and postComment gets no call', async (t) => {
  const p = withPlugin(t, { items: {} });
  write(join(p.repo, 'reply.md'), 'lets-shape read this thread.\n');
  const result = await p.lets('comment', 'ACME-99', '--body-file', 'reply.md');
  assert.equal(result.code, 1, result.output);
  assert.equal(p.json(result).error, 'not-found');
  assert.deepEqual(p.methods(), ['readItem']);
});

const postFaults: [string, { message: string; code?: string }][] = [
  ['a plain error', { message: 'HTTP 403' }],
  ['an error with a code', { message: 'HTTP 403', code: 'backend-failed' }],
];

for (const [name, fault] of postFaults) {
  test(`a post that throws ${name} is a failed write of comment`, async (t) => {
    const p = withPlugin(t, { items: { 'ACME-12': item('ACME-12') }, throws: { postComment: fault } });
    write(join(p.repo, 'reply.md'), 'lets-shape read this thread.\n');
    const result = await p.lets('comment', 'ACME-12', '--body-file', 'reply.md');
    assert.equal(result.code, 0, result.output);
    const out = p.json(result);
    assert.equal(out.result, 'failed');
    assert.equal(out.write, 'comment');
    assert.match(out.message, /HTTP 403/);
    assert.deepEqual(p.methods(), ['readItem', 'postComment']);
  });
}

// The discovery methods: listParents, listIssues, markDiscoveryParent and
// closeNotPlanned.

// An entry of listParents, with partial on top.
const parent = (key: string, partial: Record<string, unknown> = {}) => ({ key, label: key, title: `issue ${key}`, url: `https://jira.example/${key}`, body: '', ...partial });
// An entry of listIssues, open, with partial on top.
const listed = (key: string, partial: Record<string, unknown> = {}) => ({ ...parent(key), state: 'OPEN', closedAs: null, assignees: [], parent: null, ...partial });

for (const method of ['listParents', 'listIssues', 'markDiscoveryParent', 'closeNotPlanned']) {
  test(`a plugin without ${method} is backend-failed on any command, naming the module and ${method}`, async (t) => {
    const p = withPlugin(t, { items: { 'ACME-12': item('ACME-12') }, leaveOut: [method] });
    await failsWith(p, ['item', 'ACME-12'], 'backend-failed', ['./jira.mjs', method]);
    assert.deepEqual(p.methods(), []);
  });
}

test('a listParents that is not a function is backend-failed, naming the module and listParents', async (t) => {
  const p = withPlugin(t, { values: { listParents: 42 } });
  await failsWith(p, ['parents'], 'backend-failed', ['./jira.mjs', 'listParents']);
});

test('lets lists what the plugin marks, in its order, whatever the body holds', async (t) => {
  const p = withPlugin(t, { parents: [parent('ACME-1', { body: '> Input: rewrite the backlog\n' }), parent('ACME-2', { body: 'No Input line.' })] });
  const result = await p.lets('parents');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result), {
    parents: [parent('ACME-1', { body: '> Input: rewrite the backlog\n' }), parent('ACME-2', { body: 'No Input line.' })],
  });
  assert.deepEqual(p.methods(), ['listParents']);
  assert.deepEqual(p.calls(), []);
});

test('a plugin\'s unmarked is empty, and lets calls no plugin method for it', async (t) => {
  const p = withPlugin(t, { parents: [parent('ACME-1', { body: '> Input: rewrite the backlog\n' })] });
  const result = await p.lets('unmarked');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result), { unmarked: [] });
  assert.deepEqual(p.methods(), []);
  assert.deepEqual(p.calls(), []);
});

test('a plugin whose create throws still gives an empty unmarked, and its create is not called', async (t) => {
  const p = withPlugin(t, { throws: { create: { message: 'no token' } } });
  const result = await p.lets('unmarked');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result), { unmarked: [] });
  assert.ok(!p.log().some((entry) => entry.event === 'create'), JSON.stringify(p.log()));
});

test('a plugin marks a new parent before addToBacklog and setField run', async (t) => {
  const p = withPlugin(t, { created: { key: 'ACME-7', label: 'ACME-7', url: 'https://jira.example/ACME-7', set: [] } });
  write(join(p.repo, 'parent.md'), '> Input: rewrite the backlog\n');
  const result = await p.lets('create', '--title', 'Epic: Plugin backlog', '--body-file', 'parent.md', '--kind', 'Epic', '--discovery-parent');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.methods(), ['findTitle', 'createIssue', 'markDiscoveryParent', 'addToBacklog', 'setField']);
  const marked = p.log().find((entry) => entry.method === 'markDiscoveryParent');
  assert.deepEqual(marked?.args, ['ACME-7']);
  assert.deepEqual(p.state().marked, ['ACME-7']);
});

test('a markDiscoveryParent that throws is write: discovery-parent, and no later write runs', async (t) => {
  const p = withPlugin(t, { items: { 'ACME-12': item('ACME-12') }, throws: { markDiscoveryParent: { message: 'HTTP 403', code: 'backend-failed' } } });
  const result = await p.lets('edit', 'ACME-12', '--discovery-parent', '--kind', 'Epic');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result), { result: 'failed', write: 'discovery-parent', message: 'HTTP 403', key: 'ACME-12', label: 'ACME-12', url: 'https://jira.example/ACME-12' });
  assert.ok(!p.methods().includes('addToBacklog'), p.methods().join());
});

test('supersede through a plugin gives closeNotPlanned the key and the reason with the label of --by', async (t) => {
  const p = withPlugin(t, { parsed: { 'ACME-3': { key: 'acme-3', label: 'ACME-3' } } });
  const result = await p.lets('supersede', 'ACME-2', '--by', 'ACME-3', '--reason', 'merged');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result), { result: 'closed' });
  assert.deepEqual(p.state().superseded, { 'ACME-2': 'Superseded by ACME-3: merged' });
  assert.deepEqual(p.methods(), ['closeNotPlanned']);
});

test('listIssues passes each entry built anew from its declared fields, in the plugin\'s key order', async (t) => {
  const issues = [
    listed('ACME-3', { state: 'CLOSED', closedAs: 'not-planned', parent: { key: 'ACME-1', label: 'ACME-1', title: 'dropped' } }),
    listed('ACME-2', { assignees: ['octocat'] }),
  ];
  const p = withPlugin(t, { issues, extra: ['listIssues'] });
  const result = await p.lets('list');
  assert.equal(result.code, 0, result.output);
  const { body: _2, ...two } = listed('ACME-2', { assignees: ['octocat'] });
  const { body: _3, ...three } = listed('ACME-3', { state: 'CLOSED', closedAs: 'not-planned', parent: { key: 'ACME-1', label: 'ACME-1' } });
  assert.deepEqual(p.json(result), { issues: [two, three], next: null, total: 2 });
  assert.ok(p.log().some((entry) => entry.event === 'compareKeys'));
});

test('an open issue with a closedAs is backend-failed, naming the module, listIssues and closedAs', async (t) => {
  const p = withPlugin(t, { issues: [listed('ACME-2', { closedAs: 'completed' })] });
  await failsWith(p, ['list'], 'backend-failed', ['./jira.mjs', 'listIssues', 'closedAs']);
});

test('a closed issue with no closedAs is backend-failed, naming closedAs', async (t) => {
  const p = withPlugin(t, { issues: [listed('ACME-2', { state: 'CLOSED' })] });
  await failsWith(p, ['list'], 'backend-failed', ['./jira.mjs', 'listIssues', 'closedAs']);
});

test('a parent with no label is backend-failed, naming the module, listIssues and parent.label', async (t) => {
  const p = withPlugin(t, { issues: [listed('ACME-2', { parent: { key: 'ACME-1' } })] });
  await failsWith(p, ['list'], 'backend-failed', ['./jira.mjs', 'listIssues', 'parent.label']);
});

test('a listParents entry with a key that holds a comma is backend-failed, naming the module and listParents', async (t) => {
  const p = withPlugin(t, { parents: [parent('ACME-1,ACME-2')] });
  await failsWith(p, ['parents'], 'backend-failed', ['./jira.mjs', 'listParents', 'comma']);
});

test('an incomplete read keeps its code and message', async (t) => {
  const p = withPlugin(t, { throws: { listParents: { message: 'page 3 is missing', code: 'backend-failed' } } });
  const result = await p.lets('parents');
  assert.equal(result.code, 1, result.output);
  assert.deepEqual(p.json(result), { error: 'backend-failed', message: 'page 3 is missing' });
});

test('closeNotPlanned that cannot read whether the item is closed is that error', async (t) => {
  const p = withPlugin(t, { throws: { closeNotPlanned: { message: 'ACME-99 does not exist', code: 'not-found' } } });
  const result = await p.lets('supersede', 'ACME-99', '--by', 'ACME-3', '--reason', 'merged');
  assert.equal(result.code, 1, result.output);
  assert.deepEqual(p.json(result), { error: 'not-found', message: 'ACME-99 does not exist' });
});

test('closeNotPlanned that cannot close the item is write: close', async (t) => {
  const p = withPlugin(t, { throws: { closeNotPlanned: { message: 'HTTP 504' } } });
  const result = await p.lets('supersede', 'ACME-2', '--by', 'ACME-3', '--reason', 'merged');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result), { result: 'failed', write: 'close', message: 'HTTP 504' });
});

// compareKeys: the plugin's own key order, which only list calls.

test('a compareKeys that throws is backend-failed on list, naming the module and compareKeys, with its message', async (t) => {
  const p = withPlugin(t, { issues: [listed('ACME-1'), listed('ACME-2')], compare: { throws: 'bad key' } });
  await failsWith(p, ['list'], 'backend-failed', ['./jira.mjs', 'compareKeys', 'bad key']);
});

test('a compareKeys that returns a text is backend-failed on list, naming the module and compareKeys', async (t) => {
  const p = withPlugin(t, { issues: [listed('ACME-1'), listed('ACME-2')], compare: { returns: '-1' } });
  await failsWith(p, ['list'], 'backend-failed', ['./jira.mjs', 'compareKeys']);
});

test('a compareKeys that returns null is backend-failed on list, naming the module and compareKeys', async (t) => {
  const p = withPlugin(t, { issues: [listed('ACME-1'), listed('ACME-2')], compare: { returns: null } });
  await failsWith(p, ['list'], 'backend-failed', ['./jira.mjs', 'compareKeys']);
});

test('ready calls no compareKeys, even one that throws on every call', async (t) => {
  const p = withPlugin(t, { ...TWO_STORIES, compare: { throws: 'bad key' } });
  const result = await p.lets('ready');
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(p.json(result).issues.map((i: { key: string }) => i.key), ['ACME-2', 'ACME-1']);
  assert.ok(p.log().some((entry) => entry.event === 'call' && entry.method === 'listCandidates'));
  assert.ok(!p.log().some((entry) => entry.event === 'compareKeys'), JSON.stringify(p.log()));
});

test('two issues with one key are backend-failed, naming the module, listIssues and the key', async (t) => {
  const p = withPlugin(t, { issues: [listed('ACME-4'), listed('ACME-4', { title: 'again' })] });
  await failsWith(p, ['list'], 'backend-failed', ['./jira.mjs', 'listIssues', 'ACME-4']);
});

test('a plugin\'s keys come in its own key order, not in an order of digit runs', async (t) => {
  const p = withPlugin(t, { issues: [listed('ACME-9'), listed('ACME-100'), listed('ACME-10')] });
  const result = await p.lets('list');
  assert.equal(result.code, 0, result.output);
  const out = p.json(result);
  assert.deepEqual(out.issues.map((i: { key: string }) => i.key), ['ACME-10', 'ACME-100', 'ACME-9']);
  assert.equal(out.next, null);
});

test('a plugin\'s page after a key holds the keys its compareKeys puts later', async (t) => {
  const p = withPlugin(t, { issues: [listed('ACME-9'), listed('ACME-100'), listed('ACME-10')] });
  const result = await p.lets('list', '--after', 'ACME-100');
  assert.equal(result.code, 0, result.output);
  const out = p.json(result);
  assert.deepEqual(out.issues.map((i: { key: string }) => i.key), ['ACME-9']);
  assert.equal(out.next, null);
});

test('a compareKeys that puts two listed keys level is backend-failed, naming the module, compareKeys and both keys', async (t) => {
  const p = withPlugin(t, { issues: [listed('ACME-4'), listed('acme-4')], compare: { ignoreCase: true } });
  await failsWith(p, ['list'], 'backend-failed', ['./jira.mjs', 'compareKeys', 'ACME-4', 'acme-4']);
});

test('a compareKeys that puts a listed key level with the cursor is backend-failed, naming both keys', async (t) => {
  const p = withPlugin(t, { issues: [listed('acme-100')], compare: { ignoreCase: true } });
  await failsWith(p, ['list', '--after', 'ACME-100'], 'backend-failed', ['./jira.mjs', 'compareKeys', 'ACME-100', 'acme-100']);
});

// An item valid in every field but the work item reference, which it lacks.
function itemWithoutReference(key: string): Record<string, unknown> {
  const { reference: _, ...rest } = item(key);
  return rest;
}

test('a plugin written before the reference is backend-failed on item, naming the module, readItem and reference', async (t) => {
  const p = withPlugin(t, { items: { 'ACME-12': itemWithoutReference('ACME-12') } });
  await failsWith(p, ['item', 'ACME-12'], 'backend-failed', ['./jira.mjs', 'readItem', 'reference']);
});

test('waves reads the item too, and is backend-failed on an item with no reference, naming readItem and reference', async (t) => {
  const p = withPlugin(t, { items: { 'ACME-12': itemWithoutReference('ACME-12') } });
  await failsWith(p, ['waves', '--only', 'ACME-12'], 'backend-failed', ['readItem', 'reference']);
});

for (const [name, value] of [
  ['with a line break', 'Refs ACME-12\nmore'],
  ['with a carriage return', 'Refs ACME-12\rmore'],
  ['that is empty', ''],
  ['with white space at its start', ' Refs ACME-12'],
  ['with white space at its end', 'Refs ACME-12 '],
  ['that is not a string', 12],
] as const) {
  test(`a reference ${name} is backend-failed, naming reference`, async (t) => {
    const p = withPlugin(t, { items: { 'ACME-12': item('ACME-12', { reference: value }) } });
    await failsWith(p, ['item', 'ACME-12'], 'backend-failed', ['./jira.mjs', 'readItem', 'reference']);
  });
}

test('item returns a plugin\'s reference unchanged', async (t) => {
  const p = withPlugin(t, { items: { 'ACME-12': item('ACME-12', { reference: 'Refs ACME-12' }) } });
  const result = await p.lets('item', 'ACME-12');
  assert.equal(result.code, 0, result.output);
  assert.equal(p.json(result).reference, 'Refs ACME-12');
});
