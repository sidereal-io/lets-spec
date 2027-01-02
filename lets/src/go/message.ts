// lets go message: the coordinator of a lets-go run writes a message to a
// delegate, and records what it did with a message that it does not pass on
// (ADR-068). A decision also goes to the pull request, so that the user sees it
// before the merge (ADR-070). Both commands use the open record that the
// pointer of the repository root names, start no session and read no lets
// config. No process access here; everything comes through deps.
import { resolve } from 'node:path';
import { append, fold, isoAt, openRecord, processAlive } from '../delegate/assignment-record.ts';
import type { Folded, MessageResult, MessageResultEvent } from '../delegate/assignment-record.ts';
import { findRepoRoot } from '../delegate/git.ts';
import { guarded } from '../delegate/guarded.ts';
import { MESSAGE_ROLES } from '../delegate/intents.ts';
import type { MessageRole } from '../delegate/intents.ts';
import { findMessage, messageFile, recordMessage } from '../delegate/messages.ts';
import type { Deps, Io } from '../io.ts';
import { EXIT, SpawnError, UsageError } from '../resolvers/kit/errors.ts';
import { oneLine } from './read.ts';

// The values of --result, with the words that print holds for each.
export const SETTLE_WORDS = {
  answered: 'answered',
  'no-work': 'no work is needed',
  decided: 'decided',
  raised: 'the user answered',
} as const satisfies Partial<Record<MessageResult, string>>;
export type SettleResult = keyof typeof SETTLE_WORDS;

// The options as typed. Every one is optional here, and run checks them, so
// that each error starts lets go:. words holds every argument of settle, of
// which exactly one is the id.
export type WriteOptions = { to?: string; textFile?: string; answers?: string; replaces?: string };
export type SettleOptions = { words: string[]; result?: string; reason?: string };

// The line on stdout, with its keys in this order.
// write: file is absolute, and print is Message <id>, coordinator to <role>.
export type WriteLine = { id: string; to: MessageRole; file: string; print: string };
// settle: reason is --reason without the spaces around it, and print is
// Message <id>: <words>. <reason>
export type SettleLine = { id: string; result: SettleResult; reason: string; print: string };

type MessageDeps = Pick<Deps, 'io' | 'cwd' | 'stdout' | 'stderr'>;

// Records the text of --text-file as a message from the coordinator, and prints
// a WriteLine. With --answers, it is the reply to that message, which gets no
// result. With --replaces, it keeps the from, the session and the answers of
// that open message, which then gets the result replaced, with the reason
// message <new id>.
//
// The exit code: 0 recorded; 2 a usage error: no open record here, --to is not
// one of MESSAGE_ROLES, the file cannot be read or holds only white space,
// --answers and --replaces together, or one that names a message that the
// record does not hold or, for --replaces, that is not open; 4 not in a Git
// repository, or a file cannot be read or written. At 2, stdout is empty and
// nothing is written.
export function write(options: WriteOptions, deps: MessageDeps): Promise<number> {
  return guarded(deps, async () => {
    const { io } = deps;
    const { textFile, answers, replaces } = options;
    if (options.to === undefined) throw new UsageError('give --to, the role that the message is for.');
    const to = MESSAGE_ROLES.find((role) => role === options.to);
    if (to === undefined) throw new UsageError(`--to ${oneLine(options.to)} is not ${MESSAGE_ROLES.join(', ')}.`);
    if (textFile === undefined) throw new UsageError('give --text-file, the file that holds the text.');
    if (answers !== undefined && replaces !== undefined) throw new UsageError('give at most one of --answers and --replaces: a message that replaces one keeps what that one answers.');
    const { root, open, folded } = await openRun(deps);
    const text = readText(textFile, deps);
    if (answers !== undefined) findMessage(folded, answers, false);
    const old = replaces === undefined ? null : findMessage(folded, replaces, true);
    const sender = old === null ? { from: 'coordinator' as const, session: null, answers } : { from: old.from, session: old.session, answers: old.answers ?? undefined };
    const id = recordMessage(open, { ...sender, to, text }, root, io);
    if (old !== null) append(open.record, resultOf(io, old.id, 'replaced', `message ${id}`), io);
    const line: WriteLine = { id, to, file: messageFile(open.record, id), print: `Message ${id}, coordinator to ${to}.` };
    deps.stdout(`${JSON.stringify(line)}\n`);
    return EXIT.ok;
  }, 'lets go: ');
}

const resultOf = (io: Pick<Io, 'now'>, id: string, result: MessageResult, reason: string): MessageResultEvent =>
  ({ event: 'message-result', at: isoAt(io.now()), id, result, reason, session: null, pid: null });

// The open record that the pointer of this repository root names.
async function openRun({ io, cwd }: Pick<Deps, 'io' | 'cwd'>): Promise<{ root: string; open: { record: string }; folded: Folded }> {
  const root = await findRepoRoot(cwd, io);
  if (root === null) throw new SpawnError(`${cwd} is not in a Git repository: git rev-parse --show-toplevel failed`);
  const open = openRecord(root, io);
  if (open === null) throw new UsageError('no run is open in this checkout: lets go assignments <goal> --start begins one.');
  return { root, open, folded: fold(open.lines, processAlive(io)) };
}

// The text of the file at path, from the working directory.
function readText(path: string, { io, cwd }: Pick<Deps, 'io' | 'cwd'>): string {
  let text: string | null;
  try {
    text = io.readFile(resolve(cwd, path));
  } catch (error) {
    throw new UsageError(`cannot read --text-file ${path}: ${(error as Error).message}`);
  }
  if (text === null) throw new UsageError(`cannot read --text-file ${path}.`);
  if (text.trim() === '') throw new UsageError(`--text-file ${path} holds only white space.`);
  return text;
}

// Gives an open message its result, and prints a SettleLine. For decided, it
// first writes the decision to the open pull request of the current branch: it
// reads the body with gh pr view just before it writes the whole body with
// gh pr edit <number> --body-file -, the body on stdin.
//
// The exit code: 0 recorded; 2 a usage error: no open record here, a message
// that the record does not hold or that is not open, a --result that is not in
// SETTLE_WORDS, a --reason that checkReason refuses, or decided with no open
// pull request; 4 as for write, or a gh command failed. At 2 and 4, the message
// is still open.
export async function settle(_options: SettleOptions, _deps: MessageDeps): Promise<number> {
  throw new Error('not implemented');
}

export const DECISIONS_HEADING = '## Coordinator decisions';

// A decision, as its line of the section writes it. from is the label of the
// session that sent the message, or coordinator.
export type Decision = { id: string; from: string; to: MessageRole; reason: string };

// body with decision as one line of its ## Coordinator decisions section:
//   - Message <id>, <from> to <to>: <reason>
// The line takes the place of the line that starts with the same Message <id>
// and a comma, and otherwise follows the last line of the section. A body with
// no section gets one at its end. Every character outside the section stays as
// it is.
export function withDecision(_body: string, _decision: Decision): string {
  throw new Error('not implemented');
}
