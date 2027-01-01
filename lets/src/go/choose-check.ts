// lets go choose-check: record in the pull request whether a review of a
// change runs or is omitted, with the commit and the reason, so that the
// user sees each choice before the merge and lets go records can read it in
// a later run (ADR-067). No process access here; everything comes through
// deps.
import type { Deps } from '../io.ts';
import type { Check, Choice } from './checks.ts';

// The option values as typed. Commander checks only that each is there; run
// checks the values, so that each error starts lets go:.
export type ChooseCheckOptions = { check: string; choice: string; reason: string };

// The line on stdout, with its keys in this order. commit is the short hash
// of HEAD, reason is --reason without the spaces around it, and print is the
// line for the user.
export type ChooseCheckLine = { check: Check } & Choice & { print: string };

// Writes the choice as one line of the ## Check choices section of the pull
// request of branch name, and prints a ChooseCheckLine.
//
// It reads the pull request with gh pr view <name>, just before it writes
// the whole body with gh pr edit <number> --body-file -, the body on stdin.
// It changes no file, commit, label or other field.
//
// The exit code: 0 recorded; 2 a choice that cannot hold: a bad name or
// value, a reason that is blank or not one line, a flow that is not
// lets-standard, no open pull request, or omit for a plan review that is not
// finished, as PlanReviewState says; 4 a failed read or write. At 2 and 4,
// stdout is empty and stderr is one line. At 2, gh pr edit did not run.
export async function run(_name: string, _options: ChooseCheckOptions, _deps: Pick<Deps, 'io' | 'cwd' | 'stdout' | 'stderr'>): Promise<number> {
  throw new Error('not implemented');
}
