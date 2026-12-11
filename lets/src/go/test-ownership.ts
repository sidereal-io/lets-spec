// lets go test-ownership --base <base>: print the test writer's commits on
// the branch, the files they added or modified, and each later commit that
// is not a test commit and changes one of those files. lets-review-build
// writes the result to the pull request on every flow. Reads only; reads no
// schema, change folder or pull request. No process access here; everything
// comes through deps.
import { guarded } from '../delegate/guarded.ts';
import type { Deps } from '../io.ts';

/** A commit whose trailer block holds Lets-Step: test (ADR-047). */
export type TestCommit = { commit: string; subject: string; 'co-authored-by': string[] };

/** A later commit, not a test commit, that changes a test writer's file. */
export type Flagged = { commit: string; subject: string; files: string[] };

/** The one JSON line the command prints, with its keys in this order. */
export type Ownership = { 'test-commits': TestCommit[]; files: string[]; flagged: Flagged[] };

// The exit code: 0 ok, 2 a missing or unknown base, 4 a failed git command.
export function run(base: string | undefined, deps: Pick<Deps, 'io' | 'cwd' | 'stdout' | 'stderr'>): Promise<number> {
  return guarded(deps, async () => {
    void base;
    throw new Error('not implemented');
  }, 'lets go: ');
}
