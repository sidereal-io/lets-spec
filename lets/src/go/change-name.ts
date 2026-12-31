// lets go change-name: whether an issue's change name can still be built,
// or whether a proposed change name is free, so that lets-shape gives an
// issue shaped again after its pull request closed or merged a new change
// name. It reads the backlog, git and gh, and writes nothing. The title
// rule is request.ts's changeName, and the pull request lookup is its
// pullRequest, so both commands read a change name the same way.
import type { Ref } from '../backlog/adapter.ts';
import { BacklogError } from '../backlog/adapter.ts';
import type { OpenBacklog } from '../backlog/commands.ts';
import { openBacklog } from '../backlog/commands.ts';
import type { Providers } from '../backlog/providers.ts';
import { PROVIDERS } from '../backlog/providers.ts';
import { guarded } from '../delegate/guarded.ts';
import type { Deps, Io } from '../io.ts';
import { EXIT, SpawnError, UsageError } from '../resolvers/kit/errors.ts';
import { exec, oneLine, type Run, runner } from './read.ts';
import { KEBAB } from './records.ts';
import type { ChangeBranch, PullRequestView } from './request.ts';
import { changeName, pullRequest } from './request.ts';

// What commander parses: the option values as typed, checked by run.
export type ChangeNameOptions = { issue?: string; name?: string };

// The keys of the --issue line, in the order it prints them.
export const ISSUE_LINE_KEYS = ['issue', 'name', 'pull-request', 'rename'] as const;

// The --issue line. name is null when the title has no lower-case
// kebab-case part before " — ", and then pull-request is null and gh is
// not asked. rename is true only for a pull request in state CLOSED or
// MERGED: neither can be resumed.
export type IssueLine = {
  issue: string;
  name: string | null;
  'pull-request': PullRequestView | null;
  rename: boolean;
};

// The keys of the --name line, in the order it prints them.
export const NAME_LINE_KEYS = ['name', 'pull-request', 'change-branch', 'issues', 'usable'] as const;

// The --name line. pull-request is the pull request of that head branch in
// any state. issues are the open issues whose title starts with
// "<name> — ". usable is true only when pull-request is null, both
// change-branch values are false and issues is empty.
export type NameLine = {
  name: string;
  'pull-request': PullRequestView | null;
  'change-branch': ChangeBranch;
  issues: Ref[];
  usable: boolean;
};

// The exit code: 0 ok; 1 the backlog cannot answer, with the object lets
// backlog prints on stdout; 2 a usage error, with stdout empty; 4 a failed
// git or gh read, other than gh finding no pull request, with stdout empty.
// Exit 2 and exit 4 print one line on stderr that starts lets go:.
//
// Pre: none; run checks the options before any read: exactly one of issue
// and name, and a name that is lower-case kebab-case. Post: on exit 0,
// stdout is one IssueLine or NameLine as JSON and a newline, and stderr is
// empty. No file, branch, backlog item or pull request changes, whatever
// the exit code.
export function run(
  options: ChangeNameOptions,
  deps: Pick<Deps, 'env' | 'io' | 'cwd' | 'stdout' | 'stderr'>,
  providers: Providers = PROVIDERS,
): Promise<number> {
  return guarded(deps, async () => {
    const request = checked(options);
    const root = (await runner(deps.io, deps.cwd)('git', ['rev-parse', '--show-toplevel'])).trim();
    const at: Place = { io: deps.io, root, read: runner(deps.io, root) };
    const outcome = await openBacklog(deps, async (backlog) => {
      // A failed git or gh read must still exit 4, not print as a backlog
      // error, so it passes through openBacklog as a value.
      try {
        return { line: 'issue' in request ? await issueLine(at, backlog, request.issue) : await nameLine(at, backlog, request.name) };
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
    deps.stdout(`${JSON.stringify(outcome.value.line)}\n`);
    return EXIT.ok;
  }, 'lets go: ');
}

type Place = { io: Pick<Io, 'execFile'>; root: string; read: Run };

function checked({ issue, name }: ChangeNameOptions): { issue: string } | { name: string } {
  if ((issue === undefined) === (name === undefined)) throw new UsageError('Give one of --issue and --name, once.');
  if (issue !== undefined) return { issue };
  if (!KEBAB.test(name!)) throw new UsageError(`a change name is lower-case kebab-case, such as test-writer-step: ${oneLine(name!).slice(0, 200)}`);
  return { name: name! };
}

async function issueLine(at: Place, backlog: OpenBacklog, typed: string): Promise<IssueLine> {
  const { name: provider, provider: { parseKey } } = backlog.selection;
  // As lets backlog item: a key the provider does not use names no item.
  const key = parseKey(typed)?.key;
  if (key === undefined) throw new BacklogError('not-found', `${typed} is not a key of the ${provider} backlog provider, so it names no item.`);
  const item = await (await backlog.adapter()).readItem(key);
  const name = changeName(item.title);
  const pr = name === null ? null : await pullRequestOf(at, name);
  return { issue: item.key, name, 'pull-request': pr, rename: pr !== null && (pr.state === 'CLOSED' || pr.state === 'MERGED') };
}

async function nameLine(at: Place, backlog: OpenBacklog, name: string): Promise<NameLine> {
  const pr = await pullRequestOf(at, name);
  const changeBranch: ChangeBranch = {
    here: (await at.read('git', ['branch', '--list', name])).trim() !== '',
    origin: (await at.read('git', ['ls-remote', '--heads', 'origin', `refs/heads/${name}`])).trim() !== '',
  };
  const issues = (await (await backlog.adapter()).searchTitles(name))
    .filter((ref) => ref.title.startsWith(`${name} — `))
    .map(({ key, label, title }) => ({ key, label, title }));
  return {
    name,
    'pull-request': pr,
    'change-branch': changeBranch,
    issues,
    usable: pr === null && !changeBranch.here && !changeBranch.origin && issues.length === 0,
  };
}

async function pullRequestOf({ io, root }: Place, name: string): Promise<PullRequestView | null> {
  const pr = await pullRequest(exec(io, root), name);
  return pr && { number: pr.number, url: pr.url, state: pr.state };
}
