// The messages of a lets-go run, as lets delegate step run, step read and
// lets go message use them: how one is recorded, where its text and the last
// report of each session are, and which session gets it. The events and their
// fold are in assignment-record.ts. No process access here; everything comes
// through Io.
import { randomBytes } from 'node:crypto';
import { dirname, join } from 'node:path';
import type { Io } from '../io.ts';
import { normalizeName } from '../resolvers/kit/adapter.ts';
import type { Handle } from '../resolvers/kit/adapter.ts';
import { EXIT, SpawnError, UsageError } from '../resolvers/kit/errors.ts';
import { FAMILIES, parseModel } from '../resolvers/kit/families.ts';
import type { Family } from '../resolvers/kit/families.ts';
import { append, fold, isoAt, readLines, writeWhole } from './assignment-record.ts';
import type { Assignment, Folded, MessageResultEvent, RecordedMessage, Sender } from './assignment-record.ts';
import { isReviewer, MESSAGE_ROLES } from './intents.ts';
import type { Intent, MessageRole } from './intents.ts';
import type { GivenMessage, Report } from './report.ts';

// The folders beside the record.
export const MESSAGES_DIR = 'messages';
export const REPORTS_DIR = 'reports';

// The form of an id: 8 lowercase hexadecimal characters.
export const MESSAGE_ID = /^[0-9a-f]{8}$/;

// The longest reason, in characters. It is in a line of the record, which must
// stay under 4 KiB.
export const REASON_LIMIT = 500;

// reason without the spaces around it. Throws a UsageError that names --reason
// when it is missing, blank, longer than REASON_LIMIT or holds a line break.
export function checkReason(reason: string | undefined): string {
  if (reason === undefined) throw new UsageError('give --reason, why, on one line.');
  if (/[\r\n]/.test(reason)) throw new UsageError('--reason holds a line break: give it on one line.');
  const trimmed = reason.trim();
  if (trimmed === '') throw new UsageError('--reason is blank: say why.');
  if (trimmed.length > REASON_LIMIT) throw new UsageError(`--reason has ${trimmed.length} characters, and at most ${REASON_LIMIT} fit in the record.`);
  return trimmed;
}

// The absolute path of the text of the message id: messages/<id>.md beside
// record.
export function messageFile(record: string, id: string): string {
  return join(dirname(record), MESSAGES_DIR, `${id}.md`);
}

// The absolute path of the last report of session: reports/<session>.json
// beside record, with the name as normalizeName(session, Infinity) gives it.
export function reportFile(record: string, session: string): string {
  return join(dirname(record), REPORTS_DIR, `${normalizeName(session, Infinity)}.json`);
}

// A message that has no id yet. session is null for the coordinator.
export type MessageDraft = {
  from: Sender;
  session: string | null;
  to: MessageRole;
  text: string;
  evidence?: string;
  answers?: string;
};

// Records draft in the open record, and returns its id, which no other message
// of the record has. checkout is the repository root where it was recorded.
//
// The file is written before the event, so a record never names a file that is
// not there. It holds the text and, when there is evidence, the line Evidence:
// and the evidence after it. Throws a SpawnError that names the path when the
// file or the record cannot be written.
export function recordMessage({ record }: { record: string }, draft: MessageDraft, checkout: string, io: Pick<Io, 'readFile' | 'writeFile' | 'appendFile' | 'mkdirp' | 'rename' | 'now'>): string {
  const { from, session, to, text, evidence, answers } = draft;
  const taken = new Set(fold(readLines(record, io), () => true).messages.map((message) => message.id));
  let id: string;
  do id = randomBytes(4).toString('hex');
  while (taken.has(id) || NUMBER.test(id));
  const file = messageFile(record, id);
  const ended = (part: string) => (part.endsWith('\n') ? part : `${part}\n`);
  writeWhole(file, ended(text) + (evidence === undefined ? '' : `\nEvidence:\n\n${ended(evidence)}`), io);
  append(record, { event: 'message', at: isoAt(io.now()), id, from, session, to, answers: answers ?? null, file, checkout }, io);
  return id;
}

// An id that YAML reads as a number, such as 12345678 or 1234e567. A session
// that puts it in answers with no quotes would give no valid report.
const NUMBER = /^\d+(e\d+)?$/;

// report, each of its messages recorded in the open record as sent by session,
// and with its id first. A message that cannot be written keeps no id, and
// warn says why.
export function withRecorded(open: { record: string } | null, report: Report, sender: { from: Intent; session: string }, checkout: string, io: Parameters<typeof recordMessage>[3], warn: (error: Error) => void): Report {
  if (open === null || !('messages' in report) || report.messages === undefined) return report;
  const messages = report.messages.map((message) => {
    try {
      return { id: recordMessage(open, { ...sender, ...message }, checkout, io), ...message };
    } catch (error) {
      if (!(error instanceof SpawnError)) throw error;
      warn(error);
      return message;
    }
  });
  return { ...report, messages };
}

// The message id of the record. Throws a UsageError that names id, and its
// result when it has one, when the record does not hold it, or when it is not
// open and mustBeOpen is true.
export function findMessage(folded: Folded, id: string, mustBeOpen: boolean): RecordedMessage {
  const found = folded.messages.find((message) => message.id === id);
  if (found === undefined) throw new UsageError(`the assignment record holds no message ${id}: lets go assignments lists each one.`);
  if (mustBeOpen && !found.open) throw new UsageError(`the message ${id} is not open: its result is ${found.result}, with the reason: ${found.reason}`);
  return found;
}

// Keeps line, the report as lets printed it, as the last report of session, in
// place of an earlier one. Throws a SpawnError that names the path when it
// cannot.
export function keepReport(record: string, session: string, line: string, io: Pick<Io, 'mkdirp' | 'writeFile' | 'rename'>): void {
  writeWhole(reportFile(record, session), line, io);
}

// The report that keepReport kept for session, or null when there is none, or
// when no session of that name and role in assignments gave one: a kept file
// can be from an earlier run.
export function keptReport(record: string, assignments: Assignment[], session: string, role: Intent, io: Pick<Io, 'readFile'>): string | null {
  if (!assignments.some((entry) => entry.session === session && entry.role === role && entry.outcome !== null)) return null;
  return readKept(reportFile(record, session), io);
}

// The text of a file beside the record, or null when it does not exist.
function readKept(path: string, io: Pick<Io, 'readFile'>): string | null {
  try {
    return io.readFile(path);
  } catch (error) {
    throw new SpawnError(`${path} cannot be read: ${(error as Error).message}`);
  }
}

// The messages ids, as the ## Messages section gives them.
export function givenMessages({ messages, assignments }: Folded, ids: string[], io: Pick<Io, 'readFile'>): GivenMessage[] {
  return ids.map((id) => {
    const { from, session, file } = messages.find((message) => message.id === id)!;
    const text = readKept(file, io);
    if (text === null) throw new SpawnError(`${file}, the text of the message ${id}, does not exist.`);
    return { id, from, text, replyTo: replyRole({ from, session }), senderWaits: assignments.some((entry) => entry.waits && entry.session === session && entry.role === from) };
  });
}

// The role that a reply to a message goes to, or null when no session of a
// role that can get one sent the message.
export const replyRole = ({ from, session }: Pick<RecordedMessage, 'from' | 'session'>): MessageRole | null =>
  (session === null ? null : MESSAGE_ROLES.find((role) => role === from) ?? null);

// The results to record when the assignment to gets ids. named holds the
// messages that --message names, with the reason. Each other one is given
// again, and keeps its result and its reason.
export function resultsOf({ messages }: Folded, ids: string[], named: { ids: string[]; reason: string }, to: { session: string; pid: number; role: Intent; at: string }): MessageResultEvent[] {
  return ids.map((id) => {
    const message = messages.find((one) => one.id === id)!;
    const { result, reason } = named.ids.includes(id)
      ? { result: message.to === to.role ? 'passed-on' as const : 'rerouted' as const, reason: named.reason }
      : { result: message.result!, reason: message.reason! };
    return { event: 'message-result', at: to.at, id, result, reason, session: to.session, pid: to.pid };
  });
}

// Which session gets the messages. new: a new session, with the whole prompt.
// subagent: the coordinator's subagent had the work, so no resolver is asked,
// and step run exits 3 with both files. resume: the session that did the work,
// with the model that it keeps and the family of that model, null when the
// record does not say it.
export type Continuation =
  | { kind: 'new' }
  | { kind: 'subagent' }
  | { kind: 'resume'; resolver: string; handle: Handle; model: string | null; family: Family | null };

export type ContinuationInput = {
  assignments: Assignment[];
  session: string;
  role: Intent;
  newSession: boolean;
  // The checkout that the record names still exists.
  exists: (checkout: string) => boolean;
  // The resolver of that name runs here and has resume.
  canResume: (resolver: string) => boolean;
};

// The first rule that matches the last assignment of session and role, but for
// one that ended with exit 2, as when every resolver declined: no session had
// its messages, so it says nothing of the session that did the work.
//   1. newSession, or no such assignment: new.
//   2. It was handed back to a subagent, so its exit is 3: subagent.
//   3. Its checkout does not exist, it has no handle, as after exit 4 or 6, or
//      its resolver cannot resume: new.
//   4. Any other: resume.
// A resolver can still refuse, and the caller then starts a new session.
export function continuation({ assignments, session, role, newSession, exists, canResume }: ContinuationInput): Continuation {
  const last = assignments.findLast((entry) => entry.session === session && entry.role === role && entry.exit !== EXIT.usage);
  if (newSession || last === undefined) return { kind: 'new' };
  if (last.exit === EXIT.noSession) return { kind: 'subagent' };
  const { resolver, handle, model, checkout } = last;
  if (handle === null || resolver === null || !exists(checkout) || !canResume(resolver)) return { kind: 'new' };
  return { kind: 'resume', resolver, handle, model, family: familyOf(model, assignments) };
}

// The family of model, which an assignment's record line names without it. The
// --model value that asked for it says it, and otherwise the model's own name.
function familyOf(model: string | null, assignments: Assignment[]): Family | null {
  if (model === null) return null;
  const asked = assignments.flatMap((entry) => entry.models).map(parseModel).find((one) => one?.model === model);
  return asked?.family ?? FAMILIES.find((family) => model.startsWith(family)) ?? null;
}

// The ids that a new session of session and role gets, each once: first the
// messages of each assignment after its last one that ended done, or of each
// one when none did, in the order the session got them, without one whose last
// result does not name that session; then ids, the ones that --message names.
// A reviewer gets only ids: it never waits, and a message that it was given
// would turn its next review into an answer.
export function messagesForNewSession({ assignments, messages }: Folded, session: string, role: Intent, ids: string[]): string[] {
  if (isReviewer(role)) return ids;
  const own = assignments.filter((entry) => entry.session === session && entry.role === role);
  const since = own.slice(own.findLastIndex((entry) => entry.outcome === 'done') + 1);
  const earlier = since.flatMap((entry) => entry.messages).filter((id) => messages.some((message) => message.id === id && message.sentTo === session));
  return [...new Set([...earlier, ...ids])];
}
