// The answers of a stand-in gh that keeps one pull request, for the tests of
// lets go choose-check: `pr view` reads it, and `pr edit` replaces its body.
// Not named *.test.ts, so node --test does not run it.
import { fileURLToPath } from 'node:url';
import type { StandInAnswer } from '../support/lets.ts';

/** The path of this module, for a stand-in row's `answer`. */
export const PULL_REQUEST_GH = fileURLToPath(import.meta.url);

/** The pull request of `branch`, by the names of gh's JSON fields. */
export interface PullRequestState {
  branch: string;
  number: number;
  body: string;
  state: string;
  isDraft: boolean;
  baseRefName: string;
}

/** Answers `pr view <branch> --json <fields>` and `pr edit <number or branch> --body-file -`. Any other call fails. */
export const answer: StandInAnswer = ({ args, state, stdin }) => {
  const pr = state.pr as PullRequestState | null;
  const [, verb, which, flag, value, ...rest] = args;
  if (pr === null || (which !== pr.branch && which !== String(pr.number))) return { stderr: `no pull requests found for branch "${which}"\n`, code: 1 };
  if (verb === 'view' && flag === '--json' && rest.length === 0) {
    const fields = value.split(',').map((field) => [field, pr[field as keyof PullRequestState]]);
    return { stdout: `${JSON.stringify(Object.fromEntries(fields))}\n` };
  }
  if (verb === 'edit' && flag === '--body-file' && value === '-' && rest.length === 0) {
    pr.body = stdin;
    return { stdout: `https://github.com/o/r/pull/${pr.number}\n` };
  }
  return { stderr: `this stand-in has no answer for gh ${args.join(' ')}\n`, code: 1 };
};
