// lets go message: the coordinator of a lets-go run writes a message to a
// delegate, and records what it did with a message that it does not pass on
// (ADR-068). A decision also goes to the pull request, so that the user sees it
// before the merge (ADR-070). Both commands use the open record that the
// pointer of the repository root names, start no session and read no lets
// config. No process access here; everything comes through deps.
import type { MessageResult } from '../delegate/assignment-record.ts';
import type { MessageRole } from '../delegate/intents.ts';
import type { Deps } from '../io.ts';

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
export async function write(_options: WriteOptions, _deps: MessageDeps): Promise<number> {
  throw new Error('not implemented');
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
