// The assignment record of a goal: every assignment of one lets-go run, kept
// in .workspace/lets-go/assignments-<goal>.jsonl under the coordinator's
// repository root. Many processes write it at once, so it is JSON Lines and
// each writer only appends one event (ADR-062); a reader folds the lines.
// The pointer .workspace/lets-go/goal.json in a checkout names the goal and
// its record, so every lets delegate call in that checkout finds the record
// with no option. No process access here; everything comes through Io.
import type { Io } from '../io.ts';
import type { Report } from './report.ts';
import type { Intent } from './intents.ts';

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
// Io.processStart gave for pid when the session started, or null.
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
};
// outcome and exit are null for an end that epic settle records; resolver,
// model and handle are null when no record line gave them.
export type EndEvent = {
  event: 'end';
  at: string;
  session: string;
  pid: number;
  exit: number | null;
  outcome: Outcome | null;
  resolver: string | null;
  model: string | null;
  handle: string | null;
};
export type HandedBackEvent = { event: 'handed-back'; at: string; session: string; pid: number; exit: number };
export type LostEvent = { event: 'lost'; at: string; session: string; pid: number };
// done: the step's done in the output of the first lets go records call
// after the session ended done.
export type ConfirmedEvent = { event: 'confirmed'; at: string; session: string; pid: number; done: boolean };
export type CloseEvent = { event: 'close'; at: string };

export type RecordEvent =
  | OpenEvent
  | RunEvent
  | StartEvent
  | EndEvent
  | HandedBackEvent
  | LostEvent
  | ConfirmedEvent
  | CloseEvent;

export const EVENTS = ['open', 'run', 'start', 'end', 'handed-back', 'lost', 'confirmed', 'close'] as const satisfies readonly RecordEvent['event'][];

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
  handle: string | null;
  checkout: string;
  pid: number;
  processStart: string | null;
  state: AssignmentState;
  outcome: Outcome | null;
  exit: number | null;
  startedAt: string;
  endedAt: string | null;
};

// The line lets go assignments prints, keys in this order. running and
// handed-back are taken from assignments: running in start order,
// handed-back in the order they were handed back.
export type RecordLine = {
  goal: string;
  record: string;
  state: RecordState;
  assignments: Assignment[];
  running: Assignment[];
  'handed-back': Assignment[];
};

// True while the process pid is the one whose start time was processStart.
// With processStart null, or a start time that cannot be read, the pid
// alone decides.
export type Alive = (pid: number, processStart: string | null) => boolean;

// What fold gives: the record's state, every assignment in start order, and
// the handed-back ones in the order they were handed back.
export type Folded = { state: RecordState; assignments: Assignment[]; handedBack: Assignment[] };

// The absolute path of the record of goal under root.
export function recordPath(_root: string, _goal: string): string {
  throw new Error('not implemented');
}

// The pointer under root, or null when there is none or it cannot be read.
export function readPointer(_root: string, _io: Pick<Io, 'readFile'>): Pointer | null {
  throw new Error('not implemented');
}

// Writes the pointer under root, through a file that moves into place.
export function writePointer(_root: string, _pointer: Pointer, _io: Pick<Io, 'mkdirp' | 'writeFile' | 'rename'>): void {
  throw new Error('not implemented');
}

// The record's lines, or null when the file does not exist.
export function readLines(_record: string, _io: Pick<Io, 'readFile'>): string[] | null {
  throw new Error('not implemented');
}

// Appends event as one line, in one write. Never rewrites the file.
export function append(_record: string, _event: RecordEvent, _io: Pick<Io, 'appendFile'>): void {
  throw new Error('not implemented');
}

// Folds lines, a missing record as null, into states. Matches each event to
// its start by session and pid, whatever the line order. A line that does
// not parse, such as one a writer has not finished, is skipped. A start
// with no end, lost or handed-back event is running while alive says so,
// else lost.
export function fold(_lines: string[] | null, _alive: Alive): Folded {
  throw new Error('not implemented');
}

// The done of the confirmed event of the assignment session and pid, or
// null when the record holds none.
export function confirmation(_lines: string[], _session: string, _pid: number): boolean | null {
  throw new Error('not implemented');
}

// Alive, from io.isAlive and io.processStart.
export function processAlive(_io: Pick<Io, 'isAlive' | 'processStart'>): Alive {
  throw new Error('not implemented');
}
