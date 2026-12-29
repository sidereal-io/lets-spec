// lets go request: print where a lets-go run starts, from one read: the
// checkout, what the request names, the run's issue with its open blockers,
// the change's branch and pull request, or the ready candidates, and why the
// run cannot continue. Its one write is the fetch of origin/<default> that
// the checkout decision makes. No process access here; everything comes
// through deps.
import { guarded } from '../delegate/guarded.ts';
import type { Deps } from '../io.ts';
import { UsageError } from '../resolvers/kit/errors.ts';
import type { ItemView, ReadyIssue } from '../backlog/policy.ts';
import type { Providers } from '../backlog/providers.ts';
import { PROVIDERS } from '../backlog/providers.ts';
import { oneLine } from './read.ts';

// What the rest of the request is: an issue key, an idea in words, or
// nothing.
export type RequestKind = 'issue' | 'idea' | 'next';

// Why the run cannot continue, in the order the command checks them: the
// checkout and the request, then the pull request, then the blockers.
export const STOP_REASONS = [
  'idea-needs-default-branch',
  'no-change-issue',
  'several-change-issues',
  'issue-branch-mismatch',
  'merged',
  'reshaped',
  'rejected',
  'blocked',
] as const;
export type StopReason = (typeof STOP_REASONS)[number];

// A stop is a result, not an error: the command exits 0 with it. message is
// the text the user sees, so lets-go shows it and holds no copy.
export type Stop = { reason: StopReason; message: string };

// Whether the change's branch exists in this repository and on origin.
export type ChangeBranch = { here: boolean; origin: boolean };

// The change's pull request, as gh pr view <name> reads it. state is gh's,
// such as OPEN, MERGED or CLOSED. closedAt is read too, but not printed.
export type PullRequestView = { number: number; url: string; state: string };

// The keys of the line, in the order it prints them.
export const REQUEST_KEYS = [
  'default',
  'branch',
  'at-default',
  'start',
  'request',
  'issue',
  'name',
  'blockers',
  'change-branch',
  'pull-request',
  'candidates',
  'stop',
] as const;

// The line lets go request prints. A key the command did not reach before a
// stop is null.
export type RequestLine = {
  default: string;
  branch: string | null;
  'at-default': boolean;
  start: string | null;
  request: RequestKind;
  issue: ItemView | null;
  name: string | null;
  blockers: ItemView['blockedBy'] | null;
  'change-branch': ChangeBranch | null;
  'pull-request': PullRequestView | null;
  candidates: ReadyIssue[] | null;
  stop: Stop | null;
};

// What commander parses. words holds every argument after --, so that more
// than one is a usage error that names lets go:. start and exclude are the
// option values as typed, checked by run.
export type RequestOptions = { words: string[]; start?: string; exclude?: string };

// The exit code: 0 where the run starts, a stop included; 1 the backlog
// cannot answer, with the object lets backlog prints on stdout; 2 a usage
// error, with stdout empty; 4 a failed git or gh read, with stdout empty.
// Exit 2 and exit 4 print one line on stderr that starts lets go:.
//
// Pre: none; run checks the options before any read. Post: on exit 0,
// stdout is one RequestLine as JSON and a newline. No file, branch, backlog
// item or pull request changes, whatever the exit code; the one write is
// git fetch origin <default> for the third check of the checkout decision.
export function run(
  options: RequestOptions,
  deps: Pick<Deps, 'env' | 'io' | 'cwd' | 'stdout' | 'stderr'>,
  providers: Providers = PROVIDERS,
): Promise<number> {
  return guarded(deps, async () => {
    const { text, start, exclude } = checked(options);
    throw new Error('not implemented');
  }, 'lets go: ');
}

// A full commit hash, as --start takes it.
const FULL_HASH = /^[0-9a-f]{40}$/i;

// The options, checked before any read: the request with the white space at
// each end taken off, --start, and the keys --exclude names, as typed.
function checked({ words, start, exclude }: RequestOptions): { text: string; start?: string; exclude: string[] } {
  if (words.length > 1) throw new UsageError(`give the rest of the request as one argument after --, not ${words.length}: ${oneLine(words.join(' ')).slice(0, 200)}`);
  const text = (words[0] ?? '').trim();
  if (start !== undefined && !FULL_HASH.test(start)) throw new UsageError(`--start must be a full commit hash of 40 hexadecimal digits, as an earlier lets go request printed it: ${oneLine(start).slice(0, 200)}`);
  if (exclude === undefined) return { text, start, exclude: [] };
  if (text !== '') throw new UsageError('--exclude is only for a request that names nothing, not for an issue or an idea');
  const keys = exclude.split(',').map((part) => part.trim());
  if (keys.some((key) => key === '')) throw new UsageError(`--exclude needs item keys such as 149,152: ${oneLine(exclude).slice(0, 200)}`);
  return { text, start, exclude: keys };
}
