// The time limit of lets go assignments --wait, run as a program. It takes
// a minute, the shortest whole --timeout-minutes, so it has a file of its
// own, which Node runs beside the other test files.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { git, runLets, tempDir } from '../support/lets.ts';
import { ended, readRun, recordText, started, writeRecord } from './assignment-record.ts';

test('--wait past its limit is exit 6, naming each session that still runs, and writes nothing', async (t) => {
  const root = tempDir(t);
  assert.equal(git(root, 'init', '--quiet').code, 0);
  const run = (args: string[]) => runLets(args, { cwd: root, timeoutMs: 100_000 });
  // This test's own process stands for the one that runs the sessions.
  writeRecord(root, '432', [
    started('ended-story', 101, { role: 'story' }), ended('ended-story', 101),
    started('assignment-record-story', process.pid, { role: 'story' }), started('other-story', process.pid, { role: 'story' }),
  ]);
  const text = recordText(root, '432');
  const begun = performance.now();
  const result = await run(['go', 'assignments', '432', '--wait', '--timeout-minutes', '1']);
  const elapsed = performance.now() - begun;
  assert.equal(result.code, 6, result.output);
  assert.ok(elapsed >= 55_000 && elapsed < 90_000, `the run took ${elapsed} ms`);
  for (const session of ['assignment-record-story', 'other-story']) assert.ok(result.stderr.includes(session), result.stderr);
  assert.ok(!result.stderr.includes('ended-story'), result.stderr);
  assert.equal(recordText(root, '432'), text);
  assert.equal((await readRun(run, '432')).running.length, 2);
});
