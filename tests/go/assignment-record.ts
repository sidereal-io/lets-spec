// Shared helpers for tests of the assignment record: the events of a record
// file, the pointer that names it, and the checks that hold for every line
// lets go assignments prints. Not named *.test.ts, so node --test does not
// run it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import type { TestContext } from 'node:test';
import type { Assignment, EndEvent, MessageEvent, MessageResult, MessageResultEvent, OpenEvent, Pointer, RecordedMessage, RecordEvent, RecordLine, StartEvent } from '../../lets/src/delegate/assignment-record.ts';
import { type EnvChanges, type LetsResult, pathWith } from '../support/lets.ts';

/** The time of every event a test writes itself. */
export const AT = '2026-12-30T12:00:00Z';
const LINE_KEYS = ['goal', 'record', 'state', 'assignments', 'running', 'handed-back', 'messages'];
const ASSIGNMENT_KEYS = ['session', 'role', 'models', 'resolver', 'model', 'handle', 'checkout', 'pid', 'processStart', 'state', 'outcome', 'exit', 'startedAt', 'endedAt', 'messages', 'continued', 'waits'];
const MESSAGE_KEYS = ['id', 'from', 'session', 'to', 'answers', 'replyTo', 'file', 'checkout', 'at', 'result', 'reason', 'sentTo', 'open'];

/** Runs `lets <args>` in the checkout a test works in, as `DelegateRepo.run` does. */
export type RunLets = (args: string[]) => Promise<LetsResult>;

/** Where the record of `goal` is under the repository root `root`. */
export const recordFile = (root: string, goal: string) => join(root, '.workspace', 'lets-go', `assignments-${goal}.jsonl`);
/** Where the pointer is under the repository root `root`. */
export const pointerFile = (root: string) => join(root, '.workspace', 'lets-go', 'goal.json');
/** The pointer under `root`, parsed. Throws when there is none. */
export const pointerOf = (root: string): Pointer => JSON.parse(readFileSync(pointerFile(root), 'utf8'));
/** The text of the record of `goal` under `root`, or null when there is none. */
export const recordText = (root: string, goal: string) => (existsSync(recordFile(root, goal)) ? readFileSync(recordFile(root, goal), 'utf8') : null);
/** The events of the record of `goal` under `root`, one for each line. */
export const eventsOf = (root: string, goal: string): RecordEvent[] =>
  (recordText(root, goal) ?? '').split('\n').filter((line) => line !== '').map((line) => JSON.parse(line));

/** The first event of a record. */
export const opened = (goal: string): OpenEvent => ({ event: 'open', at: AT, goal });
/** The start of `session`, a plan step on claude by a process whose start time is not known, unless `over` says otherwise. */
export const started = (session: string, pid: number, over: Partial<StartEvent> = {}): StartEvent =>
  ({ event: 'start', at: AT, session, role: 'plan', models: ['claude'], checkout: '/work/lets-spec', pid, processStart: null, ...over });
/** The end of `session` with a done report and exit 0, unless `over` says otherwise. */
export const ended = (session: string, pid: number, over: Partial<EndEvent> = {}): EndEvent =>
  ({ event: 'end', at: AT, session, pid, exit: 0, outcome: 'done', resolver: 'cli', model: 'claude', handle: null, ...over });
/** The hand-off of `session` at exit 3. */
export const handedBack = (session: string, pid: number): RecordEvent => ({ event: 'handed-back', at: AT, session, pid, exit: 3 });
/** The confirmation of the end of `session`. */
export const confirmed = (session: string, pid: number, done: boolean): RecordEvent => ({ event: 'confirmed', at: AT, session, pid, done });
/** The path of the text of the message `id`, beside the record of any goal under `root`. */
export const messageFile = (root: string, id: string) => join(root, '.workspace', 'lets-go', 'messages', `${id}.md`);
/** The path of the last report of `session`, beside the record of any goal under `root`. */
export const reportFile = (root: string, session: string) => join(root, '.workspace', 'lets-go', 'reports', `${session}.json`);
/** The message `id` from the coordinator to `build`, unless `over` says otherwise. It writes no text: `writeMessage` does. */
export const sent = (id: string, over: Partial<MessageEvent> = {}): MessageEvent =>
  ({ event: 'message', at: AT, id, from: 'coordinator', session: null, to: 'build', answers: null, file: `/work/lets-spec/.workspace/lets-go/messages/${id}.md`, checkout: '/work/lets-spec', ...over });
/** The result of the message `id`, with no session, unless `over` names the one that got it. */
export const settled = (id: string, result: MessageResult, over: Partial<MessageResultEvent> = {}): MessageResultEvent =>
  ({ event: 'message-result', at: AT, id, result, reason: 'a reason', session: null, pid: null, ...over });
/** Writes the text of the message `id` under `root`, `TEXT <id>` unless `text` says otherwise, and returns its event, recorded in `root`. */
export function writeMessage(root: string, id: string, over: Partial<MessageEvent> = {}, text = `TEXT ${id}`): MessageEvent {
  const file = messageFile(root, id);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${text}\n`);
  return sent(id, { file, checkout: root, ...over });
}
/** The last event of a finished run. */
export const CLOSED: RecordEvent = { event: 'close', at: AT };

const lines = (events: RecordEvent[]) => events.map((event) => `${JSON.stringify(event)}\n`).join('');

/** Writes the record of `goal` under `root`: open, then `events`. Returns its path. */
export function writeRecord(root: string, goal: string, events: RecordEvent[] = []): string {
  const file = recordFile(root, goal);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, lines([opened(goal), ...events]));
  return file;
}

/** Appends `events` to the record of `goal` under `root`. */
export const addEvents = (root: string, goal: string, ...events: RecordEvent[]) => appendFileSync(recordFile(root, goal), lines(events));

/** Writes the record of `goal` under `root`, and the pointer that names it, as a run on the goal leaves them. */
export function writeRun(root: string, goal: string, events: RecordEvent[] = []): void {
  const record = writeRecord(root, goal, events);
  writeFileSync(pointerFile(root), `${JSON.stringify({ goal, record })}\n`);
}

/** The id of a process that has ended. */
export function gonePid(): number {
  const { pid, status } = spawnSync(process.execPath, ['-e', '']);
  assert.equal(status, 0, 'a process that ends at once');
  return pid;
}

/** A start time that no live process has. */
export const OTHER_START = 'the start time of another process';

/**
 * Variables that let a run on only the stand-ins and git read a process's
 * start time: without /proc, as on macOS, lets reads it with ps, which
 * macOS keeps in /bin.
 */
export const readsStartTimes = (t: TestContext, standIns: string): EnvChanges =>
  (existsSync('/proc/self') ? {} : { PATH: [standIns, pathWith(t, ['git']), '/bin'].join(delimiter) });

/**
 * The line an exit-0 `lets go assignments` printed. Checks what holds for
 * each one: one line, nothing on stderr, the keys in order, and `running`
 * and `handed-back` as the assignments in those states.
 */
export function assignmentsLine(result: LetsResult): RecordLine {
  assert.equal(result.code, 0, result.output);
  assert.equal(result.stderr, '', result.output);
  assert.match(result.stdout, /^[^\n]+\n$/, 'stdout is exactly one line');
  const line = JSON.parse(result.stdout) as RecordLine;
  assert.deepEqual(Object.keys(line), LINE_KEYS, result.stdout);
  for (const entry of line.assignments) {
    assert.deepEqual(Object.keys(entry), ASSIGNMENT_KEYS, JSON.stringify(entry));
    if (entry.state !== 'ended') assert.equal(entry.endedAt, null, JSON.stringify(entry));
  }
  for (const message of line.messages!) assert.deepEqual(Object.keys(message), MESSAGE_KEYS, JSON.stringify(message));
  assert.deepEqual(line.running, line.assignments.filter(({ state }) => state === 'running'));
  const byPid = (a: Assignment, b: Assignment) => a.pid - b.pid;
  assert.deepEqual([...line['handed-back']].sort(byPid), line.assignments.filter(({ state }) => state === 'handed-back').sort(byPid));
  return line;
}

/** Begins a run on `goal`, and returns the line `--start` printed. */
export const startRun = async (run: RunLets, goal: string) => assignmentsLine(await run(['go', 'assignments', goal, '--start']));
/** The line `lets go assignments <goal>` prints. */
export const readRun = async (run: RunLets, goal: string) => assignmentsLine(await run(['go', 'assignments', goal]));

/** The one assignment of `line` whose session is `session`. Fails when there is none, or more than one. */
export function only(line: RecordLine, session: string): Assignment {
  const found = line.assignments.filter((entry) => entry.session === session);
  assert.equal(found.length, 1, `one ${session} in ${JSON.stringify(line.assignments)}`);
  return found[0];
}

/** The one message of `line` whose id is `id`. Fails when there is none, or more than one. */
export function messageOf(line: RecordLine, id: string): RecordedMessage {
  const found = line.messages!.filter((entry) => entry.id === id);
  assert.equal(found.length, 1, `one ${id} in ${JSON.stringify(line.messages)}`);
  return found[0];
}

/** Each assignment of `line` as `[session, state]`, in order. */
export const states = (line: RecordLine) => line.assignments.map(({ session, state }) => [session, state]);

/** Checks that `value` is an ISO 8601 time in UTC between `before` and `after`, both `Date.now()`, to the second. */
export function assertTime(value: string | null, before: number, after: number): void {
  assert.match(String(value), /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/, `${value} is not an ISO 8601 time in UTC`);
  const ms = Date.parse(String(value));
  assert.ok(ms >= Math.floor(before / 1000) * 1000 && ms <= after, `${value} is not between ${new Date(before).toISOString()} and ${new Date(after).toISOString()}`);
}
