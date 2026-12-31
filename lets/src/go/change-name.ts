// lets go change-name: whether an issue's change name can still be built,
// or whether a proposed change name is free, so that lets-shape gives an
// issue shaped again after its pull request closed or merged a new change
// name. It reads the backlog, git and gh, and writes nothing. The title
// rule is request.ts's changeName, and the pull request lookup is its
// pullRequest, so both commands read a change name the same way.
import type { Ref } from '../backlog/adapter.ts';
import type { Providers } from '../backlog/providers.ts';
import { PROVIDERS } from '../backlog/providers.ts';
import type { Deps } from '../io.ts';
import type { ChangeBranch, PullRequestView } from './request.ts';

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
  void options;
  void deps;
  void providers;
  throw new Error('not implemented');
}
