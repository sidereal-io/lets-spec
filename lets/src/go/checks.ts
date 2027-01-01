// The checks key of lets go records: what a change touched after each
// review, the recorded choice of each review while it stands, and whether a
// choice is due. Facts only: no check pattern and no verdict is here
// (ADR-066). This file also holds the one reader and the one writer of the
// pull request's ## Check choices section, so their form cannot drift apart
// (ADR-067).
import type { PlanReviewState } from './plan-review.ts';
import type { Exec, Run } from './read.ts';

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
export function recordedChoice(_body: string, _check: Check): Choice | null {
  throw new Error('not implemented');
}

// The recorded line without its Markdown, which is also what lets-go prints:
// <label>: <run or omitted>, chosen at <commit>. <reason>
export function choiceText(_check: Check, _choice: Choice): string {
  throw new Error('not implemented');
}

// body with choice as the one line for check in its ## Check choices section,
// the plan review's line first. The other review's line stays as it is, and so
// does every character outside the section, line ends included. A body with no
// section gets one at its end.
//
// Pre: choice.reason is one line, with no space around it, and is not empty.
// Post: recordedChoice(withChoice(body, check, choice), check) equals choice,
// and recordedChoice gives the same answer as before for the other review.
export function withChoice(_body: string, _check: Check, _choice: Choice): string {
  throw new Error('not implemented');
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
export async function reviewChecks(_git: Exec, _run: Run, _input: ReviewChecksInput): Promise<Checks> {
  throw new Error('not implemented');
}
