// lets go enter: claim a lets-go run's issue and enter the change's branch,
// or an epic run story's worktree, in one call. It looks for the branch
// itself, claims the issue only when no branch exists, creates or enters the
// branch, brings it up to date with origin, prepares a worktree with
// lets sync, and reads the change's schema. A failure after a write undoes
// only what this call made, in reverse order (ADR-059). No process access
// here; everything comes through deps.
import type { Providers } from '../backlog/providers.ts';
import { PROVIDERS } from '../backlog/providers.ts';
import type { Deps } from '../io.ts';

// Why the run cannot go on. worktree-changed and taken happen before any
// write; the others after one, so the undo runs before the line prints.
export const STOP_REASONS = [
  'worktree-changed',
  'taken',
  'claim-failed',
  'branch-failed',
  'git-failed',
  'diverged',
  'sync-failed',
  'schema-unreadable',
] as const;
export type StopReason = (typeof STOP_REASONS)[number];

// A stop is a result, not an error: the command exits 0 with it. message is
// the text the user sees, redacted with the backlog's secrets, so lets-go
// shows it and holds no copy.
export type Stop = { reason: StopReason; message: string };

// What this call made and could not undo, and the command that cleans it
// up: git worktree remove --force <path>, git branch -D <name> or
// lets backlog release <i> --claim <claim>.
export type Remains = { what: string; cleanup: string };

// The keys of the line, in the order it prints them.
export const ENTER_KEYS = [
  'created',
  'claim',
  'path',
  'schema',
  'assignees',
  'remains',
  'stop',
] as const;

// The line lets go enter prints.
export type EnterLine = {
  // true: this call created the branch, and it remains. false: the branch
  // existed before the call. null: the command stopped before it entered a
  // branch, or its undo deleted the branch it created.
  created: boolean | null;
  // The claim token, while this call's claim remains, else null.
  claim: string | null;
  // With --worktree, the absolute path of the story's worktree, when one
  // that has <name> checked out exists as the command ends. Else null.
  path: string | null;
  // The change's schema: from the change, then the archived change, then
  // --schema. null on a stop.
  schema: string | null;
  // For taken, the logins that have the issue, else null.
  assignees: string[] | null;
  // In the order the undo ran; [] when nothing remains.
  remains: Remains[];
  stop: Stop | null;
};

// What commander parses: every argument, and each option as typed. run
// checks them, so each usage error is one lets go: line with exit 2.
export type EnterOptions = {
  keys: string[];
  name?: string;
  schema?: string;
  start?: string;
  base?: string;
  worktree?: boolean;
};

// The exit code: 0 whenever the command can say how the run entered the
// branch, a stop included; 1 the backlog cannot answer the claim, or before
// it, with the object lets backlog claim prints on stdout, its claim field
// included when the claim wrote something; 2 a usage error; 4 a read before
// any write failed. Exit 2 and exit 4 print one line on stderr that starts
// lets go:, with stdout empty.
//
// Pre: none; run checks the options before any read. Post: on exit 0,
// stdout is one EnterLine as JSON and a newline, and lets sync's output
// never reaches stdout. On exit 1, no branch and no worktree exist that
// this call made. On exit 2 and exit 4, nothing is written: no claim, no
// branch, no worktree, no fetch. After a failure that follows a write,
// what this call made is undone in reverse order; a reused worktree, and a
// branch that existed or exists on origin, are never removed; what an undo
// could not remove is in remains.
export function run(
  options: EnterOptions,
  deps: Deps,
  providers: Providers = PROVIDERS,
): Promise<number> {
  throw new Error('not implemented');
}
