// What tests/backlog/supersede.test.ts cannot check through lets: a close
// past its 60-second limit, and a second backlog provider.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from '../../../lets/src/backlog/commands.ts';
import { PROVIDERS } from '../../../lets/src/backlog/providers.ts';
import { backlogDeps, json, LOOKUP_ONE, type Row, TIMED_OUT } from './fixtures/fake-gh.ts';
import { fakeProvider, JIRA_CONFIG, jiraItem } from './fixtures/fake-provider.ts';

test('a close that times out says the write may have happened, and a second run that finds it landed writes nothing', async () => {
  // The close lands on GitHub, but gh times out before it says so.
  let state = 'OPEN';
  const rows = (): Row[] => [
    ...LOOKUP_ONE,
    ['issue view 302 --json state', () => json({ state })],
    ['issue close 302', () => { state = 'CLOSED'; return TIMED_OUT; }],
  ];
  const args = ['supersede', '302', '--by', '391', '--reason', 'merged'];
  const first = backlogDeps(rows());
  assert.equal(await run(args, first.deps), 0);
  assert.deepEqual(first.json(), { result: 'failed', write: 'close', message: 'timed out; the write may have happened' });
  assert.equal(first.calls().filter((call) => call[1] === 'close').length, 1);

  const second = backlogDeps(rows());
  assert.equal(await run(args, second.deps), 0);
  assert.deepEqual(second.json(), { result: 'closed' });
  assert.equal(second.ran('issue close'), false);
});

test('a backlog provider with Jira-style keys gets the reason with the label of --by, and closes the item', async () => {
  const jira = fakeProvider({ items: [jiraItem('PROJ-2'), jiraItem('PROJ-3')] });
  const t = backlogDeps([], { config: JIRA_CONFIG });
  assert.equal(await run(['supersede', 'PROJ-2', '--by', 'PROJ-3', '--reason', 'merged'], t.deps, { ...PROVIDERS, jira: jira.provider }), 0);
  assert.deepEqual(t.json(), { result: 'closed' });
  assert.equal(jira.reason('PROJ-2'), 'Superseded by PROJ-3: merged');
  assert.equal(jira.item('PROJ-2')!.state, 'CLOSED');
  assert.deepEqual(jira.calls().filter(([method]) => method === 'readItem'), []);
});
