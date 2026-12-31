// lets go epic: keep the record of a lets-go epic run, one call for each
// event of the run, and give every story line as text. The record lives in
// .workspace/lets-go/epic-<parent>.json under the checkout's root; only
// this command writes it. No process access here; everything comes
// through deps.
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import type { Adapter, Item } from '../backlog/adapter.ts';
import type { OpenBacklog } from '../backlog/commands.ts';
import { openBacklog } from '../backlog/commands.ts';
import type { ReadyIssue } from '../backlog/policy.ts';
import { RANK, ready } from '../backlog/policy.ts';
import type { Providers } from '../backlog/providers.ts';
import { PROVIDERS } from '../backlog/providers.ts';
import type { WaveStory } from '../backlog/waves.ts';
import { placeWaves, wavePaths } from '../backlog/waves.ts';
import { append, fold, isoAt, openRecord, processAlive } from '../delegate/assignment-record.ts';
import { readLetsConfig, teamOf } from '../delegate/config.ts';
import { guarded } from '../delegate/guarded.ts';
import { normalizeName } from '../resolvers/kit/adapter.ts';
import type { Deps, Io } from '../io.ts';
import { EXIT, SpawnError, UsageError } from '../resolvers/kit/errors.ts';
import { type Exec, exec, failed, failure, oneLine, type Run, runner } from './read.ts';
import { changeName, reshaped } from './request.ts';

// The calls, one for each event of an epic run, in the order a run meets
// them.
export const EPIC_CALLS = ['start', 'next', 'picked', 'skipped', 'stack', 'settle', 'lines'] as const;
export type EpicCall = (typeof EPIC_CALLS)[number];

// The keys of the line every call prints, in the order it prints them.
export const EPIC_KEYS = ['parent', 'stories', 'wave', 'candidates', 'stack', 'print', 'then'] as const;

// The keys of each entry of stories, in the order it prints them.
export const ENTRY_KEYS = ['key', 'label', 'title', 'name', 'url', 'state', 'pull-request', 'reason', 'line'] as const;

// A story's state. The first five and not-ready come from a settled
// story's line, or from the start; started is a story whose run started
// in this epic run, or whose line is a failed or stopped line. A ready
// story can wait for a place under team.limit.
export const STATES = ['built', 'stacked', 'merged', 'closed', 'another-repository', 'started', 'ready', 'blocked', 'not-ready'] as const;
export type State = (typeof STATES)[number];

// What the epic run does next, for start and next only. With wait, a story
// of the wave can still be ready and have no line, when every place under
// team.limit is taken.
export const THEN_VALUES = ['next', 'pick', 'wait', 'end'] as const;
export type Then = (typeof THEN_VALUES)[number];

// The keys of the stack key's object, in the order stack prints them. The
// three blocker keys have the names of the lets go step-prompt flags, so
// the skill copies each value to its flag.
export const STACK_KEYS = ['result', 'blocker', 'blocker-branch', 'blocker-pr'] as const;

// What stack decided: stacked on a blocker's branch, not stacked, or the
// story settled, because it cannot stack or a read or command failed.
export const STACK_RESULTS = ['stacked', 'not-stacked', 'settled'] as const;
export type StackResult = (typeof STACK_RESULTS)[number];

// The settle options: settle takes exactly one of them.
export const SETTLE_OPTIONS = ['done', 'child', 'failed', 'stopped', 'taken', 'blocked', 'on-different-branches'] as const;
export type SettleOption = (typeof SETTLE_OPTIONS)[number];

// The settle options that --worktree may go with.
export const WORKTREE_OPTIONS = ['done', 'child', 'failed', 'stopped'] as const satisfies readonly SettleOption[];

// Why the epic run skipped a candidate: skipped --why takes one of these.
export const SKIP_REASONS = ['packet', 'glossary'] as const;
export type SkipReason = (typeof SKIP_REASONS)[number];

// The version of the record. A record that holds another version counts as
// one that cannot be read, so a call exits 4 and names the file. Version 2
// drops the base moves that version 1 left for the skill to make.
export const RECORD_VERSION = 2;

// A story's pull request, as the last start, stack or settle read of it
// gave it, with the base that a base move set. state is gh's, such as
// OPEN, MERGED or CLOSED; base is its base branch.
export type PullRequestEntry = { number: number; url: string; state: string; isDraft: boolean; base: string };

// One entry of stories. name is the change name, or null when the title
// has none. reason is the part of a not built line after "not built, ", or
// for a blocked or not-ready story not settled yet the reason rule's, else
// null. line is the story's line once it is settled, else null.
export type StoryEntry = {
  key: string;
  label: string;
  title: string;
  name: string | null;
  url: string;
  state: State;
  'pull-request': PullRequestEntry | null;
  reason: string | null;
  line: string | null;
};

// The stack key, for stack only. For stacked, the blocker keys name the
// story it stacks on: its key, its change name, which is its branch, and
// the number of its open pull request. For not-stacked and settled, each
// is null.
export type StackLine = {
  result: StackResult;
  blocker: string | null;
  'blocker-branch': string | null;
  'blocker-pr': number | null;
};

// The line every call prints on exit 0.
export type EpicLine = {
  parent: string;
  stories: StoryEntry[];
  // The current wave, counted from 1, or null when the run has none.
  wave: number | null;
  // For next with then: pick, the first ranked candidates, no more than
  // the free places under team.limit; else null.
  candidates: ReadyIssue[] | null;
  // For stack, what it decided; else null.
  stack: StackLine | null;
  // The lines of text lets-go shows now, as they are, in order.
  print: string[];
  // For start and next, what the epic run does next; else null.
  then: Then | null;
};

// The fields of a story's last item read that the reason rule uses. A
// blocker keeps its key, label and url: key and label match it to a story,
// and url names one in another repository, which here is false for. Only
// open blockers are kept. A field the backlog does not set is null.
export type ItemFacts = {
  blockers: { key: string; label: string; url: string; here: boolean }[];
  assignees: string[];
  kind: string | null;
  priority: string | null;
  status: string | null;
};

// One story in the record. here: its label is the one the backlog provider
// gives its key, so it is in this repository. branched: its change's
// branch existed, here or on origin, at the start. state, pullRequest and
// reason are the last that a call gave it; item is null before any item
// read.
export type StoryRecord = {
  key: string;
  label: string;
  title: string;
  name: string | null;
  url: string;
  here: boolean;
  branched: boolean;
  state: State;
  pullRequest: PullRequestEntry | null;
  reason: string | null;
  item: ItemFacts | null;
};

// The record of one epic run. waves stay as start sorted them. lines are in
// the order they settled. A story is running while it is in started and
// has no entry in lines.
export type EpicRecord = {
  version: typeof RECORD_VERSION;
  parent: string;
  // The epic's label, for the wave and Picked lines, which picked and next
  // print with no backlog read.
  parentLabel: string;
  defaultBranch: string;
  stories: StoryRecord[];
  waves: WaveStory[][];
  wavesPrinted: boolean;
  // These three name a story by its label: a story of another repository
  // can have the key of a story of this one.
  lines: { label: string; line: string }[];
  started: string[];
  skipped: { label: string; why: SkipReason }[];
};

// What commander parses, for run to check. call is the call name as typed,
// or undefined. words holds every argument after it. Each option holds
// every value given, in the order given, so that run can tell a doubled
// option; a flag holds one entry, null, for each time it is given.
export type EpicOptions = {
  call: string | undefined;
  words: string[];
  why?: string[];
  worktree?: string[];
  done?: null[];
  child?: string[];
  failed?: string[];
  reason?: string[];
  stopped?: string[];
  taken?: string[];
  blocked?: null[];
  onDifferentBranches?: null[];
};

// The exit code: 0 the call succeeded; 1 the backlog cannot answer, with
// the object lets backlog prints on stdout, every secret redacted; 2 a
// usage error, with stdout empty; 4 a git or gh read failed, a read gave
// something the call cannot use, or the record cannot be read, holds
// another version or cannot be written, with stdout empty. Exit 2 and exit
// 4 print one line on stderr that starts lets go:.
//
// next reads the lets config before anything from gh or the backlog. A
// config or team section that is not valid is a usage error of next. No
// other call checks the team section, so a running story can still settle.
//
// Pre: none; run checks the options before any read. Post: on exit 0,
// stdout is one EpicLine as JSON and a newline. On any other exit, the
// record is as it was before the call. The command writes no file but the
// record, through epic-<parent>.json.new that Io.rename moves into place;
// for settle the git worktree remove of a built or stacked story's
// worktree inside .workspace/lets-go/worktrees/; and for stack the
// remote-tracking branches that its git fetch updates. It changes nothing
// on the backlog. On a pull request it changes only the base, and only
// with moveBase: from the head branch of a pull request of this repository
// that merged into the default branch, to the default branch.
export function run(
  options: EpicOptions,
  deps: Pick<Deps, 'env' | 'io' | 'cwd' | 'stdout' | 'stderr'>,
  providers: Providers = PROVIDERS,
): Promise<number> {
  return guarded(deps, async () => {
    const call = checked(options);
    const root = (await runner(deps.io, deps.cwd)('git', ['rev-parse', '--show-toplevel'])).trim();
    const ctx: Context = { deps, root, read: runner(deps.io, root), exec: exec(deps.io, root), providers };
    let line: EpicLine;
    try {
      line = await perform(ctx, call);
    } catch (error) {
      if (!(error instanceof BacklogFailed)) throw error;
      deps.stdout(`${JSON.stringify(error.object)}\n`);
      return 1;
    }
    deps.stdout(`${JSON.stringify(line)}\n`);
    return EXIT.ok;
  }, 'lets go: ');
}

// What every call reads with: the checkout's root, and git and gh run in it.
type Context = {
  deps: Pick<Deps, 'env' | 'io' | 'cwd' | 'stderr'>;
  root: string;
  read: Run;
  exec: Exec;
  providers: Providers;
};

// How settle gives the story its line, from the one settle option given.
type Settle =
  | { option: 'done' }
  | { option: 'child'; exit: number }
  | { option: 'failed'; step: string; reason: string }
  | { option: 'stopped'; reason: string }
  | { option: 'taken'; logins: string[] }
  | { option: 'blocked' }
  | { option: 'on-different-branches' };

// A call, with its arguments checked.
type Call =
  | { name: 'start' | 'next' | 'lines'; parent: string }
  | { name: 'picked'; parent: string; story: string }
  | { name: 'skipped'; parent: string; story: string; why: SkipReason }
  | { name: 'stack'; parent: string; story: string }
  | { name: 'settle'; parent: string; story: string; settle: Settle; worktree: string | null };

// The exit codes of lets delegate step wait that settle a child: 0 its run
// ended, and 2, 4 and 6 an error that its meta file names.
const CHILD_EXITS = [0, 2, 4, 6];

// The options, checked before any read.
function checked(options: EpicOptions): Call {
  const { call, words } = options;
  if (call === undefined) throw new UsageError(`give a call: ${EPIC_CALLS.join(', ')}`);
  if (!(EPIC_CALLS as readonly string[]).includes(call)) throw new UsageError(`${oneLine(call).slice(0, 100)} is not a call; give one of ${EPIC_CALLS.join(', ')}`);
  const name = call as EpicCall;
  const wanted = name === 'start' || name === 'next' || name === 'lines' ? ['<parent>'] : ['<parent>', '<story>'];
  if (words.length !== wanted.length) {
    throw new UsageError(`lets go epic ${name} takes ${wanted.join(' ')}, and was given ${words.length} argument${words.length === 1 ? '' : 's'}`);
  }
  const [parent, story] = words;
  if (!/^[^\s/\\]+$/.test(parent) || parent.startsWith('.')) throw new UsageError(`the epic's key must be one word with no / and no leading dot: ${oneLine(parent).slice(0, 100)}`);
  if (story !== undefined && story.trim() === '') throw new UsageError('give the story\'s key');
  if (name === 'start' || name === 'next' || name === 'lines') return { name, parent };
  if (name === 'picked' || name === 'stack') return { name, parent, story };
  if (name === 'skipped') {
    const why = once('--why', options.why);
    if (why === undefined) throw new UsageError('skipped needs --why packet or --why glossary');
    if (!(SKIP_REASONS as readonly string[]).includes(why)) throw new UsageError(`--why must be packet or glossary: ${oneLine(why).slice(0, 100)}`);
    return { name, parent, story, why: why as SkipReason };
  }
  return { name, parent, story, ...settleOf(options) };
}

// The one value of an option given at most once.
function once<T>(flag: string, values: T[] | undefined): T | undefined {
  if (values !== undefined && values.length > 1) throw new UsageError(`${flag} is given ${values.length} times; give it once`);
  return values?.[0];
}

// One line of text, as a line of the record must be.
function text(flag: string, value: string): string {
  if (value.trim() === '' || /[\r\n]/.test(value)) throw new UsageError(`${flag} needs a value on one line that is not empty`);
  return value;
}

// What the skill knows, such as an error of several lines, joined into one.
const said = (flag: string, value: string) => text(flag, oneLine(value.replace(/\r/g, '\n')));

function settleOf(options: EpicOptions): { settle: Settle; worktree: string | null } {
  const given: Record<SettleOption, unknown[] | undefined> = {
    done: options.done,
    child: options.child,
    failed: options.failed,
    stopped: options.stopped,
    taken: options.taken,
    blocked: options.blocked,
    'on-different-branches': options.onDifferentBranches,
  };
  const named = SETTLE_OPTIONS.filter((option) => given[option] !== undefined && given[option].length > 0);
  if (named.length !== 1) {
    throw new UsageError(`settle takes exactly one of ${SETTLE_OPTIONS.map((o) => `--${o}`).join(', ')}${named.length > 1 ? `, not ${named.map((o) => `--${o}`).join(' and ')}` : ''}`);
  }
  const [option] = named;
  const value = once(`--${option}`, given[option]) as string | null;
  const reason = once('--reason', options.reason);
  if (reason !== undefined && option !== 'failed') throw new UsageError('--reason goes only with --failed');
  const worktree = once('--worktree', options.worktree) ?? null;
  if (worktree !== null && !(WORKTREE_OPTIONS as readonly string[]).includes(option)) {
    throw new UsageError(`--worktree goes only with ${WORKTREE_OPTIONS.map((o) => `--${o}`).join(', ')}, not with --${option}`);
  }
  if (worktree !== null) text('--worktree', worktree);
  const settle = ((): Settle => {
    switch (option) {
      case 'done':
      case 'blocked':
      case 'on-different-branches':
        return { option };
      case 'child': {
        const exit = /^\d+$/.test(value!) ? Number(value) : NaN;
        if (exit === 3) throw new UsageError('a child that ended with exit 3 started no session, so it settles nothing');
        if (!CHILD_EXITS.includes(exit)) throw new UsageError(`--child takes the exit code that lets delegate step wait gave, 0, 2, 4 or 6, and ${oneLine(value!).slice(0, 100)} settles nothing`);
        return { option, exit };
      }
      case 'failed':
        if (reason === undefined) throw new UsageError('--failed needs --reason <reason>');
        return { option, step: said('--failed', value!), reason: said('--reason', reason) };
      case 'stopped':
        return { option, reason: said('--stopped', value!) };
      case 'taken': {
        const logins = said('--taken', value!).split(',').map((login) => login.trim());
        if (logins.some((login) => login === '')) throw new UsageError(`--taken needs logins joined by commas, such as octocat,hubot: ${oneLine(value!).slice(0, 100)}`);
        return { option, logins };
      }
    }
  })();
  return { settle, worktree };
}

// Each call, from its checked arguments to its line.
async function perform(ctx: Context, call: Call): Promise<EpicLine> {
  if (call.name === 'start') return start(ctx, call.parent);
  const path = recordPath(ctx.root, call.parent);
  const record = readRecord(ctx.deps.io, path, call.parent);
  const before = JSON.stringify(record);
  let line: EpicLine;
  switch (call.name) {
    case 'next':
      line = await next(ctx, record);
      break;
    case 'picked':
      line = picked(record, call.story);
      break;
    case 'skipped':
      line = skipped(record, call.story, call.why);
      break;
    case 'stack':
      line = await stack(ctx, record, call.story);
      break;
    case 'settle':
      line = await settle(ctx, record, call.story, call.settle, call.worktree);
      break;
    case 'lines':
      line = output(record, { print: record.lines.map(({ line }) => line) });
      break;
  }
  if (JSON.stringify(record) !== before) writeRecord(ctx.deps.io, path, record);
  if (call.name === 'settle') endWalkedStory(ctx, record, call.story);
  return line;
}

// Records the end of the story's <story-name>-story session when the open
// assignment record of this checkout holds it as handed back: no child
// could start, so the epic run walked the story in its own session, and
// the walk is over. The end holds no outcome and no exit code. With no
// such session, nothing is recorded. The epic record holds the settle
// already, so a record that cannot be written is said on stderr, and the
// call still prints its line.
function endWalkedStory(ctx: Context, record: EpicRecord, typed: string): void {
  const { io } = ctx.deps;
  const story = record.stories.find((s) => s.here && (s.key === typed || s.label === typed));
  if (story?.name == null) return;
  const open = openRecord(ctx.root, io);
  if (open === null) return;
  const session = normalizeName(`${story.name}-story`, Infinity);
  for (const { pid } of fold(open.lines, processAlive(io)).handedBack.filter((entry) => entry.session === session)) {
    try {
      append(open.record, { event: 'end', at: isoAt(io.now()), session, pid, exit: null, outcome: null, resolver: null, model: null, handle: null }, io);
    } catch (error) {
      ctx.deps.stderr(`lets go: ${(error as Error).message}\n`);
    }
  }
}

// The backlog cannot answer: the object lets backlog prints, for exit 1.
class BacklogFailed extends Error {
  readonly object: unknown;
  constructor(object: unknown) {
    super('the backlog cannot answer');
    this.object = object;
  }
}

// work's value, on the backlog provider the lets config selects. A failed
// git or gh read, or a usage error, passes through openBacklog as a value,
// so it keeps its exit code and does not print as a backlog error.
async function withBacklog<T>(ctx: Context, work: (backlog: OpenBacklog) => Promise<T>): Promise<T> {
  const outcome = await openBacklog(ctx.deps, async (backlog) => {
    try {
      return { value: await work(backlog) };
    } catch (error) {
      if (error instanceof SpawnError || error instanceof UsageError) return { failed: error };
      throw error;
    }
  }, { providers: ctx.providers });
  if (!outcome.ok) throw new BacklogFailed(outcome.error);
  if ('failed' in outcome.value) throw outcome.value.failed;
  return outcome.value.value;
}

// The record

function recordPath(root: string, parent: string): string {
  return join(root, '.workspace', 'lets-go', `epic-${parent}.json`);
}

function readRecord(io: Pick<Io, 'readFile'>, path: string, parent: string): EpicRecord {
  let raw: string | null;
  try {
    raw = io.readFile(path);
  } catch (error) {
    throw new SpawnError(`the record ${path} cannot be read: ${oneLine((error as Error).message)}`);
  }
  if (raw === null) throw new UsageError(`no epic run on ${parent} has a record here: run lets go epic start ${parent} first`);
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (error) {
    throw new SpawnError(`the record ${path} cannot be read: ${oneLine((error as Error).message)}`);
  }
  const version = value !== null && typeof value === 'object' ? (value as { version?: unknown }).version : undefined;
  if (version !== RECORD_VERSION) {
    throw new SpawnError(`the record ${path} holds version ${JSON.stringify(version) ?? 'none'}, and this lets reads version ${RECORD_VERSION}: run lets go epic start ${parent} again`);
  }
  const record = value as EpicRecord;
  if (record.parent !== parent) throw new UsageError(`the record ${path} is for the epic ${record.parentLabel ?? record.parent}, not ${parent}: run lets go epic start ${parent} first`);
  return record;
}

// Writes the record through a new file that moves into place, so a failed
// write leaves the earlier record whole.
function writeRecord(io: Pick<Io, 'mkdirp' | 'writeFile' | 'rename'>, path: string, record: EpicRecord): void {
  try {
    io.mkdirp(join(path, '..'));
    io.writeFile(`${path}.new`, `${JSON.stringify(record)}\n`);
    io.rename(`${path}.new`, path);
  } catch (error) {
    throw new SpawnError(`the record ${path} cannot be written: ${oneLine((error as Error).message)}`);
  }
}

// The line a call prints, from the record after the call.
function output(record: EpicRecord, { print, candidates = null, stack = null, then = null }: { print: string[]; candidates?: ReadyIssue[] | null; stack?: StackLine | null; then?: Then | null }): EpicLine {
  const wave = currentWave(record);
  return {
    parent: record.parent,
    stories: record.stories.map((story) => ({
      key: story.key,
      label: story.label,
      title: story.title,
      name: story.name,
      url: story.url,
      state: story.state,
      'pull-request': story.pullRequest,
      reason: story.reason,
      line: lineOf(record, story),
    })),
    wave: wave === null ? null : wave + 1,
    candidates,
    stack,
    print,
    then,
  };
}

type Named = { label: string };
const lineOf = (record: EpicRecord, { label }: Named) => record.lines.find((entry) => entry.label === label)?.line ?? null;
const isSettled = (record: EpicRecord, story: Named) => lineOf(record, story) !== null;
const isStarted = (record: EpicRecord, { label }: Named) => record.started.includes(label);
const isRunning = (record: EpicRecord, story: Named) => isStarted(record, story) && !isSettled(record, story);
const skipOf = (record: EpicRecord, { label }: Named) => record.skipped.find((entry) => entry.label === label)?.why;
// The story a wave names: always one in this repository.
const storyOf = (record: EpicRecord, key: string) => record.stories.find((s) => s.here && s.key === key)!;

// The index of the first wave that holds a story not settled, or null.
function currentWave(record: EpicRecord): number | null {
  const index = record.waves.findIndex((wave) => wave.some((story) => !isSettled(record, story)));
  return index === -1 ? null : index;
}

// The lines

// The part of the title before " — ", or the whole title.
function storyName(title: string): string {
  const at = title.indexOf(' — ');
  return at < 0 ? title : title.slice(0, at);
}

// One list in a line: a, a and b, or a, b and c.
function joined(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

// Settles story with text, the part of its line after its name, and gives
// the whole line.
function settleWith(record: EpicRecord, story: StoryRecord, text: string, state: State): string {
  const line = `${story.label} ${storyName(story.title)}: ${text}`;
  record.lines.push({ label: story.label, line });
  story.state = state;
  story.reason = text.startsWith('not built, ') ? text.slice('not built, '.length) : null;
  return line;
}

// The reason rule

// A story's reason, and whether it is blocked, from its last item read.
// met: the stories met in this call. login: the signed-in user, needed only
// for a story whose branch existed at the start and that has an assignee.
function reasonOf(story: StoryRecord, item: ItemFacts | null, met: StoryRecord[], why: SkipReason | undefined, login: string | null): { reason: string | null; blocked: boolean } {
  if (why === 'packet') return { reason: 'its packet is not complete', blocked: false };
  if (why === 'glossary') return { reason: 'its glossary prerequisite is unresolved', blocked: false };
  if (item === null) return { reason: null, blocked: false };
  const open = unmet(item, met);
  if (open.length > 0) return { reason: `blocked by ${joined(open.map(blockerName))}`, blocked: true };
  const assignees = item.assignees.filter((login_) => !(story.branched && login_ === login));
  if (assignees.length > 0) return { reason: `assigned to ${joined(assignees)}`, blocked: false };
  if (item.status !== 'Todo' && !(story.branched && item.status === 'In Progress')) return { reason: `its Status is ${item.status ?? 'not set'}`, blocked: false };
  if (item.kind === 'Epic') return { reason: 'its Kind is Epic', blocked: false };
  if (!(RANK as readonly (string | null)[]).includes(item.priority)) return { reason: `its Priority is ${item.priority ?? 'not set'}`, blocked: false };
  return { reason: null, blocked: false };
}

// The open blockers of item that are not met stories, matched by key and
// label.
function unmet(item: ItemFacts, met: StoryRecord[]): ItemFacts['blockers'] {
  return item.blockers.filter((b) => !(b.here && met.some((story) => story.key === b.key && story.label === b.label)));
}

// A blocker in this repository by its label, one in another by its url.
const blockerName = (blocker: ItemFacts['blockers'][number]) => (blocker.here ? blocker.label : blocker.url);

const needsLogin = (story: StoryRecord, item: ItemFacts | null) => story.branched && item !== null && item.assignees.length > 0;

// The signed-in user's login, read at most once in a call, and only when asked.
function loginOnce(adapter: Adapter): () => Promise<string> {
  let login: Promise<string> | undefined;
  return () => (login ??= adapter.signedInLogin());
}

// The fields the reason rule reads, from an item.
function factsOf(item: Item, here: (key: string, label: string) => boolean): ItemFacts {
  return {
    blockers: item.blockedBy.filter((b) => b.state === 'OPEN').map(({ key, label, url }) => ({ key, label, url, here: here(key, label) })),
    assignees: item.assignees,
    kind: item.kind,
    priority: item.priority,
    status: item.status,
  };
}

const hereIn = (backlog: OpenBacklog) => (key: string, label: string) => backlog.selection.provider.parseKey(key)?.label === label;

// The reads of gh

// One pull request, as gh pr list or gh pr view reads it.
type GhPr = { number: number; url: string; state: string; isDraft: boolean; baseRefName: string; headRefName: string; isCrossRepository: boolean; createdAt: string; closedAt: string | null };

function parsed(command: string, stdout: string): unknown {
  try {
    return JSON.parse(stdout);
  } catch {
    throw new SpawnError(`${command} printed something other than JSON: ${oneLine(stdout).slice(0, 200)}`);
  }
}

// The pull requests gh pr list printed, with the fields asked for checked.
function prList(command: string, stdout: string, fields: (keyof GhPr)[]): GhPr[] {
  const value = parsed(command, stdout);
  const types: Record<keyof GhPr, (v: unknown) => boolean> = {
    number: Number.isInteger,
    url: (v) => typeof v === 'string',
    state: (v) => typeof v === 'string',
    isDraft: (v) => typeof v === 'boolean',
    baseRefName: (v) => typeof v === 'string',
    headRefName: (v) => typeof v === 'string',
    isCrossRepository: (v) => typeof v === 'boolean',
    createdAt: (v) => typeof v === 'string',
    closedAt: (v) => v === null || typeof v === 'string',
  };
  const ok = (pr: unknown) => pr !== null && typeof pr === 'object' && fields.every((field) => types[field]((pr as Record<string, unknown>)[field]));
  if (!Array.isArray(value) || !value.every(ok)) {
    throw new SpawnError(`${command} printed something other than a JSON list of pull requests with ${fields.join(', ')}: ${oneLine(stdout).slice(0, 200)}`);
  }
  return value as GhPr[];
}

const entryOf = (pr: GhPr): PullRequestEntry => ({ number: pr.number, url: pr.url, state: pr.state, isDraft: pr.isDraft, base: pr.baseRefName });

// The open pull requests of this repository, not from a fork.
async function openPullRequests(ctx: Context): Promise<GhPr[]> {
  return openOf(await ctx.read('gh', OPEN_PR_ARGS));
}

const OPEN_PR_FIELDS: (keyof GhPr)[] = ['number', 'url', 'isDraft', 'headRefName', 'isCrossRepository'];
const OPEN_PR_ARGS = ['pr', 'list', '--state', 'open', '--limit', '1000', '--json', OPEN_PR_FIELDS.join(',')];
const openOf = (stdout: string) => prList('gh pr list', stdout, OPEN_PR_FIELDS).filter((pr) => !pr.isCrossRepository);

// The stories met now: an open pull request from this repository, not a
// draft, has the story's change name as its head branch.
function metStories(record: EpicRecord, prs: GhPr[]): StoryRecord[] {
  return record.stories.filter((story) => story.here && story.name !== null && prs.some((pr) => pr.headRefName === story.name && !pr.isDraft));
}

// start

async function start(ctx: Context, parentText: string): Promise<EpicLine> {
  const defaultBranch = (await ctx.read('gh', ['repo', 'view', '--json', 'defaultBranchRef', '--jq', '.defaultBranchRef.name'])).trim();
  if (defaultBranch === '') throw new SpawnError('gh repo view printed no default branch');
  const { record, print } = await withBacklog(ctx, async (backlog) => {
    const parent = backlog.selection.provider.parseKey(parentText);
    if (parent === null) throw new UsageError(`${oneLine(parentText).slice(0, 100)} is not a key of the backlog provider in use`);
    if (!/^[^\s/\\]+$/.test(parent.key) || parent.key.startsWith('.')) throw new UsageError(`the epic's key ${parent.key} cannot name a record file`);
    const adapter = await backlog.adapter();
    const epic = await adapter.readItem(parent.key);
    if (epic.kind !== 'Epic') throw new UsageError(`${epic.label} is not an epic: its Kind is ${epic.kind ?? 'not set'}`);
    const subIssues = epic.subIssues.filter((sub) => sub.state === 'OPEN');
    if (subIssues.length === 0) throw new UsageError(`${epic.label} has no open sub-issue, so its epic run has no story`);
    const here = hereIn(backlog);
    const record: EpicRecord = {
      version: RECORD_VERSION,
      parent: parent.key,
      parentLabel: epic.label,
      defaultBranch,
      stories: subIssues.map(({ key, label, title, url }) => {
        const inRepo = here(key, label);
        return { key, label, title, name: inRepo ? changeName(title) : null, url, here: inRepo, branched: false, state: 'ready', pullRequest: null, reason: null, item: null };
      }),
      waves: [],
      wavesPrinted: false,
      lines: [],
      started: [],
      skipped: [],
    };
    return { record, print: await settleFinished(ctx, record, adapter, here) };
  });
  writeRecord(ctx.deps.io, recordPath(ctx.root, record.parent), record);
  const then: Then = record.stories.every((s) => isSettled(record, s)) ? 'end' : 'next';
  return output(record, { print, then });
}

// Settles the stories an earlier run finished, sorts the rest into waves,
// and gives the lines it settled, in the epic's order.
async function settleFinished(ctx: Context, record: EpicRecord, adapter: Adapter, here: (key: string, label: string) => boolean): Promise<string[]> {
  const { defaultBranch } = record;
  // Each story's line, or the merged pull request when its base must move,
  // before any is settled, so the lines keep the epic's order.
  const outcomes = new Map<string, Outcome>();
  const chosen = new Map<string, GhPr>();
  for (const story of record.stories) {
    if (!story.here) {
      outcomes.set(story.label, { text: 'not built, in another repository', state: 'another-repository' });
      continue;
    }
    if (story.name === null) continue;
    story.branched = (await ctx.read('git', ['branch', '--list', story.name])).trim() !== ''
      || (await ctx.read('git', ['ls-remote', '--heads', 'origin', `refs/heads/${story.name}`])).trim() !== '';
    const pr = chosenOf(story.name, await ctx.read('gh', storyPrArgs(story.name)));
    if (pr === undefined) continue;
    chosen.set(story.label, pr);
    story.pullRequest = entryOf(pr);
  }
  for (const story of record.stories) {
    const pr = chosen.get(story.label);
    if (pr === undefined) continue;
    if (pr.state === 'OPEN' && !pr.isDraft) {
      outcomes.set(story.label, await openOutcome(ctx, record, story, pr, defaultBranch));
    } else if (pr.state === 'MERGED') {
      outcomes.set(story.label, { text: `merged, ${pr.url}`, state: 'merged' });
    } else if (pr.state === 'CLOSED') {
      if (pr.closedAt === null) throw new SpawnError(`gh pr list printed the closed pull request ${pr.url} with no closedAt`);
      outcomes.set(story.label, await reshaped(adapter, story.key, pr.closedAt)
        ? { text: `not built, shaped again after its pull request was closed: ${pr.url}; give it a new change name with the lets-shape skill`, state: 'closed' }
        : { text: `not built, its pull request was closed: ${pr.url}`, state: 'closed' });
    }
  }
  const left = record.stories.filter((story) => !outcomes.has(story.label));
  const bodies = new Map<string, string>();
  for (const story of left) {
    const item = await adapter.readItem(story.key);
    story.item = factsOf(item, here);
    bodies.set(story.label, item.body);
  }
  const met = record.stories.filter((story) => {
    const pr = chosen.get(story.label);
    return pr !== undefined && pr.state === 'OPEN' && !pr.isDraft;
  });
  const login = loginOnce(adapter);
  for (const story of left) {
    const { reason, blocked } = reasonOf(story, story.item, met, undefined, needsLogin(story, story.item) ? await login() : null);
    story.state = reason === null ? 'ready' : blocked ? 'blocked' : 'not-ready';
    story.reason = reason;
  }
  const isLeft = ({ key, label }: { key: string; label: string }) => left.some((story) => story.key === key && story.label === label);
  record.waves = placeWaves(left.map((story) => ({
    key: story.key,
    label: story.label,
    paths: wavePaths(bodies.get(story.label)!),
    blockers: story.item!.blockers.filter(isLeft).map((b) => b.key),
  })));

  // Every read is done, so no base moves before a read that could fail.
  const print: string[] = [];
  for (const story of record.stories) {
    const outcome = outcomes.get(story.label);
    if (outcome === undefined) continue;
    if (!('merged' in outcome)) {
      print.push(settleWith(record, story, outcome.text, outcome.state));
      continue;
    }
    const moved = await moveBase(ctx, record, story, story.pullRequest!, outcome.merged);
    print.push(moved.line);
    // A failed move settles no dependent: the pull request stays ready, so
    // a dependent can still stack on it.
    print.push(moved.moved
      ? settleWith(record, story, story.pullRequest!.url, 'built')
      : settleWith(record, story, `stopped: ${moved.error}`, 'started'));
  }
  return print;
}

// A story's line, or the number of the pull request that merged its base
// into the default branch, when its base must move.
type Outcome = { text: string; state: State } | { merged: number };

const STORY_PR_FIELDS: (keyof GhPr)[] = ['number', 'url', 'state', 'isDraft', 'baseRefName', 'headRefName', 'isCrossRepository', 'createdAt', 'closedAt'];
const storyPrArgs = (name: string) => ['pr', 'list', '--head', name, '--state', 'all', '--limit', '100', '--json', STORY_PR_FIELDS.join(',')];

// The story's pull request, from gh pr list of its change name: the open one,
// else the merged one, else the closed one created last. One from a fork
// never counts.
function chosenOf(name: string, stdout: string): GhPr | undefined {
  const prs = prList('gh pr list', stdout, STORY_PR_FIELDS).filter((pr) => !pr.isCrossRepository && pr.headRefName === name);
  return prs.find((p) => p.state === 'OPEN')
    ?? prs.find((p) => p.state === 'MERGED')
    ?? prs.filter((p) => p.state === 'CLOSED').sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
}

const MERGED_FIELDS: (keyof GhPr)[] = ['number', 'isCrossRepository', 'baseRefName'];
const mergedArgs = (base: string) => ['pr', 'list', '--head', base, '--state', 'merged', '--limit', '100', '--json', MERGED_FIELDS.join(',')];

// The pull request of this repository that merged base into the default
// branch, from gh pr list of the pull requests merged from base.
function mergedInto(stdout: string, defaultBranch: string): number | undefined {
  return prList('gh pr list', stdout, MERGED_FIELDS).find((merged) => !merged.isCrossRepository && merged.baseRefName === defaultBranch)?.number;
}

// The line of a story whose pull request is open and not a draft, by the
// first rule its base matches, or the merged pull request when its base
// must move.
async function openOutcome(ctx: Context, record: EpicRecord, story: StoryRecord, pr: GhPr, defaultBranch: string): Promise<Outcome> {
  if (pr.baseRefName === defaultBranch) return { text: pr.url, state: 'built' };
  const merged = mergedInto(await ctx.read('gh', mergedArgs(pr.baseRefName)), defaultBranch);
  if (merged !== undefined) return { merged };
  return builtOrStacked(record, story, pr.url, pr.baseRefName);
}

// The built line, or the stacked line when base is another story's change
// name.
function builtOrStacked(record: EpicRecord, story: StoryRecord, url: string, base: string): { text: string; state: State } {
  const under = record.stories.find((other) => other.here && other.key !== story.key && other.name === base);
  return under === undefined ? { text: url, state: 'built' } : { text: `${url}, stacked on ${under.label}`, state: 'stacked' };
}

// next

// The stories that can start now, no more than the free places: the
// team.limit in effect at this call, less the running stories, and never
// less than zero. With no limit, every ready story has a place.
//
// Post: with a ready story and no free place, no story is settled, then is
// wait and candidates is null. The record holds no limit. A UsageError for
// a team section that is not valid comes before the first read of gh.
async function next(ctx: Context, record: EpicRecord): Promise<EpicLine> {
  const { document, fileAt } = await readLetsConfig(ctx.deps);
  const { limit } = teamOf(document, fileAt);
  const places = limit === null ? Infinity : Math.max(0, limit - record.stories.filter((story) => isRunning(record, story)).length);
  const met = metStories(record, await openPullRequests(ctx));
  const metKeys = met.map(({ key }) => key);
  const startedKeys = record.stories.filter(({ branched }) => branched).map(({ key }) => key);
  const out = await withBacklog(ctx, async (backlog) => {
    const adapter = await backlog.adapter();
    const here = hereIn(backlog);
    const candidates = await adapter.listCandidates({ blocked: true, started: true });
    const login = loginOnce(adapter);
    const excluded = () => record.stories.filter((s) => s.here && (isSettled(record, s) || isStarted(record, s) || skipOf(record, s) !== undefined)).map(({ key }) => key);
    const print: string[] = [];
    if (!record.wavesPrinted && record.waves.length > 0) {
      print.push(...waveLines(record));
      record.wavesPrinted = true;
    }
    let found: ReadyIssue[] | null = null;
    let then: Then;
    for (;;) {
      const index = currentWave(record);
      if (index === null) {
        then = 'end';
        break;
      }
      const wave = record.waves[index].map(({ key }) => storyOf(record, key));
      const ranked = ready(candidates, { only: wave.map(({ key }) => key), exclude: excluded(), met: metKeys, started: startedKeys });
      if (ranked.length > 0) {
        // The limit is 1 or more, so with no free place a story runs, and
        // there is one to wait for.
        found = places > 0 ? ranked.slice(0, places) : null;
        then = places > 0 ? 'pick' : 'wait';
        break;
      }
      for (const story of wave) {
        if (isSettled(record, story) || isStarted(record, story)) continue;
        story.item = factsOf(await adapter.readItem(story.key), here);
        const { reason, blocked } = reasonOf(story, story.item, met, skipOf(record, story), needsLogin(story, story.item) ? await login() : null);
        print.push(settleWith(record, story, `not built, ${reason ?? `its Status is ${story.item.status ?? 'not set'}`}`, blocked ? 'blocked' : 'not-ready'));
      }
      if (wave.some((story) => isRunning(record, story))) {
        then = 'wait';
        break;
      }
    }
    // The state of each story that can still be a candidate, from the same
    // candidate read.
    const open = record.stories.filter(({ key, here: inRepo }) => inRepo && !excluded().includes(key));
    const readyKeys = ready(candidates, { only: open.map(({ key }) => key), exclude: excluded(), met: metKeys, started: startedKeys }).map(({ key }) => key);
    for (const story of open) {
      if (readyKeys.includes(story.key)) {
        story.state = 'ready';
        story.reason = null;
        continue;
      }
      const { reason, blocked } = reasonOf(story, story.item, met, undefined, needsLogin(story, story.item) ? await login() : null);
      story.state = blocked ? 'blocked' : 'not-ready';
      story.reason = reason;
    }
    return { print, candidates: found, then };
  });
  return output(record, out);
}

// The waves, as the first next prints them.
function waveLines(record: EpicRecord): string[] {
  return [
    `Waves for ${record.parentLabel}:`,
    ...record.waves.flatMap((wave, index) => [
      `Wave ${index + 1}: ${wave.map(({ label }) => label).join(', ')}`,
      ...(index === 0 ? [] : wave.flatMap(({ label, waitsFor, reason }) => (waitsFor === null ? [] : [`${label} waits for ${waitsFor.label}: ${reason}.`]))),
    ]),
  ];
}

// picked and skipped

// The story typed, when it is one of the epic's stories in this repository
// and is not settled.
function storyFor(record: EpicRecord, typed: string): StoryRecord {
  const story = record.stories.find((s) => s.here && (s.key === typed || s.label === typed));
  if (story === undefined) {
    const other = record.stories.find((s) => s.key === typed || s.label === typed);
    throw new UsageError(other === undefined
      ? `${oneLine(typed).slice(0, 100)} is not one of the stories of ${record.parentLabel}`
      : `${other.label} is in another repository, so the epic run of ${record.parentLabel} does not build it`);
  }
  const line = lineOf(record, story);
  if (line !== null) throw new UsageError(`${story.label} is settled already: ${line}`);
  return story;
}

// A story that can still be picked: not settled, and its run not started.
function pickable(record: EpicRecord, typed: string): StoryRecord {
  const story = storyFor(record, typed);
  if (isStarted(record, story)) throw new UsageError(`${story.label}'s run has started already in this epic run`);
  return story;
}

function picked(record: EpicRecord, typed: string): EpicLine {
  const story = pickable(record, typed);
  record.started.push(story.label);
  story.state = 'started';
  story.reason = null;
  const line = story.branched
    ? `Resumed ${story.label}: ${story.title}, started in an earlier run, under ${record.parentLabel}.`
    : `Picked ${story.label}: ${story.title}, the next ready story under ${record.parentLabel}.`;
  return output(record, { print: [line] });
}

function skipped(record: EpicRecord, typed: string, why: SkipReason): EpicLine {
  const story = pickable(record, typed);
  record.skipped = [...record.skipped.filter(({ label }) => label !== story.label), { label: story.label, why }];
  const { reason } = reasonOf(story, story.item, [], why, null);
  story.state = 'not-ready';
  story.reason = reason;
  return output(record, { print: [] });
}

// stack

// Decides the stack of story, which picked started in this epic run and
// which is not settled, by the first rule that matches, from the reads
// this call makes: the story's branch, here or on origin; its pull
// requests; for an open pull request on a base other than the default
// branch, the pull requests merged from that base, and the open pull
// requests when the base is another story's branch; and, only when it has
// no pull request, its item, and the open pull requests when the item has
// an open blocker.
//
// Pre: story is one of the epic's stories in this repository, its run
// started, and it is not settled; else a UsageError, exit 2, before any
// read. Post: the line's stack key is a StackLine. stacked names the
// blocker whose branch the story stacks on, and print holds its Stacks on
// line, or nothing for a resumed story whose pull request is already on a
// met story's branch. not-stacked prints the move line when the story's
// pull request's base moved, else nothing. settled gives the story its
// line, and a stopped: line settles its dependents too; the blocker keys
// are null. A failed git or gh command settles the story with a stopped:
// line and exits 0. A backlog error exits 1. story.pullRequest holds the
// read of its pull request, with the moved base.
async function stack(ctx: Context, record: EpicRecord, typed: string): Promise<EpicLine> {
  const story = storyFor(record, typed);
  if (!isStarted(record, story)) throw new UsageError(`${story.label}'s run has not started in this epic run: run lets go epic picked ${record.parent} ${story.key} first`);
  const notStacked = () => output(record, { print: [], stack: NO_STACK });
  const stopped = async (why: string, before: string[] = []) => {
    const print = [...before, settleWith(record, story, `stopped: ${why}`, 'started')];
    print.push(...await settleDependents(ctx, record, story));
    return output(record, { print, stack: { ...NO_STACK, result: 'settled' } });
  };
  const stacked = (blocker: StoryRecord, pr: number, print: string[]) =>
    output(record, { print, stack: { result: 'stacked', blocker: blocker.key, 'blocker-branch': blocker.name, 'blocker-pr': pr } });
  // The open pull requests, read at most once, or the stopped line's text.
  let open: GhPr[] | undefined;
  const readOpen = async (): Promise<GhPr[] | string> => {
    if (open !== undefined) return open;
    const result = await tried(ctx, 'gh', OPEN_PR_ARGS);
    if (!result.ok) return `the open pull requests could not be read: ${result.error}`;
    return (open = openOf(result.stdout));
  };

  const { name } = story;
  if (name !== null) {
    const here = await tried(ctx, 'git', ['branch', '--list', name]);
    const there = here.ok && here.stdout.trim() === '' ? await tried(ctx, 'git', ['ls-remote', '--heads', 'origin', `refs/heads/${name}`]) : here;
    if (!there.ok) return stopped(`the story's branch could not be read: ${there.error}`);
    if (there.stdout.trim() !== '') {
      const read = await tried(ctx, 'gh', storyPrArgs(name));
      if (!read.ok) return stopped(`the story's pull request could not be read: ${read.error}`);
      const pr = chosenOf(name, read.stdout);
      if (pr !== undefined) {
        story.pullRequest = entryOf(pr);
        if (pr.state !== 'OPEN') return notStacked();
        if (pr.baseRefName === record.defaultBranch) return notStacked();
        const mergedRead = await tried(ctx, 'gh', mergedArgs(pr.baseRefName));
        if (!mergedRead.ok) return stopped(`the merged pull requests of ${pr.baseRefName} could not be read: ${mergedRead.error}`);
        const merged = mergedInto(mergedRead.stdout, record.defaultBranch);
        if (merged !== undefined) {
          const moved = await moveBase(ctx, record, story, story.pullRequest, merged);
          return moved.moved ? output(record, { print: [moved.line], stack: NO_STACK }) : stopped(moved.error, [moved.line]);
        }
        const under = record.stories.find((other) => other.here && other.key !== story.key && other.name === pr.baseRefName);
        if (under === undefined) return notStacked();
        const prs = await readOpen();
        if (typeof prs === 'string') return stopped(prs);
        const underPr = metPr(under, prs);
        return underPr === undefined ? notStacked() : stacked(under, underPr.number, []);
      }
    }
  }

  const item = await withBacklog(ctx, async (backlog) => factsOf(await (await backlog.adapter()).readItem(story.key), hereIn(backlog)));
  story.item = item;
  if (item.blockers.length === 0) return notStacked();
  const prs = await readOpen();
  if (typeof prs === 'string') return stopped(prs);
  const met = metStories(record, prs);
  const notMet = unmet(item, met);
  if (notMet.length > 0) {
    const line = settleWith(record, story, `not built, blocked by ${joined(notMet.map(blockerName))}`, 'blocked');
    return output(record, { print: [line], stack: { ...NO_STACK, result: 'settled' } });
  }
  // Every open blocker is a met story; the base is looked for in the
  // epic's order.
  const blockers = met.filter((s) => item.blockers.some((b) => b.here && b.key === s.key && b.label === s.label));
  for (const blocker of blockers) {
    const fetched = await tried(ctx, 'git', ['fetch', 'origin', blocker.name!]);
    if (!fetched.ok) return stopped(`the branch ${blocker.name} could not be fetched: ${fetched.error}`);
  }
  for (const base of blockers) {
    let holdsAll = true;
    for (const other of blockers) {
      if (other === base) continue;
      const compared = await tried(ctx, 'git', ['merge-base', '--is-ancestor', `origin/${other.name}`, `origin/${base.name}`], [0, 1]);
      if (!compared.ok) return stopped(`the branches ${other.name} and ${base.name} could not be compared: ${compared.error}`);
      if (compared.code !== 0) {
        holdsAll = false;
        break;
      }
    }
    if (holdsAll) {
      const pr = metPr(base, prs)!.number;
      return stacked(base, pr, [`Stacks on ${base.label}: ${base.name}, pull request #${pr}.`]);
    }
  }
  const line = settleWith(record, story, `not built, blocked by ${joined(item.blockers.map(blockerName))}, on different branches`, 'blocked');
  return output(record, { print: [line], stack: { ...NO_STACK, result: 'settled' } });
}

const NO_STACK: StackLine = { result: 'not-stacked', blocker: null, 'blocker-branch': null, 'blocker-pr': null };

// The open pull request, not a draft, that makes story met.
const metPr = (story: StoryRecord, prs: GhPr[]) => prs.find((pr) => pr.headRefName === story.name && !pr.isDraft);

// What one git or gh command gave: its stdout, or its error on one line,
// as failed() words it but with no command before it. stack turns an
// error into a stopped: line instead of exit 4.
type Tried = { ok: true; code: number; stdout: string } | { ok: false; error: string };

// Runs cmd with ctx.exec. ok for an exit code in codes, 0 when none is
// given; git merge-base --is-ancestor gives 0 and 1.
async function tried(ctx: Context, cmd: string, args: string[], codes: number[] = [0]): Promise<Tried> {
  const result = await ctx.exec(cmd, args);
  if (result.code !== null && codes.includes(result.code) && !result.timedOut) return { ok: true, code: result.code, stdout: result.stdout };
  return { ok: false, error: failure(result, cmd) };
}

// What a base move gave. moved: print line, and the story's pullRequest
// has the default branch as its base. failed: print line, then the story
// settles with stopped: <error>, where error is gh's on one line.
type BaseMoved = { moved: true; line: string } | { moved: false; line: string; error: string };

// The one pull request edit of the command: gh pr edit <pr> --base
// <default>, by number, with no rebase. merged is the number of the pull
// request that merged pr's base into the default branch, which the move
// line names: Moved the base of pull request #<pr> from <base> to
// <default>: pull request #<merged> merged <base> into <default>. A
// failed edit gives The base of pull request #<pr> could not be moved
// from <base> to <default>. start calls it only after every read; stack
// calls it for a resumed story's open pull request.
async function moveBase(ctx: Context, record: EpicRecord, story: StoryRecord, pr: PullRequestEntry, merged: number): Promise<BaseMoved> {
  const { defaultBranch } = record;
  const edit = await tried(ctx, 'gh', ['pr', 'edit', String(pr.number), '--base', defaultBranch]);
  if (!edit.ok) return { moved: false, line: `The base of pull request #${pr.number} could not be moved from ${pr.base} to ${defaultBranch}.`, error: edit.error };
  story.pullRequest = { ...pr, base: defaultBranch };
  return { moved: true, line: `Moved the base of pull request #${pr.number} from ${pr.base} to ${defaultBranch}: pull request #${merged} merged ${pr.base} into ${defaultBranch}.` };
}

// settle

async function settle(ctx: Context, record: EpicRecord, typed: string, how: Settle, worktree: string | null): Promise<EpicLine> {
  const story = storyFor(record, typed);
  const { text, state } = await settledText(ctx, record, story, how);
  let ending = '';
  if (worktree !== null) {
    ending = state === 'built' || state === 'stacked' ? await removeWorktree(ctx, worktree) : `; its worktree is at ${worktree}`;
  }
  const print = [settleWith(record, story, `${text}${ending}`, state)];
  // Only a failed or stopped line stops a story whose dependents cannot
  // build; a not built line does not.
  if (state === 'started') print.push(...await settleDependents(ctx, record, story));
  return output(record, { print });
}

// The part of the story's line after its name, and its state.
async function settledText(ctx: Context, record: EpicRecord, story: StoryRecord, how: Settle): Promise<{ text: string; state: State }> {
  switch (how.option) {
    case 'done':
      return done(ctx, record, story);
    case 'child':
      return child(ctx, record, story, how.exit);
    case 'failed':
      return { text: `failed at ${how.step}: ${how.reason}`, state: 'started' };
    case 'stopped':
      return { text: `stopped: ${how.reason}`, state: 'started' };
    case 'taken':
      return { text: `not built, taken by ${joined(how.logins)}`, state: 'not-ready' };
    case 'blocked':
    case 'on-different-branches':
      return blockedText(ctx, record, story, how.option);
  }
}

const NO_PR = /no pull requests found/i;

// The line of a story whose run reported done, from its pull request.
async function done(ctx: Context, record: EpicRecord, story: StoryRecord): Promise<{ text: string; state: State }> {
  const stop = (why: string) => ({ text: `stopped: the story run reported done, but ${why}`, state: 'started' as const });
  if (story.name === null) return stop('the branch has no pull request');
  const result = await ctx.exec('gh', ['pr', 'view', story.name, '--json', 'number,url,state,isDraft,baseRefName']);
  if (result.code !== 0) {
    if (result.timedOut || !NO_PR.test(result.stderr)) throw failed('gh pr view', result);
    story.pullRequest = null;
    return stop('the branch has no pull request');
  }
  const [pr] = prList('gh pr view', `[${result.stdout.trim()}]`, ['number', 'url', 'state', 'isDraft', 'baseRefName']);
  story.pullRequest = entryOf(pr);
  if (pr.state === 'OPEN' && !pr.isDraft) return builtOrStacked(record, story, pr.url, pr.baseRefName);
  if (pr.state === 'OPEN') return stop('the pull request is a draft');
  return stop(pr.state === 'MERGED' ? 'the pull request is merged' : 'the pull request is closed');
}

// The line of a story whose child ended with exit, from its report file or
// its meta file.
async function child(ctx: Context, record: EpicRecord, story: StoryRecord, exit: number): Promise<{ text: string; state: State }> {
  if (story.name === null) throw new UsageError(`${story.label} has no change name, so no story run of it has files to read`);
  if (exit !== 0) {
    const meta = readOrEmpty(ctx.deps.io, join(ctx.root, '.workspace', 'lets-go', `${story.name}-story-meta.txt`));
    const error = meta.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== '').at(-1);
    return { text: error === undefined ? `stopped: the story run ended with exit ${exit}, and its meta file holds no error` : `stopped: ${error}`, state: 'started' };
  }
  const path = `.workspace/lets-go/${story.name}-story-report.json`;
  const unreadable = { text: `stopped: the story run's report cannot be read: ${path}`, state: 'started' as const };
  const last = readOrEmpty(ctx.deps.io, join(ctx.root, path)).split(/\r?\n/).filter((line) => line.trim() !== '').at(-1);
  if (last === undefined) return unreadable;
  let report: unknown;
  try {
    report = JSON.parse(last);
  } catch {
    return unreadable;
  }
  if (report === null || typeof report !== 'object' || Array.isArray(report)) return unreadable;
  const { outcome, reason } = report as { outcome?: unknown; reason?: unknown };
  if (outcome === 'done') return done(ctx, record, story);
  if (outcome === 'needs-input') throw new UsageError(`${story.label}'s story run needs input, so it settles nothing: relay its questions`);
  if (outcome !== 'failed' || typeof reason !== 'string' || reason.trim() === '') return unreadable;
  const said = oneLine(reason);
  return { text: /^failed at [^:]+: /.test(said) || said.startsWith('stopped: ') ? said : `stopped: ${said}`, state: 'started' };
}

// A child's file, or nothing when it is missing or cannot be read, so the
// story gets a stopped line and the epic run goes on.
function readOrEmpty(io: Pick<Io, 'readFile'>, path: string): string {
  try {
    return io.readFile(path) ?? '';
  } catch {
    return '';
  }
}

// The line of a story that waits for its open blockers.
async function blockedText(ctx: Context, record: EpicRecord, story: StoryRecord, option: 'blocked' | 'on-different-branches'): Promise<{ text: string; state: State }> {
  const prs = option === 'blocked' ? await openPullRequests(ctx) : [];
  const item = await withBacklog(ctx, async (backlog) => factsOf(await (await backlog.adapter()).readItem(story.key), hereIn(backlog)));
  if (item.blockers.length === 0) throw new SpawnError(`${story.label} has no open blocker, so it is not blocked`);
  story.item = item;
  if (option === 'on-different-branches') return { text: `not built, blocked by ${joined(item.blockers.map(blockerName))}, on different branches`, state: 'blocked' };
  const open = unmet(item, metStories(record, prs));
  return { text: `not built, blocked by ${joined((open.length > 0 ? open : item.blockers).map(blockerName))}`, state: 'blocked' };
}

// Settles each story that depends on failed, through any number of
// stories, and gives their lines in the epic's order. A blocker matches a
// story by its key and its label. The last item reads find the stories to
// read again, so a link removed since then settles no story, and a stop
// with no dependent reads nothing.
async function settleDependents(ctx: Context, record: EpicRecord, failedStory: StoryRecord): Promise<string[]> {
  const open = record.stories.filter((s) => s.here && !isSettled(record, s));
  const found = dependentsOf(failedStory, open);
  if (found.length === 0) return [];
  await withBacklog(ctx, async (backlog) => {
    const adapter = await backlog.adapter();
    const here = hereIn(backlog);
    for (const story of found) story.item = factsOf(await adapter.readItem(story.key), here);
  });
  return dependentsOf(failedStory, open)
    .map((story) => settleWith(record, story, `not built, it depends on ${failedStory.label}, which did not finish`, 'blocked'));
}

// The stories of open that depend on failed, by their items, in open's order.
function dependentsOf(failedStory: StoryRecord, open: StoryRecord[]): StoryRecord[] {
  const chain = [failedStory];
  for (let grew = true; grew;) {
    grew = false;
    for (const story of open) {
      if (chain.includes(story)) continue;
      if ((story.item?.blockers ?? []).some((b) => chain.some((s) => s.key === b.key && s.label === b.label))) {
        chain.push(story);
        grew = true;
      }
    }
  }
  return open.filter((story) => story !== failedStory && chain.includes(story));
}

const REMOVE_TIMEOUT_MS = 600_000;

// The ending of a built or stacked line with --worktree: none when the
// worktree is removed, or when the epic run did not create it.
async function removeWorktree(ctx: Context, worktree: string): Promise<string> {
  const { io } = ctx.deps;
  const folder = io.realpath(join(ctx.root, '.workspace', 'lets-go', 'worktrees'));
  const target = io.realpath(resolve(ctx.root, worktree));
  if (folder === null || target === null) return '';
  const inside = relative(folder, target);
  if (inside === '' || isAbsolute(inside) || inside.split(sep)[0] === '..') return '';
  // Deleting a large worktree, such as one with node_modules, can take
  // longer than a read may.
  const result = await ctx.deps.io.execFile('git', ['worktree', 'remove', resolve(ctx.root, worktree)], { cwd: ctx.root, timeoutMs: REMOVE_TIMEOUT_MS });
  if (result.code === 0) return '';
  const error = result.timedOut
    ? `git worktree remove timed out after ${REMOVE_TIMEOUT_MS / 1000} seconds`
    : oneLine(result.stderr) || (result.signal ? `git was killed by ${result.signal}` : result.code === null ? 'git could not start' : `git exited ${result.code}`);
  return `; its worktree at ${worktree} could not be removed: ${error}`;
}
