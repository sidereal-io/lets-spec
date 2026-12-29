// lets go epic: keep the record of a lets-go epic run, one call for each
// event of the run, and give every story line as text. The record lives in
// .workspace/lets-go/epic-<parent>.json under the checkout's root; only
// this command writes it. No process access here; everything comes
// through deps.
import type { ReadyIssue } from '../backlog/policy.ts';
import type { Providers } from '../backlog/providers.ts';
import { PROVIDERS } from '../backlog/providers.ts';
import type { WaveStory } from '../backlog/waves.ts';
import type { Deps } from '../io.ts';

// The calls, one for each event of an epic run, in the order a run meets
// them.
export const EPIC_CALLS = ['start', 'next', 'picked', 'skipped', 'settle', 'lines'] as const;
export type EpicCall = (typeof EPIC_CALLS)[number];

// The keys of the line every call prints, in the order it prints them.
export const EPIC_KEYS = ['parent', 'stories', 'wave', 'candidates', 'base-moves', 'print', 'then'] as const;

// The keys of each entry of stories, in the order it prints them.
export const ENTRY_KEYS = ['key', 'label', 'title', 'name', 'url', 'state', 'pull-request', 'reason', 'line'] as const;

// A story's state. The first five and not-ready come from a settled
// story's line, or from the start; started is a story whose run started
// in this epic run, or whose line is a failed or stopped line.
export const STATES = ['built', 'stacked', 'merged', 'closed', 'another-repository', 'started', 'ready', 'blocked', 'not-ready'] as const;
export type State = (typeof STATES)[number];

// What the epic run does next, for start and next only.
export const THEN_VALUES = ['move-bases', 'next', 'pick', 'wait', 'end'] as const;
export type Then = (typeof THEN_VALUES)[number];

// The settle options: settle takes exactly one of them.
export const SETTLE_OPTIONS = ['done', 'child', 'failed', 'stopped', 'taken', 'blocked', 'on-different-branches'] as const;
export type SettleOption = (typeof SETTLE_OPTIONS)[number];

// The settle options that --worktree may go with.
export const WORKTREE_OPTIONS = ['done', 'child', 'failed', 'stopped'] as const satisfies readonly SettleOption[];

// Why the epic run skipped a candidate: skipped --why takes one of these.
export const SKIP_REASONS = ['packet', 'glossary'] as const;
export type SkipReason = (typeof SKIP_REASONS)[number];

// The version of the record. A record that holds another version counts as
// one that cannot be read, so a call exits 4 and names the file.
export const RECORD_VERSION = 1;

// A story's pull request, as the last start or settle read of it gave it.
// state is gh's, such as OPEN, MERGED or CLOSED; base is its base branch.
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

// A story whose pull request's base must move to the default branch,
// before its settle --done.
export type BaseMove = { key: string; 'pull-request': number; base: string };

// The line every call prints on exit 0.
export type EpicLine = {
  parent: string;
  stories: StoryEntry[];
  // The current wave, counted from 1, or null when the run has none.
  wave: number | null;
  // For next with then: pick, the ranked candidates; else null.
  candidates: ReadyIssue[] | null;
  // For start, the stories whose base must move; else [].
  'base-moves': BaseMove[];
  // The lines of text lets-go shows now, as they are, in order.
  print: string[];
  // For start and next, what the epic run does next; else null.
  then: Then | null;
};

// The fields of a story's last item read that the reason rule uses. A
// blocker keeps its key, label and url: key and label match it to a story,
// and url names one in another repository. A field the backlog does not set
// is null.
export type ItemFacts = {
  blockers: { key: string; label: string; url: string }[];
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
  defaultBranch: string;
  stories: StoryRecord[];
  waves: WaveStory[][];
  wavesPrinted: boolean;
  lines: { key: string; line: string }[];
  started: string[];
  skipped: { key: string; why: SkipReason }[];
  baseMoves: BaseMove[];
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
// Pre: none; run checks the options before any read. Post: on exit 0,
// stdout is one EpicLine as JSON and a newline. On any other exit, the
// record is as it was before the call. The command writes no file but the
// record, through epic-<parent>.json.new that Io.rename moves into place,
// and for settle the git worktree remove of a built or stacked story's
// worktree inside .workspace/lets-go/worktrees/. It changes nothing on the
// backlog or on a pull request.
export function run(
  _options: EpicOptions,
  _deps: Pick<Deps, 'env' | 'io' | 'cwd' | 'stdout' | 'stderr'>,
  _providers: Providers = PROVIDERS,
): Promise<number> {
  throw new Error('not implemented');
}
