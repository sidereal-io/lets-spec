// lets go step-prompt: print the prompt for one step of a lets-go run, or
// for an epic run's story run, from the values lets-go passes as flags. The
// text is the frame the lets-go skill used to copy by hand, so a slip in a
// copy can no longer change what a step does. It only prints: it runs no
// command but git rev-parse, and reads only openspec/config.yaml, for the
// flow's schema, whether the writing reference exists, and the file
// --dispute-file names. No process access here; everything comes through deps.
import { join, resolve } from 'node:path';
import { findRepoRoot } from '../delegate/git.ts';
import { guarded } from '../delegate/guarded.ts';
import { INTENTS, type Intent } from '../delegate/intents.ts';
import type { Deps } from '../io.ts';
import { EXIT, UsageError } from '../resolvers/kit/errors.ts';
import { schemaOf } from '../sync/config.ts';
import { SKILLS_DST } from '../sync/release.ts';
import { STEP_SKILL, type Step } from './walk.ts';

export const WRITING_STANDARD = join(SKILLS_DST, 'lets-shape', 'references', 'writing-standard.md');

// The flow's schema is on the first schema: line of this file, under the repository root.
export const FLOW_CONFIG = join('openspec', 'config.yaml');

// Every flag but --for, in the order help and errors list them.
export const STEP_PROMPT_FLAGS = [
  'name', 'issue', 'issue-url', 'branch', 'idea', 'searched', 'parent', 'checkout',
  'schema', 'route', 'questions', 'blocker', 'blocker-branch', 'blocker-pr', 'dispute-file',
  'missed-by', 'missed-work', 'missed-evidence', 'omit-code-review',
] as const;
export type StepPromptFlag = (typeof STEP_PROMPT_FLAGS)[number];
export type StepPromptOptions = { for?: string } & Partial<Record<StepPromptFlag, string | boolean>>;

// The values of --for, in the order help and errors list them: the lets
// delegate intents, with build-contracts after review-plan. build-contracts
// is the build step's contracts round. It is no intent: lets-go starts its
// session with --for build.
export const STEP_PROMPT_FOR = [...INTENTS.slice(0, INTENTS.indexOf('build')), 'build-contracts', ...INTENTS.slice(INTENTS.indexOf('build'))] as const;
export type StepPromptFor = Intent | 'build-contracts';

const STACK: StepPromptFlag[] = ['blocker', 'blocker-branch', 'blocker-pr'];
// The three facts about the work an earlier build missed: all or none.
const MISSED: StepPromptFlag[] = ['missed-by', 'missed-work', 'missed-evidence'];
const WALK: StepPromptFlag[] = ['name', 'issue', 'issue-url', 'schema', 'route', 'questions'];

// For each step, the flags it must have and the flags it may have. Shape's
// issue or idea is checked on its own, since it needs exactly one of them.
export const STEP_FLAGS: Record<StepPromptFor, { required: StepPromptFlag[]; allowed: StepPromptFlag[] }> = {
  shape: { required: ['branch', 'questions'], allowed: ['branch', 'questions', 'issue', 'issue-url', 'idea', 'searched'] },
  plan: { required: WALK, allowed: [...WALK, ...STACK] },
  'review-plan': { required: WALK, allowed: [...WALK, ...STACK] },
  'build-contracts': { required: WALK, allowed: [...WALK, ...STACK] },
  // A repeated build also gets the facts about the missed work.
  build: { required: WALK, allowed: [...WALK, ...STACK, ...MISSED] },
  // A dispute round reruns the test step, with the build agent's question.
  test: { required: WALK, allowed: [...WALK, ...STACK, 'dispute-file'] },
  'review-build': { required: WALK, allowed: [...WALK, ...STACK, 'omit-code-review'] },
  story: { required: [...WALK, 'parent', 'checkout'], allowed: [...WALK, 'parent', 'checkout', ...STACK] },
};

const MODES = ['ask', 'auto'];

// The exit code: 0 the prompt is on stdout, 2 a usage error.
export function run(options: StepPromptOptions, deps: Pick<Deps, 'io' | 'cwd' | 'stdout' | 'stderr'>): Promise<number> {
  return guarded(deps, async () => {
    const step = checkedStep(options);
    const value = (flag: StepPromptFlag) => options[flag] as string;
    const stack = STACK.every((flag) => options[flag] !== undefined)
      ? stackSection(value('name'), value('blocker'), value('blocker-branch'), value('blocker-pr'))
      : null;
    const dispute = options['dispute-file'] === undefined ? null : disputeSection(value('dispute-file'), deps);
    const missed = MISSED.some((flag) => options[flag] !== undefined)
      ? missedSection(value('missed-by'), value('missed-work'), value('missed-evidence'))
      : null;
    const omitted = options['omit-code-review'] === undefined ? null : omittedSection();
    const root = await repoRoot(deps);
    let prompt: string;
    if (step === 'story') {
      // The child writes each step's prompt itself, so it needs no writing reference here.
      prompt = storyPrompt(value, stack, flowSchema(root, deps));
    } else {
      // Shape has no change yet, so it names no schema and reads no config.
      const head = step === 'shape' ? shapeHead(value) : walkHead(step, value, flowSchema(root, deps));
      // Shape runs before the change has a branch, so it has no records to leave in agreement.
      const change = step === 'shape' ? null : value('name');
      prompt = stepPrompt(head, [stack, dispute, missed, omitted], writingStandardPath(root, deps), value('questions'), change);
    }
    deps.stdout(`${prompt}\n`);
    return EXIT.ok;
  }, 'lets go: ');
}

// The step, once the flags fit it. Throws a UsageError that names the flag.
function checkedStep(options: StepPromptOptions): StepPromptFor {
  const steps = `give one of ${list(STEP_PROMPT_FOR, 'or')}`;
  if (options.for === undefined) throw new UsageError(`--for is missing: ${steps}.`);
  const step = STEP_PROMPT_FOR.find((name) => name === options.for);
  if (step === undefined) throw new UsageError(`--for ${options.for} is not a step or story: ${steps}.`);
  const given = STEP_PROMPT_FLAGS.filter((flag) => options[flag] !== undefined);
  const { required, allowed } = STEP_FLAGS[step];
  const extra = given.filter((flag) => !allowed.includes(flag));
  if (extra.length > 0) throw new UsageError(`--for ${step} does not take ${flags(extra, 'or')}.`);
  if (step === 'shape') {
    const issue = options.issue !== undefined;
    const idea = options.idea !== undefined;
    if (issue === idea) throw new UsageError(`--for shape takes exactly one of --issue and --idea, and got ${issue ? 'both' : 'neither'}.`);
    if (issue && options['issue-url'] === undefined) throw new UsageError('--issue needs --issue-url.');
    if (!issue && options['issue-url'] !== undefined) throw new UsageError('--issue-url needs --issue.');
    if (options.searched !== undefined && !idea) throw new UsageError('--searched needs --idea: only an idea is searched for.');
  }
  const missing = required.filter((flag) => options[flag] === undefined);
  if (missing.length > 0) throw new UsageError(`--for ${step} needs ${flags(missing, 'and')}.`);
  const mode = options.questions;
  if (!MODES.includes(mode as string)) throw new UsageError(`--questions ${mode} is not ask or auto.`);
  for (const flag of given) {
    const text = options[flag];
    if (flag !== 'idea' && typeof text === 'string' && /[\r\n]/.test(text)) {
      throw new UsageError(`--${flag} holds a line break: give it on one line.`);
    }
  }
  allOrNone(options, STACK, 'stack');
  allOrNone(options, MISSED, '--missed-');
  const blank = MISSED.find((flag) => (options[flag] as string | undefined)?.trim() === '');
  if (blank !== undefined) throw new UsageError(`--${blank} is blank: give the fact on one line.`);
  return step;
}

// Refuses one or two of three flags that only make sense together.
function allOrNone(options: StepPromptOptions, three: StepPromptFlag[], kind: string): void {
  const given = three.filter((flag) => options[flag] !== undefined);
  if (given.length === 0 || given.length === three.length) return;
  const absent = three.filter((flag) => options[flag] === undefined);
  throw new UsageError(`${flags(given, 'and')} also ${given.length === 1 ? 'needs' : 'need'} ${flags(absent, 'and')}: give all three ${kind} flags, or none.`);
}

async function repoRoot(deps: Pick<Deps, 'io' | 'cwd'>): Promise<string> {
  const root = await findRepoRoot(deps.cwd, deps.io);
  if (root === null) throw new UsageError(`${deps.cwd} is not in a git repository. Run lets go step-prompt from the repository.`);
  return root;
}

// The flow's schema: the value of the first schema: line of openspec/config.yaml.
// Read line by line, as lets sync reads it, so an empty schema: line never
// takes the next line's text as the schema.
function flowSchema(root: string, deps: Pick<Deps, 'io'>): string {
  const path = join(root, FLOW_CONFIG);
  if (!deps.io.exists(path)) throw new UsageError(`${path} is missing, so the flow's schema is unknown. Run lets go step-prompt in a repository that uses OpenSpec.`);
  let text: string | null;
  try {
    text = deps.io.readFile(path);
  } catch (error) {
    throw new UsageError(`could not read ${path}, so the flow's schema is unknown: ${(error as Error).message}`);
  }
  if (text === null) throw new UsageError(`could not read ${path}, so the flow's schema is unknown.`);
  const schema = schemaOf(text);
  if (schema === null) throw new UsageError(`${path} holds no schema: line with a value, so the flow's schema is unknown. Add one, such as schema: lets-standard.`);
  return schema;
}

// The absolute path of the installed writing reference.
function writingStandardPath(root: string, deps: Pick<Deps, 'io'>): string {
  const path = join(root, WRITING_STANDARD);
  if (!deps.io.exists(path)) throw new UsageError(`${path} is missing. Run lets sync to install the skills.`);
  return path;
}

// extra: the sections between ## What to run and ## Writing, in order, null
// for one the step does not have.
function stepPrompt(head: string[], extra: (string | null)[], writingStandard: string, mode: string, change: string | null): string {
  const parts = [...head, ...extra.filter((section) => section !== null)];
  parts.push(writing(writingStandard), questions(mode, change), REPORT);
  return parts.join('\n\n');
}

// The header lines and ## What to run of a walk step. Only the contracts
// round's sentence names the round: lets-build reads it to pick the round.
function walkHead(step: Step, value: (flag: StepPromptFlag) => string, flow: string): string[] {
  const name = value('name');
  const issue = value('issue');
  return [
    // The key alone, with no #, so the step can run lets backlog with it.
    `You run one step of a lets-go run: ${step}, for the change ${name}.\n${changeLine(value, flow)}\nKey: ${codeSpan(issue)}`,
    `## What to run\n\nInvoke the \`${STEP_SKILL[step]}\` skill for the change \`${name}\`, for issue #${issue}, ${step === 'build-contracts' ? 'in its contracts round, ' : ''}and stop where it stops.`,
  ];
}

// A Markdown code span that holds text whole, as in CommonMark. A key is
// opaque and may hold backticks, so the fence is one backtick longer than
// the longest run in it. A space pads a key that starts or ends with a
// backtick; CommonMark strips that one space from each side.
function codeSpan(text: string): string {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(longest + 1);
  const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : '';
  return `${fence}${pad}${text}${pad}${fence}`;
}

// The second line of a walk step's prompt and of the story prompt. It names
// both schemas under their own labels, since review build's code review
// follows the flow's schema and never the change's.
function changeLine(value: (flag: StepPromptFlag) => string, flow: string): string {
  return `Issue: #${value('issue')}, ${value('issue-url')}. Branch: ${value('name')}. ` +
    `Change schema: ${value('schema')}. Flow schema: ${flow}. ${value('route')}`;
}

// The header lines and ## What to run of the shape step, for an issue or an
// idea. There is no change yet and Route has not run: no schema, no route.
function shapeHead(value: (flag: StepPromptFlag) => string): string[] {
  const branch = value('branch');
  const issue = value('issue');
  if (issue !== undefined) {
    return [
      `You run one step of a lets-go run: shape, for issue #${issue}.\nIssue: #${issue}, ${value('issue-url')}. Branch: ${branch}.`,
      `## What to run\n\nInvoke the \`lets-shape\` skill for issue #${issue}, and stop where it stops.`,
    ];
  }
  // A searched idea tells lets-shape to run no search of its own.
  const searched = (value('searched') as unknown) === true ? ' Open issues were searched, and none is the same work.' : '';
  return [
    `You run one step of a lets-go run: shape, for an idea.\nIssue: none yet. The idea is: ${value('idea')}. Branch: ${branch}.${searched}`,
    '## What to run\n\nInvoke the `lets-shape` skill for the idea above, and stop where it stops.',
  ];
}

function storyPrompt(value: (flag: StepPromptFlag) => string, stack: string | null, flow: string): string {
  const name = value('name');
  const issue = value('issue');
  const path = value('checkout');
  const parts = [
    `You run a story run of a lets-go epic run: #${issue}, for the change ${name}, under #${value('parent')}.\n${changeLine(value, flow)}`,
    `## What to run

Invoke the \`lets-go\` skill for this story run, and stop where it
stops. The epic run has already claimed #${issue}, routed it and checked
the branch \`${name}\` out in the worktree \`${path}\`, which is your
checkout and repository root. Claim nothing, route nothing, stay on
\`${name}\`, and work only in \`${path}\`. The skill gives out the work
that is due: each step that is not done.`,
  ];
  if (stack !== null) parts.push(stack);
  parts.push(`## Questions

The question mode is ${value('questions')}. The epic run applies it, so answer no
step's question yourself, at either mode. Pass each question up in
your report, with the step's recommendation. Never ask the user in
this session: nobody here can answer.`, STORY_REPORT);
  return parts.join('\n\n');
}

// The one copy of ## Stack, for every step of a stacked story and its
// story prompt, so a step resumed after needs-input still sees it. It names
// no work item reference: the backlog provider writes that line, and this
// command reads no backlog.
function stackSection(name: string, blocker: string, branch: string, pr: string): string {
  return `## Stack

This change is stacked on #${blocker}: its branch starts from
\`${branch}\`, the branch of pull request #${pr}. Open the
draft pull request with \`--base ${branch}\`, and put the line
\`Stacked on #${pr}; merge that first.\` on its own line after
the work item reference in its description. If the pull request exists with
another base, fix it with \`gh pr edit ${name} --base ${branch}\`.`;
}

// ## Dispute: the build agent's question about a test it disputes, read
// from path, a relative path being taken from the working directory as
// lets delegate step run takes --answers-file. The question quotes code, so
// its fence is longer than any run of backticks in it.
function disputeSection(path: string, { cwd, io }: Pick<Deps, 'cwd' | 'io'>): string {
  let text: string | null;
  try {
    text = io.readFile(resolve(cwd, path));
  } catch (error) {
    throw new UsageError(`cannot read --dispute-file ${path}: ${(error as Error).message}`);
  }
  if (text === null) throw new UsageError(`cannot read --dispute-file ${path}.`);
  if (text.trim() === '') throw new UsageError(`--dispute-file ${path} holds only white space: give the build agent's question.`);
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(Math.max(3, longest + 1));
  const body = text.endsWith('\n') ? text : `${text}\n`;
  return `## Dispute

The build step disputes one of the test step's tests, and this session
is the dispute round for that test. The build agent's question follows.

${fence}
${body}${fence}`;
}

// ## Missed work, for a repeated build: an earlier build finished the
// change, work was then found missing, and the unticked tasks of tasks.md
// are the work to do. Then one line for each fact, its value unchanged:
// - **Found by:** <by>, - **Missing:** <work> and - **Evidence:** <evidence>.
// Pre: checkedStep has refused one or two of the three, and a blank one,
// with a UsageError that names the flag.
function missedSection(by: string, work: string, evidence: string): string {
  return `## Missed work

An earlier build finished this change. Work was then found missing. The
unticked tasks of the change's tasks.md are the work to do. These facts
say why they are open:

- **Found by:** ${by}
- **Missing:** ${work}
- **Evidence:** ${evidence}`;
}

// ## Omitted review, for review build: the coordinator omitted the code
// review, the Check choices section of the pull request holds the reason, and
// the step runs no code review and finishes the change.
function omittedSection(): string {
  return `## Omitted review

The coordinator, the lets-go session, omitted the code review of this
change. The Check choices section of the pull request holds the reason.
Run no code review, and finish the change.`;
}

function writing(writingStandard: string): string {
  return `## Writing

Writing standard: ${writingStandard}.
Write for the people and agents who need this result. Give them enough
context to find the relevant information, understand it and take the
next action. Preserve exact report keys, markers and allowed values.
Make evidence, reasons and questions clear without changing permissions.`;
}

// change: the change's name for a walk step, null for shape. A walk step
// gets the rule for what it leaves before needs-input (ADR-056), because
// lets-go checks that report against lets go records and fails a round
// that left a dirty tree or a finished step.
function questions(mode: string, change: string | null): string {
  const text = `## Questions

The question mode is ${mode}. At auto, the lets-go session answers each
question that has a recommendation, tells the user what it chose, and
asks the user the rest. At ask, it puts every question to the user, with
your recommendation as the suggested answer. Your rules are the same in
both modes. Never decide a question yourself. Never ask the user in this
session: nobody here can answer.

When you need a decision, stop. End with a needs-input report that lists
every open question, in the order you would ask them. Give a
recommendation where you have one. Give none for a question that asks
the user to confirm something, such as a brainstorm ledger, an issue
packet or a discovery phase. Give none either for a question that the
story's packet leaves to the user.

A resumed step ends with an \`## Answers\` section. Each answer settles its
question, so never ask it again. An answer that ends with "(lets-go
accepted the step's recommendation; the user did not decide)" is not the
user's: record it as Assumption in a brainstorm ledger. Record any other
answer as User. An answer of yes to the confirmation question confirms
the ledger: the brainstorm may set \`Confirmed by user: yes\`.`;
  return change === null ? text : `${text}\n\n${leaveRule(change)}`;
}

function leaveRule(change: string): string {
  return `Before you write a needs-input report, leave the records in
agreement and this step not done, so that lets-go can give the answers
to this step when it runs it again:

- Discard, and do not commit, work that would make this step done:
  \`tasks.md\` for plan, and for build contracts and test, the edits of
  the one commit that carries the step's \`Lets-Step\` trailer. The
  next round writes them again.
- Commit each other file that you wrote outside \`.workspace/\`, or
  discard an edit that your skill says to discard before you ask. Then
  \`git status\` lists no path outside \`.workspace/\`.
- When you commit \`brainstorm.md\`, commit it on its own as \`docs:\`,
  with the \`issue_kind\` line in the change's \`.openspec.yaml\`, as the
  brainstorm instruction says. When the branch then has no pull
  request, push the branch and open the draft pull request, as the
  brainstorm instruction says, and as the Stack section says when this
  prompt has one. When the branch has a pull request, open no second
  one.
- Then run \`lets go records ${change}\`. Check that \`disagreements\` is
  empty, and that this step's key under \`done\` is \`false\`.`;
}

const REPORT = `## The report

End your final message with a step report: a fenced block tagged
step-report, holding one YAML mapping. Use one of these three:

\`\`\`step-report
outcome: done
evidence:
  - "commit 3f2a1c0: feat: add the thing"
  - "pull request #12"
\`\`\`

\`\`\`step-report
outcome: needs-input
questions:
  - question: Which schema should the change use?
    recommendation: lets-minimal
  - question: Do you confirm the ledger?
\`\`\`

\`\`\`step-report
outcome: failed
reason: The tests fail on main before any change.
\`\`\`

A done report's evidence lists the commits you made, and the pull request
when you opened or changed it. For shape, its first line is the issue,
as \`issue #<i>: <title>\`, or the parent, as \`epic #<parent>: <title>\`,
with a \`story #<story>: <title>\` line for each story, in the order
discovery created them. When the parent became the one story, use the \`issue\`
form. For review plan,
its first line is the verdict and the commit reviewed, as
\`Plan review: <verdict> for <sha>\`. Write the report last. Quote a line that
holds \`#\` or \`: \`. Put no other step-report block in the message.`;

const STORY_REPORT = `## The report

End your final message with one step report: a fenced block tagged
step-report, holding one YAML mapping, as lets-go says for a story
run's child. Its outcome is done, with the pull request as its first
evidence line; needs-input, with the step's questions; or failed,
with the reason.`;

function flags(names: readonly string[], conjunction: string): string {
  return list(names.map((name) => `--${name}`), conjunction);
}

function list(items: readonly string[], conjunction: string): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${conjunction} ${items.at(-1)}`;
}
