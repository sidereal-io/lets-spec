// The time limit of a backlog provider file's commands, kept in process:
// lets gives each command 60 seconds, so a black-box test of the timeout
// would wait that long. The fake io serves the lets config and the file,
// and answers the file's program, tracker. tests/backlog/ runs every
// other test of a backlog provider file through the command.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from '../../../lets/src/backlog/commands.ts';
import type { ExecResult } from '../../../lets/src/io.ts';
import { fileText } from '../../backlog/provider-file.ts';
import { backlogDeps, json, TIMED_OUT } from './fixtures/fake-gh.ts';

const SELECT = 'version: 4\nbacklog:\n  provider: config\n  file: backlog.yaml\n';

// Deps whose tracker answers through answer.
const fileDeps = (answer: (args: string[]) => ExecResult) => backlogDeps([], {
  repoConfig: SELECT,
  files: { '/repo/.lets/backlog.yaml': fileText() },
  programs: { tracker: answer },
});

// A tracker whose item PROJ-12 nobody has, and whose verb times out.
function trackerTimingOut(verb: string) {
  const claims: { id: number; login: string; token: string }[] = [];
  return (args: string[]): ExecResult => {
    const [command, , value] = args;
    if (command === verb) return TIMED_OUT;
    switch (command) {
      case 'list': return json({ items: [] });
      case 'find': return json({ issues: [] });
      case 'login': return json({ login: 'ana' });
      case 'claims': return json({ found: true, claims });
      case 'assignees': return json({ found: true, assignees: [] });
      case 'post-claim':
        claims.push({ id: claims.length + 1, login: 'ana', token: value });
        return json({});
      case 'complete': return json({ result: 'completed' });
      default: return json({});
    }
  };
}

test('a read that times out is backend-failed, naming the timeout', async () => {
  const t = fileDeps(trackerTimingOut('list'));
  assert.equal(await run(['ready'], t.deps), 1);
  const out = t.json();
  assert.equal(out.error, 'backend-failed');
  assert.match(out.message, /timed out after 60 seconds/);
});

test('complete that times out is a failed write that may have happened', async () => {
  const t = fileDeps(trackerTimingOut('complete'));
  assert.equal(await run(['complete', 'PROJ-12'], t.deps), 0);
  assert.deepEqual(t.json(), { result: 'failed', message: 'timed out; the write may have happened' });
});

test('any write that times out is a failed write that may have happened', async () => {
  const t = fileDeps(trackerTimingOut('assign'));
  assert.equal(await run(['claim', 'PROJ-12'], t.deps), 0);
  assert.deepEqual(t.json(), { result: 'failed', write: 'assign', message: 'timed out; the write may have happened' });
});

test('every command the file names runs with the 60-second limit, in a process group of its own, in the repository', async () => {
  const t = fileDeps(trackerTimingOut('none'));
  assert.equal(await run(['ready', '--met-blockers', 'PROJ-1', '--started', 'PROJ-2'], t.deps), 0);
  assert.equal(await run(['find', 'typo'], t.deps), 0);
  assert.equal(await run(['claim', 'PROJ-12'], t.deps), 0);
  assert.equal(await run(['complete', 'PROJ-12'], t.deps), 0);
  const runs = t.runs();
  assert.deepEqual([...new Set(runs.map(({ args }) => args[0]))], ['list', 'find', 'claims', 'assignees', 'login', 'assign', 'post-claim', 'status', 'complete']);
  for (const { opts } of runs) {
    assert.equal(opts.timeoutMs, 60_000);
    assert.equal(opts.group, true);
    assert.equal(opts.cwd, t.deps.cwd);
  }
  assert.deepEqual(t.calls(), []);
});
