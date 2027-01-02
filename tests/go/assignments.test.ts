// lets go assignments, run as a program in a temporary Git repository. A
// test writes the record's events itself where it needs a session in a
// given state: this test's own process stands for one that is alive, and a
// process that has ended for one that is gone.
import assert from 'node:assert/strict';
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { realIo } from '../../lets/src/io.ts';
import { type EnvChanges, git, type LetsResult, runLets, tempDir } from '../support/lets.ts';
import { addEvents, assignmentsLine, AT, CLOSED, ended, eventsOf, gonePid, handedBack, messageOf, only, OTHER_START, pointerFile, pointerOf, recordFile, recordText, sent, settled, started, states, writeRecord, writeRun } from './assignment-record.ts';

const PLAN = 'assignment-record-plan';
const BUILD = 'assignment-record-build';
const STORY = 'assignment-record-story';
const ALIVE = process.pid;

interface Checkout {
  root: string;
  /** Runs `lets go assignments <args>` in the root, or in `cwd`. */
  assignments(args: string[], options?: { cwd?: string; env?: EnvChanges }): Promise<LetsResult>;
}

function checkout(t: TestContext): Checkout {
  const root = tempDir(t);
  assert.equal(git(root, 'init', '--quiet').code, 0);
  return { root, assignments: (args, options = {}) => runLets(['go', 'assignments', ...args], { cwd: options.cwd ?? root, env: options.env }) };
}

/** The line of `lets go assignments <args>`, which must exit 0. */
const line = async (c: Checkout, ...args: string[]) => assignmentsLine(await c.assignments(args));

/** Checks a run that failed with `code`: nothing on stdout, and `named` on stderr. */
function failed(result: LetsResult, code: number, named: RegExp): void {
  assert.equal(result.code, code, result.output);
  assert.equal(result.stdout, '', result.output);
  assert.match(result.stderr, named);
}

describe('the record and the pointer', () => {
  test('--start from a subfolder writes the record and the pointer under the repository root', async (t) => {
    const c = checkout(t);
    const docs = join(c.root, 'docs');
    mkdirSync(docs);
    const result = assignmentsLine(await c.assignments(['442', '--start'], { cwd: docs }));
    const record = recordFile(c.root, '442');
    assert.deepEqual(result, { goal: '442', record, state: 'open', assignments: [], running: [], 'handed-back': [], messages: [] });
    assert.ok(existsSync(record), 'the record is under the root');
    assert.deepEqual(Object.entries(pointerOf(c.root)), [['goal', '442'], ['record', record]]);
    assert.equal(existsSync(join(docs, '.workspace')), false);
  });

  test('--start on another goal rewrites the pointer, and leaves the first goal\'s record as it was', async (t) => {
    const c = checkout(t);
    writeRun(c.root, '442', [started(PLAN, ALIVE)]);
    const text = recordText(c.root, '442');
    const before = await line(c, '442');
    assert.equal((await line(c, '443', '--start')).state, 'open');
    assert.deepEqual(pointerOf(c.root), { goal: '443', record: recordFile(c.root, '443') });
    assert.equal(recordText(c.root, '442'), text);
    assert.deepEqual(await line(c, '442'), before);
    assert.equal(before.state, 'open');
  });

  test('--start on an idea names its record after the shape name', async (t) => {
    const c = checkout(t);
    const goal = 'idea-add-a-quiet-flag-1a2b3c4d';
    const result = await line(c, goal, '--start');
    assert.equal(result.record, join(c.root, '.workspace', 'lets-go', 'assignments-idea-add-a-quiet-flag-1a2b3c4d.jsonl'));
    assert.ok(existsSync(result.record));
  });
});

describe('the printed line', () => {
  test('a plan step that runs is printed whole, in assignments and in running', async (t) => {
    const c = checkout(t);
    const models = ['claude/claude-opus-5-5', 'gpt/gpt-6-luna'];
    writeRecord(c.root, '442', [started(PLAN, ALIVE, { models, checkout: c.root })]);
    const running = {
      session: PLAN, role: 'plan', models, resolver: null, model: null, handle: null, checkout: c.root,
      pid: ALIVE, processStart: null, state: 'running', outcome: null, exit: null, startedAt: AT, endedAt: null, messages: [], continued: null, waits: false,
    };
    assert.deepEqual(await line(c, '442'), {
      goal: '442', record: recordFile(c.root, '442'), state: 'open', assignments: [running], running: [running], 'handed-back': [], messages: [],
    });
  });

  test('with no record, the state is none, each list is empty, and no file is made', async (t) => {
    const c = checkout(t);
    assert.deepEqual(await line(c, '442'), {
      goal: '442', record: recordFile(c.root, '442'), state: 'none', assignments: [], running: [], 'handed-back': [], messages: [],
    });
    assert.equal(existsSync(join(c.root, '.workspace')), false);
  });

  test('sessions are printed in the order they started, a later round as its own, and hand-offs in the order they were handed back', async (t) => {
    const c = checkout(t);
    writeRecord(c.root, '278', [
      started(PLAN, 101), started('first-story', 102, { role: 'story' }), started('second-story', 103, { role: 'story' }),
      ended(PLAN, 101, { outcome: 'needs-input', model: 'claude-opus-5-5', at: '2026-12-30T12:05:00Z' }),
      handedBack('second-story', 103), handedBack('first-story', 102),
      started(PLAN, 104), ended(PLAN, 104),
    ]);
    const result = await line(c, '278');
    assert.deepEqual(states(result), [[PLAN, 'ended'], ['first-story', 'handed-back'], ['second-story', 'handed-back'], [PLAN, 'ended']]);
    assert.deepEqual(result['handed-back'].map(({ session, exit }) => [session, exit]), [['second-story', 3], ['first-story', 3]]);
    const [first, , , last] = result.assignments;
    assert.deepEqual([first.pid, first.outcome, first.exit, first.resolver, first.model, first.endedAt], [101, 'needs-input', 0, 'cli', 'claude-opus-5-5', '2026-12-30T12:05:00Z']);
    assert.deepEqual([last.pid, last.outcome], [104, 'done']);
  });

  test('a line that a writer has not finished is passed over', async (t) => {
    const c = checkout(t);
    const file = writeRecord(c.root, '442', [started(PLAN, ALIVE)]);
    appendFileSync(file, '{"event":"end","at":"2026-12');
    assert.deepEqual(states(await line(c, '442')), [[PLAN, 'running']]);
  });

  test('with no option, the command writes nothing, even for a lost session', async (t) => {
    const c = checkout(t);
    writeRecord(c.root, '442', [started(BUILD, gonePid())]);
    const text = recordText(c.root, '442');
    assert.deepEqual(states(await line(c, '442')), [[BUILD, 'lost']]);
    assert.equal(recordText(c.root, '442'), text);
    assert.equal(existsSync(pointerFile(c.root)), false);
  });
});

describe('the messages of a record', () => {
  const SENDER = 'team-messages-build';
  const TESTER = 'team-messages-test';
  const ID = '3f2a9c1d';
  const REPLY = '77b0c1e2';
  /** The message from the build to `test`, and the start of the session that got it, by a process `pid`. */
  const passedOn = (pid: number, role: 'test' | 'plan' | 'review-plan' = 'test') => [
    sent(ID, { from: 'build', session: SENDER, to: role }),
    started(TESTER, pid, { role, messages: [ID] }),
    settled(ID, 'passed-on', { session: TESTER, pid }),
  ];

  test('a message and its reply are printed whole, in the order they were recorded, also after --end', async (t) => {
    const c = checkout(t);
    const reason = "The test is the test writer's.";
    writeRecord(c.root, '486', [
      started(SENDER, 101, { role: 'build' }), ended(SENDER, 101, { outcome: 'needs-input' }),
      sent(ID, { from: 'build', session: SENDER, to: 'test' }),
      started(TESTER, 102, { role: 'test', messages: [ID] }), settled(ID, 'passed-on', { reason, session: TESTER, pid: 102 }),
      ended(TESTER, 102, { continued: false }),
      sent(REPLY, { from: 'test', session: TESTER, to: 'build', answers: ID }),
    ]);
    const result = await line(c, '486');
    const common = { checkout: '/work/lets-spec', at: AT };
    assert.deepEqual(result.messages, [
      { id: ID, from: 'build', session: SENDER, to: 'test', answers: null, replyTo: null, file: `/work/lets-spec/.workspace/lets-go/messages/${ID}.md`, ...common, result: 'passed-on', reason, sentTo: TESTER, open: false },
      { id: REPLY, from: 'test', session: TESTER, to: 'build', answers: ID, replyTo: SENDER, file: `/work/lets-spec/.workspace/lets-go/messages/${REPLY}.md`, ...common, result: null, reason: null, sentTo: null, open: true },
    ]);
    const tester = only(result, TESTER);
    assert.deepEqual([tester.messages, tester.continued, tester.waits], [[ID], false, false]);
    assert.deepEqual((await line(c, '486', '--end')).messages, result.messages);
    assert.deepEqual((await line(c, '486')).messages, result.messages);
    assert.deepEqual((await line(c, '486', '--start')).messages, [], 'a new run has a new record');
  });

  test('a message with no result is open, and a new run on the goal finds it open', async (t) => {
    const c = checkout(t);
    writeRecord(c.root, '486', [started(SENDER, 101, { role: 'build' }), ended(SENDER, 101, { outcome: 'needs-input' }), sent(ID, { from: 'build', session: SENDER, to: 'test' })]);
    const { result, reason, open } = messageOf(await line(c, '486', '--start'), ID);
    assert.deepEqual({ result, reason, open }, { result: null, reason: null, open: true });
  });

  // What became of the session that got the message, and whether the message is open again.
  const fates: [string, 'test' | 'review-plan', (pid: number) => Parameters<typeof writeRecord>[2], boolean][] = [
    ['still runs', 'test', () => [], false],
    ['is in a subagent', 'test', (pid) => [handedBack(TESTER, pid)], false],
    ['ended done', 'test', (pid) => [ended(TESTER, pid)], false],
    ['ended needs-input', 'test', (pid) => [ended(TESTER, pid, { outcome: 'needs-input' })], false],
    ['is a reviewer that ended with exit 3', 'review-plan', (pid) => [ended(TESTER, pid, { outcome: null, exit: 3 })], false],
    ['was killed', 'test', () => [], true],
    ['was lost', 'test', (pid) => [{ event: 'lost', at: AT, session: TESTER, pid }], true],
    ['ended failed', 'test', (pid) => [ended(TESTER, pid, { outcome: 'failed' })], true],
    ['ended with no report at exit 2', 'test', (pid) => [ended(TESTER, pid, { outcome: null, exit: 2 })], true],
    ['ended with no report at exit 4', 'test', (pid) => [ended(TESTER, pid, { outcome: null, exit: 4 })], true],
    ['ended with no report at exit 6', 'test', (pid) => [ended(TESTER, pid, { outcome: null, exit: 6 })], true],
  ];
  for (const [fate, role, events, open] of fates) {
    test(`a message is ${open ? 'open again' : 'not open'} when the session that got it ${fate}`, async (t) => {
      const c = checkout(t);
      const pid = fate === 'was killed' ? gonePid() : ALIVE;
      for (const result of ['passed-on', 'rerouted'] as const) {
        const [message, start] = passedOn(pid, role);
        writeRecord(c.root, '486', [message, start, settled(ID, result, { session: TESTER, pid }), ...events(pid)!]);
        const found = messageOf(await line(c, '486'), ID);
        assert.deepEqual([found.result, found.sentTo, found.open], [result, TESTER, open]);
      }
    });
  }

  test('the last session that got a message decides if it is open', async (t) => {
    const c = checkout(t);
    writeRecord(c.root, '486', [...passedOn(101), ended(TESTER, 101, { outcome: 'failed' }),
      started('team-messages-plan', 102, { messages: [ID] }), settled(ID, 'rerouted', { session: 'team-messages-plan', pid: 102, reason: 'The plan is wrong.' }), ended('team-messages-plan', 102)]);
    const found = messageOf(await line(c, '486'), ID);
    assert.deepEqual([found.result, found.reason, found.sentTo, found.open], ['rerouted', 'The plan is wrong.', 'team-messages-plan', false]);
    // The same label again, by a later process that failed.
    addEvents(c.root, '486', started('team-messages-plan', 103, { messages: [ID] }), settled(ID, 'rerouted', { session: 'team-messages-plan', pid: 103 }), ended('team-messages-plan', 103, { outcome: 'failed' }));
    assert.equal(messageOf(await line(c, '486'), ID).open, true);
  });

  for (const result of ['answered', 'no-work', 'decided', 'raised', 'replaced'] as const) {
    test(`the result ${result} closes a message, also after a session that failed on it`, async (t) => {
      const c = checkout(t);
      writeRecord(c.root, '486', [...passedOn(101), ended(TESTER, 101, { outcome: 'failed' }), settled(ID, result, { reason: 'Commit 1a2b3c4.' })]);
      const found = messageOf(await line(c, '486'), ID);
      assert.deepEqual([found.result, found.reason, found.open], [result, 'Commit 1a2b3c4.', false]);
    });
  }

  test('an assignment that ended needs-input waits, until a later one has its session and its role', async (t) => {
    const c = checkout(t);
    const planner = 'team-messages-plan';
    writeRecord(c.root, '486', [
      sent(ID, { from: 'build', session: SENDER, to: 'plan' }), started(planner, 101, { messages: [ID] }), settled(ID, 'passed-on', { session: planner, pid: 101 }),
      ended(planner, 101, { outcome: 'needs-input', continued: true }),
    ]);
    const first = await line(c, '486', '--start');
    assert.deepEqual([only(first, planner).waits, only(first, planner).continued, messageOf(first, ID).open], [true, true, false]);
    // The same label in a different role, as of a review step, does not take its place.
    addEvents(c.root, '486', started(planner, 102, { role: 'build' }), ended(planner, 102, { outcome: 'failed' }));
    assert.deepEqual((await line(c, '486')).assignments.map(({ waits }) => waits), [true, false]);
    addEvents(c.root, '486', started(planner, 103), ended(planner, 103));
    assert.deepEqual((await line(c, '486')).assignments.map(({ waits }) => waits), [false, false, false]);
  });

  test('a shape step and a story that ended needs-input do not wait', async (t) => {
    const c = checkout(t);
    const roles = ['shape', 'story', 'plan', 'test', 'build'] as const;
    writeRecord(c.root, '486', roles.flatMap((role, i) => [started(`x-${role}`, 101 + i, { role }), ended(`x-${role}`, 101 + i, { outcome: 'needs-input' })]));
    assert.deepEqual((await line(c, '486')).assignments.map(({ role, waits }) => [role, waits]), roles.map((role) => [role, role !== 'shape' && role !== 'story']));
  });

  test('continued is null until the session ends, and for a hand-off', async (t) => {
    const c = checkout(t);
    writeRecord(c.root, '486', passedOn(ALIVE));
    assert.equal(only(await line(c, '486'), TESTER).continued, null);
    addEvents(c.root, '486', handedBack(TESTER, ALIVE));
    const { messages, continued } = only(await line(c, '486'), TESTER);
    assert.deepEqual([messages, continued], [[ID], null]);
  });

  test('with no goal, the command prints the record that the pointer names, also in the worktree of a story run', async (t) => {
    const c = checkout(t);
    writeRun(c.root, '432', [started(STORY, ALIVE, { role: 'story' }), sent(ID)]);
    const own = await line(c);
    assert.deepEqual(own, await line(c, '432'));
    const child = checkout(t);
    mkdirSync(dirname(pointerFile(child.root)), { recursive: true });
    writeFileSync(pointerFile(child.root), JSON.stringify(pointerOf(c.root)));
    const result = await line(child);
    assert.deepEqual([result.goal, result.record], ['432', recordFile(c.root, '432')]);
    assert.deepEqual(result, own);
  });

  test('no goal needs a run in the checkout, and no option takes the goal from it', async (t) => {
    const c = checkout(t);
    writeRun(c.root, '486');
    assert.equal((await line(c)).goal, '486');
    const text = recordText(c.root, '486');
    for (const option of ['--start', '--wait', '--end']) failed(await c.assignments([option]), 2, /goal/);
    assert.equal(recordText(c.root, '486'), text);
    failed(await checkout(t).assignments([]), 2, /goal/);
  });
});

describe('the state of an assignment', () => {
  test('a session whose process is gone, with no end, is lost and not in running', async (t) => {
    const c = checkout(t);
    writeRecord(c.root, '442', [started(BUILD, gonePid())]);
    const result = await line(c, '442');
    assert.deepEqual(states(result), [[BUILD, 'lost']]);
    assert.deepEqual(result.running, []);
  });

  test('an end that the record holds before its start still ends the session', async (t) => {
    const c = checkout(t);
    writeRecord(c.root, '432', [ended(STORY, ALIVE), started(STORY, ALIVE, { role: 'story' })]);
    const result = await line(c, '432');
    assert.deepEqual(states(result), [[STORY, 'ended']]);
    assert.deepEqual(result.running, []);
  });

  test('a live process with another start time is not the session\'s: it is lost, and --wait returns at once', async (t) => {
    const c = checkout(t);
    writeRecord(c.root, '442', [started(BUILD, ALIVE, { processStart: OTHER_START })]);
    const result = await line(c, '442');
    assert.deepEqual(states(result), [[BUILD, 'lost']]);
    assert.deepEqual(result.running, []);
    assert.deepEqual(await line(c, '442', '--wait', '--timeout-minutes', '5'), result);
  });

  test('a live process with the recorded start time is running', async (t) => {
    const c = checkout(t);
    writeRecord(c.root, '442', [started(BUILD, ALIVE, { processStart: realIo().processStart(ALIVE) })]);
    assert.deepEqual(states(await line(c, '442')), [[BUILD, 'running']]);
  });
});

describe('--start', () => {
  test('--start after a finished run begins with an empty, open record', async (t) => {
    const c = checkout(t);
    writeRecord(c.root, '442', [started(PLAN, 101), ended(PLAN, 101), CLOSED]);
    const result = await line(c, '442', '--start');
    assert.equal(result.state, 'open');
    assert.deepEqual(result.assignments, []);
    assert.deepEqual(await line(c, '442'), result);
    assert.deepEqual(pointerOf(c.root), { goal: '442', record: recordFile(c.root, '442') });
  });

  test('--start on an unfinished run records its hand-offs and its dead sessions as lost, and keeps the rest', async (t) => {
    const c = checkout(t);
    const gone = gonePid();
    writeRecord(c.root, '442', [started('ended-plan', 101), ended('ended-plan', 101), started(PLAN, 102), handedBack(PLAN, 102), started(BUILD, gone)]);
    const result = await line(c, '442', '--start');
    assert.equal(result.state, 'open');
    assert.deepEqual(states(result), [['ended-plan', 'ended'], [PLAN, 'lost'], [BUILD, 'lost']]);
    assert.deepEqual(result['handed-back'], []);
    const lost = eventsOf(c.root, '442').filter((event) => event.event === 'lost');
    assert.deepEqual(lost.map(({ session, pid }) => [session, pid]).sort(), [[BUILD, gone], [PLAN, 102]]);
    assert.deepEqual(await line(c, '442'), result);
  });

  test('--start keeps a child of an earlier run that still runs', async (t) => {
    const c = checkout(t);
    writeRecord(c.root, '432', [started(STORY, ALIVE, { role: 'story' })]);
    const result = await line(c, '432', '--start');
    assert.deepEqual(result.running.map(({ session, pid }) => [session, pid]), [[STORY, ALIVE]]);
  });
});

describe('--wait', () => {
  test('--wait prints the record at once when nothing runs, and writes nothing', async (t) => {
    const c = checkout(t);
    writeRecord(c.root, '442', [started(PLAN, 101), ended(PLAN, 101), started(BUILD, 102), handedBack(BUILD, 102)]);
    const text = recordText(c.root, '442');
    const begun = performance.now();
    const result = await line(c, '442', '--wait', '--timeout-minutes', '5');
    assert.ok(performance.now() - begun < 10_000, 'the command did not wait');
    assert.deepEqual(result, await line(c, '442'));
    assert.equal(recordText(c.root, '442'), text);
  });

  test('--wait with no limit returns once the last running session has ended', async (t) => {
    const c = checkout(t);
    writeRecord(c.root, '432', [started(STORY, ALIVE, { role: 'story' })]);
    let returned = false;
    const waiting = c.assignments(['432', '--wait']).finally(() => { returned = true; });
    await new Promise((resolve) => setTimeout(resolve, 1500));
    assert.equal(returned, false, 'the command waits while the session runs');
    addEvents(c.root, '432', ended(STORY, ALIVE));
    const result = assignmentsLine(await waiting);
    assert.deepEqual(states(result), [[STORY, 'ended']]);
    assert.deepEqual(result.running, []);
  });
});

describe('--end', () => {
  test('--end closes an open record and keeps its assignments', async (t) => {
    const c = checkout(t);
    writeRecord(c.root, '442', [started(PLAN, 101), ended(PLAN, 101)]);
    const before = await line(c, '442');
    const result = await line(c, '442', '--end');
    assert.deepEqual(result, { ...before, state: 'closed' });
    assert.equal(only(result, PLAN).state, 'ended');
    assert.deepEqual(await line(c, '442'), result);
  });

  test('--end writes nothing for a record that is missing or closed', async (t) => {
    const c = checkout(t);
    assert.equal((await line(c, '442', '--end')).state, 'none');
    assert.equal(existsSync(join(c.root, '.workspace')), false);
    writeRecord(c.root, '442', [started(PLAN, 101), ended(PLAN, 101), CLOSED]);
    const text = recordText(c.root, '442');
    assert.equal((await line(c, '442', '--end')).state, 'closed');
    assert.equal(recordText(c.root, '442'), text);
  });
});

describe('usage and exit codes', () => {
  test('a goal that breaks the rule is exit 2, and nothing is written', async (t) => {
    const c = checkout(t);
    for (const goal of ['', 'a b', 'a\tb', 'docs/442', '.442']) {
      failed(await c.assignments([goal, '--start']), 2, /goal/);
      assert.equal(existsSync(join(c.root, '.workspace')), false, JSON.stringify(goal));
    }
    failed(await c.assignments(['../442', '--start']), 2, /\bno\b[^\n]*\//);
    assert.equal(existsSync(join(c.root, '.workspace')), false);
  });

  test('no goal, two goals, two options and a bad --timeout-minutes are exit 2, and nothing is written', async (t) => {
    const c = checkout(t);
    const cases: [string[], RegExp][] = [
      [['--start'], /goal/],
      [['442', '443', '--start'], /goal/],
      [['442', '--start', '--end'], /--start|--end/],
      [['442', '--start', '--wait'], /--start|--wait/],
      [['442', '--wait', '--end'], /--wait|--end/],
      [['442', '--timeout-minutes', '5'], /--timeout-minutes/],
      [['442', '--start', '--timeout-minutes', '5'], /--timeout-minutes/],
      [['442', '--wait', '--timeout-minutes', '0'], /--timeout-minutes/],
      [['442', '--wait', '--timeout-minutes=-1'], /--timeout-minutes/],
      [['442', '--wait', '--timeout-minutes', 'soon'], /--timeout-minutes/],
    ];
    for (const [args, named] of cases) {
      failed(await c.assignments(args), 2, named);
      assert.equal(existsSync(join(c.root, '.workspace')), false, args.join(' '));
    }
  });

  test('outside a Git repository is exit 4', async (t) => {
    const cwd = tempDir(t);
    const result = await runLets(['go', 'assignments', '442', '--start'], { cwd, env: { GIT_CEILING_DIRECTORIES: dirname(cwd) } });
    failed(result, 4, /git/i);
    assert.equal(existsSync(join(cwd, '.workspace')), false);
  });

  test('a record that cannot be written, and one that cannot be read, are exit 4', async (t) => {
    const unwritable = checkout(t);
    writeFileSync(join(unwritable.root, '.workspace'), 'a file, not a folder\n');
    failed(await unwritable.assignments(['442', '--start']), 4, /\.workspace/);
    const unreadable = checkout(t);
    mkdirSync(recordFile(unreadable.root, '442'), { recursive: true });
    failed(await unreadable.assignments(['442']), 4, /assignments-442\.jsonl/);
  });
});
