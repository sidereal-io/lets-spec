// The real entry: the commander program. Builds deps from the real world for
// a command, and exits with its code. Exits 2 on a usage error, such as an
// unknown flag or command.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Command, CommanderError, InvalidArgumentError, Option } from 'commander';
import { BACKLOG_HELP, run as backlog } from './backlog/commands.ts';
import { run as instructions } from './delegate/instructions.ts';
import { EFFORTS, FAMILIES, parseModel } from './resolvers/kit/families.ts';
import { start as stepStart, wait as stepWait } from './delegate/background.ts';
import type { StartOptions } from './delegate/background.ts';
import { read as stepRead } from './delegate/read.ts';
import type { ReadOptions } from './delegate/read.ts';
import { run as savePrompt } from './delegate/save-prompt.ts';
import type { SavePromptOptions } from './delegate/save-prompt.ts';
import { REVIEW_TIMEOUT_MINUTES, run as step, STEP_TIMEOUT_MINUTES, STORY_TIMEOUT_MINUTES } from './delegate/step.ts';
import type { StepOptions } from './delegate/step.ts';
import { run as epic } from './go/epic.ts';
import type { EpicOptions } from './go/epic.ts';
import { run as enter } from './go/enter.ts';
import type { EnterOptions } from './go/enter.ts';
import { run as assignments } from './go/assignments.ts';
import { run as chooseCheck } from './go/choose-check.ts';
import type { ChooseCheckOptions } from './go/choose-check.ts';
import { run as changeName } from './go/change-name.ts';
import type { ChangeNameOptions } from './go/change-name.ts';
import type { AssignmentsOptions } from './go/assignments.ts';
import { settle as messageSettle, write as messageWrite } from './go/message.ts';
import type { SettleOptions, WriteOptions } from './go/message.ts';
import { run as questions } from './go/questions.ts';
import { run as records } from './go/records.ts';
import { run as request } from './go/request.ts';
import { run as shapeName } from './go/shape-name.ts';
import { run as team } from './go/team.ts';
import { run as testOwnership } from './go/test-ownership.ts';
import type { ShapeNameOptions } from './go/shape-name.ts';
import { run as stepPrompt, STEP_PROMPT_FLAGS, WRITING_STANDARD } from './go/step-prompt.ts';
import type { StepPromptOptions } from './go/step-prompt.ts';
import { INTENTS } from './delegate/intents.ts';
import type { Intent } from './delegate/intents.ts';
import { realIo } from './io.ts';
import type { Deps } from './io.ts';
import { createAdapter as cli } from './resolvers/cli/cli.ts';
import { realIo as realResolverIo } from './resolvers/kit/io.ts';
import { createAdapter as subagent } from './resolvers/subagent/subagent.ts';
import { createAdapter as t3 } from './resolvers/t3/t3.ts';
import { run as sync } from './sync/main.ts';

// The folder above the one that holds this file: lets/ in the repo, and the
// release folder once bundled into bin/lets.
const packageRoot = fileURLToPath(new URL('..', import.meta.url));

const SYNC_HELP = `
Keeps the lets-spec rules in a marked block of AGENTS.md: creates
AGENTS.md with only the block when it is missing, appends the block when
AGENTS.md lacks it, and rewrites the block when it is out of date. The
project owns the rest of the file, and commits the block with it.

Creates each other file the project owns when it is missing:
openspec/config.yaml from the release's template, and the CLAUDE.md and
.claude/skills links. It never edits one that exists, and names each file
it creates or changes.

Copies each skill into .agents/skills, and each schema into openspec/schemas.
With LETS_SPEC_SKILLS=committed, the default, the project commits them.
With LETS_SPEC_SKILLS=ignored, lets sync keeps a block in .gitignore that
ignores them.

Then it warns if:
- the rules block in AGENTS.md has a marker without its pair
- openspec/config.yaml is invalid, or names a schema other than the release's
  default
- CLAUDE.md is not a link to AGENTS.md, or .claude/skills is not a link to
  ../.agents/skills

It prints nothing when all is well, and exits 0 even when it warns, so a
problem never stops the shell from starting.

With --check, it changes nothing, and exits 1 if the rules block in
AGENTS.md is missing or out of date. With LETS_SPEC_SKILLS=committed, it
also exits 1 if a copied skill differs from the release, or .gitignore
still has the skills block. With LETS_SPEC_SKILLS=ignored, it exits 1 if
.gitignore lacks a current skills block. Run it in CI.

WORKFLOW_RELEASE names the release folder. Without it, LETS_SPEC_FLOW
(default standard) picks one of the releases that ship with lets.
The Nix wrapper sets WORKFLOW_RELEASE.`;

const DELEGATE_HELP = `
Every session starts with lets delegate step. Its --for value, the intent,
says what the session is for: one of the six steps, or story for a story
run. The intent alone decides how the session runs. --for review-plan and
--for review-build start a reviewer: a read-only session that reviews a
plan or a branch's code, whose final message lets returns whole as its
findings. Every other intent starts a session that may write files, and
lets reads the step report its final message ends with. instructions says
what can run and gives the selection of the role, and run runs the session.

A resolver turns each request into a real session. Three are built into
lets: t3 starts sessions in T3 Code, cli runs a family's CLI headless, and
subagent, the default, starts none. lets asks each resolver your config
lists under delegate.resolvers, in order, and stops at the first that does
not decline. Nothing is run from PATH.

The config is two files, which take the same keys. The user's lets config
is $XDG_CONFIG_HOME/lets/config.yaml, or ~/.config/lets/config.yaml when
XDG_CONFIG_HOME is unset or empty. The repository's lets config is
.lets/config.yaml at the repository root. The repository's value wins, leaf
by leaf: mappings merge, and any other value, such as the delegate.resolvers
list, replaces the user's whole. A null or absent key keeps the user's
value. You write both by hand:

  version: 5
  delegate:
    resolvers:
      - t3
      - subagent
  team:
    default:
      selection: Never use gemini.
      instructions: Write in Simplified Technical English.
    roles:
      build:
        selection: Prefer claude/claude-opus-5-5. Never use gemini.
        instructions: Keep each function short.

Each entry under delegate.resolvers is t3, cli or subagent. With no
config, or no delegate.resolvers, only subagent is asked. It starts no
session: a reviewer exits 3, and any other session saves the prompt and
exits 3, for a subagent to run it.

The team section guides the sessions by role, and a role is an intent.
Each text is optional prose. The skill that starts a session reads
selection to rank the models, and lets adds instructions to the session's
prompt. A text of team.roles.<role> replaces the same text of team.default
for that role. team.roles.review-plan guides the plan reviewer, while the
review plan step's own session takes team.roles.plan;
team.roles.review-build and team.roles.build pair the same way. See "Set up
delegation" in the lets-spec README for every key. lets go team prints the
texts that apply to each role.

Run lets delegate from the repo root.`;

const STEP_GROUP_HELP = `
The intents are the six steps: shape, plan, review-plan, build, test and
review-build. review-plan and review-build start a reviewer: a read-only
session that reviews a plan or a branch's code. The intent story runs a
story run, not a step: a child lets-go session that walks one story's
steps and ends with a step report.`;

const STEP_HELP = `
For every intent but review-plan and review-build, the session may write
files, and ends its final message with a step report: a fenced block
tagged step-report, holding YAML. outcome is done, with evidence, a list of
lines; needs-input, with questions, messages, or both; or failed, with
reason. Each of the questions has question, an optional recommendation, and
an optional ask: true, which marks a question to put to the user whatever
the question mode. lets keeps "ask":true on the question it prints, and
drops ask: false.

A done report can hold messages too. Each message is for the delegate that
made the work it is about, and has:
  to        the role that it is for: plan, review-plan, build, test or
            review-build
  text      what is wrong, or a reply
  evidence  where the proof is
  answers   in a reply, the id of the message that it replies to
In a lets-go run, lets records each message, and prints it with its id
first. lets drops the messages of a failed report.

stdout: the report as one JSON line, outcome first. lets adds date to a
done report. A final message with no valid report is a failed report whose
reason says what is wrong, and whose message holds the final message.
stderr: one JSON line with for, resolver, family, model, handle and
durationSeconds. With --message, continued follows handle: true when the
earlier session went on, and false when a new one got the message. handle
is null when the session failed before it gave a final message. lets does
not check the tree after a step: a step may change files.

review-plan and review-build start a reviewer: a read-only session, which
needs --source-family, the family that wrote the work, except with
--message, and takes no --answers-file. lets checks the tree after it. A
reviewer's done report holds findings: its final message, unchanged, and
date. A reviewer that fails, gives an empty final message, or changes
files outside .workspace/ is a failed report whose reason says so, and its
session is kept.
stderr: one JSON line with for, resolver, family, model, independent,
handle, checkout, commit, gitClean and durationSeconds. independent is true
when the family that answered is not the source family, and null with no
--source-family. With --message, continued follows handle. checkout is the
checkout the session ran in, and commit the full hash at its HEAD after
the session; each is null when lets cannot tell.

For every intent, lets adds the instructions that apply to the role, from
team.roles.<role>.instructions or team.default.instructions in the lets
config, to the prompt, in a section named Operator instructions.

A step has ${STEP_TIMEOUT_MINUTES} minutes, a story ${STORY_TIMEOUT_MINUTES}, and a reviewer ${REVIEW_TIMEOUT_MINUTES.medium}, or ${REVIEW_TIMEOUT_MINUTES.high} at effort high,
unless --timeout-minutes says otherwise.

--answers-file resumes a step that reported needs-input: a YAML list of
question and answer pairs, which lets appends to the prompt. Give the same
--prompt-file as before.

--message gives the session an open message of the assignment record, by its
id, as lets go assignments prints it. Repeat it for more messages; a
reviewer takes one. --name and --for name the session that gets them, and
--reason says why they go to it. lets continues the last session of that
name and role when its resolver can, and sends it only the messages, with
the answers of --answers-file. t3 can continue a session; cli and subagent
cannot. In every other case, and with --new-session, a new session gets
the whole prompt, with the last report of the earlier session and the
messages. --model applies to a new session only. --for shape and --for
story take no message.

A reviewer that gets a message answers it, and reviews nothing else. Its
answer is the findings of the report, and a message to the role that sent
the first one. It is a failed report when the session changed a file or
moved HEAD.

A new session also gets each message that the earlier one got since it last
ended done, with --message and without it.

--model may be given more than once, best first. When the resolver
refuses a model, lets asks the same resolver for the next one.

In a lets-go run, the assignment record that .workspace/lets-go/goal.json
names gets the session's start and end. Exit 3 hands the session back to
the coordinator, except for a reviewer, whose session ends.

Exit codes:
  0  a report is on stdout, whatever its outcome
  2  usage error, or every resolver in the config declined, or the
     assignment record holds --name as running or handed back, or a
     --message that the open record does not hold as open. stderr names
     it.
  3  no fresh session can run here on any model given: the harness or the
     account said no before the model gave any output, or no resolver
     started a session. stderr names each model and why. When no resolver
     started a session, the step can run in a subagent with the prompt
     lets saved, and lets delegate step read reads its step report.
     With --message, stderr names two saved files: the whole prompt for a
     new subagent, and the text for the subagent that did the work, which
     can go on with it. When the last session ran in a subagent, lets asks
     no resolver and exits 3 at once.
  4  the outcome is unknown, such as no reply from the harness, a tree
     that git cannot check after a reviewer, or the resolver failed in a
     way it could not report
  6  the session did not finish in time`;

const STEP_READ_HELP = `
Reads a session's final message from --message-file, such as the final
message of a subagent that ran a step after lets delegate step run exited
3. A relative path is read from the working directory.

stdout: the step report the message ends with, as one JSON line, by the
rules lets delegate step run uses: lets adds date to a done report, and a
message with no valid report is a failed report whose reason says what is
wrong, and whose message holds the final message.

It starts no session, asks no resolver and reads no lets config. In a
lets-go run, it ends the one session that the assignment record holds as
handed back in this checkout, other than a story's. It also records each
message of the report as sent by that session, and prints it with its id.

Exit codes:
  0  a step report is on stdout, whatever its outcome
  2  usage error, such as no --message-file, or a file that cannot be
     read. stderr names it.`;

const STEP_START_HELP = `
Starts lets delegate step run with the same options in the background, and
returns at once. It takes no --message, --reason or --new-session. The step runs in the repository root of --checkout, or of
the working directory when there is no --checkout. Its stdout, the step
report, goes to --report-file, and its stderr, the record line, to
--meta-file. Relative paths are read from the working directory.

stdout: one JSON line, { name, pid }: the normalized --name, and the id of
the background process.

lets delegate step wait --name <name> tells when the step ends, and gives
the exit code lets delegate step run ended with. A name cannot start again
while its step runs.

Exit codes:
  0  the step has started
  2  usage error, such as a missing option, a file that cannot be read, or
     a name whose step still runs or that the assignment record holds as
     running or handed back. stderr names it. Nothing starts.
  4  the background process could not start`;

const STEP_WAIT_HELP = `
Waits until one of the background steps that --name names has ended. Give
--name once for each step, as lets delegate step start was given it, from
the same repository root.

stdout: one JSON line, { name, exit }: the step that ended first, and the
exit code lets delegate step run ended with. At exit 0, the step's report
is in the report file lets delegate step start was given, and the meta
file holds its record line. At any other code, the meta file says why. A
step whose process ended without an exit code, such as one that was
killed, counts as exit 4.

With no --timeout-minutes, it waits as long as it takes.

Exit codes:
  0  a step has ended, and stdout names it
  2  usage error, such as no --name, or a name that lets delegate step start
     did not start here. stderr names it.
  6  none of the steps ended within --timeout-minutes. Each still runs.`;

const STEP_SAVE_PROMPT_HELP = `
Saves the prompt that lets delegate step run would send to a reviewer, with
the instructions that apply to the role, to
.workspace/lets-delegate/<name>.prompt.md in the repository root. A review
skill that runs its review in a subagent, for whatever reason, gives it
the saved prompt. It replaces a file that an earlier round saved. <name>
is --name in lowercase kebab-case, whole.

--for is review-plan or review-build. Only a reviewer's prompt is saved this
way: when no resolver starts a step, lets delegate step run saves its prompt.

It starts no session, asks no resolver and writes no assignment record.

stdout: one JSON line, { promptFile }: the absolute path of the saved file.

Exit codes:
  0  the prompt is saved
  2  usage error, such as a missing option, a --for that is not a
     reviewer, a prompt file that cannot be read or is empty, or a lets
     config that is not valid. stderr names it. Nothing is saved.`;

const INSTRUCTIONS_HELP = `
stdout: one JSON line with for, resolver, options, selection and
selectionSource. resolver and options come from the first resolver that
does not decline the kind of session the intent runs: options are the
models it can run now, in its order.

selection is the one text of the lets config that applies to the role, or
null, and selectionSource says where it comes from:

  role     team.roles.<role>.selection, where <role> is the --for value.
           It replaces the text of team.default
  default  team.default.selection, for a role with no selection of its own
  none     neither key holds a text, and selection is null

This command prints no instructions text of the lets config: lets delegate
step run adds that text to the prompt. lets go team prints both kinds.

--for test lists the models outside the contracts round's family first,
and --for build the models outside the test step's family first. Each
family comes from the Co-Authored-By trailers of the commit that
lets go records <current branch> names for that step: build-contracts or
test. The rest follow, each group in the resolver's order, and no model is
left out. With no such commit or trailer, options keep the resolver's
order.

It starts no session.

Exit codes:
  0  ok
  2  usage error, or every resolver in the config declined. A team section
     that is not valid, for any role, is a usage error, and no resolver is
     asked.
  4  the outcome is unknown, such as no reply from the harness`;

const GO_QUESTIONS_HELP = `
Reads go.questions from the lets config, which is two files: the user's
config.yaml, $XDG_CONFIG_HOME/lets/config.yaml, or ~/.config/lets/config.yaml
when XDG_CONFIG_HOME is unset or empty, and the repository's
.lets/config.yaml at the repository root. The repository's value wins, leaf
by leaf. go.questions is ask or auto:

  version: 5
  go:
    questions: auto

lets-go uses it in place of the Kind's default. A question mode named in
the request still wins. lets go questions reads only version and go, and
starts no session.

stdout: one JSON line, { questions }. questions is null when there is no
config, no go or no go.questions.

Exit codes:
  0  ok
  2  the config is not valid, go is not a mapping, or go.questions is not
     ask or auto. stderr names the file and the key.`;

const GO_TEAM_HELP = `
Reads the team section of the lets config, which is two files: the user's
config.yaml, $XDG_CONFIG_HOME/lets/config.yaml, or ~/.config/lets/config.yaml
when XDG_CONFIG_HOME is unset or empty, and the repository's
.lets/config.yaml at the repository root. The repository's value wins, leaf
by leaf. Each key is optional:

  team.roles.<role>.selection     steers which delegate starts in the role
  team.roles.<role>.instructions  tells that delegate how to do its work
  team.default.selection          for each role with no selection of its own
  team.default.instructions       for each role with no instructions of its
                                  own
  team.limit                      how many of the delegates that the
                                  coordinator starts itself run at the same
                                  time: a whole number of 1 or more

<role> is ${INTENTS.slice(0, -1).join(', ')} or
${INTENTS.at(-1)}. A text of the role replaces the same text of team.default. lets
never joins the two. A blank text counts as no text.

The coordinator is the lets-go session that the user starts. Each delegate
that it starts counts once under team.limit, together with every delegate
under it: a story run counts once, with its steps and their reviewers. So
more sessions than the limit can run. With no team.limit, or a null one,
there is no limit. lets go epic next applies it.

stdout: one JSON line, { roles, line }.

  roles  each role, with selection, selectionSource, instructions and
         instructionsSource. A source is role, default or none: the text
         comes from the role's own entry or from team.default, or there is
         none and the text is null
  line   the line lets-go shows at the start of a run, which names the
         source for every role, and the limit when the config sets one.
         null when no text applies to any role and there is no limit

lets go team reads only version and team, and starts no session.

Exit codes:
  0  ok
  2  the config is not valid, a value under team has the wrong type,
     team.limit is not a whole number of 1 or more, or team.roles holds a
     key that is no role. stderr names the file and the key.`;

const GO_TEST_OWNERSHIP_HELP = `
Reads, for lets-review-build, which commits the test writer made on the
current branch, the files they added or modified, and each later commit
that changes one of those files. It reads the commits reachable from HEAD
and not from --base, with git log and git diff-tree, and writes nothing.
It reads no schema, change folder or pull request, so its output is the
same on every flow.

A test commit is one whose trailer block holds Lets-Step: test, read as
lets go records reads it: the key in any case, the value exactly test. A
Lets-Step: test line elsewhere in the message does not count, and neither
does the Co-Authored-By family. Merge commits are left out.

stdout: one JSON line, an object with three keys, in this order.

  test-commits  each test commit, oldest first: commit, its short hash;
                subject, its subject line; and co-authored-by, the list
                of its Co-Authored-By trailer values, or []
  files         every path a test commit added or modified, sorted. A path
                a test commit only deleted is not listed
  flagged       each commit that is not a test commit and changes, in any
                way, a path that a test commit which is its ancestor added
                or modified, oldest first: commit, subject, and files, the
                sorted list of those paths it changed. A rename counts as
                deleting the old path and adding the new one, so renaming
                a test file away is flagged on its old path

  {"test-commits":[{"commit":"9c0ffee","subject":"test: cover the export",
                    "co-authored-by":["gpt/gpt-6-luna"]}],
   "files":["tests/export.test.ts"],
   "flagged":[{"commit":"7c2d9b4","subject":"feat: export as CSV",
               "files":["tests/export.test.ts"]}]}

With no test commit, it prints {"test-commits":[],"files":[],"flagged":[]}.

Exit codes:
  0  ok
  2  --base is missing, starts with -, or names nothing git can resolve to
     a commit. stderr names the flag or the value
  4  a read failed: not in a Git repository, git cannot start, or a git
     command fails. stderr names the command and git's error`;

const GO_RECORDS_HELP = `
Reads where the change <name> stands, for lets-go's walk: the record each
step left in the current branch's history and in the branch's pull
request, whether each step is done, and which records disagree. It reads
with git, gh pr view and openspec instructions apply. It writes nothing to
the repository, the branch or the pull request; it writes only to the
assignment record, as settled below says.

stdout: one JSON line, an object with eleven keys, in this order.

The first six hold each step's record, or null when the step left none:

  plan          the last commit that added openspec/changes/<name>/tasks.md
  review-plan   the commit named by the Reviewed: line of the pull
                request's Plan review section, with its - **Verdict:**
                line. Only that section is read. null when there is no
                pull request, no such section or line, or the value is
                not a hash git can find
  build-contracts
                the newest commit with a Lets-Step: build-contracts
                trailer whose tree holds openspec/changes/<name>/tasks.md,
                since the plan last changed. null when there is none, or
                when that commit or a later one changes
                openspec/changes/<name>/ or docs/decisions/ (a later
                change to tasks.md does not count once a task is ticked)
  test          the newest commit with a Lets-Step: test trailer whose
                tree holds openspec/changes/<name>/tasks.md, also after
                the plan changed or a new contracts commit. null when
                there is none, or when that commit itself changes
                openspec/changes/<name>/ or docs/decisions/. The record
                is current when the build-contracts record's commit is its
                ancestor, and is not it; or, when that record is null,
                when no later commit changed the plan, by the same rule as
                build-contracts. Only done below asks if it is current
  build         the last commit that modified openspec/changes/<name>/tasks.md
  review-build  the last commit that added tasks.md in the one folder
                openspec/changes/archive/<YYYY-MM-DD>-<name>/. null when
                there is no such folder, or more than one

Each record holds commit, the short hash (for review-plan, the hash as the
section writes it), and date, the commit's author date as YYYY-MM-DD.
review-plan adds pr, the pull request's number, and verdict. review-build
adds pr, which is null when the branch has no pull request.

  done           maps plan, review-plan, build-contracts, test, build and
                 review-build to true or false. Every step is done once an
                 archive folder exists. With no openspec/changes/<name>/,
                 none is. Otherwise the change state says: plan is done
                 when it is ready or all_done, build when it is all_done.
                 Build contracts is done when it is all_done, or when it
                 is ready and either the change needs no contracts round
                 or its record is not null. A change needs a contracts
                 round when a spec.md under openspec/changes/<name>/specs/
                 in HEAD has an ADDED, MODIFIED or REMOVED Requirements
                 section that holds a ### Requirement: line. Test is done
                 when it is all_done, or when it is ready and the change
                 needs no test step, a task in HEAD's tasks.md is ticked,
                 or its record is current. A change needs a test step
                 exactly when it needs a contracts round, or when
                 openspec/changes/<name>/.openspec.yaml in HEAD holds the
                 line issue_kind: Bug, whatever its delta specs hold: a
                 bug gets a test step that reproduces it. Review plan
                 is done without a review on a lets-minimal change only
                 when the flow's schema, the schema: line of
                 openspec/config.yaml, is not lets-standard. It is done
                 when the plan review is omitted: the choice of
                 plan-review in checks is omit. Otherwise its answer applies
                 Check an earlier review in the lets-review-plan skill,
                 mechanically, without reading a fix's diff
  steps          a list of six entries, one for each step, in the order
                 plan, review-plan, build-contracts, test, build,
                 review-build. This order is lets-go's loop. Each entry
                 is {"step","done","skill","for","session","line",
                 "settled"}:
                   step     the step's key
                   done     the step's value in done
                   skill    the skill the step runs, such as lets-plan
                   for      the --for value that starts the step's
                            session: plan, build or test, never
                            review-plan or review-build
                   session  the session label, <name>-<step>
                   line     the step's Skipped line, filled from the
                            step's record, such as "Skipped plan: the
                            plan is ready, tasks.md committed
                            2026-11-03 (2bbc7d0)." null when the step
                            is not done, or when a value that the line
                            needs is null; disagreements then names
                            that record
                   settled  from the assignment record that the
                            pointer .workspace/lets-go/goal.json of
                            this repository root names, as lets go
                            assignments --help says. true when the
                            record is open, and the last session whose
                            label is session ended with a done report
                            whose end is confirmed as done. The first
                            call after such an end confirms it: it
                            records whether this step's done is true in
                            its own output, and a later call does not
                            change that. Once settled is true, a later
                            session with that label that got a message
                            does not change it. false in every other case,
                            such as with no pointer, or a record that
                            is none or closed. settled does not change
                            done or line
  checks         what the change touched after each review, and the choice
                 of lets-go to run or omit that review. It names no check
                 pattern and gives no verdict. null unless all of these
                 hold: the flow's schema is lets-standard, the pull
                 request is OPEN, the change folder exists with no archive
                 folder, and the change state is ready or all_done.
                 Otherwise it maps plan-review and code-review to
                 {"covered","since","planning","other","choice","due"}:
                   covered  the short hash of the commit that the review
                            last covered, from the Reviewed: line of the
                            pull request's Plan review or Code review
                            section. null when there is none, or it is
                            not an ancestor of HEAD
                   since    the short hash that the two lists count from:
                            covered, or the merge base of HEAD and the
                            pull request's base branch. The base branch is
                            origin/<base>, or the local <base>; nothing
                            is fetched
                   planning each path under openspec/changes/<name>/ or
                            docs/decisions/ that a commit after since
                            touched, without tasks.md once a task is
                            ticked
                   other    each other path that a commit after since
                            touched. A fix that a review named is in
                            neither list
                   choice   {"choice","commit","reason"}: run or omit, the
                            commit it was chosen at, and the reason, from
                            the Check choices section of the pull request,
                            which lets go choose-check writes. null when
                            none is recorded, or when it no longer stands:
                            its commit is not an ancestor of HEAD, a later
                            commit touched a path that the review covers,
                            or it omits a plan review that is not finished
                   due      true when choice is null, except when the
                            review still covers the change, or when the
                            last plan review is not finished
                 An archive commit of the change and its exact revert change
                 no plan: they count for no list, no choice and no done, they
                 do not void build-contracts, and test stays current. The
                 plan record
                 then names the revert, which adds tasks.md again
  disagreements  a list of {"row":<row>,"found":<what was found>}, one for
                 each row that matches, in this order, or []:
                   dirty-tree        git status lists a path outside .workspace/
                   change-and-archive
                                     the change folder and an archive folder
                                     both exist
                   archive-not-ready an archive folder exists, and the pull
                                     request is missing, a draft, or, on a
                                     lets-standard flow, has no Code review
                                     section. A code review that is recorded
                                     as omitted is not missing
                   brainstorm-without-pull-request
                                     HEAD holds the change's brainstorm.md,
                                     and the branch has no pull request
                   archive-without-plan-review
                                     an archived change, not on lets-minimal,
                                     has no Plan review section. A plan
                                     review that is recorded as omitted is
                                     not missing
                   null-record       a step is done and its record is
                                     null; build-contracts and test are
                                     never named, and neither is a plan
                                     review that is recorded as omitted
  pull-request   the pull request's state, such as OPEN, MERGED or CLOSED,
                 or null when the branch has none

  {"plan":{"commit":"2bbc7d0","date":"2026-11-03"},
   "review-plan":{"commit":"7d16565","date":"2026-11-04","pr":167,"verdict":"APPROVE"},
   "build-contracts":{"commit":"5e1f0aa","date":"2026-11-04"},
   "test":{"commit":"9c0ffee","date":"2026-11-04"},
   "build":{"commit":"3222c70","date":"2026-11-05"},
   "review-build":null,
   "done":{"plan":true,"review-plan":true,"build-contracts":true,"test":true,
           "build":true,"review-build":false},
   "steps":[{"step":"plan","done":true,"skill":"lets-plan","for":"plan",
             "session":"lets-go-chore-plan",
             "line":"Skipped plan: the plan is ready, tasks.md committed 2026-11-03 (2bbc7d0).",
             "settled":false},
            ...,
            {"step":"review-build","done":false,"skill":"lets-review-build",
             "for":"build","session":"lets-go-chore-review-build","line":null,
             "settled":false}],
   "checks":{"plan-review":{"covered":"7d16565","since":"7d16565","planning":[],
                            "other":["lets/src/go/records.ts"],"choice":null,
                            "due":false},
             "code-review":{"covered":null,"since":"1a2b3c4",
                            "planning":["openspec/changes/lets-go-chore/design.md"],
                            "other":["lets/src/go/records.ts"],"choice":null,
                            "due":true}},
   "disagreements":[],"pull-request":"OPEN"}

Exit codes:
  0  ok
  2  the name is missing, or is not lower-case kebab-case
  4  a read failed: not in a Git repository; git, gh or openspec cannot
     start; gh fails for a reason other than finding no pull request;
     openspec instructions apply fails, or prints a change state other
     than blocked, ready or all_done; or openspec/config.yaml or a
     .openspec.yaml cannot be read; or a git read fails, such as git
     cat-file --batch-check; or checks needs the pull request's base
     branch, and neither origin/<base> nor <base> exists or it has no
     merge base with HEAD. stderr names the command and its
     error, the state and openspec's instruction, or the base branch.`;

const GO_CHOOSE_CHECK_HELP = `
Records, for lets-go, whether a review of the change <name> runs or is
omitted. It writes one line to the Check choices section of the open pull
request of the branch <name>, and adds the section at the end when there is
none. A new choice replaces the earlier line of the same review. Nothing
else changes: no other text of the description, no file and no commit.
It reads and writes with git, gh pr view and gh pr edit.

  --check    plan-review or code-review: the review
  --choice   run or omit: whether the review runs
  --reason   why, on one line. Put it in single quotes, because the shell
             changes a name in backticks inside double quotes

The section, with the commit that each choice was made for, which is HEAD:

  ## Check choices

  - **Plan review:** run, chosen at 7d16565. <reason>
  - **Code review:** omitted, chosen at 9c0ffee. <reason>

lets go records reads the section, and says in its checks key whether a
choice still stands.

stdout: one JSON line, an object with the keys check, choice, commit, reason
and print, in this order. commit is the short hash of HEAD, and print is the
line to show the user:

  {"check":"code-review","choice":"omit","commit":"9c0ffee",
   "reason":"dependencies: only package.json and the lock file changed.",
   "print":"Code review: omitted, chosen at 9c0ffee. dependencies: only package.json and the lock file changed."}

Exit codes:
  0  the choice is recorded
  2  nothing is recorded: the name or a flag is missing or has another
     value; --reason is blank or holds a line break; the schema: line of
     openspec/config.yaml is not lets-standard, so the flow has no review
     to choose; the branch has no open pull request; or the choice omits a
     plan review that is not finished, such as one with the verdict REVISE.
     stderr names the cause
  4  a read or the write failed. stderr names the command and its error`;

const GO_ASSIGNMENTS_HELP = `
Keeps the assignment record of a goal: the file in which lets keeps every
assignment of one lets-go run. <goal> is the run's issue or epic key, as
lets backlog prints it, or an idea's shape name, as lets go shape-name
prints it. It has one or more characters, none of them white space or /,
and does not start with a dot.

The record is .workspace/lets-go/assignments-<goal>.jsonl under the
repository root where --start ran. Only lets writes it, one line for each
event. It is not in the backlog or on GitHub, and it decides no step's
done: the records in Git and GitHub decide that, as lets go records
--help says.

With no option, it prints the record and writes nothing. With no goal, it
prints the record that the pointer of the repository root names, such as in
the worktree of a story run. Each option needs a goal.

  --start   begins a run on the goal. When the record is missing or closed,
            it writes a new, empty, open record in its place. When it is
            open, an earlier run is unfinished: each assignment stays, and
            each handed-back one, and each running one whose process is
            gone, is recorded as lost. It also writes the pointer
            .workspace/lets-go/goal.json, {"goal","record"}, in the
            repository root, in place of a pointer to another goal, whose
            record stays as it is. lets delegate step run, step start and
            step read, lets go records and lets go epic settle find the
            record through the pointer of the repository root they run in.
  --wait    waits until no assignment of the goal is running, then prints
            the record. Writes nothing.
  --timeout-minutes <n>
            with --wait only: wait at most <n> minutes, a positive number.
            With none, it waits as long as it takes.
  --end     records that the run has finished, so the record is closed,
            and prints it. A closed record keeps its assignments until the
            next --start. For a missing or closed record, it writes
            nothing.

Give at most one of --start, --wait and --end.

stdout: one JSON line, an object with these keys, in this order:

  goal          <goal>, or the goal that the pointer names
  record        the absolute path of the record
  state         none: there is no record; open: a run on the goal is
                unfinished; closed: --end has run
  assignments   one object for each session the record holds, in the order
                the sessions started. A later round of a step is a new
                session, with an object of its own
  running       the assignments whose state is running, in the same order
  handed-back   the assignments whose state is handed-back, in the order
                they were handed back
  messages      one object for each message that the record holds, in the
                order they were recorded

Each assignment holds, in this order:

  session       the session label, from --name
  role          the --for value
  models        the --model values, best first
  resolver, model, handle
                from the session's record line, each null until the
                session ends, or when it gave none
  checkout      the absolute repository root the session runs in
  pid           the process of the lets command that runs the session
  processStart  that process's start time, as lets read it when the
                session started: a string to compare, not a time. null
                when lets could not read it
  state         running: started, no end, and its process is alive and is
                the one that started it; handed-back: lets delegate step
                run exited 3, so the coordinator has the session, and no
                end is recorded; ended: an end is recorded; lost: no end,
                and its process is gone, or it was handed back when a later
                --start ran
  outcome       the outcome of the session's step report, or null
  exit          the exit code of lets delegate step run, or null
  startedAt, endedAt
                ISO 8601 times in UTC; endedAt is null until the session
                ends
  messages      the ids of the messages that the session was given at its
                start, [] for none
  continued     true when the session of an earlier assignment went on with
                those messages, false when a new session got them, and null
                with no message, until the session ends, and when a
                subagent has the assignment
  waits         true when the assignment ended with a needs-input report,
                its role is neither shape nor story, and the record holds
                no later assignment with its session and its role. Its
                work needs a reply or an answer before it can continue

Each message holds, in this order:

  id            8 hexadecimal characters
  from          the role of the session that sent it, or coordinator
  session       the label of the session that sent it, or null for the
                coordinator. A message that replaces one keeps the from and
                the session of that one
  to            the role that it is for
  answers       the id of the message that it replies to, or null
  replyTo       the label of the session that sent the message that answers
                names, or null
  file          the absolute path of its text, and of its evidence after
                the line Evidence:
  checkout      the absolute repository root where it was recorded
  at            an ISO 8601 time in UTC
  result        null until it has one. passed-on: a session of its role got
                it; rerouted: a session of a different role got it;
                answered, no-work, decided and raised, as lets go message
                settle --help says; replaced: a different message took its
                place
  reason        the reason of that result, or null
  sentTo        the label of the session that got it, or null
  open          true while it has no result, and again when no session acted
                on it: the one that got it was lost, failed, or ended with no
                report at exit 2, 4 or 6

The texts are in messages/ beside the record, and the last report of each
session is in reports/.

A process is gone when its pid is not alive, or when processStart is not
null and the live process with that pid has another start time. When
processStart is null, or lets cannot read the live process's start time,
as on Windows, the pid alone decides.

Exit codes:
  0  the record is on stdout
  2  usage error: no goal with one of the three options, no goal in a
     checkout that has no pointer, two goals, a goal that breaks the rule
     above, two of --start, --wait and --end, or a --timeout-minutes that
     is not allowed. stderr names it, and nothing is written.
  4  not in a Git repository, or a file cannot be read or written. stderr
     names it.
  6  --wait passed its limit. stderr names each running session.`;

const GO_MESSAGE_HELP = `
The coordinator, which is the lets-go session that the user starts, reads
each message that one delegate sends to another. lets delegate step run
--message passes a message on. These commands are for the rest: write a
message, and settle one that is not passed on. Both use the open assignment
record that .workspace/lets-go/goal.json of the repository root names. lets
go assignments prints each message with its result.`;

const GO_MESSAGE_WRITE_HELP = `
Records a message from the coordinator. It starts no session: lets delegate
step run --message <id> gives the message to one.

  --to <role>         the role that it is for: plan, review-plan, build, test
                      or review-build
  --text-file <path>  the file that holds the text, which stays unchanged. A
                      relative path is read from the working directory
  --answers <id>      the message that this one replies to. That message gets
                      no result
  --replaces <id>     the open message that this one replaces, such as one to
                      the test writer that holds code. That message gets the
                      result replaced. The new one keeps its sender and its
                      answers value, so a reply still goes to that sender

Give at most one of --answers and --replaces.

stdout: one JSON line, an object with these keys, in this order:

  id     the id of the message, 8 hexadecimal characters
  to     the role
  file   the absolute path of the message's file
  print  the line to show the user: Message <id>, coordinator to <role>.

Exit codes:
  0  the message is recorded
  2  usage error: no run is open in this checkout, a flag is missing or has
     another value, the record does not hold the message that a flag names,
     the message to replace is not open, both --answers and --replaces, or a
     text file that cannot be read or holds only white space. stderr names
     it, and nothing is written.
  4  not in a Git repository, or a file cannot be read or written. stderr
     names it.`;

const GO_MESSAGE_SETTLE_HELP = `
Records what the coordinator did with the open message <id>, which closes
it.

  --result <result>
    answered   the coordinator answered the message itself
    no-work    no work is needed
    decided    the coordinator decided the dispute that the message is
               about. The decision first goes to the open pull request of the
               current branch, as one line of its ## Coordinator decisions
               section: - Message <id>, <from> to <to>: <reason>. The section
               is added at the end when there is none, and nothing else in
               the description changes
    raised     the user answered a flag about the message
  --reason <reason>
               why, on one line of at most 500 characters. Put it in single
               quotes, because the shell changes a name in backticks inside
               double quotes

stdout: one JSON line, an object with these keys, in this order:

  id      the id of the message
  result  the value of --result
  reason  --reason without the spaces around it
  print   the line to show the user: Message <id>: <words>. <reason>, where
          <words> is answered, no work is needed, decided or the user answered

Exit codes:
  0  the result is recorded
  2  usage error: no run is open in this checkout, the record does not hold
     the message, or the message is not open; --result has another value;
     --reason is missing, blank, too long or holds a line break; or decided
     finds no open pull request. stderr names it, and nothing is written.
  4  not in a Git repository, a file cannot be read or written, or a gh
     command failed. stderr names it, and the message is still open.`;

const GO_REQUEST_HELP = `
Reads where a lets-go run starts, before anything is claimed: the
checkout, what the request names, the run's issue with its open blockers,
the change's branch and pull request, whether the issue's packet is
complete and which route its change takes, or the ready candidates, and
why the run cannot continue. Give the rest of the request, with the question mode
word taken off, as one argument after --:

  lets go request -- '#149'
  lets go request -- 'add a --quiet flag to lets sync'
  lets go request

The argument, with the white space at each end taken off, is one of:
  issue  one word that the backlog provider parses as one of its keys, as
         lets backlog key does
  idea   anything else: one word that is not a key, or several words
  next   nothing, or only white space
It selects the backlog provider only when it needs it. Several words on
the default branch need none. One word needs only its key parser, so a
word that is not a key resolves no setting and runs no backend command.

The checkout is at the default branch when the first of these matches:
  - the current branch is the default branch: no check runs, whatever
    changes the checkout holds
  - --start <commit> is given: no check runs, and start is <commit>
  - on any other branch, or a detached HEAD, these three checks pass, in
    order, up to the first that fails:
      1. no open issue's title starts with "<branch> — ", as lets backlog
         find searches; a detached HEAD passes
      2. git status lists no path outside .workspace/, staged, unstaged or
         untracked
      3. after git fetch origin <default>, HEAD is the commit of
         origin/<default>, which becomes start
The fetch is the command's one write. It changes no file, no branch, and
nothing on the backlog or the pull request.

Outside the default branch, the run's issue must be one of the open issues
whose title starts with "<branch> — ": for next, the one match. On a
detached HEAD, a stop's message names the branch as HEAD.

stdout: one JSON line, an object with fourteen keys, in this order. A key
the command did not reach before a stop is null.

  default        the default branch, as gh repo view names it
  branch         the current branch, or null on a detached HEAD
  at-default     true when the checkout is at the default branch, else false
  start          the full commit that HEAD and origin/<default> shared, for
                 a checkout at the default branch on a branch of its own,
                 else null
  request        issue, idea or next
  issue          what lets backlog item <i> prints for the run's issue, or
                 null
  name           the change's name: the branch on a change's branch, else
                 the part of the issue's title before " — " when it is
                 lower-case kebab-case, else null
  blockers       the issue's blockedBy entries whose state is OPEN, in
                 order, or null when issue is null
  change-branch  {"here":<bool>,"origin":<bool>}: whether the branch <name>
                 exists here and on origin. null for an epic, or when name
                 is null
  pull-request   {"number":<n>,"url":<url>,"state":<state>}, from
                 gh pr view <name>, or null
  packet         whether the issue's packet is complete, whatever the stop,
                 or null when issue is null; see The packet below
  route          {"schema":<schema>,"line":<line>} for a complete packet
                 when stop is null or blocked, else null; see The route
                 below
  candidates     for next in a checkout at the default branch: the issues
                 lets backlog ready lists, in its order; else null
  stop           {"reason":<reason>,"message":<message>} when the run cannot
                 continue, else null. message is the text to show the user.

The stop reasons, in the order they are checked:
  idea-needs-default-branch  an idea, outside the default branch
  no-change-issue            next, and no open issue's title starts with
                             "<branch> — "
  several-change-issues      next, and several open issues' titles do
  issue-branch-mismatch      an issue whose title does not start with
                             "<branch> — "; no item is read
  merged                     the change's pull request is MERGED
  reshaped                   it is CLOSED, and the issue's body was last
                             edited, or else created, after it closed
  rejected                   it is CLOSED otherwise, or the backlog
                             provider keeps no thread
  blocked                    an open blocker, and no change's branch here
                             or on origin; an epic, or an issue whose name
                             is null, has none

The packet: one object, by its result:
  epic         {"result":"epic"}: the issue's Kind is Epic. No thread is
               read
  complete     {"result":"complete","line":<line>}: every required line of
               the Kind is there and filled in, none holds a placeholder,
               and no comment is unread. line is the Skipped shape line
  needs-shape  {"result":"needs-shape","reasons":[...],"message":<text>}:
               every reason, in this order, and the text to show the user
Its reasons:
  no-kind          {"reason":"no-kind"}: the issue is not on the Project,
                   or has no Kind
  missing-line     {"reason":"missing-line","line":<name>}: a required line
                   is missing, or holds only white space
  placeholder      {"reason":"placeholder","line":<name>}: a required line
                   holds text in angle brackets outside a code span
  unread-comments  {"reason":"unread-comments","comments":[...]}: one
                   {"author":<login>,"date":<YYYY-MM-DD>} for each comment
                   after the later of the body's last edit and the newest
                   read marker, oldest first. A claim comment and a read
                   marker never count. No text of a comment is printed
The required lines, by Kind (Changed paths is never one):
  Chore         one-line outcome
  Bug           one-line outcome, Expected, Actual, How to reproduce,
                Relevant code, Scope
  Story, other  one-line outcome, Persona served, Journey segment, MoSCoW,
  or no Kind    Why this story / why now, Depends on, Scope, Relevant code

The route: the first row that matches gives the schema. The flow's schema
is the first schema: line of openspec/config.yaml, read only for a row
that uses it.
  Kind Chore                                     lets-minimal
  Size XS or S, and Relevant code is new         the flow's schema
  a Story of Size XS or S whose parent has
  Shared decisions                               the flow's schema
  Size XS or S                                   lets-minimal
  any other Size, or no Size                     the flow's schema

Options:
  --start <commit>   the start that an earlier lets go request of the same
                     run printed, as a full commit hash of 40 hexadecimal
                     digits
  --exclude <keys>   for next only: leave these items out of candidates,
                     such as 149, as lets backlog ready --exclude does

Exit codes:
  0  where the run starts, a stop included
  1  the backlog cannot answer: stdout is the object lets backlog prints,
     such as error: no-backlog, with every secret redacted. A failed
     thread read for the packet check is one too
  2  usage error: more than one argument, a --start that is not a full
     commit hash, or --exclude with an issue or an idea. stdout is empty
  4  a read failed: git or gh cannot start; not in a Git repository;
     gh repo view, git fetch origin <default> or git ls-remote fails;
     gh pr view fails for a reason other than finding no pull request, or
     prints no number, url and state, or no closedAt for MERGED or
     CLOSED; the route needs the flow's schema, and openspec/config.yaml
     cannot be read or has no schema: line. stdout is empty, and stderr
     names the command, or the file, and its error`;

const GO_ENTER_HELP = `
Claims a lets-go run's issue and enters the change's branch, or, with
--worktree, an epic run story's worktree, in one call:

  lets go enter 149 --name lets-go-chore --schema lets-minimal
  lets go enter 280 --name epic-run-stacks --schema lets-standard \\
    --base origin/epic-run-skeleton --worktree

It looks for the branch <name> itself, with git branch --list <name> and
git ls-remote --heads origin refs/heads/<name>, before it writes anything,
and takes no branch fact from its caller.

With no branch here or on origin, it claims the issue as
lets backlog claim <i> does. An assigned issue gives taken before any
write. When two sessions claim at once, the claim normally picks one
winner and gives the other taken. The claim comment reference in the
lets-shape skill's issue comments reference gives the comment's format
and its read-lag risk. On a claim, it creates the branch with no upstream
from the first of --base, --start and the default branch, which
gh repo view names, read before the claim and only when neither option is
given:
  - without --worktree: git switch --no-track -c <name> <base>. The
    checkout is then on <name>, and the branch it was on keeps its commit
  - with --worktree: git worktree add --no-track -b <name> <path> <base>,
    where <path> is .workspace/lets-go/worktrees/<name> under the
    repository's top folder. The checkout stays where it is

With a branch here or on origin, it claims nothing and enters it:
  - without --worktree: git fetch origin <name> when origin has the
    branch, then git switch <name>, unless the checkout is on it already
  - with --worktree: it reuses a worktree that has refs/heads/<name>
    checked out when git status lists nothing in it outside .workspace/,
    and stops with worktree-changed, before any write, when it lists a
    path. With no such worktree, it fetches the branch when origin has it,
    then runs git worktree add <path> <name>
Then, when origin has the branch, a branch behind origin/<name> is
fast-forwarded, one ahead of it or equal to it stays as it is, and a
diverged one stops with diverged.

With --worktree, after the worktree is added or reused, it runs lets sync
in the worktree when git check-ignore -q .agents/skills/lets-go exits 0 in
the checkout it started in. lets sync's output does not reach stdout.

Last, schema is the schema: line of openspec/changes/<name>/.openspec.yaml,
else of openspec/changes/archive/<YYYY-MM-DD>-<name>/.openspec.yaml, read
in the checkout or the worktree, else --schema.

stdout: one JSON line, an object with seven keys, in this order.

  created    true when this call created the branch and it remains, false
             when the branch existed before the call, null when the
             command stopped before it entered a branch or its undo
             deleted the branch it created
  claim      the claim token, while this call's claim remains, else null
  path       with --worktree, the absolute path of the story's worktree
             when one that has <name> checked out exists as the command
             ends, else null
  schema     the change's schema, or null on a stop
  assignees  for taken, the logins that have the issue, else null
  remains    what this call made and could not undo, as a list of
             {"what":<what>,"cleanup":<command>}, in the order the undo
             ran; [] when nothing remains
  stop       {"reason":<reason>,"message":<message>} when the run cannot
             go on, else null. message is the text to show the user, with
             every secret setting of the backlog redacted

The stop reasons:
  worktree-changed   the story's worktree has changes that are not
                     committed, outside .workspace/; nothing is written
  taken              another session has the issue; assignees names it,
                     and nothing is written
  claim-failed       a write of the claim failed; claim is its token, when
                     it has one. No branch is created and nothing is
                     released. The message names the write, its error,
                     what the issue may hold, and the release command
  branch-failed      creating the branch, or the branch and its worktree,
                     failed; the message starts with Git's error
  git-failed         a fetch, a switch, a git worktree add of an existing
                     branch, or a fast-forward failed for a reason other
                     than a divergence; the message is Git's error
  diverged           the branch and origin/<name> have diverged
  sync-failed        lets sync failed, or threw, in the worktree
  schema-unreadable  the first .openspec.yaml that exists cannot be read,
                     or has no schema: line; the message names the file

After a failure that follows a write, the command undoes what this call
made, in reverse order, then stops: a worktree it added, with
git worktree remove --force <path>; a branch it created, with
git branch -D <name>, after a switch back to the branch it started on, or
to the commit it started on from a detached HEAD; and its claim, as
lets backlog release <i> --claim <claim> does. It never removes a worktree
it reused, or deletes a branch that existed before the call or exists on
origin. An undo that fails adds its entry to remains, the next undo still
runs, and the message ends with one sentence for each entry.

Options:
  --name <name>      the change's name, which is also its branch, in
                     lower-case kebab-case (required)
  --schema <schema>  the schema the run's route picked (required)
  --start <commit>   the start that lets go request printed, as a full
                     commit hash of 40 hexadecimal digits
  --base <ref>       for a stacked story, the ref to create the branch
                     from, such as origin/epic-run-skeleton
  --worktree         enter the branch in the story's own worktree, for an
                     epic run

Exit codes:
  0  the command says how the run entered the branch, a stop included
  1  the backlog cannot answer the claim, or before it: stdout is the
     object lets backlog claim <i> prints, such as error: no-backlog, with
     its claim field when the claim wrote something and every secret
     redacted. No branch or worktree is created
  2  usage error: no key, an empty key or more than one argument; a missing
     or bad --name; a missing or empty --schema; a --start that is not a
     full commit hash; a --base that is empty or starts with -. stdout is
     empty, and nothing is written
  4  a read before any write failed: git or gh cannot start; not in a Git
     repository; gh repo view, git branch --list, git ls-remote,
     git worktree list or git status fails. stdout is empty, stderr names
     the command and its error, and nothing is written`;

const GO_EPIC_HELP = `
Keeps the record of a lets-go epic run, and gives every story line as
text that lets-go prints as it is. Run one call for each event of the run:

  lets go epic start 278
  lets go epic next 278
  lets go epic picked 278 280
  lets go epic skipped 278 281 --why packet
  lets go epic stack 278 280
  lets go epic settle 278 280 --child 0 --worktree <path>
  lets go epic lines 278

The calls:
  start <parent>    the first call of an epic run. It reads the epic's open
                    sub-issues, settles each story that an earlier run
                    finished, sorts the rest into waves, and writes the
                    record afresh
  next <parent>     gives the stories of the current wave that can start
                    now, as candidates, and no more of them than team.limit
                    in the lets config allows. See The limit. With no ready
                    story, it settles the wave's stories that cannot start,
                    and goes on to the next wave
  picked <parent> <story>
                    the epic run picked <story>, and its run starts
  skipped <parent> <story> --why <why>
                    the epic run skipped the candidate <story>; <why> is
                    packet or glossary. It prints nothing
  stack <parent> <story>
                    decides whether <story>, which the epic run just
                    picked, stacks on the branch of one of its blockers,
                    and settles it when it cannot stack. See The stack key
  settle <parent> <story> <option>
                    gives <story> its line, with exactly one settle option,
                    and settles the stories that depend on a story that
                    stopped
  lines <parent>    gives every story line settled so far, in the order
                    they settled. It reads only the record

The limit: next reads team.limit at each call. A story takes a place from
picked until it is settled, and next offers no more stories than there are
free places. With a ready story and no free place, it settles nothing and
gives then: wait. With no team.limit, every ready story has a place.

The record is .workspace/lets-go/epic-<parent>.json under the root of the
Git checkout the call runs in. Only lets writes it, through
epic-<parent>.json.new, which moves into place. The command writes no
other file, but for settle it removes a built or stacked story's
worktree, and for stack its git fetch updates remote-tracking branches.
It changes nothing on the backlog. On a pull request it changes only the
base, and only in one case: start or stack finds a story's open pull
request whose base is the head branch of a pull request of this
repository that merged into the default branch. Then it runs
gh pr edit <story-pr> --base <default>, rebases nothing, and prints
this line, shown here on two lines:

  Moved the base of pull request #<story-pr> from <base> to <default>:
  pull request #<merged-pr> merged <base> into <default>.

When the edit fails, it prints
"The base of pull request #<story-pr> could not be moved from <base> to
<default>." and settles the story with "stopped: <gh error>". In start,
that stop settles no dependent: the pull request stays ready.

stdout: one JSON line, an object with seven keys, in this order.

  parent       the epic's key
  stories      one entry for each story of the epic, in the epic's order
  wave         the number of the current wave, counted from 1, or null
               when the run has no current wave
  candidates   for next with then: pick, the ranked candidates, each with
               the keys lets backlog ready prints for an issue; else null
  stack        for stack, the object that The stack key describes; for
               every other call null
  print        the lines of text to show now, as they are, in order
  then         for start and next, what the epic run does next; else null

Each entry of stories has nine keys, in this order:

  key           the story's key
  label         the story's label, as the backlog provider gives it
  title         the story's title
  name          the change name: the part of the title before " — ", when
                it is lower-case kebab-case; else null
  url           the story's url
  state         one of the states below
  pull-request  {"number","url","state","isDraft","base"}, as the last
                start, stack or settle read of the story's pull request
                gave it, with the base a base move set, or null
  reason        the part of a not built line after "not built, "; for a
                blocked or not-ready story not settled yet, why it cannot
                start; else null
  line          the story's line once it is settled, else null

The states:
  built               a pull request open and ready for review
  stacked             a ready pull request whose base is another story's
                      change name
  merged              its pull request merged
  closed              its pull request closed
  another-repository  the story is in another repository
  started             its run started in this epic run, or its line is a
                      failed at or stopped: line
  ready               it can start now, or when a place under team.limit
                      is free
  blocked             an open blocker that is not met, or it depends on a
                      story that did not finish
  not-ready           not built for another reason, such as an assignee,
                      its Status, Kind or Priority, or a skipped packet

The stack key, for stack: an object with four keys, in this order.

  result          stacked, not-stacked or settled
  blocker         for stacked, the key of the story it stacks on; else null
  blocker-branch  for stacked, that story's branch: its change name; else
                  null
  blocker-pr      for stacked, the number of that story's open pull
                  request; else null

The results of stack:
  stacked      build the story on blocker-branch, and open its pull
               request with blocker-pr as its base's pull request. print
               holds "Stacks on #<blocker>: <blocker-branch>, pull request
               #<blocker-pr>.", or nothing when the story's open pull
               request already has blocker-branch as its base
  not-stacked  build the story on the default branch, or on the base its
               open pull request has. print holds the move line when its
               base moved, else nothing
  settled      the story cannot stack, and has its line: a blocker that is
               not met; blockers on different branches; or a git or gh
               command that failed, with a stopped: line that also
               settles the stories that depend on it. Pick again

stack reads the story's branch with git branch --list and
git ls-remote --heads origin, and its pull requests. When its open pull
request has a base other than the default branch, it reads the pull
requests merged from that base, and the open pull requests when that
base is another story's branch. When the story has no pull request, it
reads its item, and the open pull requests when the item has an open
blocker. It runs git fetch origin <blocker-branch> for each open
blocker, and picks the base with git merge-base --is-ancestor, first in
the epic's order.

The values of then:
  next        from start: run next
  pick        from next: check the candidates, in order
  wait        from next: no story can start now. Wait until a running story
              of the wave is settled, then run next. A ready story can be
              waiting for a place
  end         from start or next: every story is settled

The settle options, exactly one for each settle:
  --done                     the story's run reported done; reads its pull
                             request with gh pr view <name>
  --child <exit>             the story's child ended with <exit>, as lets
                             delegate step wait gave it; reads
                             .workspace/lets-go/<name>-story-report.json and
                             .workspace/lets-go/<name>-story-meta.txt
  --failed <step name>       with --reason <reason>: failed at a step
  --stopped <reason>         stopped for <reason>
  --taken <logins>           another session has the issue; the logins
                             joined by commas, such as octocat,hubot
  --blocked                  not built: blocked by its open blockers that
                             are not met
  --on-different-branches    not built: its open blockers are on different
                             branches

  --worktree <path>          with --done, --child, --failed or --stopped:
                             the story's worktree. A built or stacked
                             story's worktree is removed with git worktree
                             remove <path>, and its branch stays, when its
                             real path is inside
                             .workspace/lets-go/worktrees/. Any other line
                             ends with "; its worktree is at <path>"

Exit codes:
  0  the call succeeded
  1  the backlog cannot answer: stdout is the object lets backlog prints,
     such as error: no-backlog, with every secret redacted
  2  usage error: an unknown call; a missing or extra argument; a settle
     option missing or doubled; a --why other than packet or glossary;
     --worktree with a settle option that does not take it; no record, or
     a record for another epic; a story the record does not hold, or holds
     in another repository; a story settled already, or, for picked and
     skipped, one whose run has started; for stack, a story whose run has
     not started in this epic run; a child exit, or a needs-input report,
     that settles nothing; for start, an item that is not an epic or has
     no open sub-issue; for next, a lets config or a team section that is
     not valid, read before anything from GitHub or the backlog. stdout is
     empty
  4  a git or gh read failed, except in stack, which settles the story
     with a stopped: line and exits 0; a read gave something the call
     cannot use, such as an item with no open blocker for --blocked; or
     the record cannot be read, holds another version, or cannot be
     written. stdout is empty
Exit 2 and exit 4 print one line on stderr that starts lets go:. On any
exit but 0, the record is as it was before the call.`;


const GO_SHAPE_NAME_HELP = `
Names lets-go's shape step for one input, so the skill builds no name of
its own. Give exactly one of --issue and --idea.

For --issue <i>, the name is issue-<i>, with the key unchanged: only the
backlog provider reads a key.

For --idea <text>, the name is idea-<slug>-<hash>. The idea is cleaned
into words: split on white space, lower-cased, only letters and digits in
any script kept, and empty words dropped. <slug> is the first five words
joined with hyphens, cut to 50 code points. <hash> is the first 8
hexadecimal digits of the SHA-256 of all the words joined with spaces. An
idea retyped in another case or with other punctuation gets the same name.

It reads no file, starts no session and asks no resolver, so the same
input always gives the same line, in any folder.

stdout: one JSON line, { name, answers }. name is the shape step's name.
answers is .workspace/lets-go/<name>-shape-answers.yaml, the step's
answers file, relative to the repository root.

Exit codes:
  0  ok
  2  not exactly one of --issue and --idea, an option given twice, or an
     idea with no letter or digit in any script`;

const GO_CHANGE_NAME_HELP = `
Tells whether an issue's change name can still be built, or whether a
proposed change name is free, so that lets-shape gives an issue shaped
again after its pull request closed or merged a new change name. Give
exactly one of --issue and --name. It checks the options before it reads
anything, and changes no file, branch, backlog item or pull request.

For --issue <i>, it reads the issue. Its change name is the part of its
title before " — ", when that part is lower-case kebab-case, as lets go
request takes it; else null. For a change name, it reads the pull request
of that head branch, as gh pr view <name> finds it.

stdout: one JSON line, an object with four keys, in this order:
  issue         the issue's key, as lets backlog prints it
  name          the change name, or null
  pull-request  {"number":<n>,"url":<url>,"state":<state>}, with gh's
                state, or null when gh finds no pull request or name is
                null. gh is not asked when name is null
  rename        true when the pull request's state is CLOSED or MERGED,
                else false

For --name <name>, it checks four places: the pull request of that head
branch, in any state, as gh pr view <name> finds it; a branch <name> here,
with git branch --list; a branch <name> on origin, with git ls-remote
--heads origin; and the open issues whose title starts with "<name> — ",
from the backlog's title search, as lets backlog find searches.

stdout: one JSON line, an object with five keys, in this order:
  name           the name, as given
  pull-request   as for --issue, or null
  change-branch  {"here":<bool>,"origin":<bool>}: whether the branch <name>
                 exists here and on origin
  issues         each such open issue as {"key","label","title"}, or []
  usable         true only when pull-request is null, both change-branch
                 values are false, and issues is empty

Exit codes:
  0  ok; stderr is empty
  1  the backlog cannot answer: stdout is the object lets backlog prints,
     such as error: no-backlog
  2  usage error: neither or both of --issue and --name, an option given
     twice, or a name that is not lower-case kebab-case. stdout is empty
  4  a read failed: git or gh cannot start; not in a Git repository;
     git branch, git ls-remote or gh pr view fails for a reason other
     than finding no pull request, or gh pr view prints no number, url and
     state. stdout is empty, and stderr names the command and its error
Exit 2 and exit 4 print one line on stderr that starts lets go:.`;

// An option that takes one value, so a second use is a usage error rather
// than a silent override.
const once = (flag: string, message = `Give ${flag} only once.`) => (value: string, previous: string | undefined) => {
  if (previous !== undefined) throw new InvalidArgumentError(message);
  return value;
};

const GO_STEP_PROMPT_HELP = `
Prints the prompt for one step on stdout, ending in one newline. It
writes no file: lets-go sends stdout to the prompt file it gives lets
delegate step run. It reads neither the backlog nor the lets config, and
runs no command but git rev-parse --show-toplevel.

Every prompt but shape's names the change's schema, from --schema, and
the flow's schema, from the first schema: line of openspec/config.yaml
under the repository root.

The steps, the story run, and what each one takes:
  shape                  --branch, --questions, and --issue with --issue-url,
                         or --idea, with --searched when the search ran
  plan, review-plan,     --name, --issue, --issue-url, --schema, --route,
  build-contracts,       --questions
  build, test,
  review-build
  story                  the same, with --parent and --checkout

build-contracts is the build step's contracts round: its prompt runs
lets-build in its contracts round. It is no lets delegate intent, so
lets-go starts its session with lets delegate step run --for build.

Every step but shape, and story, takes --blocker, --blocker-branch and
--blocker-pr, all three or none. With them, the prompt holds a ## Stack
section.

The test step also takes --dispute-file <path>, for a dispute round: the
file holds the build agent's question about a test it disputes. A
relative path is taken from the working directory. The prompt then holds
a ## Dispute section, after ## Stack, with the file's text in a fenced
block. lets reads the file and writes none. Another step with
--dispute-file, a file lets cannot read, or one of only white space is a
usage error.

Only build takes --missed-by, --missed-work and --missed-evidence, all
three or none, for a repeated build: who found the work that an earlier
build missed, what is missing, and where the proof is. The prompt then
holds a ## Missed work section with the three facts, after ## Stack.

Only review-build takes --omit-code-review, a flag with no value, for a
change whose code review lets-go omitted. The prompt then holds a
## Omitted review section, which tells the step to run no code review.

Every prompt but story's names the installed writing reference,
which is this file under the repository root:
  ${WRITING_STANDARD}

Exit codes:
  0  the prompt is on stdout
  2  usage error: a missing or unknown step, a flag the step needs or does
     not take, a line break in any value but --idea, one or two of the
     three --missed- flags, a blank value in one, or the folder is not
     in a git repository, has no writing reference, or has no
     schema: line in openspec/config.yaml. stderr names the flag, the
     value or the path, and stdout is empty.`;

// --timeout-minutes: a whole number of minutes.
function wholeMinutes(value: string): number {
  if (!/^[1-9][0-9]*$/.test(value)) throw new InvalidArgumentError('Give a whole number of minutes.');
  return Number(value);
}

// --model: <family> or <family>/<model>, passed to the resolver unchanged.
function modelString(value: string): string {
  if (parseModel(value) === null) throw new InvalidArgumentError(`Give <family> or <family>/<model>, for a family of ${FAMILIES.join(', ')}.`);
  return value;
}
// --model, given one or more times, best first.
const modelOption = () => new Option('--model <family[/model]>', 'a model to run, such as gpt/gpt-6-luna, or a bare family for the harness\'s default; repeat it to rank more, best first')
  .argParser((value: string, previous: string[] = []) => [...previous, modelString(value)]).makeOptionMandatory();

// --for: what the session is for, one of the intents.
const forOption = () => new Option('--for <intent>', 'what the session is for')
  .choices(INTENTS).makeOptionMandatory();

// The release's version from its release.json, else 0.0.0-dev.
function version(): string {
  try {
    const release = JSON.parse(readFileSync(join(packageRoot, 'release.json'), 'utf8'));
    return typeof release.version === 'string' ? release.version : '0.0.0-dev';
  } catch {
    return '0.0.0-dev';
  }
}

function realDeps(): Deps {
  // Building an adapter does no I/O, so a command that asks none costs nothing.
  const resolverIo = realResolverIo();
  return {
    env: process.env,
    cwd: process.cwd(),
    packageRoot,
    resolvers: { t3: t3(resolverIo), cli: cli(resolverIo), subagent: subagent(resolverIo) },
    io: realIo(),
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  };
}

const program = new Command()
  .name('lets')
  .description('The lets-spec command.')
  .version(version())
  // Without this, the root parser reads --version or -V anywhere in argv,
  // even as the value of a subcommand's option, such as --idea '--version'.
  .enablePositionalOptions()
  .exitOverride();

program
  .command('sync')
  .usage('[--check]')
  .summary('set up a project for lets-spec, and keep it set up')
  .description('Set up a project for lets-spec, and keep it set up. The dev shell runs it each time it starts, and it is safe to run any number of times.')
  .option('--check', 'change nothing, and exit 1 if the project is out of date')
  .addHelpText('after', SYNC_HELP)
  .action(async ({ check }: { check?: boolean }) => {
    process.exitCode = await sync({ check: check === true }, realDeps());
  });

const delegate = program
  .command('delegate')
  .summary('run a prompt in a fresh session, through a resolver')
  .description('Run a prompt in a fresh session. A resolver makes the session; lets checks the result.')
  .addHelpText('after', DELEGATE_HELP);

// The options of step run, which step start takes too.
const stepRunOptions = (command: Command) => command
  .addOption(forOption())
  .requiredOption('--name <name>', 'a label for the session, normalized to lowercase kebab-case')
  .requiredOption('--prompt-file <path>', 'the file that holds the prompt')
  .addOption(new Option('--effort <effort>', 'how hard the session thinks').choices(EFFORTS).makeOptionMandatory())
  .addOption(new Option('--source-family <family>', 'for review-plan and review-build only: the model family that wrote the work').choices(FAMILIES))
  .addOption(modelOption())
  .option('--timeout-minutes <minutes>', `how long to wait (default: ${STEP_TIMEOUT_MINUTES} for a step, ${STORY_TIMEOUT_MINUTES} for a story, ${REVIEW_TIMEOUT_MINUTES.medium} for a reviewer, or ${REVIEW_TIMEOUT_MINUTES.high} at --effort high)`, wholeMinutes)
  .option('--answers-file <path>', 'the answers to the last report\'s questions, as a YAML list of question and answer pairs');

const stepCommand = delegate
  .command('step')
  .summary('run a prompt in a fresh session, and print its report')
  .description('Run a prompt in a fresh session, and print its report. The intent decides the kind of session.')
  .addHelpText('after', STEP_GROUP_HELP);

stepCommand
  .command('instructions')
  .summary('say what can run, and the selection of the role')
  .description('Ask the resolvers which models can run now, and give the selection that applies to the role. Starts no session.')
  .addOption(forOption())
  .addHelpText('after', INSTRUCTIONS_HELP)
  .action(async ({ for: intent }: { for: Intent }) => {
    process.exitCode = await instructions({ for: intent }, realDeps());
  });

stepRunOptions(stepCommand
  .command('run')
  .summary('run the session')
  .description('Run a prompt in a fresh session on the first model --model names that is not refused, wait for its final message, and print its report. A reviewer\'s session is read-only; any other may write files.'))
  // lets delegate step start gives it; a person never needs it.
  .addOption(new Option('--exit-file <path>', 'where to record the exit code').hideHelp())
  .addOption(new Option('--message <id>', 'an open message of the lets-go run to give to the session; repeat it for each message')
    .argParser((value: string, previous: string[] = []) => [...previous, value]))
  .option('--reason <text>', 'with --message: why the messages go to this session, on one line')
  .option('--new-session', 'with --message: start a new session, also when the earlier one can continue')
  .addHelpText('after', STEP_HELP)
  .action(async ({ model, message, ...options }: Omit<StepOptions, 'models' | 'messages'> & { model: string[]; message?: string[] }) => {
    process.exitCode = await step({ ...options, models: model, ...(message && { messages: message }) }, realDeps());
  });

stepRunOptions(stepCommand
  .command('start')
  .summary('run the step in the background, and return at once')
  .description('Run lets delegate step run in the background, with the same options, and return at once.'))
  .option('--checkout <path>', 'the checkout to run the step in (default: the working directory\'s)')
  .requiredOption('--report-file <path>', 'the file that takes the step\'s report, its stdout')
  .requiredOption('--meta-file <path>', 'the file that takes the step\'s record line, its stderr')
  .addHelpText('after', STEP_START_HELP)
  .action(async ({ model, ...options }: Omit<StartOptions, 'models'> & { model: string[] }) => {
    process.exitCode = await stepStart({ ...options, models: model }, realDeps());
  });

stepCommand
  .command('read')
  .summary('print the step report a final message ends with')
  .description('Read a session\'s final message from a file, and print its step report as lets delegate step run does. Starts no session.')
  .requiredOption('--message-file <path>', 'the file that holds the final message')
  .addHelpText('after', STEP_READ_HELP)
  .action(async (options: ReadOptions) => {
    process.exitCode = await stepRead(options, realDeps());
  });

stepCommand
  .command('save-prompt')
  .summary('save a reviewer\'s full prompt, for a subagent to run')
  .description('Save the prompt lets delegate step run would send to a reviewer, and print the path of the file. Starts no session.')
  .addOption(forOption())
  .requiredOption('--name <name>', 'the review\'s label, normalized to lowercase kebab-case')
  .requiredOption('--prompt-file <path>', 'the file that holds the prompt')
  .addHelpText('after', STEP_SAVE_PROMPT_HELP)
  .action(async (options: SavePromptOptions) => {
    process.exitCode = await savePrompt(options, realDeps());
  });

stepCommand
  .command('wait')
  .summary('wait for the next background step to end')
  .description('Wait until the next of the background steps --name names ends, and say which one it was.')
  .addOption(new Option('--name <name>', 'a background step lets delegate step start started; repeat it for each step')
    .argParser((value: string, previous: string[] = []) => [...previous, value]).makeOptionMandatory())
  .option('--timeout-minutes <minutes>', 'how long to wait (default: no limit)', wholeMinutes)
  .addHelpText('after', STEP_WAIT_HELP)
  .action(async ({ name, timeoutMinutes }: { name: string[]; timeoutMinutes?: number }) => {
    process.exitCode = await stepWait({ names: name, timeoutMinutes }, realDeps());
  });

const go = program
  .command('go')
  .summary('settings, records, messages, names, prompts and branch entry for the lets-go skill')
  .description('Read the settings and records the lets-go skill uses. Name its steps, print the prompts it gives them, and enter a run\'s branch.');

go
  .command('questions')
  .summary('print the default question mode')
  .description('Print the default question mode, from go.questions in the lets config.')
  .addHelpText('after', GO_QUESTIONS_HELP)
  .action(async () => {
    process.exitCode = await questions(realDeps());
  });

go
  .command('team')
  .summary('print the team guidance that applies to each role')
  .description('Print the selection and the instructions that apply to each role, from the team section of the lets config, each with its source.')
  .addHelpText('after', GO_TEAM_HELP)
  .action(async () => {
    process.exitCode = await team(realDeps());
  });

go
  .command('records')
  .argument('<name>', 'the change\'s name, which is also its branch')
  .summary('print each step\'s record, whether it is done, and what disagrees')
  .description('Print the record each step of a change left in Git and in its pull request, whether each step is done, and which records disagree, as one JSON line.')
  .addHelpText('after', GO_RECORDS_HELP)
  .action(async (name: string) => {
    process.exitCode = await records(name, realDeps());
  });

// --check and --choice take any value here: lets go choose-check checks them,
// so that error starts lets go:.
go
  .command('choose-check')
  .argument('<name>', 'the change\'s name, which is also its branch')
  .summary('record in the pull request whether a review runs or is omitted')
  .description('Record in the pull request of a change whether its plan review or its code review runs or is omitted, with the reason, and print the choice as one JSON line.')
  .requiredOption('--check <check>', 'the review: plan-review or code-review')
  .requiredOption('--choice <choice>', 'run or omit')
  .requiredOption('--reason <reason>', 'why, on one line')
  .addHelpText('after', GO_CHOOSE_CHECK_HELP)
  .action(async (name: string, options: ChooseCheckOptions) => {
    process.exitCode = await chooseCheck(name, options, realDeps());
  });

// Every argument and option is optional to commander: lets go assignments
// checks them, so each usage error names it after lets go:.
go
  .command('assignments')
  .usage('[<goal>] [--start | --wait [--timeout-minutes <n>] | --end]')
  .argument('[words...]', 'the goal: the run\'s issue key or the idea\'s shape name (default: the goal of this checkout\'s run)')
  .summary('start, print, wait on or end the assignment record of a lets-go run')
  .description('Print the assignment record of a goal, the file in which lets keeps every assignment and message of one lets-go run, as one JSON line. --start begins a run on the goal, --wait waits until no assignment runs, and --end closes the record.')
  .option('--start', 'begin or continue the run on the goal, and write the pointer')
  .option('--wait', 'wait until no assignment of the goal runs')
  .option('--timeout-minutes <n>', 'with --wait: how long to wait (default: no limit)')
  .option('--end', 'close the record')
  .addHelpText('after', GO_ASSIGNMENTS_HELP)
  .action(async (words: string[], options: Omit<AssignmentsOptions, 'words'>) => {
    process.exitCode = await assignments({ words, ...options }, realDeps());
  });

// Every argument and option is optional to commander: lets go message checks
// them, and commander's own errors start lets go: too.
const messageCommand = go
  .command('message')
  .summary('write a message to a delegate, or settle one')
  .description('Write a message from the coordinator of a lets-go run to a delegate, or record what the coordinator did with a message that it does not pass on.')
  .configureOutput({ outputError: (text, write) => write(text.replace(/^error: /, 'lets go: ')) })
  .addHelpText('after', GO_MESSAGE_HELP);

messageCommand
  .command('write')
  .usage('--to <role> --text-file <path> [--answers <id> | --replaces <id>]')
  .summary('record a message from the coordinator')
  .description('Record a message from the coordinator to a role, and print its id as one JSON line.')
  .option('--to <role>', 'the role that it is for (required)')
  .option('--text-file <path>', 'the file that holds the text (required)')
  .option('--answers <id>', 'the message that it replies to')
  .option('--replaces <id>', 'the open message that it replaces')
  .addHelpText('after', GO_MESSAGE_WRITE_HELP)
  .action(async (options: WriteOptions) => {
    process.exitCode = await messageWrite(options, realDeps());
  });

messageCommand
  .command('settle')
  .usage('<id> --result <result> --reason <reason>')
  .argument('[words...]', 'the id of an open message')
  .summary('record the result of a message')
  .description('Record what the coordinator did with an open message, and print the result as one JSON line.')
  .option('--result <result>', 'answered, no-work, decided or raised (required)')
  .option('--reason <reason>', 'why, on one line (required)')
  .addHelpText('after', GO_MESSAGE_SETTLE_HELP)
  .action(async (words: string[], options: Omit<SettleOptions, 'words'>) => {
    process.exitCode = await messageSettle({ words, ...options }, realDeps());
  });

// Every argument and flag is optional to commander: lets go request checks
// them, so each usage error names the flag or the arguments after lets go:.
go
  .command('request')
  .usage('[--start <commit>] [--exclude <keys>] [-- <request>]')
  .argument('[request...]', 'the rest of the request, as one argument after --')
  .summary('print where a lets-go run starts, and why it stops')
  .description('Print where a lets-go run starts: the checkout, what the request names, the run\'s issue with its blockers, the change\'s branch and pull request, or the ready candidates, and why the run cannot continue, as one JSON line.')
  .option('--start <commit>', 'the start an earlier lets go request of the same run printed')
  .option('--exclude <keys>', 'for next: leave these items out of candidates, such as 149')
  .addHelpText('after', GO_REQUEST_HELP)
  .action(async (words: string[], options: { start?: string; exclude?: string }) => {
    process.exitCode = await request({ words, ...options }, realDeps());
  });

// Every argument and flag is optional to commander: lets go enter checks
// them, so each usage error names the flag or the arguments after lets go:.
go
  .command('enter')
  .usage('<i> --name <name> --schema <schema> [--start <commit>] [--base <ref>] [--worktree]')
  .argument('[keys...]', 'the issue\'s key, as lets backlog prints it')
  .summary('claim the run\'s issue and enter the change\'s branch or worktree')
  .description('Claim a lets-go run\'s issue when its branch does not exist, and enter the change\'s branch, or an epic run story\'s worktree, as one JSON line. A failure after a write undoes only what this call made.')
  .option('--name <name>', 'the change\'s name, which is also its branch (required)')
  .option('--schema <schema>', 'the schema the run\'s route picked (required)')
  .option('--start <commit>', 'the start that lets go request printed')
  .option('--base <ref>', 'for a stacked story, the ref to create the branch from')
  .option('--worktree', 'enter the branch in the story\'s own worktree, for an epic run')
  .addHelpText('after', GO_ENTER_HELP)
  .action(async (keys: string[], options: Omit<EnterOptions, 'keys'>) => {
    process.exitCode = await enter({ keys, ...options }, realDeps());
  });

// Every argument and option is optional to commander, and each option
// keeps every value given: lets go epic checks them, so each usage error
// names the call or the option after lets go:. A call name it does not
// know reaches the epic action, and commander's own errors start lets go:
// too.
const each = (value: string | undefined, previous: (string | null)[] = []) => [...previous, value ?? null];
const epicCommand = go
  .command('epic')
  .usage('<call> <parent> [<story>] [options]')
  .argument('[words...]', 'the call and its arguments')
  .summary('keep an epic run\'s record, and give its story lines')
  .description('Keep the record of a lets-go epic run, one call for each event of the run, and give each story\'s state and line as one JSON line.')
  .configureOutput({ outputError: (text, write) => write(text.replace(/^error: /, 'lets go: ')) })
  .addHelpText('after', GO_EPIC_HELP)
  .action(async ([call, ...words]: string[]) => {
    process.exitCode = await epic({ call, words }, realDeps());
  });

const epicCall = (call: string, usage: string, summary: string) => epicCommand
  .command(call)
  .usage(usage)
  .argument('[words...]', 'the epic\'s key, then the story\'s key where the call takes one')
  .summary(summary)
  .description(`${summary[0].toUpperCase()}${summary.slice(1)}, as lets go epic --help says.`);

const epicAction = (call: string) => async (words: string[], options: Omit<EpicOptions, 'call' | 'words'>) => {
  process.exitCode = await epic({ call, words, ...options }, realDeps());
};

epicCall('start', '<parent>', 'start the epic run\'s record afresh, and settle what an earlier run finished')
  .action(epicAction('start'));

epicCall('next', '<parent>', 'give the stories of the current wave that can start now')
  .action(epicAction('next'));

epicCall('picked', '<parent> <story>', 'record that the epic run picked a story')
  .action(epicAction('picked'));

epicCall('skipped', '<parent> <story> --why <why>', 'record that the epic run skipped a candidate')
  .option('--why <why>', 'packet or glossary', each)
  .action(epicAction('skipped'));

epicCall('stack', '<parent> <story>', 'decide whether the story the epic run just picked stacks on a blocker\'s branch')
  .action(epicAction('stack'));

epicCall('settle', '<parent> <story> <option> [--worktree <path>]', 'give a story its line')
  .option('--done', 'the story\'s run reported done', each)
  .option('--child <exit>', 'the story\'s child ended with this exit code', each)
  .option('--failed <step name>', 'the story\'s run failed at this step, with --reason', each)
  .option('--reason <reason>', 'with --failed: why the step failed', each)
  .option('--stopped <reason>', 'the story\'s run stopped for this reason', each)
  .option('--taken <logins>', 'another session has the issue: its logins, joined by commas', each)
  .option('--blocked', 'not built: blocked by its open blockers that are not met', each)
  .option('--on-different-branches', 'not built: its open blockers are on different branches', each)
  .option('--worktree <path>', 'with --done, --child, --failed or --stopped: the story\'s worktree', each)
  .action(epicAction('settle'));

epicCall('lines', '<parent>', 'give every story line settled so far')
  .action(epicAction('lines'));

// --base is optional to commander, so a missing flag exits 2 from run.
go
  .command('test-ownership')
  .summary('print the test writer\'s commits and files, and later commits that change them')
  .description('Print the test writer\'s commits since a base, the files they added or modified, and each later commit that changes one of those files, as one JSON line.')
  .option('--base <ref>', 'the branch or commit this branch started from, such as main (required)')
  .addHelpText('after', GO_TEST_OWNERSHIP_HELP)
  .action(async (options: { base?: string }) => {
    process.exitCode = await testOwnership(options.base, realDeps());
  });

go
  .command('shape-name')
  .usage('--issue <i> | --idea <text>')
  .summary('print the shape step\'s name and answers file')
  .description('Print the name of lets-go\'s shape step for an issue or an idea, and the path of its answers file.')
  .option('--issue <i>', 'the issue\'s key, as lets backlog prints it', once('--issue'))
  .option('--idea <text>', 'the idea in the user\'s words', once('--idea'))
  .addHelpText('after', GO_SHAPE_NAME_HELP)
  .action(async (options: ShapeNameOptions) => {
    process.exitCode = await shapeName(options, realDeps());
  });

// Both options are optional to commander: lets go change-name checks that
// exactly one is given. Commander's own errors, such as an option given
// twice, start lets go: too, and name both options. They print no
// "Did you mean" line, because the help promises one line on stderr.
go
  .command('change-name')
  .usage('--issue <i> | --name <name>')
  .summary('print whether a change name can still be built, or is free')
  .description('Print whether an issue\'s change name can still be built, or whether a proposed change name is free, as one JSON line.')
  .option('--issue <i>', 'the issue\'s key, as lets backlog prints it', once('--issue', 'Give one of --issue and --name, once.'))
  .option('--name <name>', 'a proposed change name, in lower-case kebab-case', once('--name', 'Give one of --issue and --name, once.'))
  .showSuggestionAfterError(false)
  .configureOutput({ outputError: (text, write) => write(text.replace(/^error: /, 'lets go: ')) })
  .addHelpText('after', GO_CHANGE_NAME_HELP)
  .action(async (options: ChangeNameOptions) => {
    process.exitCode = await changeName(options, realDeps());
  });

// Every flag is optional to commander: lets go step-prompt checks them
// against the step, so each usage error names the flag after lets go:.
go
  .command('step-prompt')
  .summary('print the prompt for a lets-go step')
  .description('Print the prompt for one step of a lets-go run, or for an epic run\'s story run, from the values given as flags.')
  .option('--for <step>', 'the step, or story for a story run: shape, plan, review-plan, build-contracts, build, test, review-build or story')
  .option('--name <name>', 'the change, which is also its branch (plan, review-plan, build-contracts, build, test, review-build, story)')
  .option('--issue <i>', 'the issue\'s key, as lets backlog prints it (every step and story; for shape, this or --idea)')
  .option('--issue-url <issue-url>', 'the issue\'s URL (every step, and story, that takes --issue)')
  .option('--branch <start-branch>', 'the branch the run started on (shape)')
  .option('--idea <idea>', 'the idea, word for word, when there is no issue yet (shape)')
  .option('--searched', 'the open issues were searched for the idea, and none is the same work (shape, with --idea)')
  .option('--parent <parent>', 'the epic\'s key (story)')
  .option('--checkout <path>', 'the story\'s worktree (story)')
  .option('--schema <schema>', 'the change\'s schema (plan, review-plan, build-contracts, build, test, review-build, story)')
  .option('--route <route line>', 'the route line, word for word (plan, review-plan, build-contracts, build, test, review-build, story)')
  .option('--questions <mode>', 'the question mode, ask or auto (every step and story)')
  .option('--blocker <blocker>', 'for a stacked story, the blocker\'s key (every step but shape, and story)')
  .option('--blocker-branch <blocker-branch>', 'for a stacked story, the blocker\'s branch (every step but shape, and story)')
  .option('--blocker-pr <blocker-pr>', 'for a stacked story, the blocker\'s pull request number (every step but shape, and story)')
  .option('--dispute-file <path>', 'for a dispute round, the file that holds the build agent\'s question about the disputed test (test)')
  .option('--missed-by <who>', 'for a repeated build, who found the missed work (build)')
  .option('--missed-work <what>', 'for a repeated build, what is missing (build)')
  .option('--missed-evidence <evidence>', 'for a repeated build, where the proof of the missed work is (build)')
  .option('--omit-code-review', 'lets-go omitted the code review, so the step runs none (review-build)')
  .addHelpText('after', GO_STEP_PROMPT_HELP)
  .action(async (options: Record<string, string | boolean | undefined>) => {
    const flags: StepPromptOptions = { for: options.for as string | undefined };
    for (const flag of STEP_PROMPT_FLAGS) flags[flag] = options[flag.replace(/-(.)/g, (_, letter: string) => letter.toUpperCase())];
    process.exitCode = await stepPrompt(flags, realDeps());
  });

// lets backlog parses its own arguments, so its help and usage errors come
// from the same place its tests drive. The entry below hands it every word
// after backlog before the root parser runs, so a word such as --version or
// -- is a search word; this registration only lists it in lets --help.
program
  .command('backlog')
  .summary('read and claim work on the repository\'s backlog')
  .description('Read, claim and complete work on the repository\'s backlog: ready, item, find, key, claim, release and complete. Each prints one JSON object.')
  .usage('<ready|item|find|key|claim|release> [args]')
  .helpOption(false)
  .allowUnknownOption()
  .allowExcessArguments()
  .argument('[args...]')
  .addHelpText('after', BACKLOG_HELP)
  .action(async () => {
    process.exitCode = await backlog(process.argv.slice(3), realDeps());
  });

if (process.argv[2] === 'backlog') {
  process.exitCode = await backlog(process.argv.slice(3), realDeps());
} else {
  try {
    await program.parseAsync(process.argv);
  } catch (error) {
    if (!(error instanceof CommanderError)) throw error;
    process.exitCode = error.exitCode === 0 ? 0 : 2;
  }
}

// The command has answered, so exit once its output is written. A WebSocket
// closed while its server stays silent would otherwise hold the process open
// until the server answers the close.
await Promise.all([process.stdout, process.stderr].map((stream) => new Promise((written) => stream.write('', written))));
process.exit();
