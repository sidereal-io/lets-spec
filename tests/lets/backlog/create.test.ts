// Kept in process: no command can load a second backlog provider, so the
// black-box tests in tests/backlog/create.test.ts cannot reach Jira-style keys.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from '../../../lets/src/backlog/commands.ts';
import { PROVIDERS } from '../../../lets/src/backlog/providers.ts';
import { backlogDeps, json, LOOKUP_ONE, TIMED_OUT } from './fixtures/fake-gh.ts';
import { fakeProvider, JIRA_CONFIG, jiraItem } from './fixtures/fake-provider.ts';

const PACKET = '## Story\n';

test('create --parent PROJ-1 makes the issue and shapes it through a backlog provider with Jira-style keys', async () => {
  const jira = fakeProvider({ items: [jiraItem('PROJ-1', { kind: 'Epic' })] });
  const t = backlogDeps([], { config: JIRA_CONFIG, files: { '/repo/packet.md': PACKET } });
  const code = await run(['create', '--title', 'quiet-sync — outcome', '--body-file', 'packet.md', '--kind', 'Story', '--priority', 'Must', '--status', 'Todo', '--parent', 'PROJ-1'], t.deps, { ...PROVIDERS, jira: jira.provider });
  assert.equal(code, 0, t.stderr());
  assert.deepEqual(t.json(), { result: 'created', key: 'PROJ-100', label: 'PROJ-100', url: 'https://acme.atlassian.net/browse/PROJ-100' });
  assert.deepEqual(jira.calls(), [
    ['create'],
    ['findTitle', 'quiet-sync — outcome'],
    ['createIssue', { title: 'quiet-sync — outcome', body: PACKET, fields: { Kind: 'Story', Priority: 'Must' }, parent: 'PROJ-1', blockedBy: [] }],
    ['addToBacklog', 'PROJ-100'],
    ['setField', 'PROJ-100', 'Kind', 'Story'],
    ['setField', 'PROJ-100', 'Priority', 'Must'],
    ['setParent', 'PROJ-100', 'PROJ-1'],
    ['setStatus', 'PROJ-100', 'Todo'],
  ]);
  assert.equal(jira.item('PROJ-100')?.parent?.key, 'PROJ-1');
  assert.ok(jira.onBacklog('PROJ-100'));
  assert.deepEqual(t.calls(), []);
});

test('a backlog provider that sets the Kind, the parent and the backlog in its create gets no separate write for them', async () => {
  const jira = fakeProvider({ items: [jiraItem('PROJ-1', { kind: 'Epic' }), jiraItem('PROJ-2')], madeAtCreate: ['add', 'kind', 'parent'] });
  const t = backlogDeps([], { config: JIRA_CONFIG, files: { '/repo/packet.md': PACKET } });
  const code = await run(['create', '--title', 'quiet-sync — outcome', '--body-file', 'packet.md', '--kind', 'Story', '--priority', 'Must', '--status', 'Todo', '--parent', 'PROJ-1', '--blocked-by', 'PROJ-2'], t.deps, { ...PROVIDERS, jira: jira.provider });
  assert.equal(code, 0, t.stderr());
  assert.deepEqual(t.json(), { result: 'created', key: 'PROJ-100', label: 'PROJ-100', url: 'https://acme.atlassian.net/browse/PROJ-100' });
  assert.deepEqual(jira.calls(), [
    ['create'],
    ['findTitle', 'quiet-sync — outcome'],
    ['createIssue', { title: 'quiet-sync — outcome', body: PACKET, fields: { Kind: 'Story', Priority: 'Must' }, parent: 'PROJ-1', blockedBy: ['PROJ-2'] }],
    ['setField', 'PROJ-100', 'Priority', 'Must'],
    ['addBlockers', 'PROJ-100', ['PROJ-2']],
    ['setStatus', 'PROJ-100', 'Todo'],
  ]);
  const made = jira.item('PROJ-100');
  assert.equal(made?.kind, 'Story');
  assert.equal(made?.parent?.key, 'PROJ-1');
  assert.ok(jira.onBacklog('PROJ-100'));
});

test('a retried create that finds its issue sets the Kind with a write of its own, whatever the create could have set', async () => {
  const jira = fakeProvider({ items: [jiraItem('PROJ-7', { title: 'quiet-sync — outcome', kind: null })], madeAtCreate: ['add', 'kind'] });
  const t = backlogDeps([], { config: JIRA_CONFIG, files: { '/repo/packet.md': PACKET } });
  const code = await run(['create', '--title', 'quiet-sync — outcome', '--body-file', 'packet.md', '--kind', 'Story'], t.deps, { ...PROVIDERS, jira: jira.provider });
  assert.equal(code, 0, t.stderr());
  assert.equal(t.json().result, 'found');
  assert.deepEqual(jira.calls().slice(2), [
    ['readItem', 'PROJ-7'],
    ['addToBacklog', 'PROJ-7'],
    ['setField', 'PROJ-7', 'Kind', 'Story'],
  ]);
});

test('create --parent with a GitHub key is not-found on a backlog provider with Jira-style keys, and builds no adapter', async () => {
  const jira = fakeProvider();
  const t = backlogDeps([], { config: JIRA_CONFIG, files: { '/repo/packet.md': PACKET } });
  const code = await run(['create', '--title', 't', '--body-file', 'packet.md', '--kind', 'Story', '--parent', '52'], t.deps, { ...PROVIDERS, jira: jira.provider });
  assert.equal(code, 1);
  assert.equal(t.json().error, 'not-found');
  assert.deepEqual(jira.calls(), []);
});

// In process because a black-box gh would make the test wait for the
// write's whole timeout.
test('a create whose issue write times out returns failed with create, says the write may have happened, and gives no key', async () => {
  const t = backlogDeps([
    ...LOOKUP_ONE,
    ['issue list', json([])],
    ['issue create', TIMED_OUT],
  ], { files: { '/repo/packet.md': PACKET } });
  assert.equal(await run(['create', '--title', 'quiet-sync — outcome', '--body-file', 'packet.md', '--kind', 'Story', '--status', 'Todo'], t.deps), 0);
  assert.deepEqual(t.json(), { result: 'failed', write: 'create', message: 'timed out; the write may have happened' });
  assert.equal(t.calls().filter(([command]) => command === 'project').length, 0);
});

test('create gives gh the body on standard input', async () => {
  const t = backlogDeps([
    ...LOOKUP_ONE,
    ['issue list', json([])],
    ['issue create', { stdout: 'https://github.com/acme/app/issues/390\n', stderr: '', code: 0 }],
    ['project item-add', json({})],
    ['project item-edit', json({})],
  ], { files: { '/repo/packet.md': PACKET } });
  assert.equal(await run(['create', '--title', 'quiet-sync — outcome', '--body-file', 'packet.md', '--kind', 'Story'], t.deps), 0);
  const index = t.calls().findIndex(([command, verb]) => command === 'issue' && verb === 'create');
  assert.equal(t.options()[index].input, PACKET);
});
