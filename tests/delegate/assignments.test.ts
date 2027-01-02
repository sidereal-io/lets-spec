// lets delegate step run and the assignment record of a lets-go run, run as
// a program in a real Git repository. Each test starts the run with lets go
// assignments --start, and reads the record back with lets go assignments.
// Where a test needs a session in a given state, it writes that session's
// events itself. The tests of step start are in background.test.ts, and
// those of step read in read.test.ts.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { realIo } from '../../lets/src/io.ts';
import { addEvents, assertTime, CLOSED, gonePid, handedBack, only, OTHER_START, readRun, readsStartTimes, recordFile, recordText, started, startRun, states, writeRun } from '../go/assignment-record.ts';
import { claude, type LetsResult, sharedState, type StandInRow, tempDir } from '../support/lets.ts';
import { type DelegateRepo, delegateRepo } from './repo.ts';
import { claudeRead, claudeWrite, ending, stepRun, type StepArgs } from './steps.ts';

const CLI = 'version: 5\ndelegate: { resolvers: [cli] }\n';
const SUBAGENT = 'version: 5\ndelegate: { resolvers: [subagent] }\n';
const DONE = ending('outcome: done\nevidence:\n  - "commit 3f2a1c0"\n');
const NAME = 'assignment-record';
const PLAN: StepArgs = { for: 'plan', name: `${NAME}-plan` };
const BUILD: StepArgs = { for: 'build', name: `${NAME}-build` };

/** A repository whose claude answers a step with `stdout`. */
function answering(t: TestContext, stdout = DONE) {
  const repo = delegateRepo(t, { user: CLI });
  const stand = claude(repo.standIns, { rows: [{ args: claudeWrite(), stdout }] });
  return { repo, stand };
}

/** The record line of a run that exited 0: the last line of stderr. */
function recordLine(result: LetsResult): Record<string, unknown> {
  assert.equal(result.code, 0, result.output);
  return JSON.parse(result.stderr.trim().split('\n').at(-1)!);
}

/** Checks a run refused for `session`, which is `state`: exit 2, nothing on stdout, both named on stderr, and the record of 442 still `text`. */
function refused(repo: DelegateRepo, result: LetsResult, session: string, state: string, text: string | null): void {
  assert.equal(result.code, 2, result.output);
  assert.equal(result.stdout, '');
  assert.ok(result.stderr.includes(session) && result.stderr.includes(state), result.stderr);
  assert.equal(recordText(repo.cwd, '442'), text);
}

describe('step run records its session', () => {
  test('a plan step is recorded from its start to its end, with what its record line says', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeWrite('high', 'claude-opus-5-5'), stdout: DONE }] });
    await startRun(repo.run, '442');
    const before = Date.now();
    const result = await repo.run(stepRun({ ...PLAN, models: ['claude/claude-opus-5-5', 'gpt'] }));
    const after = Date.now();
    const line = await readRun(repo.run, '442');
    const { pid, processStart, handle, startedAt, endedAt, ...rest } = only(line, `${NAME}-plan`);
    const { resolver, model } = recordLine(result);
    assert.deepEqual([resolver, model], ['cli', 'claude-opus-5-5']);
    assert.deepEqual(rest, {
      session: `${NAME}-plan`, role: 'plan', models: ['claude/claude-opus-5-5', 'gpt'], resolver, model,
      checkout: repo.cwd, state: 'ended', outcome: 'done', exit: 0, messages: [], continued: null, waits: false,
    });
    assert.ok(Number.isInteger(pid) && pid > 0, String(pid));
    assert.notEqual(handle, null, 'the record line gave a handle');
    assertTime(startedAt, before, after);
    assertTime(endedAt, before, after);
    assert.equal(line.assignments.length, 1);
  });

  test('a step is running while its session works, with its live process and that process\'s start time', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    const shared = sharedState(join(tempDir(t), 'claude-state'));
    const row: StandInRow = { args: claudeWrite(), stdout: DONE, gate: 'answer' };
    claude(repo.standIns, { rows: [row], shared });
    await startRun(repo.run, '442');
    const env = readsStartTimes(t, repo.standIns);
    const running = repo.run(stepRun(PLAN), { env });
    try {
      await shared.waiting('answer', 1);
      const line = await readRun((args) => repo.run(args, { env }), '442');
      assert.deepEqual(states(line), [[`${NAME}-plan`, 'running']]);
      const { pid, processStart, outcome, exit, endedAt, resolver, model, handle } = line.running[0];
      assert.equal(processStart, realIo().processStart(pid), 'the start time of the process that runs the session');
      assert.deepEqual([outcome, exit, endedAt, resolver, model, handle], [null, null, null, null, null, null]);
    } finally {
      shared.open('answer');
      await running;
    }
    assert.equal(only(await readRun(repo.run, '442'), `${NAME}-plan`).state, 'ended');
  });

  test('a reviewer that a step starts in the same checkout is recorded with its role', async (t) => {
    const repo = delegateRepo(t, { user: CLI });
    claude(repo.standIns, { rows: [{ args: claudeRead(), stdout: 'FINDINGS\n' }] });
    await startRun(repo.run, '442');
    const result = await repo.run(stepRun({ for: 'review-plan', name: `${NAME}-plan-review`, sourceFamily: 'gpt' }));
    assert.equal(result.code, 0, result.output);
    const { role, state, exit } = only(await readRun(repo.run, '442'), `${NAME}-plan-review`);
    assert.deepEqual({ role, state, exit }, { role: 'review-plan', state: 'ended', exit: 0 });
  });

  for (const [outcome, report] of [['needs-input', 'outcome: needs-input\nquestions:\n  - question: Which schema?\n'], ['failed', 'outcome: failed\nreason: tests fail on main\n']]) {
    test(`a session that reports ${outcome} is recorded as ended with that outcome`, async (t) => {
      const { repo } = answering(t, ending(report));
      await startRun(repo.run, '442');
      assert.equal((await repo.run(stepRun(PLAN))).code, 0);
      const found = only(await readRun(repo.run, '442'), `${NAME}-plan`);
      assert.deepEqual([found.state, found.outcome, found.exit], ['ended', outcome, 0]);
    });
  }

  test('a step is recorded only in a run: with no pointer or a closed record it writes none, and prints the same', async (t) => {
    const { repo } = answering(t);
    // What a step prints, without the clock's values.
    const printed = (result: LetsResult) => {
      const { durationSeconds, ...record } = recordLine(result);
      const { date, ...report } = JSON.parse(result.stdout);
      return { record, report };
    };
    const outside = printed(await repo.run(stepRun(PLAN)));
    assert.equal(existsSync(join(repo.cwd, '.workspace', 'lets-go')), false, 'no assignment record outside a run');

    await startRun(repo.run, '442');
    assert.deepEqual(printed(await repo.run(stepRun(PLAN))), outside);
    const ending = await repo.run(['go', 'assignments', '442', '--end']);
    assert.equal(ending.code, 0, ending.output);
    const text = recordText(repo.cwd, '442');
    assert.deepEqual(printed(await repo.run(stepRun(BUILD))), { ...outside, record: { ...outside.record, for: 'build', handle: { kind: 'process', id: `${NAME}-build` } } });
    assert.equal(recordText(repo.cwd, '442'), text);
    assert.deepEqual(states(await readRun(repo.run, '442')), [[`${NAME}-plan`, 'ended']]);
  });

  test('a later round of an ended step is recorded as a session of its own', async (t) => {
    const { repo } = answering(t);
    await startRun(repo.run, '442');
    for (const round of [1, 2]) assert.equal((await repo.run(stepRun(PLAN))).code, 0, `round ${round}`);
    const line = await readRun(repo.run, '442');
    assert.deepEqual(states(line), [[`${NAME}-plan`, 'ended'], [`${NAME}-plan`, 'ended']]);
  });
});

describe('step run refuses an assignment that a delegate has', () => {
  test('a name that is running or handed back is exit 2, and starts no session; one of a closed run starts', async (t) => {
    const { repo, stand } = answering(t);
    writeRun(repo.cwd, '442', [started(`${NAME}-build`, process.pid), started(`${NAME}-plan`, 101), handedBack(`${NAME}-plan`, 101)]);
    const text = recordText(repo.cwd, '442');
    refused(repo, await repo.run(stepRun(BUILD)), `${NAME}-build`, 'running', text);
    refused(repo, await repo.run(stepRun(PLAN)), `${NAME}-plan`, 'handed', text);
    assert.deepEqual(stand.calls(), []);

    addEvents(repo.cwd, '442', CLOSED);
    assert.equal((await repo.run(stepRun(PLAN))).code, 0);
    assert.equal(stand.calls().length, 1);
  });

  test('a lost name runs again, as a second session', async (t) => {
    const { repo, stand } = answering(t);
    writeRun(repo.cwd, '442', [started(`${NAME}-build`, gonePid())]);
    assert.equal((await repo.run(stepRun(BUILD))).code, 0);
    assert.equal(stand.calls().length, 1);
    assert.deepEqual(states(await readRun(repo.run, '442')), [[`${NAME}-build`, 'lost'], [`${NAME}-build`, 'ended']]);
  });

  test('a name whose process id another process now has runs again, as a second session', async (t) => {
    const { repo, stand } = answering(t);
    writeRun(repo.cwd, '442', [started(`${NAME}-build`, process.pid, { processStart: OTHER_START })]);
    const env = readsStartTimes(t, repo.standIns);
    const result = await repo.run(stepRun(BUILD), { env });
    assert.equal(result.code, 0, result.output);
    assert.equal(stand.calls().length, 1);
    assert.deepEqual(states(await readRun((args) => repo.run(args, { env }), '442')), [[`${NAME}-build`, 'lost'], [`${NAME}-build`, 'ended']]);
  });
});

describe('exit 3', () => {
  test('a step that no resolver starts is handed back, with exit 3 and no end', async (t) => {
    const repo = delegateRepo(t, { user: SUBAGENT });
    await startRun(repo.run, '442');
    const result = await repo.run(stepRun(PLAN));
    assert.equal(result.code, 3, result.output);
    const line = await readRun(repo.run, '442');
    assert.equal(line.record, recordFile(repo.cwd, '442'));
    assert.deepEqual(line['handed-back'].map(({ session, exit, outcome, endedAt }) => [session, exit, outcome, endedAt]), [[`${NAME}-plan`, 3, null, null]]);
    assert.deepEqual(line.running, []);
    assert.equal(line.assignments.length, 1);
  });
});
