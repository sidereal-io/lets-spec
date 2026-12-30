// Hand-offs in the assignment record that nothing else would end. Run as a
// program in a real Git repository, as assignments.test.ts does.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readRun, startRun } from '../go/assignment-record.ts';
import { delegateRepo } from './repo.ts';
import { stepRun, type StepArgs } from './steps.ts';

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
