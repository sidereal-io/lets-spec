// lets go assignments: start, print, wait on and end the assignment record of
// a goal, the file in which lets keeps every assignment of one lets-go run.
// The record's format and fold live in delegate/assignment-record.ts. No
// process access here; everything comes through deps.
import type { Deps, Io } from '../io.ts';
import { append, fold, isoAt, processAlive, readLines, readPointer, recordPath, writePointer, writeWhole } from '../delegate/assignment-record.ts';
import type { Folded, Pointer, RecordLine } from '../delegate/assignment-record.ts';
import { findRepoRoot } from '../delegate/git.ts';
import { guarded } from '../delegate/guarded.ts';
import { EXIT, SpawnError, TimeoutError, UsageError } from '../resolvers/kit/errors.ts';

// words: every argument, of which at most one is the goal; with none, the
// pointer of the checkout names it. start, wait and end: at most one, and
// each needs a goal. timeoutMinutes: with wait only, a positive number, as
// given, so run names a bad one.
export type AssignmentsOptions = {
  words: string[];
  start?: boolean;
  wait?: boolean;
  end?: boolean;
  timeoutMinutes?: string;
};

// How often --wait reads the record.
const POLL_MS = 1000;

// The exit code: 0 the record is on stdout, 2 usage, 4 not in a Git
// repository or a file cannot be read or written, 6 --wait passed its limit.
export function run(options: AssignmentsOptions, deps: Pick<Deps, 'io' | 'cwd' | 'stdout' | 'stderr'>): Promise<number> {
  return guarded(deps, async () => {
    const { goal: given, timeoutMs } = checked(options);
    const { io } = deps;
    const root = await findRepoRoot(deps.cwd, io);
    if (root === null) throw new SpawnError(`${deps.cwd} is not in a Git repository: git rev-parse --show-toplevel failed`);
    const { goal, record } = given === null ? pointed(root, io) : { goal: given, record: recordPath(root, given) };
    const read = () => fold(readLines(record, io), processAlive(io));

    if (options.start) {
      const recorded = fold(readLines(record, io), () => true);
      if (recorded.state === 'open') {
        const now = read();
        append(record, { event: 'run', at: isoAt(io.now()) }, io);
        // A hand-off's coordinator has ended, and a running one whose
        // process is gone is lost; recorded once, so the next run agrees.
        recorded.assignments.forEach(({ session, pid, state }, i) => {
          if (state === 'handed-back' || (state === 'running' && now.assignments[i].state === 'lost')) {
            append(record, { event: 'lost', at: isoAt(io.now()), session, pid }, io);
          }
        });
      } else {
        writeWhole(record, `${JSON.stringify({ event: 'open', at: isoAt(io.now()), goal })}\n`, io);
      }
      writePointer(root, { goal, record }, io);
    } else if (options.end) {
      if (read().state === 'open') append(record, { event: 'close', at: isoAt(io.now()) }, io);
    } else if (options.wait) {
      const deadline = timeoutMs === undefined ? Infinity : io.now() + timeoutMs;
      for (let folded = read(); folded.assignments.some(({ state }) => state === 'running'); folded = read()) {
        const left = deadline - io.now();
        if (left <= 0) {
          const running = folded.assignments.filter(({ state }) => state === 'running').map(({ session }) => session);
          throw new TimeoutError(`--wait passed ${options.timeoutMinutes} minutes, and these sessions of ${goal} still run: ${running.join(', ')}`);
        }
        await io.sleep(Math.min(POLL_MS, left));
      }
    }
    deps.stdout(`${JSON.stringify(lineOf(goal, record, read()))}\n`);
    return EXIT.ok;
  }, 'lets go: ');
}

function lineOf(goal: string, record: string, { state, assignments, handedBack, messages }: Folded): RecordLine {
  return { goal, record, state, assignments, running: assignments.filter((entry) => entry.state === 'running'), 'handed-back': handedBack, messages };
}

// The pointer under root, or a UsageError when the checkout has none.
function pointed(root: string, io: Pick<Io, 'readFile'>): Pointer {
  const pointer = readPointer(root, io);
  if (pointer === null) throw new UsageError(`${root} has no lets-go run: name a goal, the run's issue key or the idea's shape name`);
  return pointer;
}

// The goal, null for none, and the time limit, or a UsageError that names
// what is wrong.
function checked({ words, start, wait, end, timeoutMinutes }: AssignmentsOptions): { goal: string | null; timeoutMs?: number } {
  if (words.length > 1) throw new UsageError(`assignments takes at most one goal, the run's issue key or the idea's shape name, and was given ${words.length}`);
  const goal = words.length === 0 ? null : checkedGoal(words[0]);
  const given = (['start', 'wait', 'end'] as const).filter((option) => ({ start, wait, end })[option]);
  if (given.length > 1) throw new UsageError(`give at most one of --start, --wait and --end, not ${given.map((o) => `--${o}`).join(' and ')}`);
  if (goal === null && given.length === 1) throw new UsageError(`--${given[0]} needs a goal: name the run's issue key or the idea's shape name`);
  if (timeoutMinutes === undefined) return { goal };
  if (!wait) throw new UsageError('--timeout-minutes goes only with --wait');
  const minutes = Number(timeoutMinutes);
  if (timeoutMinutes.trim() === '' || !Number.isFinite(minutes) || minutes <= 0) {
    throw new UsageError(`--timeout-minutes takes a positive number of minutes, not ${timeoutMinutes}`);
  }
  return { goal, timeoutMs: minutes * 60000 };
}

function checkedGoal(goal: string): string {
  if (goal === '') throw new UsageError('a goal has one or more characters');
  if (/\s/.test(goal)) throw new UsageError(`the goal ${JSON.stringify(goal)} holds white space: a goal holds none`);
  if (goal.includes('/')) throw new UsageError(`the goal ${goal} holds a /: a goal holds no /`);
  if (goal.startsWith('.')) throw new UsageError(`the goal ${goal} starts with a dot: a goal does not`);
  return goal;
}
