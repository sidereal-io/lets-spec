// The assignment record of a goal: every assignment of one lets-go run, kept
// in .workspace/lets-go/assignments-<goal>.jsonl under the coordinator's
// repository root. Many processes write it at once, so it is JSON Lines and
// each writer only appends one event (ADR-062); a reader folds the lines.
// The pointer .workspace/lets-go/goal.json in a checkout names the goal and
// its record, so every lets delegate call in that checkout finds the record
// with no option. No process access here; everything comes through Io.
import { join } from 'node:path';
import type { Io } from '../io.ts';
import type { Handle } from '../resolvers/kit/adapter.ts';
import { EXIT, SpawnError, UsageError } from '../resolvers/kit/errors.ts';
import type { Report } from './report.ts';
import { isReviewer } from './intents.ts';
import type { Intent, MessageRole } from './intents.ts';

// The record's file under a repository root, and the pointer's.
export const RECORD_DIR = '.workspace/lets-go';
export const POINTER_FILE = 'goal.json';

// The state of a record as lets go assignments prints it: none when the file
// does not exist, open while a run on the goal is unfinished, closed after
// --end.
export const RECORD_STATES = ['none', 'open', 'closed'] as const;
export type RecordState = (typeof RECORD_STATES)[number];

// The state of one assignment. running: started, no end, and its process is
// the one that started it. handed-back: step run exited 3, and the
// coordinator has it. ended: an end is recorded. lost: no end, and its
// process is gone, or it was handed back when a later --start ran.
export const ASSIGNMENT_STATES = ['running', 'handed-back', 'ended', 'lost'] as const;
export type AssignmentState = (typeof ASSIGNMENT_STATES)[number];

export type Outcome = Report['outcome'];

// The events, one per line. at is an ISO 8601 time in UTC. A start and the
// events after it name one assignment by session and pid; a later round of
// a step is a new start with a new pid. processStart is what
// Io.processStart gave for pid when the session started, or null. messages
// holds the ids of the messages that the session was given, in the order of
// its ## Messages section, and is absent for none. A second start of the same
// process is the same assignment: its session could not go on, so a new one
// started, and the messages of that one count.
export type OpenEvent = { event: 'open'; at: string; goal: string };
export type RunEvent = { event: 'run'; at: string };
export type StartEvent = {
  event: 'start';
  at: string;
  session: string;
  role: Intent;
  models: string[];
  checkout: string;
  pid: number;
  processStart: string | null;
  messages?: string[];
};
// outcome and exit are null for an end that epic settle records; resolver,
// model and handle are null when no record line gave them. continued is what
// the record line gave, and is absent for a session with no message.
export type EndEvent = {
  event: 'end';
  at: string;
  session: string;
  pid: number;
  exit: number | null;
  outcome: Outcome | null;
  resolver: string | null;
  model: string | null;
  handle: Handle | null;
  continued?: boolean | null;
};
export type HandedBackEvent = { event: 'handed-back'; at: string; session: string; pid: number; exit: number };
export type LostEvent = { event: 'lost'; at: string; session: string; pid: number };
// done: the step's done in the output of the first lets go records call
// after the session ended done.
export type ConfirmedEvent = { event: 'confirmed'; at: string; session: string; pid: number; done: boolean };
export type CloseEvent = { event: 'close'; at: string };

// What was done with a message. passed-on and rerouted: a session got it, of
// the role that the message is for, or of a different role. lets go message
// settle gives answered, no-work, decided and raised, and lets go message
// write --replaces gives replaced.
export const MESSAGE_RESULTS = ['passed-on', 'rerouted', 'answered', 'no-work', 'decided', 'raised', 'replaced'] as const;
export type MessageResult = (typeof MESSAGE_RESULTS)[number];

// Who sent a message: the role of a session, or the coordinator.
export type Sender = Intent | 'coordinator';

// A message. Its text is in file, an absolute path, and never in the event,
// so that the line stays under 4 KiB. session is the label of the session
// that sent it, or null for the coordinator. A message that replaces one
// keeps the from and the session of that one. answers is the id of the
// message that it replies to, or null. checkout is the repository root where
// it was recorded.
export type MessageEvent = {
  event: 'message';
  at: string;
  id: string;
  from: Sender;
  session: string | null;
  to: MessageRole;
  answers: string | null;
  file: string;
  checkout: string;
};
// A result of the message id. session and pid name the assignment that got
// it, for passed-on and rerouted, and are null for every other result. A
// message can have more than one: the last one counts.
export type MessageResultEvent = {
  event: 'message-result';
  at: string;
  id: string;
  result: MessageResult;
  reason: string;
  session: string | null;
  pid: number | null;
};

export type RecordEvent =
  | OpenEvent
  | RunEvent
  | StartEvent
  | EndEvent
  | HandedBackEvent
  | LostEvent
  | ConfirmedEvent
  | CloseEvent
  | MessageEvent
  | MessageResultEvent;

export const EVENTS = ['open', 'run', 'start', 'end', 'handed-back', 'lost', 'confirmed', 'close', 'message', 'message-result'] as const satisfies readonly RecordEvent['event'][];

// The pointer: the goal of the run in this checkout, and the absolute path
// of its record.
export type Pointer = { goal: string; record: string };

// One assignment as lets go assignments prints it, keys in this order.
// resolver, model, handle, outcome, exit and endedAt are null until the
// session ends, or when the end gave none.
export type Assignment = {
  session: string;
  role: Intent;
  models: string[];
  resolver: string | null;
  model: string | null;
  handle: Handle | null;
  checkout: string;
  pid: number;
  processStart: string | null;
  state: AssignmentState;
  outcome: Outcome | null;
  exit: number | null;
  startedAt: string;
  endedAt: string | null;
  // The ids of the start event, [] for none.
  messages: string[];
  // true: the session of an earlier assignment went on with the messages.
  // false: a new session got them. null with no message, until the session
  // ends, and when a subagent has the assignment.
  continued: boolean | null;
  // true when the assignment ended with a needs-input report, its role is
  // neither shape nor story, and the record holds no later assignment with its
  // session and its role. Its work needs a reply or an answer to continue.
  waits: boolean;
};

// One message as lets go assignments prints it, keys in this order.
export type RecordedMessage = {
  id: string;
  from: Sender;
  session: string | null;
  to: MessageRole;
  answers: string | null;
  // The label of the session that sent the message that answers names, or null
  // when there is no such message or no session sent it.
  replyTo: string | null;
  file: string;
  checkout: string;
  at: string;
  // The last result and its reason, each null while there is none.
  result: MessageResult | null;
  reason: string | null;
  // The label of the session that got it, or null.
  sentTo: string | null;
  // true with no result. For passed-on and rerouted, false only while the
  // assignment that got it, by session and pid, is running or handed-back,
  // ended done or needs-input, or is a reviewer's that ended with exit 3.
  // false for every other result.
  open: boolean;
};

// The line lets go assignments prints, keys in this order. running and
// handed-back are taken from assignments: running in start order,
// handed-back in the order they were handed back. messages is in the order
// they were recorded.
export type RecordLine = {
  goal: string;
  record: string;
  state: RecordState;
  assignments: Assignment[];
  running: Assignment[];
  'handed-back': Assignment[];
  messages: RecordedMessage[];
};

// True while the process pid is the one whose start time was processStart.
// With processStart null, or a start time that cannot be read, the pid
// alone decides.
export type Alive = (pid: number, processStart: string | null) => boolean;

// What fold gives: the record's state, every assignment in start order, the
// handed-back ones in the order they were handed back, and every message in
// the order they were recorded, [] for a record with no message event.
export type Folded = { state: RecordState; assignments: Assignment[]; handedBack: Assignment[]; messages: RecordedMessage[] };

// The absolute path of the record of goal under root.
export function recordPath(root: string, goal: string): string {
  return join(root, RECORD_DIR, `assignments-${goal}.jsonl`);
}

const pointerPath = (root: string) => join(root, RECORD_DIR, POINTER_FILE);

// The pointer under root, or null when there is none or it cannot be read.
export function readPointer(root: string, io: Pick<Io, 'readFile'>): Pointer | null {
  try {
    const text = io.readFile(pointerPath(root));
    if (text === null) return null;
    const { goal, record } = JSON.parse(text);
    return typeof goal === 'string' && typeof record === 'string' ? { goal, record } : null;
  } catch {
    return null;
  }
}

// Writes the pointer under root, through a file that moves into place.
export function writePointer(root: string, pointer: Pointer, io: Pick<Io, 'mkdirp' | 'writeFile' | 'rename'>): void {
  writeWhole(pointerPath(root), `${JSON.stringify({ goal: pointer.goal, record: pointer.record })}\n`, io);
}

// Writes path through path.new, which moves into place. Throws a SpawnError
// that names path when it cannot.
export function writeWhole(path: string, text: string, io: Pick<Io, 'mkdirp' | 'writeFile' | 'rename'>): void {
  try {
    io.mkdirp(join(path, '..'));
    io.writeFile(`${path}.new`, text);
    io.rename(`${path}.new`, path);
  } catch (error) {
    throw new SpawnError(`${path} cannot be written: ${(error as Error).message}`);
  }
}

// The record's lines, or null when the file does not exist.
export function readLines(record: string, io: Pick<Io, 'readFile'>): string[] | null {
  let text: string | null;
  try {
    text = io.readFile(record);
  } catch (error) {
    throw new SpawnError(`${record} cannot be read: ${(error as Error).message}`);
  }
  return text === null ? null : text.split('\n').filter((line) => line.trim() !== '');
}

// Appends event as one line, in one write. Never rewrites the file.
export function append(record: string, event: RecordEvent, io: Pick<Io, 'appendFile'>): void {
  try {
    io.appendFile(record, `${JSON.stringify(event)}\n`);
  } catch (error) {
    throw new SpawnError(`${record} cannot be written: ${(error as Error).message}`);
  }
}

// The events of lines, in order, without the lines that do not parse.
function eventsOf(lines: string[]): RecordEvent[] {
  const events: RecordEvent[] = [];
  for (const line of lines) {
    try {
      const value = JSON.parse(line);
      if (value !== null && typeof value === 'object' && (EVENTS as readonly unknown[]).includes(value.event)) events.push(value);
    } catch {
      // A line a writer has not finished.
    }
  }
  return events;
}

const keyOf = (event: { session: string; pid: number }) => `${event.pid} ${event.session}`;

// Folds lines, a missing record as null, into states. Matches each event to
// its start by session and pid, whatever the line order. A line that does
// not parse, such as one a writer has not finished, is skipped. A start
// with no end, lost or handed-back event is running while alive says so,
// else lost.
export function fold(lines: string[] | null, alive: Alive): Folded {
  if (lines === null) return { state: 'none', assignments: [], handedBack: [], messages: [] };
  const events = eventsOf(lines);
  let state: RecordState = 'open';
  // The last end, lost and handed-back of each assignment, and where its
  // hand-off is in the record.
  const ends = new Map<string, EndEvent>();
  const losses = new Set<string>();
  const handOffs = new Map<string, { event: HandedBackEvent; at: number }>();
  events.forEach((event, at) => {
    if (event.event === 'open' || event.event === 'run') state = 'open';
    else if (event.event === 'close') state = 'closed';
    else if (event.event === 'end') ends.set(keyOf(event), event);
    else if (event.event === 'lost') losses.add(keyOf(event));
    else if (event.event === 'handed-back') handOffs.set(keyOf(event), { event, at });
  });
  const assignments: Assignment[] = [];
  const byKey = new Map<string, Assignment>();
  const handedBack: { assignment: Assignment; at: number }[] = [];
  for (const start of events) {
    if (start.event !== 'start') continue;
    const key = keyOf(start);
    const earlier = byKey.get(key);
    if (earlier !== undefined && earlier.processStart === start.processStart) {
      earlier.messages = start.messages ?? [];
      continue;
    }
    const end = ends.get(key);
    const handOff = handOffs.get(key);
    let assignmentState: AssignmentState;
    if (end !== undefined) assignmentState = 'ended';
    else if (losses.has(key)) assignmentState = 'lost';
    else if (handOff !== undefined) assignmentState = 'handed-back';
    else assignmentState = alive(start.pid, start.processStart) ? 'running' : 'lost';
    const assignment: Assignment = {
      session: start.session,
      role: start.role,
      models: start.models,
      resolver: end?.resolver ?? null,
      model: end?.model ?? null,
      handle: end?.handle ?? null,
      checkout: start.checkout,
      pid: start.pid,
      processStart: start.processStart,
      state: assignmentState,
      outcome: end?.outcome ?? null,
      exit: end !== undefined ? end.exit : (handOff?.event.exit ?? null),
      startedAt: start.at,
      endedAt: end?.at ?? null,
      messages: start.messages ?? [],
      continued: end?.continued ?? null,
      waits: false,
    };
    assignments.push(assignment);
    byKey.set(key, assignment);
    if (assignmentState === 'handed-back') handedBack.push({ assignment, at: handOff!.at });
  }
  handedBack.sort((a, b) => a.at - b.at);
  assignments.forEach((entry, i) => {
    entry.waits = entry.outcome === 'needs-input' && entry.role !== 'shape' && entry.role !== 'story'
      && !assignments.slice(i + 1).some((later) => later.session === entry.session && later.role === entry.role);
  });
  return { state, assignments, handedBack: handedBack.map(({ assignment }) => assignment), messages: messagesOf(events, assignments) };
}

// The messages of events, each with its last result.
function messagesOf(events: RecordEvent[], assignments: Assignment[]): RecordedMessage[] {
  const sent = events.filter((event) => event.event === 'message');
  const byId = new Map(sent.map((event) => [event.id, event]));
  const results = new Map(events.filter((event) => event.event === 'message-result').map((event) => [event.id, event]));
  const got = new Map(assignments.map((entry) => [keyOf(entry), entry]));
  return sent.map(({ id, from, session, to, answers, file, checkout, at }) => {
    const last = results.get(id);
    const receiver = last === undefined || last.session === null || last.pid === null
      ? undefined
      : got.get(keyOf({ session: last.session, pid: last.pid }));
    return {
      id, from, session, to, answers,
      replyTo: answers === null ? null : (byId.get(answers)?.session ?? null),
      file, checkout, at,
      result: last?.result ?? null,
      reason: last?.reason ?? null,
      sentTo: last?.session ?? null,
      open: last === undefined || ((last.result === 'passed-on' || last.result === 'rerouted') && !hasTaken(receiver)),
    };
  });
}

// True when the session of entry has the message it was given, or acted on
// it. A reviewer's exit 3 is an end, and its subagent has the message.
function hasTaken(entry: Assignment | undefined): boolean {
  if (entry === undefined) return false;
  if (entry.state === 'running' || entry.state === 'handed-back') return true;
  return entry.state === 'ended'
    && (entry.outcome === 'done' || entry.outcome === 'needs-input' || (isReviewer(entry.role) && entry.exit === EXIT.noSession));
}

// The done of the confirmed event of the assignment session and pid, or
// null when the record holds none.
export function confirmation(lines: string[], session: string, pid: number): boolean | null {
  const key = keyOf({ session, pid });
  const found = eventsOf(lines).filter((event): event is ConfirmedEvent => event.event === 'confirmed' && keyOf(event) === key);
  return found.length === 0 ? null : found[0].done;
}

// Alive, from io.isAlive and io.processStart.
export function processAlive(io: Pick<Io, 'isAlive' | 'processStart'>): Alive {
  return (pid, processStart) => {
    if (!io.isAlive(pid)) return false;
    if (processStart === null) return true;
    const now = io.processStart(pid);
    return now === null || now === processStart;
  };
}

// The open record that the pointer under root names: its path and lines.
// null with no pointer, or a record that is missing or closed. The record
// is for one run at a time, so a writer that cannot read it records
// nothing rather than fail the command it is part of.
export function openRecord(root: string, io: Pick<Io, 'readFile'>): { record: string; lines: string[] } | null {
  const pointer = readPointer(root, io);
  if (pointer === null) return null;
  let lines: string[] | null;
  try {
    lines = readLines(pointer.record, io);
  } catch {
    return null;
  }
  if (lines === null || fold(lines, () => true).state !== 'open') return null;
  return { record: pointer.record, lines };
}

// The time of an event, from the clock in ms.
export const isoAt = (ms: number) => new Date(ms).toISOString();

// Throws a UsageError when the open record holds session as running or
// handed-back: a delegate or the coordinator has that assignment, so no
// second session may start for it.
export function refuseTaken(open: { record: string; lines: string[] }, session: string, io: Pick<Io, 'isAlive' | 'processStart'>): void {
  const taken = fold(open.lines, processAlive(io)).assignments.find((entry) => entry.session === session && (entry.state === 'running' || entry.state === 'handed-back'));
  if (taken === undefined) return;
  const why = taken.state === 'running'
    ? `running, as process ${taken.pid}: wait for it to end`
    : 'handed-back to the coordinator, which has it in a subagent or its own session: read its report with lets delegate step read';
  throw new UsageError(`the session ${session} is ${why}. The assignment record ${open.record} says so.`);
}
