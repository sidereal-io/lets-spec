// lets go test-ownership --base <base>: print the test writer's commits on
// the branch, the files they added or modified, and each later commit that
// is not a test commit and changes one of those files. lets-review-build
// writes the result to the pull request on every flow. Reads only; reads no
// schema, change folder or pull request. No process access here; everything
// comes through deps.
import { guarded } from '../delegate/guarded.ts';
import type { Deps } from '../io.ts';
import { EXIT, UsageError } from '../resolvers/kit/errors.ts';
import { type CommitTrailers, commitTrailers, TEST_TRAILER_VALUE } from './records.ts';
import { exec, type Exec, failed, oneLine, type Run, runner } from './read.ts';

/** A commit whose trailer block holds Lets-Step: test (ADR-047). */
export type TestCommit = { commit: string; subject: string; 'co-authored-by': string[] };

/** A later commit, not a test commit, that changes a test writer's file. */
export type Flagged = { commit: string; subject: string; files: string[] };

/** The one JSON line the command prints, with its keys in this order. */
export type Ownership = { 'test-commits': TestCommit[]; files: string[]; flagged: Flagged[] };

// The full hash of the commit base names. A value that starts with - is
// refused before git sees it, so --all is never read as an option.
async function resolveBase(deps: Pick<Deps, 'io' | 'cwd'>, base: string | undefined): Promise<{ git: Run; read: Exec; oid: string }> {
  if (base === undefined) throw new UsageError('test-ownership needs --base <ref>: the branch or commit this branch started from');
  if (base.startsWith('-')) throw new UsageError(`--base must name a branch or commit, not an option: ${oneLine(base)}`);
  const root = (await runner(deps.io, deps.cwd)('git', ['rev-parse', '--show-toplevel'])).trim();
  const result = await exec(deps.io, root)('git', ['rev-parse', '--verify', '--quiet', `${base}^{commit}`]);
  // --quiet exits 1, with nothing on stderr, when the name resolves to no commit.
  if (result.code === 1 && !result.timedOut) throw new UsageError(`--base names no commit git can find: ${oneLine(base)}`);
  if (result.code !== 0) throw failed('git rev-parse --verify', result);
  return { git: runner(deps.io, root), read: exec(deps.io, root), oid: result.stdout.trim() };
}

// Each path oid changes, with its status letter. --no-renames makes a rename
// a D of the old path and an A of the new one; --root lists a root commit's
// paths too. With -z, the output alternates a status and a path.
async function changedPaths(git: Run, oid: string): Promise<{ status: string; path: string }[]> {
  const fields = (await git('git', ['diff-tree', '-r', '--root', '--no-commit-id', '--name-status', '--no-renames', '-z', oid])).split('\0');
  const paths: { status: string; path: string }[] = [];
  for (let i = 0; i + 1 < fields.length; i += 2) paths.push({ status: fields[i], path: fields[i + 1] });
  return paths;
}

const sorted = (paths: Iterable<string>) => [...new Set(paths)].sort();

// Whether ancestor is an ancestor of oid: merge-base exits 0 for yes, 1 for no.
async function isAncestor(read: Exec, ancestor: string, oid: string): Promise<boolean> {
  const result = await read('git', ['merge-base', '--is-ancestor', ancestor, oid]);
  if (result.code === 0) return true;
  if (result.code === 1 && !result.timedOut) return false;
  throw failed('git merge-base --is-ancestor', result);
}

// The paths of owned that commit changes, under any status, among those
// added or modified by a test commit that is its ancestor. A test commit on
// a side line the commit never saw does not count. The ancestry check runs
// only for a test commit whose paths the commit meets.
async function flaggedPaths(read: Exec, commit: string, changed: Set<string>, owned: Map<string, Set<string>>): Promise<string[]> {
  const found = new Set<string>();
  for (const [test, paths] of owned) {
    const shared = [...paths].filter((path) => changed.has(path) && !found.has(path));
    if (shared.length > 0 && await isAncestor(read, test, commit)) for (const path of shared) found.add(path);
  }
  return sorted(found);
}

// The exit code: 0 ok, 2 a missing or unknown base, 4 a failed git command.
export function run(base: string | undefined, deps: Pick<Deps, 'io' | 'cwd' | 'stdout' | 'stderr'>): Promise<number> {
  return guarded(deps, async () => {
    const { git, read, oid } = await resolveBase(deps, base);
    // Oldest first, and a parent always before its child, so a test commit
    // is always read before any commit it is an ancestor of.
    const commits = await commitTrailers(git, ['--no-merges', '--reverse', '--topo-order', `${oid}..HEAD`]);
    const isTest = (commit: CommitTrailers) => commit.steps.includes(TEST_TRAILER_VALUE);
    // The paths each test commit read so far added or modified, by its full hash.
    const owned = new Map<string, Set<string>>();
    const flagged: Flagged[] = [];
    for (const commit of commits) {
      if (!isTest(commit) && owned.size === 0) continue;
      const changed = await changedPaths(git, commit.oid);
      if (isTest(commit)) {
        owned.set(commit.oid, new Set(changed.filter(({ status }) => status === 'A' || status === 'M').map(({ path }) => path)));
        continue;
      }
      const files = await flaggedPaths(read, commit.oid, new Set(changed.map(({ path }) => path)), owned);
      if (files.length > 0) flagged.push({ commit: commit.commit, subject: commit.subject, files });
    }
    const line: Ownership = {
      'test-commits': commits.filter(isTest).map(({ commit, subject, coAuthors }) => ({ commit, subject, 'co-authored-by': coAuthors })),
      files: sorted([...owned.values()].flatMap((paths) => [...paths])),
      flagged,
    };
    deps.stdout(`${JSON.stringify(line)}\n`);
    return EXIT.ok;
  }, 'lets go: ');
}
