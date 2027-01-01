// The checks key of lets go records: what a change touched after each
// review, the recorded choice of each review while it stands, and whether a
// choice is due. Facts only: no check pattern and no verdict is here
// (ADR-066). This file also holds the one reader and the one writer of the
// pull request's ## Check choices section, so their form cannot drift apart
// (ADR-067).
import { SpawnError } from '../resolvers/kit/errors.ts';
import { archivePairs, codeReviewHead, HASH, isAncestor, type PlanReviewState, planPaths, resolveCommit, section } from './plan-review.ts';
import { type Exec, failed, type Run } from './read.ts';

// The reviews that lets-go can run or omit, in the order the checks key and
// the section hold them.
export const CHECKS = ['plan-review', 'code-review'] as const;
export type Check = typeof CHECKS[number];

export const CHOICES = ['run', 'omit'] as const;

// A recorded choice. commit and reason are as the section writes them.
export type Choice = { choice: typeof CHOICES[number]; commit: string; reason: string };

// One entry of the checks key, with its keys in this order.
export type CheckEntry = {
  // The short hash of the commit that the review last covered, or null when
  // there is none, or it is not an ancestor of HEAD.
  covered: string | null;
  // The short hash that planning and other count from: covered, or the merge
  // base of HEAD and the pull request's base branch.
  since: string;
  // The paths that a commit after since touched, each once, sorted and
  // relative to the repository root: those of the plan, then the rest. Once a
  // task is ticked, the change's tasks.md is in neither list.
  planning: string[];
  other: string[];
  // null when no choice is recorded, or the recorded one no longer stands.
  choice: Choice | null;
  due: boolean;
};

// The checks key, with its keys in the order of CHECKS.
export type Checks = Record<Check, CheckEntry>;

export const CHECK_CHOICES_HEADING = '## Check choices';

// The name of each review in its line of the section and in print.
export const CHECK_LABEL: Record<Check, string> = { 'plan-review': 'Plan review', 'code-review': 'Code review' };

// The recorded choice of check: the first line of body's ## Check choices
// section in the form
//   - **<label>:** <run or omitted>, chosen at <sha>. <reason>
// or null when no line has it. <sha> is 4 to 40 lowercase hexadecimal
// characters, and <reason> is not empty. Lines may end with a carriage
// return, which no value holds. It reads the text only, so it does not say
// whether the choice stands.
export function recordedChoice(body: string, check: Check): Choice | null {
  for (const line of section(body, CHECK_CHOICES_HEADING) ?? []) {
    const choice = lineChoice(line, check);
    if (choice !== null) return choice;
  }
  return null;
}

// Each choice's word in the line.
const WORD: Record<Choice['choice'], string> = { run: 'run', omit: 'omitted' };

const linePrefix = (check: Check) => `- **${CHECK_LABEL[check]}:** `;

// The choice of check that line records, or null when it has another form.
function lineChoice(line: string, check: Check): Choice | null {
  const prefix = linePrefix(check);
  if (!line.startsWith(prefix)) return null;
  const [, word, commit, reason] = /^(\w+), chosen at ([0-9a-f]{4,40})\. ([^\r\n]+)\r?$/.exec(line.slice(prefix.length)) ?? [];
  const choice = CHOICES.find((one) => WORD[one] === word);
  return choice === undefined || reason.trim() === '' ? null : { choice, commit, reason };
}

// The recorded line without its Markdown, which is also what lets-go prints:
// <label>: <run or omitted>, chosen at <commit>. <reason>
export function choiceText(check: Check, choice: Choice): string {
  return `${CHECK_LABEL[check]}: ${lineRest(choice)}`;
}

// The text of a line after the review's name.
const lineRest = ({ choice, commit, reason }: Choice) => `${WORD[choice]}, chosen at ${commit}. ${reason}`;

// body with choice as the one line for check in its ## Check choices section,
// the plan review's line first. The other review's line stays as it is, and so
// does every other line of the section, and every character outside it, line
// ends included. A body with no section gets one at its end.
//
// Pre: choice.reason is one line, with no space around it, and is not empty.
// Post: recordedChoice(withChoice(body, check, choice), check) equals choice,
// and recordedChoice gives the same answer as before for the other review.
export function withChoice(body: string, check: Check, choice: Choice): string {
  const end = body.includes('\r\n') ? '\r\n' : '\n';
  // Each line with its own end, so the other text stays as it is.
  const lines = body.split(/(?<=\n)/);
  const start = lines.findIndex((line) => line.trimEnd() === CHECK_CHOICES_HEADING);
  const next = lines.findIndex((line, i) => i > start && line.startsWith('## '));
  const own = start === -1 ? [] : lines.slice(start + 1, next === -1 ? undefined : next);
  const names = (line: string, one: Check) => line.startsWith(linePrefix(one).trimEnd());
  const written = CHECKS.flatMap((one) => {
    if (one === check) return linePrefix(one) + lineRest(choice);
    // A line that a person broke stays too, when no line has the form.
    const kept = own.find((line) => lineChoice(line.replace(/\r?\n$/, ''), one) !== null) ?? own.find((line) => names(line, one));
    return kept === undefined ? [] : kept.replace(/\r?\n$/, '');
  }).map((line) => line + end).join('');
  if (start === -1) {
    const gap = body === '' || body.endsWith(end + end) ? '' : body.endsWith('\n') ? end : end + end;
    return body + gap + CHECK_CHOICES_HEADING + end + end + written;
  }
  const heading = lines[start].endsWith('\n') ? lines[start] : lines[start] + end;
  const isChoice = (line: string) => CHECKS.some((one) => names(line, one));
  const first = own.findIndex(isChoice);
  // With no line to replace, the new one goes before the text of the section.
  const text = own.findIndex((line) => line.trim() !== '');
  const content = first === -1
    ? [end, written, ...(text === -1 ? [] : [end, ...own.slice(text)])]
    : [...own.slice(0, first), written, ...own.slice(first).filter((line) => !isChoice(line))];
  const after = next === -1 ? [] : [...(content.at(-1)?.trim() === '' ? [] : [end]), ...lines.slice(next)];
  return [...lines.slice(0, start), heading, ...content, ...after].join('');
}

export type ReviewChecksInput = {
  name: string;
  // The body of the pull request, and the name of its base branch.
  body: string;
  base: string;
  // HEAD's tasks.md holds a ticked task.
  ticked: boolean;
  // The full hash of the commit that the review-plan record names, or null
  // when that record is null.
  planReviewed: string | null;
  // What planReviewState says of the same body, or null when the body records
  // no plan review.
  planReview: PlanReviewState | null;
  // The full hash of each fix that the plan review or the code review names,
  // by the rules of reviewPlanDone. Their paths are in neither list, and
  // they end no choice.
  fixes: ReadonlySet<string>;
};

// The checks key of a change on the standard flow.
//
// Pre: the flow's schema is lets-standard, the pull request is OPEN, the
// change folder exists with no archive folder, and the change state is ready
// or all_done. In any other case the key is null, and the caller does not
// call this.
//
// It finds the base branch as origin/<base>, then as <base>, and only when a
// review has no covered commit. It fetches nothing. Throws a SpawnError that
// names base and the cause when it needs the branch and finds neither or no
// merge base, and one that names the command when a Git read fails.
export async function reviewChecks(git: Exec, run: Run, input: ReviewChecksInput): Promise<Checks> {
  const planCovered = input.planReview?.ancestor ? input.planReviewed : null;
  const codeCovered = await standing(git, codeReviewHead(input.body));
  const start = planCovered === null || codeCovered === null ? await branchStart(git, input.base) : null;

  // While the last plan review is not finished, there is nothing to choose,
  // and none can omit it.
  const open = (check: Check) => check === 'plan-review' && input.planReview?.finished === false;
  // The recorded choice while it stands.
  const standingChoice = async (check: Check): Promise<Choice | null> => {
    const choice = recordedChoice(input.body, check);
    if (choice === null || (choice.choice === 'omit' && open(check))) return null;
    const oid = await standing(git, choice.commit);
    return oid !== null && (await touched(run, input, oid)).reviewed[check].length === 0 ? choice : null;
  };
  const entry = async (check: Check, covered: string | null): Promise<CheckEntry> => {
    const since = (covered ?? start) as string;
    const { planning, other, reviewed } = await touched(run, input, since);
    const hash = (await run('git', ['log', '-1', '--format=%h', since])).trim();
    const choice = await standingChoice(check);
    const covers = covered !== null && reviewed[check].length === 0;
    return { covered: covered === null ? null : hash, since: hash, planning, other, choice, due: choice === null && !covers && !open(check) };
  };
  return { 'plan-review': await entry('plan-review', planCovered), 'code-review': await entry('code-review', codeCovered) };
}

// The full hash of the commit that sha names, or null when sha is no hash,
// git finds no such commit, or it is not an ancestor of HEAD.
async function standing(git: Exec, sha: string | null): Promise<string | null> {
  if (sha === null || !HASH.test(sha)) return null;
  const oid = await resolveCommit(git, sha);
  return oid !== null && await isAncestor(git, oid) ? oid : null;
}

// The commit where the branch started: the merge base of HEAD and base.
async function branchStart(git: Exec, base: string): Promise<string> {
  const branch = await resolveCommit(git, `refs/remotes/origin/${base}`) ?? await resolveCommit(git, `refs/heads/${base}`);
  if (branch === null) throw new SpawnError(`the base branch of the pull request, ${base}, is neither origin/${base} nor a local branch. Fetch it, then run the command again.`);
  const found = await git('git', ['merge-base', branch, 'HEAD']);
  if (found.code === 1 && !found.timedOut && !found.signal && found.stderr.trim() === '') {
    throw new SpawnError(`there is no merge base of HEAD and ${base}, the base branch of the pull request. A shallow clone needs more of the history.`);
  }
  if (found.code !== 0) throw failed('git merge-base', found);
  return found.stdout.trim();
}

type Touched = {
  planning: string[];
  other: string[];
  // Of those paths, the ones that each review covers.
  reviewed: Record<Check, string[]>;
};

// The paths that the commits after from touched, each once and sorted.
async function touched(run: Run, { name, ticked, fixes }: ReviewChecksInput, from: string): Promise<Touched> {
  const commits = (await commitPaths(run, from)).filter(({ oid }) => !fixes.has(oid));
  // Without the archive commits and their exact reverts. A revert can be exact
  // for the plan and also change code, so scope says what it must undo.
  const counted = async (scope: 'plan' | 'all') => {
    if (commits.length === 0) return [];
    const undone = new Set((await archivePairs(run, name, from, scope)).flatMap(({ archive, revert }) => [archive, revert]));
    return [...new Set(commits.filter(({ oid }) => !undone.has(oid)).flatMap(({ paths }) => paths))].sort();
  };
  const folders = planPaths(name);
  const inPlan = (path: string) => folders.some((folder) => path.startsWith(folder));
  const planning = (await counted('plan')).filter((path) => inPlan(path) && !(ticked && path === `openspec/changes/${name}/tasks.md`));
  const rest = await counted('all');
  return {
    planning,
    other: rest.filter((path) => !inPlan(path)),
    reviewed: { 'plan-review': planning, 'code-review': rest.filter((path) => !path.startsWith('openspec/changes/')) },
  };
}

// Each commit in from..HEAD with the paths it touches. --no-renames, so a move
// gives its old and its new path; -z, so git quotes no path; and -c, so a
// merge gives the paths that differ from all its parents. A path never starts
// with /, so that marks the line of a commit.
async function commitPaths(run: Run, from: string): Promise<{ oid: string; paths: string[] }[]> {
  const out = await run('git', ['log', '-z', '-c', '--name-only', '--no-renames', '--format=/%H', `${from}..HEAD`]);
  const commits: { oid: string; paths: string[] }[] = [];
  let first = false;
  for (const field of out.split('\0')) {
    if (field.startsWith('/')) {
      commits.push({ oid: field.slice(1), paths: [] });
      first = true;
      continue;
    }
    // git puts one line feed between the line of a commit and its first path.
    const path = first ? field.replace(/^\n/, '') : field;
    first = false;
    if (path !== '') commits.at(-1)?.paths.push(path);
  }
  return commits;
}
