// lets go epic --help, run as a program: the help names everything the
// output and the options hold, so a reader needs no other text.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENTRY_KEYS, EPIC_CALLS, EPIC_KEYS, SETTLE_OPTIONS, STACK_KEYS, STACK_RESULTS, STATES, THEN_VALUES } from '../../lets/src/go/epic.ts';
import { runLets, tempDir } from '../support/lets.ts';

test('lets go epic --help names each call, key, entry key, stack key and result, state, then value, settle option and exit code, and no base-moves or move-bases', async (t) => {
  const result = await runLets(['go', 'epic', '--help'], { cwd: tempDir(t) });
  assert.equal(result.code, 0, result.output);
  const words = [
    ...EPIC_CALLS, ...EPIC_KEYS, ...ENTRY_KEYS, ...STACK_KEYS, ...STACK_RESULTS, ...STATES, ...THEN_VALUES,
    ...SETTLE_OPTIONS.map((option) => `--${option}`), '--worktree', '--why', '--reason',
  ];
  for (const word of words) {
    const escaped = word.replace(/[-]/g, '\\-');
    assert.match(result.stdout, new RegExp(`(^|[^\\w-])${escaped}($|[^\\w-])`, 'm'), `the help names ${word}`);
  }
  for (const gone of ['base-moves', 'move-bases']) assert.ok(!result.stdout.includes(gone), `the help does not name ${gone}`);
  const exits = result.stdout.slice(result.stdout.indexOf('Exit codes:'));
  for (const code of ['0', '1', '2', '4']) assert.match(exits, new RegExp(`^\\s+${code}\\s`, 'm'), `the help names exit code ${code}`);
});
