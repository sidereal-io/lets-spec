// The tripwire after a read-only session: did it change anything outside
// .workspace/, where scratch files belong? Compare the tree before and
// after, so the user's own uncommitted work does not count.
import type { Io } from '../io.ts';
import { SpawnError, UsageError } from '../resolvers/kit/errors.ts';

// The root of the repo cwd is in.
export async function repoRoot(cwd: string, io: Io): Promise<string> {
  const { stdout, code } = await io.execFile('git', ['rev-parse', '--show-toplevel'], { cwd });
  if (code !== 0) throw new UsageError(`${cwd} is not inside a git repo. Run lets delegate from the repo root.`);
  return stdout.trim();
}

// How long lets waits for git to name the repository root.
const ROOT_TIMEOUT_MS = 10000;

// The root of the repo cwd is in, or null when git cannot say: cwd is not
// in a repo, or git exits non-zero, cannot start or times out.
export async function findRepoRoot(cwd: string, io: Io): Promise<string | null> {
  const { stdout, code, timedOut } = await io.execFile('git', ['rev-parse', '--show-toplevel'], { cwd, timeoutMs: ROOT_TIMEOUT_MS });
  const root = stdout.trim();
  return code === 0 && !timedOut && root !== '' ? root : null;
}

// The full hash at HEAD in checkout, or null when git cannot read it, such
// as a checkout that is gone.
export async function headCommit(checkout: string, io: Io): Promise<string | null> {
  const { stdout, code } = await io.execFile('git', ['rev-parse', 'HEAD'], { cwd: checkout });
  return code === 0 ? stdout.trim() : null;
}

// Each entry of `git status`: two status letters, a space, then the path.
// -z keeps a path with spaces whole; a rename adds its source as a second
// entry, which is skipped.
export async function treeStatus(cwd: string, io: Io): Promise<string[]> {
  const { stdout, stderr, code } = await io.execFile('git', ['status', '--porcelain', '-z', '--untracked-files=all'], { cwd });
  if (code !== 0) throw new SpawnError(`git status failed in ${cwd}: ${stderr.trim()}`);
  const tokens = stdout.split('\0').filter((token) => token !== '');
  const entries = [];
  for (let i = 0; i < tokens.length; i++) {
    entries.push(tokens[i]);
    if (tokens[i][0] === 'R' || tokens[i][0] === 'C') i++;
  }
  return entries;
}

// The path of each entry that was not there before and is not under
// .workspace/.
export async function changedPaths(cwd: string, io: Io, before: string[] = []): Promise<string[]> {
  const after = await treeStatus(cwd, io);
  return after.filter((entry) => !before.includes(entry) && !entry.slice(3).startsWith('.workspace/')).map((entry) => entry.slice(3));
}
