// lets delegate step run: run a prompt in a fresh session, wait for its
// final message, and print a report. For a step, the session may write
// files, and the report is the step report its final message ends with;
// there is no tree check, since a step is meant to change files. For a
// reviewer, the session is read-only, the tree is checked after it, and
// its final message comes back whole as the findings. No process access
// here; everything comes through deps.
import { resolve } from 'node:path';
import type { Deps, Io } from '../io.ts';
import { append, isoAt, openRecord, refuseTaken } from './assignment-record.ts';
import { readConfig } from './config.ts';
import { EXIT, SessionFailed, SpawnError, UsageError } from '../resolvers/kit/errors.ts';
import { findRepoRoot, headCommit, isTreeClean, repoRoot, treeStatus } from './git.ts';
import { guarded } from './guarded.ts';
import { keepReport, withRecorded } from './messages.ts';
import { checkModels, finishSession, pick, withModels } from './lookup.ts';
import { readPromptFile } from './prompt-file.ts';
import { printedReport, readAnswers, readReport, withAnswers, withAuthor, withTeam } from './report.ts';
import type { Report } from './report.ts';
import { normalizeName } from '../resolvers/kit/adapter.ts';
import type { Adapter, Handle, RunInput } from '../resolvers/kit/adapter.ts';
import { parseModel } from '../resolvers/kit/families.ts';
import type { Effort, Family } from '../resolvers/kit/families.ts';
import { isReviewer, kindFor, recordsAuthor } from './intents.ts';
import type { Intent } from './intents.ts';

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
// under review. answersFile: the user's answers to the questions of the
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
  if (options.messages !== undefined || options.reason !== undefined || options.newSession) throw new Error('not implemented');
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
};

// Records the session's start in the open record that the pointer of root
// names, after the check that no delegate has the same --name. A
// background run, which has an exit file, makes neither: step start did.
function recordStart(options: StepOptions, root: string, io: Io, recording: Recording): void {
  recording.root = root;
  if (options.exitFile !== undefined) return;
  const open = openRecord(root, io);
  if (open === null) return;
  refuseTaken(open, options.name, io);
  const pid = io.pid();
  append(open.record, {
    event: 'start', at: isoAt(io.now()), session: options.name, role: options.for, models: options.models,
    checkout: root, pid, processStart: io.processStart(pid),
  }, io);
  recording.started = { record: open.record };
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
      }, io);
  } catch (error) {
    stderr(`lets delegate: ${(error as Error).message}\n`);
  }
}

// What a session needs: the adapter that answered, the request for each
// model, best first, and where and how long it runs.
type Session = { adapter: Adapter; models: string[]; input: (model: string) => RunInput; cwd: string; timeoutMs: number; deps: Deps };

// What a session gave: the report, the --model that ran it, and the fields
// of the record line between model and durationSeconds.
type Outcome = { report: Report; sent: string; fields: Record<string, unknown> };

// Throws a UsageError naming the option when it does not fit the intent:
// only a reviewer takes --source-family, and needs it, and a reviewer,
// which never reports needs-input, has no questions to answer.
export function checkIntentOptions({ for: intent, sourceFamily, answersFile }: Pick<StepOptions, 'for' | 'sourceFamily' | 'answersFile'>): void {
  if (isReviewer(intent)) {
    if (sourceFamily === undefined) throw new UsageError(`--for ${intent} needs --source-family, the family that wrote the work under review.`);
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
  // Built for each model, so a prompt sent after a refusal never names the
  // refused one.
  const promptFor = (model: string) => {
    const authored = recordsAuthor(intent) ? withAuthor(written, model) : written;
    return answers === undefined ? authored : withAnswers(authored, answers);
  };
  const cwd = await repoRoot(deps.cwd, io);
  // What is already uncommitted is the user's, not the reviewer's.
  const before = isReviewer(intent) ? await treeStatus(cwd, io) : [];

  recordStart(options, cwd, io, recording);
  const adapter = await pick(kindFor(intent), { ...deps, config, fileOf });
  const timeoutMs = timeoutFor(intent, effort, timeoutMinutes) * 60000;
  const input = (model: string) => ({ name: normalizeName(name), prompt: promptFor(model), cwd, ...parseModel(model)!, effort });
  const session: Session = { adapter, models, input, cwd, timeoutMs, deps };
  const { report: given, sent, fields } = isReviewer(intent)
    ? await reviewerSession(session, options.sourceFamily, before)
    : await stepSession(session);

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
  const { family, model } = parseModel(sent)!;
  Object.assign(recording, { report, resolver: adapter.name, model: model ?? sent, handle: (fields.handle as Handle | null | undefined) ?? null });
  // The model that ran, else the --model value, when it names only a family.
  deps.stderr(`${JSON.stringify({ for: intent, resolver: adapter.name, family, model: model ?? sent, ...fields, durationSeconds })}\n`);
  return EXIT.ok;
}

// A session that may write files, whose final message ends with a step
// report. Only a done step is cleaned up. Any other is kept for a person to
// read.
async function stepSession({ adapter, models, input, cwd, timeoutMs, deps }: Session): Promise<Outcome> {
  // A session the resolver reports failed is a failed report, not an exit
  // code, so the caller reads every outcome in one place. The resolver gives
  // no handle for it, and keeps the session itself.
  const { value: { handle, report }, model: sent } = await withModels(models, async (model): Promise<{ handle: Handle | null; report: Report }> => {
    try {
      const { handle, text } = await adapter.step!(input(model), { timeoutMs });
      return { handle, report: readReport(text) };
    } catch (error) {
      if (!(error instanceof SessionFailed)) throw error;
      return { handle: null, report: { outcome: 'failed', reason: error.message } };
    }
  });
  if (handle !== null) await finishSession(adapter, handle, { cwd, ok: report.outcome === 'done', deps });
  return { report, sent, fields: { handle } };
}

// A reviewer: a read-only session, whose final message is the findings.
// before: the tree's entries before the session, which are the user's.
// Only a done reviewer is cleaned up. Any other is kept for a person to
// read. Throws a SpawnError when the tree cannot be checked after the
// session, since lets cannot tell whether the reviewer kept to read-only.
async function reviewerSession({ adapter, models, input, cwd, timeoutMs, deps }: Session, sourceFamily: Family | undefined, before: string[]): Promise<Outcome> {
  const { io } = deps;
  type Ran = { handle: Handle; text: string; checkout: string | null } | { handle: null; reason: string; checkout: null };
  // As for a step, a session the resolver reports failed gives no handle.
  const { value: ran, model: sent } = await withModels(models, async (model): Promise<Ran> => {
    try {
      return await adapter.run(input(model), { timeoutMs });
    } catch (error) {
      if (!(error instanceof SessionFailed)) throw error;
      return { handle: null, reason: error.message, checkout: null };
    }
  });
  const { handle, checkout } = ran;
  const where = handle === null ? '' : ` (${handle.kind} ${handle.id})`;
  const finish = (ok: boolean) => (handle === null ? undefined : finishSession(adapter, handle, { cwd, ok, deps }));
  // Read after the session, so a commit it made shows.
  const commit = checkout === null ? null : await headCommit(checkout, io);

  let gitClean;
  try {
    gitClean = await isTreeClean(cwd, io, before);
  } catch (error) {
    if (!(error instanceof SpawnError)) throw error;
    await finish(false);
    throw new SpawnError(`could not check the tree after the session: ${error.message}${where}`);
  }
  let report: Report;
  if (!('text' in ran)) report = { outcome: 'failed', reason: ran.reason };
  else if (ran.text.trim() === '') report = { outcome: 'failed', reason: `${adapter.name} gave an empty final message${where}` };
  else if (!gitClean) report = { outcome: 'failed', reason: `the session changed files outside .workspace/${where}` };
  else report = { outcome: 'done', findings: ran.text };
  await finish(report.outcome === 'done');
  const independent = parseModel(sent)!.family !== sourceFamily;
  return { report, sent, fields: { independent, handle, checkout, commit, gitClean } };
}

// The pairs in answersFile, taken from the working directory.
export function readAnswersFile(answersFile: string, { cwd, io }: Pick<Deps, 'cwd' | 'io'>) {
  const text = io.readFile(resolve(cwd, answersFile));
  if (text === null) throw new UsageError(`cannot read --answers-file ${answersFile}`);
  return readAnswers(text, answersFile);
}
