// What tests/backlog/parents.test.ts and unmarked.test.ts cannot check
// through lets: the time limit of the paged reads, and a second backlog
// provider.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from '../../../lets/src/backlog/commands.ts';
import { PROVIDERS } from '../../../lets/src/backlog/providers.ts';
import { backlogDeps, json, LOOKUP_ONE } from './fixtures/fake-gh.ts';
import { fakeProvider, JIRA_CONFIG, jiraItem } from './fixtures/fake-provider.ts';

const ONE_EMPTY_PAGE = [{ data: { repository: { issues: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] } } } }];

for (const command of ['parents', 'unmarked']) {
  test(`the paged read of ${command} may take 180 seconds, three times a single read's`, async () => {
    const t = backlogDeps([['api graphql --paginate --slurp', json(ONE_EMPTY_PAGE)], ...LOOKUP_ONE]);
    assert.equal(await run([command], t.deps), 0);
    const read = t.calls().findIndex((args) => args.includes('--paginate'));
    assert.equal(t.options()[read].timeoutMs, 180_000);
    assert.deepEqual(t.json(), { [command]: [] });
  });
}

test('a backlog provider with Jira-style keys lists the open items it marked', async () => {
  const jira = fakeProvider({ items: [jiraItem('PROJ-1'), jiraItem('PROJ-2'), jiraItem('PROJ-3', { state: 'CLOSED' })] });
  const t = backlogDeps([], { config: JIRA_CONFIG });
  const providers = { ...PROVIDERS, jira: jira.provider };
  assert.equal(await run(['edit', 'PROJ-2', '--discovery-parent'], t.deps, providers), 0);
  assert.equal(await run(['edit', 'PROJ-3', '--discovery-parent'], t.deps, providers), 0);
  const listed = backlogDeps([], { config: JIRA_CONFIG });
  assert.equal(await run(['parents'], listed.deps, providers), 0);
  assert.deepEqual(listed.json(), { parents: [{ key: 'PROJ-2', label: 'PROJ-2', title: 'proj-2 — outcome', url: 'https://acme.atlassian.net/browse/PROJ-2', body: 'body of PROJ-2' }] });
  assert.deepEqual(t.calls(), []);
});

test('a backlog provider whose adapter has no listUnmarked gives an empty unmarked', async () => {
  const jira = fakeProvider({ items: [jiraItem('PROJ-1', { body: '> Input: x\n' })] });
  const t = backlogDeps([], { config: JIRA_CONFIG });
  assert.equal(await run(['unmarked'], t.deps, { ...PROVIDERS, jira: jira.provider }), 0);
  assert.deepEqual(t.json(), { unmarked: [] });
});
