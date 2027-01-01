// lets go enter: claim a lets-go run's issue and enter the change's branch,
// or an epic run story's worktree, in one call. It looks for the branch
// itself, claims the issue only when no branch exists, creates or enters the
// branch, brings it up to date with origin, prepares a worktree with
// lets sync, and reads the change's schema. A failure after a write undoes
// only what this call made, in reverse order (ADR-059). No process access
// here; everything comes through deps.
import { join } from 'node:path';
import type { Adapter } from '../backlog/adapter.ts';
import { BacklogError } from '../backlog/adapter.ts';
import { openBacklog } from '../backlog/commands.ts';
import { messageOf } from '../backlog/plugin.ts';
import type { KeyLabel } from '../backlog/policy.ts';
import { claim, release } from '../backlog/policy.ts';
import type { Providers } from '../backlog/providers.ts';
import { PROVIDERS } from '../backlog/providers.ts';
import { redact } from '../backlog/settings.ts';
import { guarded } from '../delegate/guarded.ts';
import type { Deps, ExecResult } from '../io.ts';
import { EXIT, SpawnError, UsageError } from '../resolvers/kit/errors.ts';
import { run as sync } from '../sync/main.ts';
import { exec, oneLine, runner, type Run } from './read.ts';
import { KEBAB } from './records.ts';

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
  return guarded(deps, async () => {
    const checkedOptions = checked(options);
    deps = withEnv(deps);
    const root = (await runner(deps.io, deps.cwd)('git', ['rev-parse', '--show-toplevel'])).trim();
    const outcome = await openBacklog(deps, async (backlog) => {
      const { name, provider } = backlog.selection;
      const issue = provider.parseKey(checkedOptions.key);
      if (issue === null) throw new BacklogError('not-found', `${checkedOptions.key} is not a key of the ${name} backlog provider, so it names no item.`);
      // A failed git or gh read must still exit 4, not print as a backlog
      // error, so it passes through openBacklog as a value.
      try {
        return { line: await enter({ ...checkedOptions, issue, root, deps, adapter: () => backlog.adapter() }) };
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
    const { line } = outcome.value;
    const shown = line.stop === null ? line : { ...line, stop: { ...line.stop, message: redact(line.stop.message, outcome.secrets) } };
    deps.stdout(`${JSON.stringify(shown)}\n`);
    return EXIT.ok;
  }, 'lets go: ');
}

// deps whose every child process, the backlog's and lets sync's included,
// runs with deps.env, the command's own environment, unless a call gives
// one of its own.
function withEnv(deps: Deps): Deps {
  const { io, env } = deps;
  return { ...deps, io: { ...io, execFile: (cmd, args, options = {}) => io.execFile(cmd, args, { ...options, env: options.env ?? env }) } };
}

type Checked = { key: string; name: string; schema: string; start?: string; base?: string; worktree: boolean };

// A full commit hash, as --start takes it.
const FULL_HASH = /^[0-9a-f]{40}$/i;

// The options, checked before any read, so a usage error writes nothing.
function checked({ keys, name, schema, start, base, worktree }: EnterOptions): Checked {
  if (keys.length === 0) throw new UsageError('give the issue\'s key, such as 149');
  if (keys.length > 1) throw new UsageError(`give one issue key, not ${keys.length}: ${oneLine(keys.join(' ')).slice(0, 200)}`);
  const key = keys[0].trim();
  if (key === '') throw new UsageError('give the issue\'s key, such as 149, not an empty argument');
  if (name === undefined) throw new UsageError('give the change\'s name with --name');
  if (!KEBAB.test(name)) throw new UsageError(`--name must be lower-case kebab-case, such as lets-go-chore: ${oneLine(name).slice(0, 200)}`);
  if (schema === undefined || schema.trim() === '') throw new UsageError('give the schema the run\'s route picked with --schema, such as lets-standard');
  if (start !== undefined && !FULL_HASH.test(start)) throw new UsageError(`--start must be a full commit hash of 40 hexadecimal digits, as lets go request printed it: ${oneLine(start).slice(0, 200)}`);
  if (base !== undefined && (base === '' || base.startsWith('-'))) throw new UsageError(`--base must name a ref, such as origin/epic-run-skeleton, not an empty value or an option: ${oneLine(base).slice(0, 200)}`);
  return { key, name, schema, start, base, worktree: worktree === true };
}

type Facts = Checked & {
  issue: KeyLabel;
  root: string;
  deps: Deps;
  adapter: () => Promise<Adapter>;
};

// One undo of a write this call made. run answers whether the thing is gone,
// and a note for the message, such as why a release did not happen.
type Undo = {
  thing: 'worktree' | 'branch' | 'claim';
  what: string;
  cleanup: string;
  run(): Promise<{ undone: boolean; note?: string }>;
};

// The steps in the order the spec gives: the lookup, the worktree check and
// every read before the claim, then the writes, each of which pushes its
// undo, then lets sync and the schema.
async function enter(facts: Facts): Promise<EnterLine> {
  const { name, root, deps, worktree, issue } = facts;
  const read = runner(deps.io, root);
  const git = (args: string[], cwd = root) => exec(deps.io, cwd)('git', args);
  const here = (await read('git', ['branch', '--list', name])).trim() !== '';
  const onOrigin = (await read('git', ['ls-remote', '--heads', 'origin', `refs/heads/${name}`])).trim() !== '';

  const state: Pick<EnterLine, 'created' | 'claim' | 'path'> = { created: null, claim: null, path: null };
  const undos: Undo[] = [];
  const line = (stop: Stop | null, extra: Partial<EnterLine> = {}): EnterLine =>
    ({ ...state, schema: null, assignees: null, remains: [], stop, ...extra });
  // A stop after a write: undo in reverse order, then say what remains.
  const halt = async (reason: StopReason, message: string): Promise<EnterLine> => {
    const remains: Remains[] = [];
    const notes: string[] = [];
    for (const undo of undos.reverse()) {
      const { undone, note } = await undo.run();
      if (note !== undefined) notes.push(note);
      if (!undone) {
        remains.push({ what: undo.what, cleanup: undo.cleanup });
        continue;
      }
      if (undo.thing === 'worktree') state.path = null;
      if (undo.thing === 'branch') state.created = null;
      if (undo.thing === 'claim') state.claim = null;
    }
    const sentences = [...notes, ...remains.map((r) => `Not undone: ${r.what}; to clean it up, run ${r.cleanup}.`)];
    const text = sentences.length === 0 ? message : `${/[.!?]$/.test(message) ? message : `${message}.`} ${sentences.join(' ')}`;
    return line({ reason, message: text }, { remains });
  };
  const path = join(root, '.workspace', 'lets-go', 'worktrees', name);

  try {
    let dir = root;
    if (here || onOrigin) {
      let reused: string | null = null;
      if (worktree) {
        reused = checkedOut(await read('git', ['worktree', 'list', '--porcelain']), name);
        if (reused !== null) {
          const changes = await read('git', ['-C', reused, 'status', '--porcelain', '--untracked-files=all', '--', '.', ':(exclude).workspace']);
          if (changes.trim() !== '') return line({ reason: 'worktree-changed', message: `its worktree at ${reused} has changes that are not committed` }, { path: reused });
        }
      }
      const current = worktree ? null : (await read('git', ['branch', '--show-current'])).trim();
      if (onOrigin && reused === null && current !== name) {
        const fetched = await git(['fetch', 'origin', name]);
        if (fetched.code !== 0) return halt('git-failed', gitError(fetched));
      }
      if (worktree && reused !== null) {
        state.path = dir = reused;
      } else if (worktree) {
        const added = await git(['worktree', 'add', path, name]);
        if (added.code !== 0) return halt('git-failed', gitError(added));
        undos.push(removeWorktree(git, path));
        state.path = dir = path;
      } else if (current !== name) {
        const switched = await git(['switch', name]);
        if (switched.code !== 0) return halt('git-failed', gitError(switched));
      }
      state.created = false;
      if (onOrigin) {
        // A reused worktree, or a checkout already on the branch, has not
        // fetched yet: the one fetch of the call happens here.
        if (reused !== null || current === name) {
          const fetched = await git(['fetch', 'origin', name]);
          if (fetched.code !== 0) return halt('git-failed', gitError(fetched));
        }
        const brought = await fastForward(git, dir, name);
        if (brought !== null) return halt(brought.reason, brought.message);
      }
    } else {
      const base = facts.base ?? facts.start ?? await defaultBranch(read);
      const start = worktree ? null : await startOf(read);
      const claimed = await claim(await facts.adapter(), issue.key);
      if (claimed.result === 'taken') {
        return line({ reason: 'taken', message: `${issue.label} is assigned to ${claimed.assignees.join(', ')}, so another session has it.` }, { assignees: claimed.assignees });
      }
      if (claimed.result === 'failed') {
        state.claim = claimed.claim ?? null;
        return line({ reason: 'claim-failed', message: claimFailed(issue, claimed.write, claimed.message, state.claim) });
      }
      state.claim = claimed.claim;
      undos.push(releaseClaim(facts, claimed.claim));
      const made = worktree
        ? await git(['worktree', 'add', '--no-track', '-b', name, path, base])
        : await git(['switch', '--no-track', '-c', name, base]);
      if (made.code !== 0) return halt('branch-failed', gitError(made));
      state.created = true;
      undos.push(deleteBranch(git, name, start));
      if (worktree) {
        undos.push(removeWorktree(git, path));
        state.path = dir = path;
      }
    }

    if (worktree) {
      const failure = await prepare(facts, dir);
      if (failure !== null) return halt('sync-failed', `lets sync failed in its worktree: ${failure}`);
    }
    const schema = schemaOf(deps, dir, name, facts.schema);
    if ('unreadable' in schema) return halt('schema-unreadable', schema.unreadable);
    return line(null, { schema: schema.value });
  } catch (error) {
    // An error no step expects still undoes what this call made.
    await halt('git-failed', messageOf(error));
    throw error;
  }
}

// The path of the worktree that has refs/heads/<name> checked out, from
// git worktree list --porcelain, or null.
function checkedOut(porcelain: string, name: string): string | null {
  for (const group of porcelain.split(/\n\s*\n/)) {
    const lines = group.split('\n');
    if (!lines.includes(`branch refs/heads/${name}`)) continue;
    const at = lines.find((l) => l.startsWith('worktree '));
    if (at !== undefined) return at.slice('worktree '.length);
  }
  return null;
}

async function defaultBranch(read: Run): Promise<string> {
  const name = (await read('gh', ['repo', 'view', '--json', 'defaultBranchRef', '--jq', '.defaultBranchRef.name'])).trim();
  if (name === '') throw new SpawnError('gh repo view printed no default branch');
  return name;
}

// Where the checkout starts: its branch, or the commit of a detached HEAD.
type Start = { branch: string } | { commit: string };

async function startOf(read: Run): Promise<Start> {
  const branch = (await read('git', ['branch', '--show-current'])).trim();
  if (branch !== '') return { branch };
  return { commit: (await read('git', ['rev-parse', '--verify', 'HEAD^{commit}'])).trim() };
}

type Git = (args: string[], cwd?: string) => Promise<ExecResult>;

// Git's error, on one line.
function gitError(result: ExecResult): string {
  if (result.timedOut) return 'git timed out';
  return oneLine(result.stderr) || (result.code === null ? 'git could not start' : `git exited ${result.code}`);
}

// Behind origin/<name>: fast-forward. Ahead or equal: keep. Diverged: stop.
// Ancestry decides, not Git's wording (design decision 7).
async function fastForward(git: Git, dir: string, name: string): Promise<Stop | null> {
  const remote = `origin/${name}`;
  const isAncestor = async (a: string, b: string): Promise<boolean | ExecResult> => {
    const result = await git(['merge-base', '--is-ancestor', a, b], dir);
    return result.code === 0 ? true : result.code === 1 ? false : result;
  };
  const behind = await isAncestor('HEAD', remote);
  if (typeof behind !== 'boolean') return { reason: 'git-failed', message: gitError(behind) };
  const ahead = await isAncestor(remote, 'HEAD');
  if (typeof ahead !== 'boolean') return { reason: 'git-failed', message: gitError(ahead) };
  if (!behind && !ahead) return { reason: 'diverged', message: `The branch ${name} and ${remote} have diverged.` };
  if (ahead) return null;
  const merged = await git(['merge', '--ff-only', remote], dir);
  return merged.code === 0 ? null : { reason: 'git-failed', message: gitError(merged) };
}

// What the issue may hold after a failed claim write, by its write field.
const CLAIM_LEFT: Record<string, string> = {
  assign: 'you as an assignee. No claim token exists.',
  claim: 'you as an assignee, and possibly a claim comment.',
  'delete-claim': 'claim comments, and you as an assignee. After a release, check that no claim comment remains and that the issue no longer lists you as an assignee.',
  unassign: 'you as an assignee, and possibly the In Progress Status. Fix both by hand.',
  status: 'the Status, and possibly you as an assignee and the claim comment. With no claim comment left, reset the Status by hand.',
};

function claimFailed(issue: KeyLabel, write: string, message: string, token: string | null): string {
  const release = token === null ? '' : ` To release the claim comment, run lets backlog release ${issue.key} --claim ${token}.`;
  return `The claim of ${issue.label} failed at its ${write} write: ${oneLine(message)}. The issue may now hold ${CLAIM_LEFT[write]} Before a retry, inspect ${issue.label}.${release}`;
}

function releaseClaim({ issue, adapter }: Facts, token: string): Undo {
  return {
    thing: 'claim',
    what: `the claim of ${issue.label}`,
    cleanup: `lets backlog release ${issue.key} --claim ${token}`,
    async run() {
      let released;
      try {
        released = await release(await adapter(), issue.key, token);
      } catch (error) {
        return { undone: false, note: `The release of the claim failed: ${oneLine(messageOf(error))}.` };
      }
      if (released.result === 'released') return { undone: true };
      if (released.result === 'not-found') return { undone: true, note: `The release found no claim comment of this session, so inspect ${issue.label} before a retry.` };
      return { undone: false, note: `The release of the claim failed at its ${released.write} write: ${oneLine(released.message)}. The issue may still list you as an assignee or hold its In Progress Status.` };
    },
  };
}

// A new branch: switch the checkout back where it started, when it is on
// the branch, then delete it.
function deleteBranch(git: Git, name: string, start: Start | null): Undo {
  return {
    thing: 'branch',
    what: `the branch ${name}`,
    cleanup: `git branch -D ${name}`,
    async run() {
      if (start !== null) {
        const back = 'branch' in start ? ['switch', start.branch] : ['switch', '--detach', start.commit];
        if ((await git(back)).code !== 0) return { undone: false };
      }
      return { undone: (await git(['branch', '-D', name])).code === 0 };
    },
  };
}

function removeWorktree(git: Git, path: string): Undo {
  return {
    thing: 'worktree',
    what: `the worktree at ${path}`,
    cleanup: `git worktree remove --force ${path}`,
    async run() {
      return { undone: (await git(['worktree', 'remove', '--force', path])).code === 0 };
    },
  };
}

// lets sync in the worktree when git ignores the lets-spec skills, with its
// output captured so stdout holds only the line. The error's first line when
// it fails, else null.
async function prepare({ root, deps }: Facts, dir: string): Promise<string | null> {
  const ignored = await exec(deps.io, root)('git', ['check-ignore', '-q', '.agents/skills/lets-go']);
  if (ignored.code !== 0) return null;
  let errors = '';
  let code: number;
  try {
    code = await sync({ check: false }, { ...deps, cwd: dir, stdout: () => {}, stderr: (text) => { errors += text; } });
  } catch (error) {
    return firstLine(messageOf(error)) || 'lets sync failed';
  }
  if (code === 0) return null;
  return firstLine(errors).replace(/^error: /, '') || `lets sync exited ${code}`;
}

function firstLine(text: string): string {
  return text.trim().split('\n')[0].trim();
}

const ARCHIVE = 'openspec/changes/archive';
const DATED = /^\d{4}-\d{2}-\d{2}-/;

// The change's schema, from the first .openspec.yaml that exists, else
// fallback.
function schemaOf({ io }: Deps, dir: string, name: string, fallback: string): { value: string } | { unreadable: string } {
  let file: string | null = `openspec/changes/${name}/.openspec.yaml`;
  if (!io.exists(join(dir, file))) {
    file = null;
    if (io.isDir(join(dir, ARCHIVE))) {
      let folders: string[];
      try {
        folders = io.listDirs(join(dir, ARCHIVE));
      } catch (error) {
        return { unreadable: `${ARCHIVE} cannot be read, so the change's schema is unknown: ${oneLine(messageOf(error))}` };
      }
      const archived = folders
        .filter((f) => DATED.test(f) && f.slice(11) === name && io.exists(join(dir, ARCHIVE, f, '.openspec.yaml')))
        .sort()[0];
      if (archived !== undefined) file = `${ARCHIVE}/${archived}/.openspec.yaml`;
    }
  }
  if (file === null) return { value: fallback };
  let text: string | null;
  try {
    text = io.readFile(join(dir, file));
  } catch (error) {
    return { unreadable: `${file} cannot be read, so the change's schema is unknown: ${oneLine(messageOf(error))}` };
  }
  if (text === null) return { unreadable: `${file} cannot be read, so the change's schema is unknown.` };
  const value = /^schema:[ \t]*([^\s#]\S*)/m.exec(text)?.[1]?.replace(/^(['"])(.*)\1$/, '$2');
  if (value === undefined || value === '') return { unreadable: `${file} has no schema: line, so the change's schema is unknown. Add one, such as schema: ${fallback}.` };
  return { value };
}
