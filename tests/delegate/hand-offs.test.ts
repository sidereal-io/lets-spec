// Ends and hand-offs in the assignment record that nothing else would
// record, and a record that cannot be written. Run as a program in a real
// Git repository, as assignments.test.ts does.
import assert from 'node:assert/strict';
import { chmodSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { handedBack, only, readRun, recordFile, startRun, started, states, writeRun } from '../go/assignment-record.ts';
import { delegateRepo } from './repo.ts';
import { cleanUpStep, ending, stepRun, stepStart, type StepArgs, untilGone } from './steps.ts';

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

test('a background step that fails before its session starts records its end', async (t) => {
  const repo = delegateRepo(t, { repo: 'delegate: [unclosed\n' });
  await startRun(repo.run, '432');
  const result = await repo.run(stepStart({ for: 'story', name: 'assignment-record-story' }));
  assert.equal(result.code, 0, result.output);
  const { pid } = JSON.parse(result.stdout);
  cleanUpStep(t, pid);
  await untilGone(pid);
  const line = await readRun(repo.run, '432');
  assert.deepEqual(line.assignments.map(({ state, exit }) => [state, exit]), [['ended', 2]]);
});

test('step start that cannot write the record still reports the start of its running child', async (t) => {
  const repo = delegateRepo(t, { user: 'version: 4\ndelegate: { resolvers: [subagent] }\n' });
  await startRun(repo.run, '432');
  chmodSync(recordFile(repo.cwd, '432'), 0o444);
  const result = await repo.run(stepStart({ for: 'story', name: 'assignment-record-story' }));
  assert.equal(result.code, 0, result.output);
  const { pid } = JSON.parse(result.stdout);
  cleanUpStep(t, pid);
  assert.match(result.stderr, /assignments-432\.jsonl cannot be written/);
  assert.ok(existsSync(join(repo.cwd, '.workspace', 'lets-delegate', 'assignment-record-story.run.json')), 'the run file is written');
});

test('step read that cannot write the record still prints the report and exits 0', async (t) => {
  const repo = delegateRepo(t);
  writeFileSync(join(repo.cwd, 'm.md'), ending('outcome: done\nevidence:\n  - "commit 3f2a1c0"\n'));
  writeRun(repo.cwd, '442', [started('assignment-record-plan', 102, { checkout: repo.cwd }), handedBack('assignment-record-plan', 102)]);
  chmodSync(recordFile(repo.cwd, '442'), 0o444);
  const result = await repo.run(['delegate', 'step', 'read', '--message-file', 'm.md']);
  assert.equal(result.code, 0, result.output);
  assert.equal(JSON.parse(result.stdout).outcome, 'done');
  assert.match(result.stderr, /assignments-442\.jsonl cannot be written/);
});
