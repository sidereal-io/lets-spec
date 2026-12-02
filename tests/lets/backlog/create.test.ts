// Kept in process: no command can load a second backlog provider, so the
// black-box tests in tests/backlog/create.test.ts cannot reach Jira-style keys.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from '../../../lets/src/backlog/commands.ts';
import { PROVIDERS } from '../../../lets/src/backlog/providers.ts';
import { backlogDeps } from './fixtures/fake-gh.ts';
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
    ['createIssue', 'quiet-sync — outcome', PACKET],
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

test('create --parent with a GitHub key is not-found on a backlog provider with Jira-style keys, and builds no adapter', async () => {
  const jira = fakeProvider();
  const t = backlogDeps([], { config: JIRA_CONFIG, files: { '/repo/packet.md': PACKET } });
  const code = await run(['create', '--title', 't', '--body-file', 'packet.md', '--kind', 'Story', '--parent', '52'], t.deps, { ...PROVIDERS, jira: jira.provider });
  assert.equal(code, 1);
  assert.equal(t.json().error, 'not-found');
  assert.deepEqual(jira.calls(), []);
});
