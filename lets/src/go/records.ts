// lets go records <name>: print the record each step of a change left in
// Git and in the pull request, whether each step is done, and which records
// disagree, and each step's entry for lets-go's loop, from one read. Reads only. No
// process access here; everything comes through deps.
import { guarded } from '../delegate/guarded.ts';
import type { Deps, Io } from '../io.ts';
import { EXIT, SpawnError, UsageError } from '../resolvers/kit/errors.ts';
import { type Check, recordedChoice, reviewChecks } from './checks.ts';
import { codeReviewFixes, HASH, type PlanReview, planCommits, planPaths, planReview, planReviewState, resolveCommit, reviewFixes, reviewPlanDone, tasksTicked } from './plan-review.ts';
import { type Exec, exec, failed, oneLine, READ_TIMEOUT_MS, type Run, runner } from './read.ts';
import { type CommitRecord, disagreements, done, type Done, type Facts, type Records, sessionOf, type Step, STEPS, steps } from './walk.ts';
import { append, confirmation, fold, isoAt, openRecord } from '../delegate/assignment-record.ts';

const NO_PR = /no pull requests found/i;

// The trailers a step's commit carries: Lets-Step: build-contracts on the
// contracts round's commit (ADR-045), which lets-build writes, and
// Lets-Step: test on the test step's commit (ADR-046), which lets-test
// writes. The build-contracts and test records read them.
export const STEP_TRAILER_KEY = 'Lets-Step';
export const CONTRACTS_TRAILER_VALUE = 'build-contracts';
export const TEST_TRAILER_VALUE = 'test';

// The line of a change's .openspec.yaml that records its issue's Kind, which
// the plan step writes (ADR-048). Only BUG_KIND changes a rule: a change
// recorded as a bug needs a test step, whatever its delta specs hold.
export const ISSUE_KIND_KEY = 'issue_kind';
export const BUG_KIND = 'Bug';

export type PullRequest = { number: number; body: string; state: string; isDraft: boolean; baseRefName: string };

// The branch's pull request, or null when gh finds none.
export async function pullRequest(io: Pick<Io, 'execFile'>, cwd: string, name: string): Promise<PullRequest | null> {
  const result = await exec(io, cwd)('gh', ['pr', 'view', name, '--json', 'number,body,state,isDraft,baseRefName']);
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
  const { number, body, state, isDraft, baseRefName } = (value ?? {}) as Partial<PullRequest>;
  if (!Number.isInteger(number) || typeof body !== 'string' || typeof state !== 'string' || typeof isDraft !== 'boolean' || typeof baseRefName !== 'string') {
    throw new SpawnError(`gh pr view printed something other than JSON with a whole-number number, a string body, a string state, a boolean isDraft and a string baseRefName: ${oneLine(result.stdout).slice(0, 200)}`);
  }
  return { number: number as number, body, state, isDraft, baseRefName };
}

// The most recent commit, reachable from HEAD, that made a change of kind
// filter (A added, M modified) to path, or null when none did.
// --full-history, because after archive path is absent on both sides of a
// merge, and git's default simplification would follow only the first
// parent, losing a change that came in through the second.
async function lastCommit(git: Run, filter: 'A' | 'M', path: string): Promise<CommitRecord | null> {
  const out = await git('git', ['log', '-1', '--full-history', `--diff-filter=${filter}`, '--format=%h%x00%as', '--', path]);
  const line = out.trim();
  if (line === '') return null;
  const [commit, date] = line.split('\0');
  return { commit, date };
}

const ARCHIVE = 'openspec/changes/archive';
const DATED = /^\d{4}-\d{2}-\d{2}-/;

// The archive folders whose whole name is <YYYY-MM-DD>-<name>, by name.
function archiveFolders(io: Pick<Io, 'isDir' | 'listDirs'>, root: string, name: string): string[] {
  const dir = `${root}/${ARCHIVE}`;
  if (!io.isDir(dir)) return [];
  let folders: string[];
  try {
    folders = io.listDirs(dir);
  } catch (error) {
    throw new SpawnError(`could not read ${ARCHIVE}: ${(error as Error).message}`);
  }
  return folders.filter((folder) => DATED.test(folder) && folder.slice(11) === name).sort();
}

const STATES = new Set(['blocked', 'ready', 'all_done']);

// The change state that openspec instructions apply prints. A state the
// walk does not know fails, with the CLI's instruction, so lets-go can show it.
async function changeState(openspec: Run, name: string): Promise<string> {
  const command = 'openspec instructions apply';
  const out = await openspec('openspec', ['instructions', 'apply', '--change', name, '--json']);
  let value: unknown;
  try {
    value = JSON.parse(out);
  } catch {
    value = null;
  }
  const { state, instruction } = (value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {}) as { state?: unknown; instruction?: unknown };
  if (typeof state !== 'string') throw new SpawnError(`${command} printed something other than JSON with a string state: ${oneLine(out).slice(0, 200)}`);
  if (!STATES.has(state)) {
    const how = typeof instruction === 'string' && instruction.trim() !== '' ? `: ${oneLine(instruction)}` : '';
    throw new SpawnError(`${command}: the change state is ${oneLine(state)}${how}`);
  }
  return state;
}

// The value of the first schema: line of the file at path, or null when the
// file does not exist or has no such line. Read as lets-go reads it by hand,
// not as YAML, so a stray character elsewhere in the file fails nothing.
export function schemaLine(io: Pick<Io, 'exists' | 'readFile'>, root: string, path: string): string | null {
  const full = `${root}/${path}`;
  if (!io.exists(full)) return null;
  let text: string | null;
  try {
    text = io.readFile(full);
  } catch (error) {
    throw new SpawnError(`could not read ${path}: ${(error as Error).message}`);
  }
  if (text === null) throw new SpawnError(`could not read ${path}`);
  return schemaValue(text);
}

// The value of the first schema: line of a YAML text, without its quotes, or
// null when the line is missing or empty. The value never runs past the end
// of its line, so an empty schema: line never takes the next line's key.
export function schemaValue(text: string): string | null {
  const value = /^schema:[ \t]*([^\s#]\S*)/m.exec(text)?.[1]?.replace(/^(['"])(.*)\1$/, '$2');
  return value === undefined || value === '' ? null : value;
}

export const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

// The review plan record: the reviewed commit as written, its author date,
// the pull request and the verdict, with the commit's full hash, or null
// when the section names no commit git can find.
async function reviewPlanRecord(git: Run, read: Exec, pr: PullRequest | null, review: PlanReview | null) {
  if (pr === null || review === null || !HASH.test(review.sha)) return null;
  const oid = await resolveCommit(read, review.sha);
  if (oid === null) return null;
  const date = (await git('git', ['log', '-1', '--format=%as', oid])).trim();
  return { oid, record: { commit: review.sha, date, pr: pr.number, verdict: review.verdict } };
}

// The paths git status lists outside .workspace/. A rename or copy entry
// is followed by its old path. That path is named only for a rename into
// .workspace/: otherwise the new path already names the entry, and a copy
// leaves its old path as it was.
export async function dirtyPaths(git: Run): Promise<string[]> {
  const entries = (await git('git', ['status', '--porcelain=v1', '-z'])).split('\0');
  const outside = (path: string) => path !== '.workspace/' && !path.startsWith('.workspace/');
  const paths: string[] = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (entry === '') continue;
    const status = entry.slice(0, 2);
    const path = entry.slice(3);
    const old = /[RC]/.test(status) ? entries[++i] : undefined;
    if (outside(path)) paths.push(path);
    else if (old !== undefined && status.includes('R') && outside(old)) paths.push(old);
  }
  return paths;
}

// The body holds a ## Code review line.
function hasCodeReview(body: string): boolean {
  return body.split(/\r?\n/).some((line) => line.trimEnd() === '## Code review');
}

// The git log placeholder for the values of the trailer key: read only from
// the trailer block, with the key matched in any case as Git does. The unit
// separator splits two trailers of one commit; a value is never split on a
// comma.
const trailerFormat = (key: string) => `%(trailers:key=${key},valueonly,unfold,separator=%x1F)`;

// The trimmed values that trailerFormat printed, in the message's order.
const trailerList = (values = '') => values.split('\x1F').map((found) => found.trim()).filter((found) => found !== '');

// The commits in range, newest first, whose trailers hold Lets-Step: value,
// each as its full hash, short hash and author date. --grep only filters,
// keeping a body line too; %(trailers) decides.
async function trailerCommits(git: Run, value: string, range: string[]): Promise<[string, string, string][]> {
  const format = `%H%x00%h%x00%as%x00${trailerFormat(STEP_TRAILER_KEY)}`;
  const out = await git('git', ['log', '-i', `--grep=${STEP_TRAILER_KEY}:`, `--format=${format}`, ...range]);
  return out.split('\n').filter((line) => line !== '').map((line) => line.split('\0'))
    .filter(([, , , values]) => trailerList(values).includes(value))
    .map(([oid, commit, date]) => [oid, commit, date]);
}

export type CommitTrailers = {
  oid: string;
  commit: string;
  subject: string;
  /** The Lets-Step trailer values. */
  steps: string[];
  /** The Co-Authored-By trailer values, in the message's order. */
  coAuthors: string[];
};

// Every commit git log lists for args, in its order, with its full and
// short hash, its subject and the Lets-Step and Co-Authored-By trailer
// values. args holds the options and the range; the caller vouches that
// no revision in it starts with -. One line is one commit: %s and
// unfolded trailers hold no newline, and NUL never appears in a message.
export async function commitTrailers(git: Run, args: string[]): Promise<CommitTrailers[]> {
  const format = `%H%x00%h%x00%s%x00${trailerFormat(STEP_TRAILER_KEY)}%x00${trailerFormat('Co-Authored-By')}`;
  const out = await git('git', ['log', `--format=${format}`, ...args]);
  return out.split('\n').filter((line) => line !== '').map((line) => {
    const [oid, commit, subject, steps, coAuthors] = line.split('\0');
    return { oid, commit, subject, steps: trailerList(steps), coAuthors: trailerList(coAuthors) };
  });
}

// Whether commit itself changes the plan of change name, tasks.md included.
// --root, so a root commit lists its paths too.
async function changesPlan(git: Run, name: string, oid: string): Promise<boolean> {
  return await git('git', ['diff-tree', '-r', '--root', '--no-commit-id', '--name-only', '--no-renames', '-z', oid, '--', ...planPaths(name)]) !== '';
}

// The newest commit reachable from HEAD whose trailers hold
// Lets-Step: value and whose own tree holds the change's tasks.md, or null
// when there is none, when it changes the plan itself, tasks.md included, or
// when a later commit changes the plan. The tree ties the commit to this
// change, since the trailer names none. oid is the commit's full hash. The
// build-contracts record (ADR-045) comes from it, and so does the test record
// when there is no contracts commit (ADR-049).
async function sincePlanRecord(io: Pick<Io, 'execFile'>, root: string, git: Run, name: string, value: string, ticked: boolean): Promise<{ oid: string; record: CommitRecord } | null> {
  const kept = await trailerCommits(git, value, ['HEAD']);
  if (kept.length === 0) return null;
  const tasks = `openspec/changes/${name}/tasks.md`;
  const input = kept.map(([oid]) => `${oid}:${tasks}\n`).join('');
  const result = await io.execFile('git', ['cat-file', '--batch-check'], { cwd: root, timeoutMs: READ_TIMEOUT_MS, input });
  if (result.code !== 0) throw failed('git cat-file --batch-check', result);
  const lines = result.stdout.split('\n').filter((line) => line !== '');
  if (lines.length !== kept.length) {
    throw new SpawnError(`git cat-file --batch-check printed ${lines.length} lines for ${kept.length} commits`);
  }
  // Only a blob counts: a line <input> missing, or a tree at that path, does not.
  const index = lines.findIndex((line) => line.split(' ')[1] === 'blob');
  if (index === -1) return null;
  const [oid, commit, date] = kept[index];
  // Neither the contracts round nor the test step ticks a task, so the
  // tasks.md exception never applies to the step's own commit.
  if (await changesPlan(git, name, oid)) return null;
  if ((await planCommits(git, name, oid, ticked)).length > 0) return null;
  return { oid, record: { commit, date } };
}

// The test record. After a contracts commit: the newest commit with the
// trailer Lets-Step: test that has the contracts commit as an ancestor and is
// not it, or null when there is none or when it changes the plan itself,
// tasks.md included (ADR-046). --ancestry-path leaves out a test commit from
// before a newer contracts round, and one a merge brought in from another
// line of history. A later plan change already voids the build-contracts
// record, so it needs no check of its own here. With no contracts commit, as
// for a bug that needs no contracts round, the newest test commit since the
// plan last changed, as for the build-contracts record (ADR-049). oid is the
// commit's full hash.
async function testRecord(io: Pick<Io, 'execFile'>, root: string, git: Run, name: string, contracts: string | null, ticked: boolean): Promise<{ oid: string; record: CommitRecord } | null> {
  if (contracts === null) return sincePlanRecord(io, root, git, name, TEST_TRAILER_VALUE, ticked);
  const [newest] = await trailerCommits(git, TEST_TRAILER_VALUE, ['--ancestry-path', `${contracts}..HEAD`]);
  if (newest === undefined) return null;
  const [oid, commit, date] = newest;
  if (await changesPlan(git, name, oid)) return null;
  return { oid, record: { commit, date } };
}

// Whether the test record is current: its tests still match the plan that the
// code must follow. Only the done answer of test uses it; the record itself,
// and who may change its tests, do not depend on it (ADR-071).
//
// contracts and test are the full hashes of the two records, null for a null
// record. false with no test. With contracts: true when contracts is an
// ancestor of test and is not test. Without: true when no commit after test
// changes the plan, by the rule of the build-contracts record. ticked: HEAD's
// tasks.md holds a ticked task. Throws a SpawnError when a Git read fails.
export async function testIsCurrent(_git: Run, _name: string, _commits: StepCommits, _ticked: boolean): Promise<boolean> {
  throw new Error('not implemented');
}

export type StepCommits = { contracts: string | null; test: string | null };

/**
 * The full hashes of change name's contracts commit and test commit, read
 * from the Git repository at root, each null when its record in
 * `lets go records` is null. Same rules as those records, so the two never
 * disagree. name must already be lower-case kebab-case. Throws a SpawnError
 * when a Git read fails.
 */
export async function stepCommits(io: Pick<Io, 'execFile'>, root: string, name: string): Promise<StepCommits> {
  const git = runner(io, root);
  const tasks = `openspec/changes/${name}/tasks.md`;
  const ticked = await tasksTicked(git, name, (await inHead(git, [tasks])).has(tasks));
  const contracts = await sincePlanRecord(io, root, git, name, CONTRACTS_TRAILER_VALUE, ticked);
  const test = await testRecord(io, root, git, name, contracts?.oid ?? null, ticked);
  return { contracts: contracts?.oid ?? null, test: test?.oid ?? null };
}

const CHANGES = new Set(['## ADDED Requirements', '## MODIFIED Requirements', '## REMOVED Requirements']);

// Whether the change's delta specs add, change or remove a requirement: a
// spec.md at any depth under the change's specs/ in HEAD's tree has an ADDED,
// MODIFIED or REMOVED Requirements section that holds a ### Requirement: line
// before the next ## line. Such a change needs both a contracts round and a
// test step. Read from HEAD with git, not from the working tree or openspec,
// so the schema does not matter and lets-minimal works too.
async function changesRequirements(git: Run, name: string): Promise<boolean> {
  const listed = await git('git', ['ls-tree', '-r', '--name-only', '-z', 'HEAD', '--', `openspec/changes/${name}/specs/`]);
  const specs = listed.split('\0').filter((path) => path.endsWith('/spec.md'));
  for (const path of specs) {
    let inSection = false;
    for (const raw of (await git('git', ['cat-file', 'blob', `HEAD:${path}`])).split(/\r?\n/)) {
      const line = raw.trimEnd();
      if (line.startsWith('## ')) inSection = CHANGES.has(line);
      else if (inSection && line.startsWith('### Requirement:')) return true;
    }
  }
  return false;
}

// Whether HEAD's tree records the change as a bug: its .openspec.yaml holds
// the line issue_kind: Bug once trailing spaces and tabs are removed. Read
// from HEAD, line by line and not as YAML, as the delta specs are, so an
// uncommitted edit does not change a step's answer (ADR-048).
async function recordedBug(git: Run, name: string, own: boolean): Promise<boolean> {
  if (!own) return false;
  const line = `${ISSUE_KIND_KEY}: ${BUG_KIND}`;
  return (await git('git', ['cat-file', 'blob', `HEAD:openspec/changes/${name}/.openspec.yaml`]))
    .split(/\r?\n/).some((raw) => raw.replace(/[ \t]+$/, '') === line);
}

// The paths of HEAD's tree, among paths, that exist.
export async function inHead(git: Run, paths: string[]): Promise<Set<string>> {
  const out = await git('git', ['ls-tree', '--name-only', '-z', 'HEAD', '--', ...paths]);
  return new Set(out.split('\0').filter((path) => path !== ''));
}

// The steps that the open record of this checkout holds as settled: the
// last session of the step ended with a done report, and its end is
// confirmed as done. The first call after such an end confirms it, with
// the step's done from this call's own output; that call is lets-go's
// check of the report, so the confirmation follows its answer.
function settledSteps(io: Io, root: string, name: string, answers: Done): Set<Step> {
  const settled = new Set<Step>();
  const open = openRecord(root, io);
  if (open === null) return settled;
  // Only ended sessions count, so no process needs reading.
  const { assignments } = fold(open.lines, () => true);
  for (const step of STEPS) {
    const session = sessionOf(name, step);
    const last = assignments.filter((entry) => entry.session === session).at(-1);
    if (last === undefined || last.state !== 'ended' || last.outcome !== 'done') continue;
    const confirmed = confirmation(open.lines, session, last.pid);
    if (confirmed === null) append(open.record, { event: 'confirmed', at: isoAt(io.now()), session, pid: last.pid, done: answers[step] }, io);
    else if (confirmed) settled.add(step);
  }
  return settled;
}

// The exit code: 0 ok, 2 a bad name, 4 a failed read.
export function run(name: string, deps: Pick<Deps, 'io' | 'cwd' | 'stdout' | 'stderr'>): Promise<number> {
  return guarded(deps, async () => {
    // Before any read, so a name such as ../x or --all never reaches a path or gh.
    if (!KEBAB.test(name)) throw new UsageError(`the change's name must be lower-case kebab-case, such as lets-go-chore: ${oneLine(name)}`);
    const root = (await runner(deps.io, deps.cwd)('git', ['rev-parse', '--show-toplevel'])).trim();
    const git = runner(deps.io, root);
    const read = exec(deps.io, root);
    const change = `openspec/changes/${name}`;
    const dirty = await dirtyPaths(git);
    const pr = await pullRequest(deps.io, root, name);
    const archives = archiveFolders(deps.io, root, name);
    const changeFolder = deps.io.isDir(`${root}/${change}`);
    // The change's own file when it exists, so an archived change keeps the schema it was built with.
    const ownSchema = `${change}/.openspec.yaml`;
    const changeSchema = deps.io.exists(`${root}/${ownSchema}`) || archives.length === 0
      ? schemaLine(deps.io, root, ownSchema)
      : schemaLine(deps.io, root, `${ARCHIVE}/${archives[0]}/.openspec.yaml`);
    const flowSchema = schemaLine(deps.io, root, 'openspec/config.yaml');
    const state = changeFolder && archives.length === 0 ? await changeState(runner(deps.io, root), name) : null;
    // The record needs the one archive folder; two leave it null.
    const archived = archives.length === 1 ? await lastCommit(git, 'A', `${ARCHIVE}/${archives[0]}/tasks.md`) : null;
    const review = pr === null ? null : planReview(pr.body);
    const reviewed = await reviewPlanRecord(git, read, pr, review);
    const head = await inHead(git, [`${change}/tasks.md`, `${change}/brainstorm.md`, ownSchema]);
    const reviews = { name, review, oid: reviewed?.oid ?? null, tasksInHead: head.has(`${change}/tasks.md`), codeFixes: pr === null ? [] : codeReviewFixes(pr.body) };
    // Only a change folder with no archive folder needs the rules; the walk
    // decides every other case.
    const open = changeFolder && archives.length === 0;
    const reviewState = open ? await planReviewState(read, git, reviews) : null;
    const ticked = await tasksTicked(git, name, head.has(`${change}/tasks.md`));
    const checks = flowSchema === 'lets-standard' && pr?.state === 'OPEN' && open && state !== 'blocked'
      ? await reviewChecks(read, git, { name, body: pr.body, base: pr.baseRefName, ticked, planReviewed: reviews.oid, planReview: reviewState, fixes: (await reviewFixes(read, git, reviews)).named })
      : null;
    const contracts = await sincePlanRecord(deps.io, root, git, name, CONTRACTS_TRAILER_VALUE, ticked);
    const records: Records = {
      plan: await lastCommit(git, 'A', `${change}/tasks.md`),
      'review-plan': reviewed?.record ?? null,
      'build-contracts': contracts?.record ?? null,
      test: (await testRecord(deps.io, root, git, name, contracts?.oid ?? null, ticked))?.record ?? null,
      build: await lastCommit(git, 'M', `${change}/tasks.md`),
      'review-build': archived === null ? null : { ...archived, pr: pr?.number ?? null },
    };
    const changes = state === 'ready' ? await changesRequirements(git, name) : null;
    const bug = state === 'ready' && await recordedBug(git, name, head.has(ownSchema));
    const omittedAt = (body: string, check: Check) => {
      const choice = recordedChoice(body, check);
      return choice?.choice === 'omit' ? choice.commit : null;
    };
    const facts: Facts = {
      name, dirty, archives, changeFolder, state, changeSchema, flowSchema, reviewPlan: reviewPlanDone(reviewState), checks,
      pr: pr === null ? null : {
        number: pr.number, isDraft: pr.isDraft, codeReview: hasCodeReview(pr.body), planReview: review !== null,
        omitted: { 'plan-review': omittedAt(pr.body, 'plan-review'), 'code-review': omittedAt(pr.body, 'code-review') },
      },
      brainstorm: head.has(`${change}/brainstorm.md`),
      needsContracts: changes,
      needsTests: changes === null ? null : changes || bug,
      ticked,
      recorded: { plan: records.plan !== null, 'review-plan': records['review-plan'] !== null, 'build-contracts': records['build-contracts'] !== null, test: records.test !== null, build: records.build !== null, 'review-build': records['review-build'] !== null },
    };
    const answers = done(facts);
    const settled = settledSteps(deps.io, root, name, answers);
    const line = { ...records, done: answers, steps: steps(facts, answers, records, settled), checks, disagreements: disagreements(facts, answers), 'pull-request': pr?.state ?? null };
    deps.stdout(`${JSON.stringify(line)}\n`);
    return EXIT.ok;
  }, 'lets go: ');
}
