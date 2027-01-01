// Review plan's done answer. The rule is lets-review-plan's Check an earlier
// review, and the skill's text stays the rule (ADR-031): this applies it
// mechanically, and never judges whether a fix's diff makes the change.
// tests/contracts/review-plan-rule.test.ts fails when the skill's text
// drops a string this code depends on.
import { type Exec, failed, type Run } from './read.ts';

export type PlanReview = {
  // The Reviewed: value and the - **Verdict:** value, as written.
  sha: string;
  verdict: string;
  // How many items the **Required changes** list holds.
  required: number;
  // The hash each fix item of the **Rebuttals** list names, as written.
  fixes: string[];
};

// The form of a commit's hash in a section. A value of another form never
// reaches git, so HEAD or --all is not read as a revision or an option.
export const HASH = /^[0-9a-f]{4,40}$/;

const ITEM = /^\s*\d+\.\s/;
const FIX_ITEM = /^\s*\d+\.\s+Fixed in ([0-9a-f]{4,40}):/;
// Anchored after the item's number, so a REFUTED or OUT-OF-SCOPE item that
// quotes the form names no fix: a code review fix skips the path check.
const CODE_FIX_ITEM = /^\s*\d+\.\s+CONFIRMED\. Fixed in ([0-9a-f]{4,40}):/;

const CODE_REVIEWED = /^Reviewed: \S+ \S+?\.\.(\S+)\s*$/;

// The lines after the body's first line that is heading, up to the next ##
// line, or null when no line is heading.
export function section(body: string, heading: string): string[] | null {
  const lines = body.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trimEnd() === heading);
  if (start === -1) return null;
  const end = lines.findIndex((line, i) => i > start && line.startsWith('## '));
  return lines.slice(start + 1, end === -1 ? undefined : end);
}

// The body's ## Plan review section, up to the next ## line, or null when
// its Reviewed: or - **Verdict:** line is missing or empty. A Reviewed:
// line in any other section, such as Code review, is never read.
export function planReview(body: string): PlanReview | null {
  const lines = section(body, '## Plan review');
  if (lines === null) return null;
  const value = (prefix: string) => lines.find((line) => line.startsWith(prefix))?.slice(prefix.length).trim() || null;
  const sha = value('Reviewed: ');
  const verdict = value('- **Verdict:** ');
  if (sha === null || verdict === null) return null;
  const required = items(lines, '- **Required changes:**').length;
  const fixes = items(lines, '- **Rebuttals:**').flatMap((line) => FIX_ITEM.exec(line)?.[1] ?? []);
  return { sha, verdict, required, fixes };
}

// The hash each code review fix item of the body's ## Code review section
// names, as written: an item that starts CONFIRMED. Fixed in <commit>:,
// the form lets-review-build writes. No other form names a fix.
export function codeReviewFixes(body: string): string[] {
  return (section(body, '## Code review') ?? []).flatMap((line) => CODE_FIX_ITEM.exec(line)?.[1] ?? []);
}

// The <head-sha> of the first line of the body's ## Code review section in
// the form lets-review-build writes, Reviewed: <base> <base-sha>..<head-sha>,
// as written, or null when there is no such line. The caller checks that it
// is a hash and that git finds it.
export function codeReviewHead(body: string): string | null {
  for (const line of section(body, '## Code review') ?? []) {
    const head = CODE_REVIEWED.exec(line)?.[1];
    if (head !== undefined) return head;
  }
  return null;
}

// The items of the list that follows the line that starts heading, up to
// the next - ** line or the end of the section.
function items(lines: string[], heading: string): string[] {
  const start = lines.findIndex((line) => line.startsWith(heading));
  if (start === -1) return [];
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith('- **'));
  return rest.slice(0, end === -1 ? undefined : end).filter((line) => ITEM.test(line));
}

// The full hash of the commit rev names, or null when git finds none.
// --quiet makes a missing commit exit 1 with no output; a timeout or a
// signal also exits 1, and is a failed read, not a missing commit.
export async function resolveCommit(git: Exec, rev: string): Promise<string | null> {
  const found = await git('git', ['rev-parse', '--verify', '--quiet', '--end-of-options', `${rev}^{commit}`]);
  const missing = found.code === 1 && !found.timedOut && !found.signal && found.stdout.trim() === '' && found.stderr.trim() === '';
  if (missing) return null;
  if (found.code !== 0) throw failed('git rev-parse', found);
  return found.stdout.trim();
}

// Whether the commit oid is an ancestor of HEAD, or HEAD itself. Exit 1 is
// no, except after a timeout or a signal, which is a failed read.
export async function isAncestor(git: Exec, oid: string): Promise<boolean> {
  const result = await git('git', ['merge-base', '--is-ancestor', oid, 'HEAD']);
  if (result.code === 1 && !result.timedOut && !result.signal) return false;
  if (result.code !== 0) throw failed('git merge-base', result);
  return true;
}

export type ReviewPlanInput = {
  name: string;
  review: PlanReview | null;
  // The full hash of the reviewed commit, or null when the review-plan
  // record is null.
  oid: string | null;
  // HEAD's tree holds openspec/changes/<name>/tasks.md.
  tasksInHead: boolean;
  // The hash each code review fix item names, as written. Rule 4 counts
  // them whatever paths they change; rule 5 never does (ADR-038).
  codeFixes: string[];
};

// What the last plan review, the one the Plan review section records, says
// of the change. reviewPlanDone is true exactly when finished and ancestor
// are true and unnamed is empty.
export type PlanReviewState = {
  // Rules 2 and 5. false for a verdict that approves nothing, and for
  // APPROVE_WITH_CHANGES with fewer fix items than required changes, also
  // when git does not find the reviewed commit. The rest of rule 5, which
  // reads the fix commits, counts only when ancestor is true. While this is
  // false the review is open: no choice is due, and none can omit it.
  finished: boolean;
  // Rule 3: git finds the reviewed commit, and it is an ancestor of HEAD.
  ancestor: boolean;
  // Rule 4: the full hash of each commit after the review that changes the
  // plan and that no review names as a fix. [] when ancestor is false.
  unnamed: string[];
};

// The parts of reviewPlanDone's answer, or null when input.review is null,
// because then there is no last plan review.
export async function planReviewState(git: Exec, run: Run, input: ReviewPlanInput): Promise<PlanReviewState | null> {
  const { name, review, oid } = input;
  if (review === null) return null;
  // Rule 2, and the part of rule 5 that the section alone answers: each
  // required change has a fix item. Matched by count, not by number: the
  // skill numbers fix items by required change, but a section written before
  // it did may number rebuttals by finding.
  const approved = review.verdict === 'APPROVE';
  const counted = approved || (review.verdict === 'APPROVE_WITH_CHANGES' && review.fixes.length >= review.required);
  // Rule 3.
  if (oid === null || !await isAncestor(git, oid)) return { finished: counted, ancestor: false, unnamed: [] };
  // Rule 4.
  const ticked = await tasksTicked(run, name, input.tasksInHead);
  const changed = await planCommits(run, name, oid, ticked);
  const { planFixes, named } = await reviewFixes(git, run, input);
  const unnamed = changed.filter((commit) => !named.has(commit));
  if (approved || !counted) return { finished: counted, ancestor: true, unnamed };
  // The rest of rule 5: each fix commit holds up.
  const after = new Set(ticked ? await planCommits(run, name, oid, false) : changed);
  return { finished: planFixes.every((fix) => fix !== null && after.has(fix)), ancestor: true, unnamed };
}

// Whether review plan is done by the rules of Check an earlier review.
// Rule 1 is a review-plan record: with none, state is null or not ancestor.
export function reviewPlanDone(state: PlanReviewState | null): boolean {
  return state !== null && state.finished && state.ancestor && state.unnamed.length === 0;
}

// The commits that the two reviews name as fixes. planFixes: one for each fix
// item of the Rebuttals list, null when git finds no such commit or it changes
// a path outside the plan. named: the full hash of each fix of either review.
// lets-review-build limits a code review fix to what its finding names, which
// can be code and the plan in one commit, so it gets no path check.
export async function reviewFixes(git: Exec, run: Run, { name, review, codeFixes }: Pick<ReviewPlanInput, 'name' | 'review' | 'codeFixes'>): Promise<{ planFixes: (string | null)[]; named: Set<string> }> {
  const plan = planPaths(name);
  const planFixes = await Promise.all((review?.fixes ?? []).map(async (hex) => {
    const fix = await resolveCommit(git, hex);
    return fix !== null && await onlyPlan(git, run, fix, plan) ? fix : null;
  }));
  const code = await Promise.all(codeFixes.map((hex) => resolveCommit(git, hex)));
  return { planFixes, named: new Set([...planFixes, ...code].filter((fix) => fix !== null)) };
}

// The folders whose change is a change to the plan of change name.
export function planPaths(name: string): string[] {
  return [`openspec/changes/${name}/`, 'docs/decisions/'];
}

// Whether HEAD's openspec/changes/<name>/tasks.md holds a ticked task. Once
// one is ticked, each task's commit ticks tasks.md, and a tick does not
// change the plan. The build record is not the test: a planning commit
// that edits tasks.md sets it before any task is ticked.
export async function tasksTicked(run: Run, name: string, tasksInHead: boolean): Promise<boolean> {
  return tasksInHead && /^\s*- \[x\] /m.test(await run('git', ['cat-file', 'blob', `HEAD:openspec/changes/${name}/tasks.md`]));
}

// The full hash of each commit in from..HEAD that changes the plan of
// change name, newest first: a path under planPaths, leaving out tasks.md
// when ticked, and leaving out an archive commit and its exact revert, as
// archivePairs finds them. Fixes are not set aside here. Review plan's rule
// 4 and the build-contracts record both start from this list.
export async function planCommits(run: Run, name: string, from: string, ticked: boolean): Promise<string[]> {
  const exclude = ticked ? [`:(exclude)openspec/changes/${name}/tasks.md`] : [];
  const commits = (await run('git', ['log', '--format=%H', `${from}..HEAD`, '--', ...planPaths(name), ...exclude]))
    .split('\n').filter((line) => line !== '');
  if (commits.length === 0) return commits;
  const undone = new Set((await archivePairs(run, name, from, 'plan')).flatMap(({ archive, revert }) => [archive, revert]));
  return commits.filter((commit) => !undone.has(commit));
}

// An archive commit of a change and its exact revert, as full hashes.
export type ArchivePair = { archive: string; revert: string };

// Each pair whose revert is in from..HEAD, also when its archive commit is
// not. The archive commit deletes openspec/changes/<name>/tasks.md and adds
// tasks.md in openspec/changes/archive/<YYYY-MM-DD>-<name>/. Its exact revert
// is the first later commit that changes the same paths, each with its old
// and new content swapped. The message of a commit decides nothing. No revert
// is in two pairs.
//
// scope says which paths are compared: plan, those under planPaths; all,
// every path. A pair of scope plan is no change to the plan, so planCommits
// leaves both commits out for each of its callers. A pair of scope all is no
// change at all.
export async function archivePairs(run: Run, name: string, from: string, scope: 'plan' | 'all'): Promise<ArchivePair[]> {
  const tasks = `openspec/changes/${name}/tasks.md`;
  // The commits that add or delete tasks.md, newest first. A merge is in
  // neither list: git log shows no diff for it here.
  const touching = async (filter: 'A' | 'D', range: string[]) =>
    (await run('git', ['log', '--topo-order', '--full-history', '--no-renames', `--diff-filter=${filter}`, '--format=%H', ...range, '--', tasks]))
      .split('\n').filter((line) => line !== '');
  // Every revert adds tasks.md again, so most changes stop after this read.
  const inRange = new Set(await touching('A', [`${from}..HEAD`]));
  if (inRange.size === 0) return [];
  const paths = scope === 'plan' ? planPaths(name) : null;
  const pairs: ArchivePair[] = [];
  const taken = new Set<string>();
  // Newest archive first: when a change is reopened twice, one revert can
  // undo both archive commits, and it belongs to the nearest.
  for (const archive of await touching('D', ['HEAD'])) {
    const before = await contents(run, archive);
    if (![...before].some(([path, { change }]) => change === 'A' && isArchivedTasks(path, name))) continue;
    const later = (await touching('A', ['--ancestry-path', `${archive}..HEAD`])).reverse();
    for (const revert of later) {
      if (taken.has(revert) || !undoes(before, await contents(run, revert), paths)) continue;
      taken.add(revert);
      pairs.push({ archive, revert });
      break;
    }
  }
  return pairs.filter(({ revert }) => inRange.has(revert));
}

// Whether path is tasks.md in openspec/changes/archive/<YYYY-MM-DD>-<name>/.
function isArchivedTasks(path: string, name: string): boolean {
  const folder = /^openspec\/changes\/archive\/\d{4}-\d{2}-\d{2}-([^/]+)\/tasks\.md$/.exec(path);
  return folder !== null && folder[1] === name;
}

type Content = { before: string; after: string; change: string };

// What commit did to each path: its mode and blob before and after.
// --no-renames, so a move is a deletion and an addition, and -z, so git
// quotes no path.
async function contents(run: Run, commit: string): Promise<Map<string, Content>> {
  const fields = (await run('git', ['diff-tree', '-r', '-z', '--root', '--no-commit-id', '--no-renames', '--no-abbrev', commit])).split('\0');
  const found = new Map<string, Content>();
  for (let i = 0; i + 1 < fields.length; i += 2) {
    const [oldMode, mode, oldBlob, blob, change] = fields[i].slice(1).split(' ');
    found.set(fields[i + 1], { before: `${oldMode} ${oldBlob}`, after: `${mode} ${blob}`, change });
  }
  return found;
}

// Whether later changes the same paths as earlier, each with its content
// before and after swapped, among the paths under folders, or all paths.
function undoes(earlier: Map<string, Content>, later: Map<string, Content>, folders: string[] | null): boolean {
  const within = (all: Map<string, Content>) => [...all].filter(([path]) => folders === null || folders.some((folder) => path.startsWith(folder)));
  const changed = within(earlier);
  return changed.length === within(later).length
    && changed.every(([path, { before, after }]) => later.get(path)?.before === after && later.get(path)?.after === before);
}

// Whether commit changes only paths under plan. --no-renames, so a move out
// of the plan folders lists its old and its new path. A fix is never a root
// commit, so one with no parent is not a fix.
async function onlyPlan(git: Exec, run: Run, commit: string, plan: string[]): Promise<boolean> {
  const parent = await resolveCommit(git, `${commit}^`);
  if (parent === null) return false;
  const paths = (await run('git', ['diff', '--name-only', '--no-renames', '-z', parent, commit])).split('\0').filter((path) => path !== '');
  return paths.every((path) => plan.some((folder) => path.startsWith(folder)));
}
