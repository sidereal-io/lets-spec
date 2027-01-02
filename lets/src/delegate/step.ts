// lets delegate step run: run a prompt in a fresh session, wait for its
// final message, and print a report. For a step, the session may write
// files, and the report is the step report its final message ends with;
// there is no tree check, since a step is meant to change files. For a
// reviewer, the session is read-only, the tree is checked after it, and
// its final message comes back whole as the findings. No process access
// here; everything comes through deps.
import { resolve } from 'node:path';
import type { Deps, Io } from '../io.ts';
import { append, fold, isoAt, openRecord, processAlive, refuseTaken } from './assignment-record.ts';
import type { Folded } from './assignment-record.ts';
import { readConfig } from './config.ts';
import { EXIT, Refused, SessionFailed, SpawnError, UsageError } from '../resolvers/kit/errors.ts';
import { changedPaths, findRepoRoot, headCommit, repoRoot, treeStatus } from './git.ts';
import { guarded } from './guarded.ts';
import { checkReason, continuation, findMessage, givenMessages, keepReport, keptReport, messagesForNewSession, replyRole, resultsOf, withRecorded } from './messages.ts';
import type { Continuation } from './messages.ts';
import { checkModels, finishSession, inAdapter, pick, withModels } from './lookup.ts';
import { readPromptFile } from './prompt-file.ts';
import { printedReport, readAnswers, readReport, withAnswers, withAuthor, withEarlierReport, withMessages, withTeam } from './report.ts';
import type { Report } from './report.ts';
import { normalizeName } from '../resolvers/kit/adapter.ts';
import type { Adapter, Handle } from '../resolvers/kit/adapter.ts';
import { parseModel } from '../resolvers/kit/families.ts';
import { saveMessages, savePrompt } from '../resolvers/kit/saved-prompt.ts';
import type { Effort, Family } from '../resolvers/kit/families.ts';
import { isReviewer, kindFor, MESSAGE_ROLES, recordsAuthor } from './intents.ts';
import type { Intent, MessageRole } from './intents.ts';

// How long a step may run, in minutes, at every effort. A step such as
// build runs far longer than a review.
export const STEP_TIMEOUT_MINUTES = 120;
// How long a story run may take: it runs up to six steps in turn.
export const STORY_TIMEOUT_MINUTES = 600;
// How long a reviewer may run, in minutes, for each effort.
export const REVIEW_TIMEOUT_MINUTES: Record<Effort, number> = { low: 30, medium: 30, high: 45 };

// The time limit in minutes: the one given, else the intent's own.
export function timeoutFor(intent: Intent, effort: Effort, timeoutMinutes: number | undefined): number {
  if (timeoutMinutes !== undefined) return timeoutMinutes;
  if (isReviewer(intent)) return REVIEW_TIMEOUT_MINUTES[effort];
  return intent === 'story' ? STORY_TIMEOUT_MINUTES : STEP_TIMEOUT_MINUTES;
}

// for: the intent, recorded in the record line. models: each <family> or
// <family>/<model>, best first, asked for one at a time until one is not
// refused. sourceFamily: for a reviewer, the family that wrote the work
// under review; optional with messages. answersFile: the user's answers to the questions of the
// last needs-input report, which lets appends to the prompt. exitFile:
// where to record the exit code once it is known, for lets delegate step
// wait; a hidden option, which lets delegate step start gives. messages: the
// ids of the open messages that the session gets, in order, with reason, why
// they go to it, on one line. newSession: start a new session also when the
// one that did the work can go on. Without messages, reason and newSession
// are usage errors.
export type StepOptions = { for: Intent; name: string; promptFile: string; effort: Effort; models: string[]; sourceFamily?: Family; timeoutMinutes?: number; answersFile?: string; exitFile?: string; messages?: string[]; reason?: string; newSession?: boolean };

// The exit code: 0 a report is on stdout, whatever its outcome, 2 usage,
// 3 every model refused, 4 the outcome is unknown, 6 timeout.
//
// With messages, the session that did the work goes on when continuation says
// so and its resolver does not refuse; otherwise a new one gets the whole
// prompt. It then also exits 3, with no model on stderr, when the last session
// ran in a subagent, and every exit 3 names both saved files on stderr. At
// exit 2 for one of the three options, nothing is recorded.
export async function run(options: StepOptions, deps: Deps): Promise<number> {
  const recording: Recording = {};
  // step start recorded a background run's start, so its end needs the root
  // even when the run fails before step finds it.
  if (options.exitFile !== undefined) recording.root = (await findRepoRoot(deps.cwd, deps.io)) ?? undefined;
  const code = await guarded(deps, () => step(options, deps, recording));
  recordEnd(options, deps, recording, code);
  // Written after stdout and stderr, so a reader that finds the exit file
  // finds the whole report too.
  if (options.exitFile !== undefined) {
    deps.io.writeFile(resolve(deps.cwd, options.exitFile), `${JSON.stringify({ exit: code, endedAt: deps.io.now() })}\n`);
  }
  return code;
}

// What step run learns for the assignment record: the repository root, the
// open record when step run wrote the session's start, and what the
// session gave.
type Recording = {
  root?: string;
  started?: { record: string };
  report?: Report;
  resolver?: string;
  model?: string;
  handle?: Handle | null;
  // Whether the session of an earlier assignment goes on with the messages.
  // Set once a session with messages is asked for.
  continued?: boolean;
};

// Records the session's start in the open record that the pointer of root
// names, with the messages ids, and then the result of each. A background
// run, which has an exit file, does neither: step start did.
function recordStart(options: StepOptions, root: string, io: Io, recording: Recording, { run, named }: Work, ids: string[]): void {
  recording.root = root;
  if (options.exitFile !== undefined || run === null) return;
  const pid = io.pid();
  const at = isoAt(io.now());
  append(run.record, {
    event: 'start', at, session: options.name, role: options.for, models: options.models,
    checkout: root, pid, processStart: io.processStart(pid), ...(ids.length > 0 && { messages: ids }),
  }, io);
  recording.started = { record: run.record };
  for (const event of resultsOf(run.folded, ids, named, { session: options.name, pid, role: options.for, at })) append(run.record, event, io);
}

// The messages of a run. run is the open record as it was before the session
// started, or null for none. named holds the messages that --message names,
// with the reason, and all holds the ids that a new session gets.
type Work = { run: { record: string; folded: Folded } | null; named: { ids: string[]; reason: string }; all: string[] };

// Throws a UsageError when a message option does not fit, when the open record
// does not hold a message as open, and, but for a background run, when a
// delegate has the same --name.
function findWork(options: StepOptions, root: string, { io }: Pick<Deps, 'io'>): Work {
  const { for: intent, name } = options;
  const ids = [...new Set(options.messages ?? [])];
  if (ids.length === 0) {
    if (options.reason !== undefined) throw new UsageError('--reason goes only with --message.');
    if (options.newSession) throw new UsageError('--new-session goes only with --message: a run with no message always starts a new session.');
  } else {
    if (!(MESSAGE_ROLES as readonly string[]).includes(intent)) throw new UsageError(`--for ${intent} takes no --message: a message is for ${MESSAGE_ROLES.join(', ')}.`);
    if (isReviewer(intent) && ids.length > 1) throw new UsageError(`--for ${intent} takes one --message: the final message of a reviewer answers one.`);
  }
  const reason = ids.length === 0 ? '' : checkReason(options.reason);
  const open = openRecord(root, io);
  if (open === null) {
    if (ids.length > 0) throw new UsageError('no run is open in this checkout, so no assignment record holds the message.');
    return { run: null, named: { ids, reason }, all: [] };
  }
  const folded = fold(open.lines, processAlive(io));
  for (const id of ids) findMessage(folded, id, true);
  if (options.exitFile === undefined) refuseTaken(open, name, io);
  return { run: { record: open.record, folded }, named: { ids, reason }, all: messagesForNewSession(folded, name, intent, ids) };
}

// Records the session's end, or its hand-off at exit 3, in the record that
// holds its start, or, for a background run, in the open record of its
// checkout. A reviewer's exit 3 is an end: a review skill runs its subagent
// without lets delegate step read, so nothing would end its hand-off, and
// the next round of the review would be refused. A record that cannot be
// written is said on stderr, and the step's own exit code stands.
function recordEnd(options: StepOptions, { io, stderr }: Deps, recording: Recording, code: number): void {
  const record = recording.started?.record
    ?? (options.exitFile !== undefined && recording.root !== undefined ? openRecord(recording.root, io)?.record : undefined);
  if (record === undefined) return;
  const at = isoAt(io.now());
  const session = options.name;
  const pid = io.pid();
  try {
    append(record, code === EXIT.noSession && !isReviewer(options.for)
      ? { event: 'handed-back', at, session, pid, exit: code }
      : {
        event: 'end', at, session, pid, exit: code, outcome: recording.report?.outcome ?? null,
        resolver: recording.resolver ?? null, model: recording.model ?? null, handle: recording.handle ?? null,
        // At the other codes, no session has the messages, or a subagent does.
        ...(recording.continued !== undefined && code !== EXIT.usage && code !== EXIT.noSession && { continued: recording.continued }),
      }, io);
  } catch (error) {
    stderr(`lets delegate: ${(error as Error).message}\n`);
  }
}

// What a session gave: its handle, its final message and the checkout it ran
// in, or, when the resolver reports it failed, only why.
type Ended = { handle: Handle; text: string; checkout: string | null } | { handle: null; reason: string; checkout: null };

// The model that ran. family is null only for a session that goes on, when the
// record does not say it.
type Ran = { family: Family | null; model: string | null };

// What a session needs: the adapter that answered, the call that runs the
// session, new or one that goes on, and where it runs. continued is what the
// record line says of a session with --message, and absent for any other.
type Session = { adapter: Adapter; ask: () => Promise<{ value: Ended; ran: Ran }>; cwd: string; deps: Deps; continued?: boolean };

// What a session gave: the report, the resolver and the model that ran it, and
// the fields of the record line between model and durationSeconds.
type Outcome = { report: Report; resolver: string; fields: Record<string, unknown> } & Ran;

// A session the resolver reports failed is a failed report, not an exit
// code, so the caller reads every outcome in one place. The resolver gives
// no handle for it, and keeps the session itself.
async function orFailed(session: () => Promise<Exclude<Ended, { handle: null }>>): Promise<Ended> {
  try {
    return await session();
  } catch (error) {
    if (!(error instanceof SessionFailed)) throw error;
    return { handle: null, reason: error.message, checkout: null };
  }
}

// Throws a UsageError naming the option when it does not fit the intent:
// only a reviewer takes --source-family, and needs it, except with
// --message, when it reviews nothing. A reviewer, which never reports
// needs-input, has no questions to answer.
export function checkIntentOptions({ for: intent, sourceFamily, answersFile, messages = [] }: Pick<StepOptions, 'for' | 'sourceFamily' | 'answersFile' | 'messages'>): void {
  if (isReviewer(intent)) {
    if (sourceFamily === undefined && messages.length === 0) throw new UsageError(`--for ${intent} needs --source-family, the family that wrote the work under review.`);
    if (answersFile !== undefined) throw new UsageError(`--for ${intent} takes no --answers-file: a reviewer never asks questions.`);
  } else if (sourceFamily !== undefined) {
    throw new UsageError(`--for ${intent} takes no --source-family: only review-plan and review-build do.`);
  }
}

async function step(options: StepOptions, deps: Deps, recording: Recording) {
  const { for: intent, name, promptFile, effort, models, timeoutMinutes, answersFile } = options;
  const { io } = deps;
  const started = io.now();
  checkIntentOptions(options);
  checkModels(models);
  const { config, team, fileOf } = await readConfig(deps);
  const written = withTeam(readPromptFile(promptFile, deps), intent, team);
  const answers = answersFile === undefined ? undefined : readAnswersFile(answersFile, deps);
  const cwd = await repoRoot(deps.cwd, io);
  const work = findWork(options, cwd, deps);
  const { run, named, all } = work;
  const answered = (text: string) => (answers === undefined ? text : withAnswers(text, answers));
  const earlier = run === null || all.length === 0 ? null : { report: keptReport(run.record, run.folded.assignments, name, intent, io), messages: givenMessages(run.folded, all, io) };
  // Built for each model, so a prompt sent after a refusal never names the
  // refused one.
  const promptFor = (model: string) => {
    const authored = recordsAuthor(intent) ? withAuthor(written, model) : written;
    return answered(earlier === null ? authored : withMessages(withEarlierReport(authored, earlier.report), intent, earlier.messages));
  };
  const resolverOf = (resolver: string): Adapter | undefined => (deps.resolvers as Record<string, Adapter | undefined>)[resolver];
  // A detect that fails ends the command before anything is recorded, so the
  // next call can still continue the session.
  const how: Continuation = run === null || named.ids.length === 0 ? { kind: 'new' } : await inAdapter(async () => continuation({
    assignments: run.folded.assignments, session: name, role: intent, newSession: options.newSession === true,
    exists: (checkout) => io.exists(checkout),
    canResume: (resolver) => resolverOf(resolver)?.resume !== undefined && resolverOf(resolver)!.detect(),
  }));
  // What is already uncommitted is the user's, not the reviewer's.
  const before = isReviewer(intent) ? await treeStatus(cwd, io) : [];
  const [message] = isReviewer(intent) ? named.ids.map((id) => findMessage(run!.folded, id, true)) : [];
  const asked = message === undefined ? null : { id: message.id, replyTo: replyRole(message), head: await headCommit(cwd, io) };

  recordStart(options, cwd, io, recording, work, how.kind === 'resume' ? named.ids : all);
  const messagesOnly = () => answered(withMessages('', intent, givenMessages(run!.folded, named.ids, io)));
  // Saves both texts for the caller's subagent, and says where they are.
  const saved = () => inAdapter(async () => {
    const prompt = savePrompt(io, cwd, normalizeName(name), promptFor(models[0]));
    const goesOn = saveMessages(io, cwd, normalizeName(name), messagesOnly());
    return `The whole prompt for a new subagent is saved in ${prompt}, and the text for the subagent that did the work, which can go on with it, in ${goesOn}.`
      + (isReviewer(intent) ? '' : ' Then run lets delegate step read --message-file <file> on its final message.');
  });
  if (how.kind === 'subagent') throw new Refused(`the last session ${name} ran in a subagent, so no resolver was asked. ${await saved()}`);

  const timeoutMs = timeoutFor(intent, effort, timeoutMinutes) * 60000;
  const outcomeOf = (session: Session) => (isReviewer(intent) ? reviewerSession(session, options.sourceFamily, before, asked) : stepSession(session));
  let outcome: Outcome | null = null;
  if (how.kind === 'resume') {
    const adapter = resolverOf(how.resolver)!;
    recording.continued = true;
    const ask = async () => ({
      value: await inAdapter(() => orFailed(() => adapter.resume!(how.handle, messagesOnly(), { cwd, timeoutMs }))),
      ran: { family: how.family, model: how.model },
    });
    try {
      outcome = await outcomeOf({ adapter, ask, cwd, deps, continued: true });
    } catch (error) {
      if (!(error instanceof Refused)) throw error;
      deps.stderr(`lets delegate: the session ${name} cannot go on, so a new one gets the whole prompt: ${error.message}\n`);
      // The new session also gets the messages that this one already had.
      if (all.length > named.ids.length) recordStart(options, cwd, io, recording, work, all);
    }
  }
  if (outcome === null) {
    if (all.length > 0) recording.continued = false;
    const adapter = await pick(kindFor(intent), { ...deps, config, fileOf });
    const input = (model: string) => ({ name: normalizeName(name), prompt: promptFor(model), cwd, ...parseModel(model)!, effort });
    const ask = async () => {
      const { value, model: sent } = await withModels(models, (model) => orFailed(async () => (
        isReviewer(intent) ? await adapter.run(input(model), { timeoutMs }) : { checkout: null, ...await adapter.step!(input(model), { timeoutMs }) })));
      const { family, model } = parseModel(sent)!;
      // The model that ran, else the --model value, when it names only a family.
      return { value, ran: { family, model: model ?? sent } };
    };
    try {
      outcome = await outcomeOf({ adapter, ask, cwd, deps, ...(named.ids.length > 0 && { continued: false }) });
    } catch (error) {
      if (error instanceof Refused && named.ids.length > 0) error.message += `\n${await saved()}`;
      throw error;
    }
  }
  const { report: given, resolver, family, model, fields } = outcome;

  const warn = (error: Error) => deps.stderr(`lets delegate: ${error.message}\n`);
  const open = openRecord(cwd, io);
  const report = withRecorded(open, given, { from: intent, session: name }, cwd, io, warn);
  const line = printedReport(report, io.now());
  deps.stdout(line);
  if (open !== null) {
    try {
      keepReport(open.record, name, line, io);
    } catch (error) {
      warn(error as Error);
    }
  }
  const durationSeconds = Math.round((io.now() - started) / 1000);
  Object.assign(recording, { report, resolver, model, handle: (fields.handle as Handle | null | undefined) ?? null });
  deps.stderr(`${JSON.stringify({ for: intent, resolver, family, model, ...fields, durationSeconds })}\n`);
  return EXIT.ok;
}

// A session that may write files, whose final message ends with a step
// report. Only a done step is cleaned up. Any other is kept for a person to
// read.
async function stepSession({ adapter, ask, cwd, deps, continued }: Session): Promise<Outcome> {
  const { value: ended, ran } = await ask();
  const { handle } = ended;
  const report: Report = 'text' in ended ? readReport(ended.text) : { outcome: 'failed', reason: ended.reason };
  if (handle !== null) await finishSession(adapter, handle, { cwd, ok: report.outcome === 'done', deps });
  return { report, resolver: adapter.name, ...ran, fields: { handle, ...(continued !== undefined && { continued }) } };
}

// A reviewer: a read-only session, whose final message is the findings.
// before: the tree's entries before the session, which are the user's.
// Only a done reviewer is cleaned up. Any other is kept for a person to
// read. Throws a SpawnError when the tree cannot be checked after the
// session, since lets cannot tell whether the reviewer kept to read-only.
// asked: the message that the reviewer answers, the role that the answer goes
// to, or null when no session sent the message, and HEAD of cwd before the
// session. No step reads the commit of an answer, so lets checks it here. null
// for a review.
async function reviewerSession({ adapter, ask, cwd, deps, continued }: Session, sourceFamily: Family | undefined, before: string[], asked: { id: string; replyTo: MessageRole | null; head: string | null } | null): Promise<Outcome> {
  const { io } = deps;
  const { value: ended, ran } = await ask();
  const { handle, checkout } = ended;
  const where = handle === null ? '' : ` (${handle.kind} ${handle.id})`;
  const finish = (ok: boolean) => (handle === null ? undefined : finishSession(adapter, handle, { cwd, ok, deps }));
  // Read after the session, so a commit it made shows.
  const commit = checkout === null ? null : await headCommit(checkout, io);
  const head = asked === null ? null : await headCommit(cwd, io);

  let changed: string[];
  try {
    changed = await changedPaths(cwd, io, before);
  } catch (error) {
    if (!(error instanceof SpawnError)) throw error;
    await finish(false);
    throw new SpawnError(`could not check the tree after the session: ${error.message}${where}`);
  }
  const gitClean = changed.length === 0;
  let report: Report;
  if (!('text' in ended)) report = { outcome: 'failed', reason: ended.reason };
  else if (ended.text.trim() === '') report = { outcome: 'failed', reason: `${adapter.name} gave an empty final message${where}` };
  else if (!gitClean) report = { outcome: 'failed', reason: `the session changed files outside .workspace/${where}${asked === null ? '' : `: ${changed.join(', ')}`}` };
  else if (asked !== null && head !== asked.head) report = { outcome: 'failed', reason: `the session moved HEAD from ${asked.head} to ${head}${where}` };
  else report = { outcome: 'done', findings: ended.text, ...(asked?.replyTo && { messages: [{ to: asked.replyTo, text: ended.text, answers: asked.id }] }) };
  await finish(report.outcome === 'done');
  const independent = sourceFamily === undefined ? null : ran.family !== sourceFamily;
  return { report, resolver: adapter.name, ...ran, fields: { independent, handle, ...(continued !== undefined && { continued }), checkout, commit, gitClean } };
}

// The pairs in answersFile, taken from the working directory.
export function readAnswersFile(answersFile: string, { cwd, io }: Pick<Deps, 'cwd' | 'io'>) {
  const text = io.readFile(resolve(cwd, answersFile));
  if (text === null) throw new UsageError(`cannot read --answers-file ${answersFile}`);
  return readAnswers(text, answersFile);
}
