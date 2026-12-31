// lets go request: print where a lets-go run starts, from one read: the
// checkout, what the request names, the run's issue with its open blockers,
// the change's branch and pull request, or the ready candidates, and why the
// run cannot continue. Its one write is the fetch of origin/<default> that
// the checkout decision makes. No process access here; everything comes
// through deps.
import type { Adapter, Ref, Thread } from '../backlog/adapter.ts';
import { BacklogError } from '../backlog/adapter.ts';
import type { OpenBacklog } from '../backlog/commands.ts';
import { openBacklog } from '../backlog/commands.ts';
import { realMoment } from '../backlog/plugin.ts';
import type { ItemView, KeyLabel, ReadyIssue } from '../backlog/policy.ts';
import { itemView, ready } from '../backlog/policy.ts';
import type { Providers } from '../backlog/providers.ts';
import { PROVIDERS } from '../backlog/providers.ts';
import { guarded } from '../delegate/guarded.ts';
import type { Deps, Io } from '../io.ts';
import { EXIT, SpawnError, UsageError } from '../resolvers/kit/errors.ts';
import type { Packet, Route } from './packet.ts';
import { packetOf, routeOf } from './packet.ts';
import { type Exec, exec, failed, oneLine, type Run, runner } from './read.ts';
import { dirtyPaths, KEBAB, schemaLine } from './records.ts';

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
  'packet',
  'route',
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
  packet: Packet | null;
  route: Route | null;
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
    const root = (await runner(deps.io, deps.cwd)('git', ['rev-parse', '--show-toplevel'])).trim();
    const read = runner(deps.io, root);
    const branch = (await read('git', ['branch', '--show-current'])).trim() || null;
    const defaultBranch = (await read('gh', ['repo', 'view', '--json', 'defaultBranchRef', '--jq', '.defaultBranchRef.name'])).trim();
    if (defaultBranch === '') throw new SpawnError('gh repo view printed no default branch');
    const facts: Facts = { io: deps.io, root, read, branch, defaultBranch, text, start, exclude };
    // Several words need the backlog provider only for the title search
    // of the checkout decision.
    const searches = branch !== null && branch !== defaultBranch && start === undefined;
    if (/\s/.test(text) && !searches) return print(deps, await lookup(facts, null));
    const outcome = await openBacklog(deps, async (backlog) => {
      // A failed git or gh read must still exit 4, not print as a backlog
      // error, so it passes through openBacklog as a value.
      try {
        return { line: await lookup(facts, backlog) };
      } catch (error) {
        if (error instanceof SpawnError) return { failed: error };
        throw error;
      }
    }, { providers });
    if (!outcome.ok) {
      deps.stdout(`${JSON.stringify(outcome.error)}\n`);
      return 1;
    }
    if ('failed' in outcome.value) throw outcome.value.failed;
    return print(deps, outcome.value.line);
  }, 'lets go: ');
}

function print(deps: Pick<Deps, 'stdout'>, line: RequestLine): number {
  deps.stdout(`${JSON.stringify(line)}\n`);
  return EXIT.ok;
}

// What lookup reads from: the repository, its current and default branches,
// and the checked options.
type Facts = {
  io: Pick<Io, 'execFile' | 'exists' | 'readFile'>;
  root: string;
  read: Run;
  branch: string | null;
  defaultBranch: string;
  text: string;
  start?: string;
  exclude: string[];
};

// The line, from every read after the arguments and the two branches.
// backlog is null only for several words that need no title search.
async function lookup(facts: Facts, backlog: OpenBacklog | null): Promise<RequestLine> {
  const { read, branch, defaultBranch, text } = facts;
  const parsed = text === '' || /\s/.test(text) ? null : backlog!.selection.provider.parseKey(text);
  const request: RequestKind = text === '' ? 'next' : parsed === null ? 'idea' : 'issue';
  const adapter = () => backlog!.adapter();
  const { atDefault, start, matches } = await checkout(facts, adapter);
  const line: RequestLine = {
    default: defaultBranch, branch, 'at-default': atDefault, start, request,
    issue: null, name: null, blockers: null, 'change-branch': null, 'pull-request': null, packet: null, route: null, candidates: null, stop: null,
  };
  const stop = (reason: StopReason, message: string) => ({ ...line, stop: { reason, message } });

  let key: KeyLabel;
  if (!atDefault) {
    const shown = branch ?? 'HEAD';
    const prefix = `"${shown} — "`;
    if (request === 'idea') return stop('idea-needs-default-branch', 'An idea needs the default branch. Run lets-go with the idea in a checkout at the default branch.');
    if (request === 'next' && matches.length === 0) return stop('no-change-issue', `No open issue's title starts with ${prefix}. lets-go runs in a checkout at the default branch or on a change's branch, and needs the issue number on a change's branch.`);
    if (request === 'next' && matches.length > 1) return stop('several-change-issues', `Several open issues' titles start with ${prefix}: ${matches.map((m) => m.label).join(', ')}. lets-go needs the issue number.`);
    if (request === 'issue' && !matches.some((m) => m.key === parsed!.key)) return stop('issue-branch-mismatch', `${parsed!.label} and the branch ${shown} do not match: the issue's title does not start with ${prefix}.`);
    key = parsed ?? matches[0];
  } else if (request === 'idea') {
    return line;
  } else if (request === 'next') {
    const keys = facts.exclude.flatMap((typed) => backlog!.selection.provider.parseKey(typed)?.key ?? []);
    return { ...line, candidates: ready(await (await adapter()).listCandidates({ blocked: false, started: false }), { exclude: keys }) };
  } else {
    key = parsed!;
  }

  const issue = itemView(await (await adapter()).readItem(key.key));
  const name = atDefault ? changeName(issue.title) : branch;
  const blockers = issue.blockedBy.filter((b) => b.state === 'OPEN');
  // One thread read serves the packet check and the reshaped check. An epic
  // has no packet to check, and no pull request.
  const thread = issue.kind === 'Epic' ? null : await threadOrNull(await adapter(), issue.key);
  const packet = packetOf(issue, thread);
  const found: RequestLine = { ...line, issue, name, blockers, packet };
  let changeBranch: ChangeBranch | null = null;
  let pr: PullRequest | null = null;
  if (issue.kind !== 'Epic' && name !== null) {
    changeBranch = {
      here: (await read('git', ['branch', '--list', name])).trim() !== '',
      origin: (await read('git', ['ls-remote', '--heads', 'origin', `refs/heads/${name}`])).trim() !== '',
    };
    pr = await pullRequest(exec(facts.io, facts.root), name);
  }
  const reached: RequestLine = { ...found, 'change-branch': changeBranch, 'pull-request': pr && { number: pr.number, url: pr.url, state: pr.state } };
  const halt = (reason: StopReason, message: string) => ({ ...reached, stop: { reason, message } });
  if (pr !== null && pr.state === 'MERGED') return halt('merged', `The change ${name} is merged, in ${pr.url}. The run is finished.`);
  if (pr !== null && pr.state === 'CLOSED') {
    return editedAfter(thread, pr.closedAt!)
      ? halt('reshaped', `${issue.label} was shaped again after its pull request ${pr.url} closed. Give the issue a new change name with the lets-shape skill: change the part of its title before " — ". Then run lets-go again.`)
      : halt('rejected', `The change ${name} was rejected: its pull request ${pr.url} is closed. There is nothing to resume.`);
  }
  // A blocked story still gets its route: an epic run stacks it.
  const routed: RequestLine = { ...reached, route: packet.result === 'complete' ? routeOf(issue, () => flowSchema(facts)) : null };
  if (blockers.length > 0 && (changeBranch === null || (!changeBranch.here && !changeBranch.origin))) {
    return { ...routed, stop: { reason: 'blocked', message: `Open issues block ${issue.label}: ${blockers.map((b) => b.label).join(', ')}. Stack its branch on a blocker's branch by hand.` } };
  }
  return routed;
}

const CONFIG = 'openspec/config.yaml';

// The flow's schema: the first schema: line of the config at the root.
function flowSchema({ io, root }: Facts): string {
  const schema = schemaLine(io, root, CONFIG);
  if (schema === null) throw new SpawnError(`${CONFIG} does not exist or has no schema: line, so the route has no flow schema`);
  return schema;
}

// Whether the checkout is at the default branch, and the open issues whose
// title starts with "<branch> — " when the title search ran. The first rule
// that matches wins: the default branch itself, then --start, then the three
// checks, up to the first that fails.
async function checkout(facts: Facts, adapter: () => Promise<Adapter>): Promise<{ atDefault: boolean; start: string | null; matches: Ref[] }> {
  const { read, branch, defaultBranch } = facts;
  if (branch === defaultBranch) return { atDefault: true, start: null, matches: [] };
  if (facts.start !== undefined) return { atDefault: true, start: facts.start, matches: [] };
  // A detached HEAD has no name for a title to start with.
  const matches = branch === null ? [] : (await (await adapter()).searchTitles(branch)).filter((ref) => ref.title.startsWith(`${branch} — `));
  if (matches.length > 0) return { atDefault: false, start: null, matches };
  if ((await dirtyPaths(read)).length > 0) return { atDefault: false, start: null, matches };
  await read('git', ['fetch', '--quiet', 'origin', defaultBranch]);
  const head = (await read('git', ['rev-parse', '--verify', 'HEAD^{commit}'])).trim();
  const origin = (await read('git', ['rev-parse', '--verify', `refs/remotes/origin/${defaultBranch}^{commit}`])).trim();
  return head === origin ? { atDefault: true, start: head, matches } : { atDefault: false, start: null, matches };
}

// The part of the title before " — ", when it is lower-case kebab-case.
export function changeName(title: string): string | null {
  const at = title.indexOf(' — ');
  if (at < 0) return null;
  const name = title.slice(0, at);
  return KEBAB.test(name) ? name : null;
}

export type PullRequest = PullRequestView & { closedAt: string | null };

const NO_PR = /no pull requests found/i;

// The change's pull request, by the change's name, or null when gh finds
// none. A MERGED or CLOSED pull request has a closedAt that is a timestamp.
// lets go change-name reads it here too, so both commands read a change
// name's pull request the same way.
export async function pullRequest(run: Exec, name: string): Promise<PullRequest | null> {
  const result = await run('gh', ['pr', 'view', name, '--json', 'number,url,state,closedAt']);
  if (result.code !== 0) {
    if (!result.timedOut && NO_PR.test(result.stderr)) return null;
    throw failed('gh pr view', result);
  }
  let value: unknown;
  try {
    value = JSON.parse(result.stdout);
  } catch {
    value = null;
  }
  const { number, url, state, closedAt } = (value !== null && typeof value === 'object' ? value : {}) as Partial<Record<keyof PullRequest, unknown>>;
  const closed = state === 'MERGED' || state === 'CLOSED';
  if (!Number.isInteger(number) || typeof url !== 'string' || typeof state !== 'string' || (closed && !(typeof closedAt === 'string' && realMoment(closedAt)))) {
    throw new SpawnError(`gh pr view printed something other than JSON with a whole-number number, a string url, a string state and, for MERGED or CLOSED, a timestamp closedAt: ${oneLine(result.stdout).slice(0, 200)}`);
  }
  return { number: number as number, url, state, closedAt: typeof closedAt === 'string' ? closedAt : null };
}

// Whether the issue's body was last edited, or else created, after the pull
// request closed, compared as points in time. A backlog provider that keeps
// no thread cannot tell, so the change counts as rejected.
export async function reshaped(adapter: Adapter, key: string, closedAt: string): Promise<boolean> {
  return editedAfter(await threadOrNull(adapter, key), closedAt);
}

function editedAfter(thread: Thread | null, closedAt: string): boolean {
  return thread !== null && Date.parse(thread.lastEditedAt ?? thread.createdAt) > Date.parse(closedAt);
}

// The issue's thread, or null when the backlog provider keeps no comments.
// Any other backlog error goes up, so the command exits 1 with it.
async function threadOrNull(adapter: Adapter, key: string): Promise<Thread | null> {
  if (adapter.readThread === undefined) return null;
  try {
    return await adapter.readThread(key);
  } catch (error) {
    if (error instanceof BacklogError && error.code === 'unsupported') return null;
    throw error;
  }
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
