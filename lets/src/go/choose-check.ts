// lets go choose-check: record in the pull request whether a review of a
// change runs or is omitted, with the commit and the reason, so that the
// user sees each choice before the merge and lets go records can read it in
// a later run (ADR-067). No process access here; everything comes through
// deps.
import { guarded } from '../delegate/guarded.ts';
import type { Deps } from '../io.ts';
import { EXIT, UsageError } from '../resolvers/kit/errors.ts';
import { type Check, type Choice, CHECKS, CHOICES, choiceText, withChoice } from './checks.ts';
import { HASH, planReview, planReviewState, resolveCommit } from './plan-review.ts';
import { exec, failed, oneLine, READ_TIMEOUT_MS, runner } from './read.ts';
import { inHead, KEBAB, pullRequest, schemaLine } from './records.ts';

const FLOW_CONFIG = 'openspec/config.yaml';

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
export function run(name: string, options: ChooseCheckOptions, deps: Pick<Deps, 'io' | 'cwd' | 'stdout' | 'stderr'>): Promise<number> {
  return guarded(deps, async () => {
    if (!KEBAB.test(name)) throw new UsageError(`the change's name must be lower-case kebab-case, such as lets-go-chore: ${oneLine(name)}`);
    const check = oneOf(CHECKS, '--check', options.check);
    const choice = oneOf(CHOICES, '--choice', options.choice);
    if (/[\r\n]/.test(options.reason)) throw new UsageError('--reason holds a line break: give it on one line.');
    const reason = options.reason.trim();
    if (reason === '') throw new UsageError('--reason is blank: say why the review runs or is omitted.');

    const root = (await runner(deps.io, deps.cwd)('git', ['rev-parse', '--show-toplevel'])).trim();
    const git = runner(deps.io, root);
    const flow = schemaLine(deps.io, root, FLOW_CONFIG);
    if (flow !== 'lets-standard') throw new UsageError(`the flow has no review to choose: ${FLOW_CONFIG} says ${flow === null ? 'no schema' : `schema: ${flow}`}, not schema: lets-standard.`);
    const commit = (await git('git', ['log', '-1', '--format=%h'])).trim();

    const pr = await pullRequest(deps.io, root, name);
    if (pr?.state !== 'OPEN') throw new UsageError(`${name} has no open pull request${pr === null ? '' : `: #${pr.number} is ${oneLine(pr.state)}`}.`);
    if (check === 'plan-review' && choice === 'omit') {
      const verdict = await openVerdict(deps, root, name, pr.body);
      if (verdict !== null) throw new UsageError(`the plan review cannot be omitted: the last one, with the verdict ${oneLine(verdict)}, is not finished. Finish that review first.`);
    }
    const input = withChoice(pr.body, check, { choice, commit, reason });
    const edit = await deps.io.execFile('gh', ['pr', 'edit', String(pr.number), '--body-file', '-'], { cwd: root, timeoutMs: READ_TIMEOUT_MS, input });
    if (edit.code !== 0) throw failed('gh pr edit', edit);

    const line: ChooseCheckLine = { check, choice, commit, reason, print: choiceText(check, { choice, commit, reason }) };
    deps.stdout(`${JSON.stringify(line)}\n`);
    return EXIT.ok;
  }, 'lets go: ');
}

function oneOf<T extends string>(values: readonly T[], flag: string, value: string): T {
  const found = values.find((one) => one === value);
  if (found === undefined) throw new UsageError(`${flag} ${oneLine(value)} is not ${values.join(' or ')}.`);
  return found;
}

// The verdict of the last plan review when that review is not finished, as
// the checks key defines it, or null when it is finished or there is none.
async function openVerdict(deps: Pick<Deps, 'io'>, root: string, name: string, body: string): Promise<string | null> {
  const review = planReview(body);
  if (review === null) return null;
  const read = exec(deps.io, root);
  const git = runner(deps.io, root);
  const tasks = `openspec/changes/${name}/tasks.md`;
  const state = await planReviewState(read, git, {
    name,
    review,
    oid: HASH.test(review.sha) ? await resolveCommit(read, review.sha) : null,
    tasksInHead: (await inHead(git, [tasks])).has(tasks),
    codeFixes: [],
  });
  return state?.finished === false ? review.verdict : null;
}
