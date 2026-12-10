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

const ITEM = /^\s*\d+\.\s/;
const FIX_ITEM = /^\s*\d+\.\s+Fixed in ([0-9a-f]{4,40}):/;
// Anchored after the item's number, so a REFUTED or OUT-OF-SCOPE item that
// quotes the form names no fix: a code review fix skips the path check.
const CODE_FIX_ITEM = /^\s*\d+\.\s+CONFIRMED\. Fixed in ([0-9a-f]{4,40}):/;

// The lines after the body's first line that is heading, up to the next ##
// line, or null when no line is heading.
function section(body: string, heading: string): string[] | null {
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

// Whether review plan is done, for a change folder with no archive folder
// on a schema other than lets-minimal: false at the first rule that fails.
export async function reviewPlanDone(git: Exec, run: Run, input: ReviewPlanInput): Promise<boolean> {
  const { name, review, oid } = input;
  // Rule 1: a review-plan record.
  if (review === null || oid === null) return false;
  // Rule 2.
  if (review.verdict !== 'APPROVE' && review.verdict !== 'APPROVE_WITH_CHANGES') return false;
  // Rule 3: git merge-base --is-ancestor <sha> HEAD.
  const ancestor = await git('git', ['merge-base', '--is-ancestor', oid, 'HEAD']);
  if (ancestor.code === 1 && !ancestor.timedOut && !ancestor.signal) return false;
  if (ancestor.code !== 0) throw failed('git merge-base', ancestor);
  // Rule 4: each commit after the review that changes the plan is a fix.
  const plan = planPaths(name);
  const ticked = await tasksTicked(run, name, input.tasksInHead);
  const changed = await planCommits(run, name, oid, ticked);
  const fixes = await Promise.all(review.fixes.map(async (hex) => {
    const fix = await resolveCommit(git, hex);
    return fix !== null && await onlyPlan(git, run, fix, plan) ? fix : null;
  }));
  // lets-review-build limits a code review fix to what its finding names,
  // which can be code and the plan in one commit, so no path check.
  const codeFixes = await Promise.all(input.codeFixes.map((hex) => resolveCommit(git, hex)));
  const named = new Set([...fixes, ...codeFixes].filter((fix) => fix !== null));
  if (!changed.every((commit) => named.has(commit))) return false;
  if (review.verdict === 'APPROVE') return true;
  // Rule 5: each required change has a fix that holds up. Matched by count,
  // not by number: the skill numbers fix items by required change, but a
  // section written before it did may number rebuttals by finding.
  if (fixes.length < review.required) return false;
  const after = new Set(ticked ? await planCommits(run, name, oid, false) : changed);
  return fixes.every((fix) => fix !== null && after.has(fix));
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
// when ticked. Fixes are not set aside here. Review plan's rule 4 and the
// build-contracts record both start from this list.
export async function planCommits(run: Run, name: string, from: string, ticked: boolean): Promise<string[]> {
  const exclude = ticked ? [`:(exclude)openspec/changes/${name}/tasks.md`] : [];
  return (await run('git', ['log', '--format=%H', `${from}..HEAD`, '--', ...planPaths(name), ...exclude]))
    .split('\n').filter((line) => line !== '');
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
