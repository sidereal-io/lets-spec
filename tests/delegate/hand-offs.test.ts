// Hand-offs in the assignment record that nothing else would end. Run as a
// program in a real Git repository, as assignments.test.ts does.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { handedBack, only, readRun, startRun, started, states, writeRun } from '../go/assignment-record.ts';
import { delegateRepo } from './repo.ts';
import { ending, stepRun, type StepArgs } from './steps.ts';

const SUBAGENT = 'version: 4\ndelegate: { resolvers: [subagent] }\n';
const REVIEW: StepArgs = { for: 'review-plan', name: 'assignment-record-plan-review', sourceFamily: 'claude' };

test('a reviewer that no resolver starts is ended at exit 3, so its next round is not refused', async (t) => {
  const repo = delegateRepo(t, { user: SUBAGENT });
  await startRun(repo.run, '442');
  for (let round = 1; round <= 2; round++) {
    const result = await repo.run(stepRun(REVIEW));
    assert.equal(result.code, 3, `round ${round}: ${result.output}`);
  }
  const line = await readRun(repo.run, '442');
  assert.deepEqual(line['handed-back'], []);
  assert.deepEqual(line.assignments.map(({ state, exit, outcome }) => [state, exit, outcome]), [['ended', 3, null], ['ended', 3, null]]);
});

test('step read ends a walked story\'s step, and leaves the story\'s own hand-off to epic settle', async (t) => {
  const repo = delegateRepo(t);
  writeFileSync(join(repo.cwd, 'm.md'), ending('outcome: done\nevidence:\n  - "commit 3f2a1c0"\n'));
  writeRun(repo.cwd, '432', [
    started('assignment-record-story', 101, { role: 'story', checkout: repo.cwd }), handedBack('assignment-record-story', 101),
    started('assignment-record-plan', 102, { checkout: repo.cwd }), handedBack('assignment-record-plan', 102),
  ]);
  const result = await repo.run(['delegate', 'step', 'read', '--message-file', 'm.md']);
  assert.equal(result.code, 0, result.output);
  const line = await readRun(repo.run, '432');
  assert.deepEqual(states(line), [['assignment-record-story', 'handed-back'], ['assignment-record-plan', 'ended']]);
  assert.equal(only(line, 'assignment-record-plan').outcome, 'done');
});
