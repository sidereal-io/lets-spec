// lets go test-ownership --base <base>: print the test writer's commits on
// the branch, the files they added or modified, and each later commit that
// is not a test commit and changes one of those files. lets-review-build
// writes the result to the pull request on every flow. Reads only; reads no
// schema, change folder or pull request. No process access here; everything
// comes through deps.
import { guarded } from '../delegate/guarded.ts';
import type { Deps } from '../io.ts';
import { SpawnError, UsageError } from '../resolvers/kit/errors.ts';
import { exec, failed, oneLine, type Run, runner } from './read.ts';

/** A commit whose trailer block holds Lets-Step: test (ADR-047). */
export type TestCommit = { commit: string; subject: string; 'co-authored-by': string[] };

/** A later commit, not a test commit, that changes a test writer's file. */
export type Flagged = { commit: string; subject: string; files: string[] };

/** The one JSON line the command prints, with its keys in this order. */
export type Ownership = { 'test-commits': TestCommit[]; files: string[]; flagged: Flagged[] };

// The full hash of the commit base names. A value that starts with - is
// refused before git sees it, so --all is never read as an option.
async function resolveBase(deps: Pick<Deps, 'io' | 'cwd'>, base: string | undefined): Promise<{ git: Run; oid: string }> {
  if (base === undefined) throw new UsageError('test-ownership needs --base <ref>: the branch or commit this branch started from');
  if (base.startsWith('-')) throw new UsageError(`--base must name a branch or commit, not an option: ${oneLine(base)}`);
  const root = (await runner(deps.io, deps.cwd)('git', ['rev-parse', '--show-toplevel'])).trim();
  const result = await exec(deps.io, root)('git', ['rev-parse', '--verify', '--quiet', `${base}^{commit}`]);
  // --quiet exits 1, with nothing on stderr, when the name resolves to no commit.
  if (result.code === 1 && !result.timedOut) throw new UsageError(`--base names no commit git can find: ${oneLine(base)}`);
  if (result.code !== 0) throw failed('git rev-parse --verify', result);
  return { git: runner(deps.io, root), oid: result.stdout.trim() };
}

// The exit code: 0 ok, 2 a missing or unknown base, 4 a failed git command.
export function run(base: string | undefined, deps: Pick<Deps, 'io' | 'cwd' | 'stdout' | 'stderr'>): Promise<number> {
  return guarded(deps, async () => {
    await resolveBase(deps, base);
    throw new SpawnError('not implemented');
  }, 'lets go: ');
}
