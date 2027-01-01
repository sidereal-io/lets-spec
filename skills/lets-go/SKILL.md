---
name: lets-go
description: Use when the user wants a story, bug or chore, or an idea in words, built end to end to a pull request ready for review; wants the next story; wants to carry on the change on the current branch; says lets-go; or runs it again after a run stopped. It runs each step in a fresh session.
---

# Let's go

Take one story, bug or chore to a pull request ready for review, in one
run. Start from its issue number, from an idea in words, or from
nothing, which takes the next ready issue. The run claims the issue in
this session. Then each [step](references/terms.md#step) runs in a
fresh session: shape when the issue needs it, then plan, review plan,
build and review build. On the standard flow, this session
[chooses](#choose-the-checks) whether the plan review and the code
review run. When the
change's delta specs add, change or remove a requirement, build runs in
two [build rounds](references/terms.md#build-round), each in a fresh
session: build contracts, the contracts round, then build, the code
round. For the same changes, and only
while no task is ticked, the test step runs between the two, in a fresh
session too: it commits failing tests from the specs and
the contracts, and the code round makes them pass. The test step also
runs for a change whose issue's Kind is Bug, as `lets go records`
decides, even when there is no contracts round: it commits a failing
test that reproduces the bug from its bug report, and the code round
fixes the bug until that test passes. An idea too
large for one issue runs discovery in the shape step, and the run builds
every story discovery files, as an epic run on the parent. A step never
asks the user: it ends with a
[step report](references/terms.md#step-report). This session answers
the step's questions or asks the user, as the
[question mode](references/terms.md#question-mode) says.
"You" is the agent that runs this skill, and "the user" is the person
who asked for the run. Run every command below from the repo root.

A run can stop before it finishes. Run `lets-go` again to go on. It
reads from Git and GitHub which steps are done. What the new run does
depends on where you run it, and on why the last run stopped:

- **On the change's branch:** it finds the issue from the branch's
  name, prints a dated line for each step already done, and goes on
  from the first unfinished step.
- **In a
  [checkout at the default branch](references/terms.md#checkout-at-the-default-branch),
  with the issue number:** it finds the change's branch, here or on
  `origin`, switches to it, and goes on the same way. It does not claim the issue again.
- **In a checkout at the default branch, with an epic's number:** it
  starts the epic run again. It gives each story whose pull request is
  ready, merged or closed its line, resumes each story this user
  started, and builds the rest.
- **In a checkout at the default branch, with nothing:** it does not
  resume. It picks the next ready issue, and a claimed issue is never
  ready. To resume, give the issue number, or run it on the change's
  branch.
- **After a failed step:** the run that failed never runs that step
  again. A new run starts it afresh, in a new session, with the answers
  given so far. A failed shape step has no branch: the run says to run
  `lets-shape` on the idea or the issue.
- **After the pull request is merged or closed:** there is nothing to
  resume, and the run stops.

In questions and progress reports, keep the fixed report formats below,
and explain their evidence and reasons in plain words.

## The run at a glance

Start at [Read the settings](#read-the-settings). The table below shows
the route through the run; each linked part gives its detailed actions.
A run goes through these parts, in this order.
[Start from an idea](#start-from-an-idea),
[Run the shape step](#run-the-shape-step) and
[Run the epic](references/epic-run.md#run-the-epic) run only when the
request or the
[packet](references/terms.md#packet) needs them.
[Run the epic](references/epic-run.md#run-the-epic) runs only in an epic
run, when the run's
issue is an epic. An epic run builds the stories of one wave at the
same time, as many as `team.limit` in the lets config allows, each in a
git worktree of its own, and starts the next wave once every story of
this one is settled. Each part runs in this session. A part is not a
step, and has no step report. The shape step that [Run the shape step](#run-the-shape-step) runs is a
step, and has a report.

Some parts run a [procedure](references/terms.md#procedure), a section
under [Procedures](#procedures). A part or another procedure runs it,
and it returns its result to what ran it.
[Find the source of demand](#find-the-source-of-demand) finds the run's
issue: the one the user named, the one an idea's words describe, or
`next`. `next` is the first ready issue on the backlog, as that
procedure ranks it.

| Part | What it does | Runs in | Next | Stops when |
|---|---|---|---|---|
| [Read the settings](#read-the-settings) | Reads the default question mode, the team guidance, and the current branch in a story run's child | this session | [Read the request](#read-the-request) | `lets go questions` or `lets go team` fails |
| [Read the request](#read-the-request) | Takes a question mode word off the request, and runs `lets go request`, which reads the checkout, the request, and the issue or the ready candidates. Asks the user about the mode word only when it sits beside an idea. Starts the run's [assignment record](references/terms.md#assignment-record) | this session | [Check the issue](#check-the-issue), or [Start from an idea](#start-from-an-idea) for an idea; [Take up the story run](references/story-run.md#take-up-the-story-run) in a story run's child | `lets go request` prints a `stop` or fails, `lets go shape-name` rejects an idea, `lets go assignments` fails, or [Find the source of demand](#find-the-source-of-demand) returns `nothing-ready` |
| [Start from an idea](#start-from-an-idea) | Resumes a discovery of the idea, or searches for an issue that is the same work | this session | [Check the issue](#check-the-issue) for the same work; otherwise [Run the shape step](#run-the-shape-step) | Never |
| [Check the issue](#check-the-issue) | Reads the blockers, looks for the change's branch, finds the source of demand, confirms the packet and prints shape's line | this session | [Run the shape step](#run-the-shape-step) when the packet needs shaping, the epic is empty or its discovery stopped, and shape can run; [Run the epic](references/epic-run.md#run-the-epic) for any other epic in a checkout at the default branch, after `lets go epic stack` settles a story, or when a stop ends a story's run; otherwise [Route](#route) | `lets go request` prints a `stop`, except `blocked` for a story an epic run picked, or fails; [Find the source of demand](#find-the-source-of-demand) returns `unresolved`; [Confirm the packet](#confirm-the-packet) returns `epic` outside a checkout at the default branch, or `needs-shape` when shape cannot run; or the epic is a finished epic, or an epic with no stories after shaping, or its discovery stopped when shape cannot run |
| [Run the shape step](#run-the-shape-step) | Runs `lets-shape` on the idea or the issue | this session; its step runs in a fresh one | [Check the issue](#check-the-issue) | The discovery map has edits of its own, or the step fails or asks a settled question again |
| [Run the epic](references/epic-run.md#run-the-epic) | Starts or goes on with an epic run: picks the epic's next ready story, waits for the children of a wave, or ends the epic run | this session | [Check the issue](#check-the-issue) with the picked story; [End of the run](#end-of-the-run) when no story is left | `lets delegate step wait` fails, so the epic run cannot wait for its children, or an epic call, such as `lets go epic next`, fails |
| [Route](#route) | Prints the route line, and keeps the change's schema | this session | [Enter the branch](#enter-the-branch) | Never |
| [Enter the branch](#enter-the-branch) | Runs `lets go enter`, which claims the issue and creates the branch, or enters the branch and brings it up to date, and reads the schema. In an epic run, it enters the branch in the story's own worktree instead | this session | [Set the question mode](#set-the-question-mode); [Read the request](#read-the-request) after a lost claim; [Run the epic](references/epic-run.md#run-the-epic) after a lost claim in an epic run, or when a stop ends a story's run | [Glossary preflight](references/glossary-handoff.md#glossary-preflight) returns `unresolved` or `checkpoint-failed`; `lets go enter` fails, or stops with any reason but `taken`, or with `taken` for a named issue or for the third time outside an epic run; `lets go team` fails on a branch that existed; the import returns `import-failed`; or the epic-run map commit returns `commit-failed` or `restore-failed` |
| [Set the question mode](#set-the-question-mode) | Picks `ask` or `auto`, and says why | this session | [Give out the work](#give-out-the-work); [Start the story run](references/epic-run.md#start-the-story-run) in an epic run | Never |
| [Give out the work](#give-out-the-work) | Reads the records, chooses the reviews, then gives each step that is not done to a [delegate](references/terms.md#delegate) | this session; its step runs in a fresh one | [End of the run](#end-of-the-run); [Run the epic](references/epic-run.md#run-the-epic) in an epic run, also when a stop ends a story's run; [End the story run](references/story-run.md#end-the-story-run) in a story run's child, also when the loop stops | The records disagree, the pull request is merged or closed, a step fails, reports done or needs-input when the records say otherwise, or asks a settled question again, a dispute round fails, or a choice of a review is not recorded or does not stand |
| [End of the run](#end-of-the-run) | Prints the pull request's URL, or each story's line in an epic run, and closes the assignment record | this session | Nothing: the run is over | Always |

Any part also stops when a `lets backlog` command, `lets go request` or
an epic call, such as `lets go epic next`, returns an error, as
[Backlog errors](#backlog-errors) says. In an epic run, a stop while
the run is on a story ends only its story's run, as
[A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run)
says. A stop between stories, such as an error in a pick, still ends
the epic run.

## Placeholders

A name in angle brackets is a placeholder. Each one stands for one
thing, the same everywhere in this skill. Fill it in from where the run
sets it.

`lets backlog` names each item by its `key` field, and shows it by
its `label` field: `149` and `#149` on GitHub. In anything shown to a person,
`#<i>`, `#<parent>`, `#<story>` and `#<blocker>` stand for the item's
`label` field: a printed line, a question, or text written in an issue. In a
command, `<i>`, `<parent>` and `<story>` stand for its `key` field. With the
GitHub backlog provider, the label is `#` and the number, so each line
reads as it always has.

| Placeholder | What it stands for | Where the run sets it |
|---|---|---|
| `<i>` | The run's issue, as its key: the key the user named, the issue `next` or [Run the epic](references/epic-run.md#run-the-epic) picked, or the issue or parent a shape step shaped. Or, inside `next`, the candidate it is checking | [Read the request](#read-the-request), the shape step's report, or `next`, for each candidate |
| `<issue-url>` | The URL of `<i>` | [Check the issue](#check-the-issue), from the `url` field of the `issue` key of the blocker read |
| `<parent>` | A parent issue, as its key: an epic that discovery filed, a discovery in progress, or the epic of an epic run | The shape report's `epic` line, [Find the input's discovery](references/shape.md#find-the-inputs-discovery), or, for an epic run, [Check the issue](#check-the-issue) before [Run the epic](references/epic-run.md#run-the-epic) |
| `<story>` | One story, as its key: a story that a shape step's report names, or a story of an epic run | Each `story` line of the shape report, or [Run the epic](references/epic-run.md#run-the-epic), for the story it picks or settles |
| `<blocker>` | An open issue that blocks a story, as its key. For a stacked story, the blocker it stacks on | The story's `blockedBy` field, from the blocker read in [Check the issue](#check-the-issue), or, for a stacked story, the `blocker` key of the `stack` key that `lets go epic stack` prints there |
| `<blocker-branch>` | A met blocker's branch, the head branch of its pull request. For a stacked story, the branch it stacks on | [Check the issue](#check-the-issue), from the `blocker-branch` key of the `stack` key that `lets go epic stack` prints |
| `<blocker-pr>` | The number of a stacked story's blocker's pull request | [Check the issue](#check-the-issue), from the `blocker-pr` key of the `stack` key that `lets go epic stack` prints |
| `<step name>` | A step's name in plain words, as its `Failed` line names it, such as `review build` | [A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run), from the failed step, or, in a story run's child, [Story run](references/story-run.md), from the step the loop is on |
| `<paths>` | The changed discovery maps, one path each | [Commit the discovery map](references/shape.md#commit-the-discovery-map), from its `git status` command |
| `<name>` | The change's name: the part of `<i>`'s title before ` — `. On a change's branch, it is `<branch>` | [Check the issue](#check-the-issue), from the `name` key of `lets go request`. After a shape step, [Check the issue](#check-the-issue) sets it again from the shaped issue's title |
| `<branch>` | The branch the run started on, when the checkout is not at the default branch. In a story run's child, the branch it started on, whatever it is | [Read the request](#read-the-request), from the `branch` key of `lets go request`; in a story run's child, [Read the settings](#read-the-settings), from `git branch --show-current` |
| `<default>` | The repository's default branch | [Read the request](#read-the-request), from the `default` key of `lets go request` |
| `<start-branch>` | The branch the run started on, whatever it is: `<default>`, or the branch of a checkout at the default branch on a branch of its own, such as `t3/d0dcada9`, or `HEAD` on a detached HEAD. The shape step's prompt names it | [Read the request](#read-the-request), from the `branch` key of `lets go request` |
| `<start>` | The full commit that HEAD and `origin/<default>` shared when `lets go request` decided the checkout. It is set only in a checkout at the default branch on a branch of its own, and it stays the same for the whole run | [Read the request](#read-the-request), from the `start` key of `lets go request` |
| `<path>` | A story's git worktree in an epic run: `.workspace/lets-go/worktrees/<name>` in the epic run's checkout for a worktree the epic run creates, or the path `git worktree list --porcelain` prints for one it reuses | [Enter the branch](#enter-the-branch), from the `path` key that `lets go enter` prints |
| `<goal>` | The run's goal, which names its [assignment record](references/terms.md#assignment-record): `<i>` when [Read the request](#read-the-request) found an issue, the epic's key included, or `<shape-name>` for an idea. It stays the same for the whole run, also after a shape step creates the idea's issue | [Read the request](#read-the-request) |
| `<shape-name>` | The shape step's name: the `name` that `lets go shape-name` prints for the step's input | [Read the request](#read-the-request) for an idea, [Check the issue](#check-the-issue) for an issue, [Find the input's discovery](references/shape.md#find-the-inputs-discovery) for the input an epic's `Input:` line names, and [Read the report](#read-the-report) for the inputs whose answers it removes |
| `<claim>` | The unique token of this session's claim, kept for [Import the glossary checkpoint](references/glossary-handoff.md#import-the-glossary-checkpoint) to release | [Enter the branch](#enter-the-branch), from the `claim` key that `lets go enter` prints |
| `<idea>` | The idea, in the user's words | [Read the request](#read-the-request), or, for an epic's stopped discovery, the epic's `Input:` line in [Find the input's discovery](references/shape.md#find-the-inputs-discovery) and [Run the shape step](#run-the-shape-step) |
| `<request>` | The rest of the request, after the question mode word is taken off, which `lets go request` reads | [Read the request](#read-the-request) |
| `<step>` | One step or the contracts round, as `--name`, file names and `lets go records` name it: `shape`, `plan`, `review-plan`, `build-contracts`, `test`, `build` or `review-build`. A review step's own session and the contracts round run with `<for>`, not `<step>` | [Give out the work](#give-out-the-work), from the `step` of the entry it gives out, or `shape` in [Run the shape step](#run-the-shape-step) |
| `<for>` | The `--for` value that starts a session: for a step's own session, never `review-plan` or `review-build` | [Give out the work](#give-out-the-work), from the `for` of the entry it gives out; `shape` in [Run the shape step](#run-the-shape-step); `test` in [Run a dispute round](#run-a-dispute-round); `story` in [Start the story run](references/epic-run.md#start-the-story-run) |
| `<session>` | A session label, which names the session and its files | [Give out the work](#give-out-the-work), from the `session` of the entry it gives out; `<shape-name>-shape` for shape, in [Run the shape step](#run-the-shape-step); [Start the round](#start-the-round) for a dispute round; `<name>-story` in [Start the story run](references/epic-run.md#start-the-story-run) |
| `<mode>` | The question mode, `ask` or `auto` | [Set the question mode](#set-the-question-mode), or [Run the shape step](#run-the-shape-step), before shape. In a story run's child, [Take up the story run](references/story-run.md#take-up-the-story-run), from the story prompt |
| `<schema>` | The change's schema | [Enter the branch](#enter-the-branch), from the `schema` key that `lets go enter` prints. In a story run's child, [Take up the story run](references/story-run.md#take-up-the-story-run), from the story prompt |
| `<route line>` | The line [Route](#route) prints | [Route](#route), from the `line` of the `route` key. In a story run's child, [Take up the story run](references/story-run.md#take-up-the-story-run), from the story prompt |
| `<title>` | The title of the issue the line names | The command or report line that names the issue |
| `<test>` | The name of a test that the build agent disputes | [Run a dispute round](#run-a-dispute-round), from the `test` of the question's `dispute` |
| `<file>` | The file of that test | [Run a dispute round](#run-a-dispute-round), from the `file` of the question's `dispute` |
| `<question>` | The build agent's question about that test, word for word | [Run a dispute round](#run-a-dispute-round), from the question's `question` |
| `<reason>` | Why a step failed, or why a dispute round failed, or the test writer's reason for keeping a disputed test, or, in an epic run, why a story's walk stopped, as its settle passes it | [The step lines](#the-step-lines), from a `failed` report's `reason`, or from [Read the report](#read-the-report) when a `done` or `needs-input` report fails its check. For a dispute round, [Run a dispute round](#run-a-dispute-round), from the round's report. In an epic run, [A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run), from what the stop said |
| `<first>` | The first model of the ranked options | The `lets-choose-model` skill's result, in [Run a step](#run-a-step) or [Start the story run](references/epic-run.md#start-the-story-run) |
| `<second>` | The second model of the ranked options | The `lets-choose-model` skill's result, in [Run a step](#run-a-step) or [Start the story run](references/epic-run.md#start-the-story-run) |
| `<assignment>` | The work that one [assignment](references/terms.md#assignment) line names: a step or build round in plain words, as its `Done` line names it, `dispute round`, or `story #<i>` | [Run a step](#run-a-step), [Run a dispute round](#run-a-dispute-round), or [Start the story run](references/epic-run.md#start-the-story-run) and [Relay a story run's questions](references/epic-run.md#relay-a-story-runs-questions) |
| `<models>` | The models that one assignment line names: the session's models, best first, joined with `, `, or `a subagent of this session` | [Run a step](#run-a-step), from the `lets-choose-model` skill's result, or [Run a step in a subagent](references/subagent.md#run-a-step-in-a-subagent) |
| `<kebab-name>` | The part of an issue title before ` — `, in `lets-shape`'s template | The issue's title |
| `<one-line outcome>` | The part of an issue title after ` — `, in `lets-shape`'s template | The issue's title |

## Backlog errors

The run reads the backlog where it starts through `lets go request`,
claims it through `lets go enter`, reads it elsewhere through
`lets backlog`, and lists the
discovery parents of
[Find the input's discovery](references/shape.md#find-the-inputs-discovery)
with `lets backlog parents`. Each `lets backlog` command prints one JSON
object. When the object
holds the `error` field, the backlog cannot answer. `lets go request`
and `lets go enter` print the same object, and exit 1.

When `lets go request` or `lets go enter` exits 4, a read failed, and
its stderr names it. When it exits 2, the call was wrong. Either way, show its stderr, and stop,
claiming nothing and running no step.

An epic call, such as `lets go epic next` or `lets go epic settle`,
that exits 1, 2 or 4 ends the epic run, wherever it is: it is a stop
between stories, never only a story's run. On exit
1, act on the error it prints, as below. On exit 2 or 4, show its
stderr. After a failed `lets go epic settle`, settle no other story and
start none: name each child that still runs, with its worktree, run
`lets go epic lines <parent>`, print its `print` when it exits 0, and
stop. After any other failed call, stop as a stop between stories does,
below.

On an error, stop: claim nothing more, and run no step. In an epic run, while the run is on a story, this
stop ends only its story's run, as
[A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run)
says. A stop between stories, such as an error in a pick, still ends
the epic run. When children of the wave run at that stop, first wait for
each, as [Wait for the wave](references/epic-run.md#wait-for-the-wave)
says, and settle its story, with the exception at the end of *Settle the
story whose run ended* in
[Run the epic](references/epic-run.md#run-the-epic).
Say what the error is:

- **`error: no-backlog`:** no Project is linked to the repository. Say to run
  the `lets-setup-backlog` skill.
- **`error: several-backlogs`:** list each Project's `title` field and
  `url` field from its `projects` field, and ask the user to unlink the extras. Never pick one
  yourself.
- **Any other error,** such as `error: backend-failed` when the
  backlog provider's tool fails, or `error: unknown-backlog-provider`:
  show its `message` field.
  When it carries the `claim` field, show the token. The user can run
  `lets backlog release <i> --claim <claim>`. Say the issue may still
  list you as an assignee, or hold your claim comment. Do not retry.

Each part and procedure that runs a `lets backlog` command,
`lets go request` or `lets go enter` links here for its errors.

## Read the settings

Read the user's default question mode. Run this once, before anything
asks the backlog:

```bash
lets go questions
```

It prints one JSON line, such as `{"questions":"auto"}`. Keep its
`questions` for the whole run: `ask`, `auto`, or `null` when the
`lets` config sets none. If it exits non-zero, show the user its
stderr and stop: claim nothing, and run no step.

Then read the team guidance:

```bash
lets go team
```

If it exits non-zero, show its stderr and stop in the same way. When its
`line` is not `null`, print it as it is. The guidance changes no step,
skips no check and gives no permission.

When the request starts with `You run a story run of a lets-go epic run:`,
this session is a story run's child. Run `git branch --show-current`,
and keep what it prints as `<branch>`. Run no `lets go request`:
[Take up the story run](references/story-run.md#take-up-the-story-run)
checks only that `<branch>` is `<name>`.

Next: [Read the request](#read-the-request).

## Read the request

When the request starts with
`You run a story run of a lets-go epic run:`, this session is a story
run's child: go to
[Take up the story run](references/story-run.md#take-up-the-story-run),
and read nothing else here. An epic run wrote that request, and has
claimed the story already. Otherwise, go on below.

Read the request. A leading or trailing `ask` or `auto` may name the
question mode. Take that word off, and keep it until the table below
says what it is. `<request>` is what is left, or the whole request when
it has no such word. Pass it to `lets go request` as one argument in
single quotes, after `--`, and write each `'` in it as `'\''`:

```bash
lets go request -- '<request>'
# example
lets go request -- 'can'\''t'
```

Run it once here. It decides whether the run is in a
[checkout at the default branch](references/terms.md#checkout-at-the-default-branch),
reads what the request names, and prints one JSON line. Its `--help`
says how it decides each key. Keep these keys for the whole run: a shape
step's edits do not change them.

- `default` is `<default>`.
- `branch` is `<start-branch>`, or `HEAD` when it is `null`. When
  `at-default` is `false`, it is also `<branch>`.
- `at-default` says whether the run is in a checkout at the default
  branch.
- `start` is `<start>`. Each later `lets go request` of the run carries
  `--start <start>` when `<start>` is not `null`, so the command does not
  decide the checkout again. Leave the option out when it is `null`.

On an error, or when it exits non-zero, act as
[Backlog errors](#backlog-errors) says. Otherwise act on the result. The
first row that matches wins:

| The result | Do |
|---|---|
| A `stop` | Show the stop's `message`, and stop, claiming nothing and running no step |
| `request: issue`, or `request: next` with an issue in `issue` | The word you took off names the question mode: keep it for [Set the question mode](#set-the-question-mode). The `key` field of `issue` is `<i>`. Start the assignment record, below, and go to [Check the issue](#check-the-issue) |
| `request: idea` | Ask about the word, below, when you took one off. Then name the shape step and start the assignment record, below, and go to [Start from an idea](#start-from-an-idea) |
| `request: next` with `candidates` | The word names the question mode, as for an issue. Run the `next` case of [Find the source of demand](#find-the-source-of-demand) over the `candidates`. On `picked`, print the `Picked` line below, start the assignment record, below, and go to [Check the issue](#check-the-issue) with the result of the picked candidate's `lets go request`. On `nothing-ready`, say the backlog has nothing ready, suggest the `lets-shape` skill to shape more, and stop, claiming nothing |

The `Picked` line:

```text
Picked #<i>: <title>, the next ready issue.
```

For `request: idea`, ask the user whether the word you took off names
the question mode or is part of the idea. Show both readings: for
`ask before deleting the branch`, the question mode `ask` with the idea
`before deleting the branch`, or the idea
`ask before deleting the branch`. Ask it in either mode, before
[Start from an idea](#start-from-an-idea) runs: it asks what the
request says, not which question mode to use. When the user says the
word names the question mode, keep it for
[Set the question mode](#set-the-question-mode), and the idea is
`<request>`. Otherwise the word stays in the idea, and
[Set the question mode](#set-the-question-mode) takes the question mode
from its next source. Outside a checkout at the default branch, an idea
stops in `lets go request`, so you ask nothing.

For an idea, name its shape step first. Pass the idea as one argument
in single quotes, and write each `'` in it as `'\''`:

```bash
lets go shape-name --idea '<idea>'
# example
lets go shape-name --idea 'fix lets-sync — quiet output'
```

When it exits non-zero, show the user its stderr, and stop, claiming
nothing and running no step. For an idea with no letter or digit in
any script, such as `???`, it says that an idea needs at least one
letter or digit. This comes before the discovery query and the title
search, which such an idea gives nothing to work with. Otherwise it
prints one JSON line: keep its `name` as the idea's `<shape-name>`,
and its `answers` as the idea's answers file. A letter in any script
counts: `ログを直す` is an idea, and its `<shape-name>` is
`idea-ログを直す-bffc2164`.

Then start the run's
[assignment record](references/terms.md#assignment-record), once the
goal is known. `<goal>` is `<i>` when the table found an issue, the
epic's key included, or `<shape-name>` for an idea:

```bash
lets go assignments '<goal>' --start
```

When its `running` list is not empty, a delegate of an earlier run on
the goal still works. Run this until it exits 0, and give out no work
before then. Exit 6 says that a delegate still runs after 5 minutes:
run it again.

```bash
lets go assignments '<goal>' --wait --timeout-minutes 5
```

When either command exits with any other non-zero code, show the user
its stderr, and stop, claiming nothing and running no step.

Next: [Check the issue](#check-the-issue) when the table found `<i>`;
[Start from an idea](#start-from-an-idea) for an idea;
[Take up the story run](references/story-run.md#take-up-the-story-run)
in a story run's child.

## Start from an idea

Follow its steps in
[the shape file](references/shape.md#start-from-an-idea).

Next: [Check the issue](#check-the-issue) when the user says an issue is
the same work; otherwise [Run the shape step](#run-the-shape-step).

## Check the issue

In an epic run, each stop in this part ends only its story's run, as
[A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run)
says.

1. Make the blocker read: the issue, its open blockers, and its
   `change-branch`, which says whether the change's branch exists. The
   `lets go request` that gave `<i>` in
   [Read the request](#read-the-request), or the one that `next` ran for
   the candidate it picked, has made it, until a shape step runs. Run it
   again only after a shape step, for the issue or the parent it shaped,
   even when that is the same `<i>`, and for an issue the user confirms in
   [Start from an idea](#start-from-an-idea) as the same work. Leave out `--start <start>` when
   `<start>` is `null`. On an error, act as
   [Backlog errors](#backlog-errors) says.

   ```bash
   lets go request --start <start> -- '<i>'
   ```

   When the result holds a `stop`, show its `message`, and stop,
   claiming nothing. In an epic run, for the story the epic run picked,
   a `blocked` stop is no stop: the blocker decision below decides it.
   A `merged`, `reshaped` or `rejected` stop there ends only its story's
   run.

   Keep the result. Its `issue` is what `lets backlog item <i>` prints.
   [Confirm the packet](#confirm-the-packet) reads its `packet`, and
   [Route](#route) its `route`. Its `name` is
   `<name>`, the change's name, which `lets go enter` gives the branch.
   Its `blockers` are the open blockers. Its `change-branch` says
   whether the change's branch exists here and on `origin`:
   [Enter the branch](#enter-the-branch) reads it only to decide
   whether to run
   [Glossary preflight](references/glossary-handoff.md#glossary-preflight):
   `lets go enter` looks again, just before it acts. It is `null` for an epic, which has no change's branch.
2. Decide on an open blocker before anything else in this part runs.

   In an epic run, for the story the epic run picked, decide its stack
   with one call, once its `lets go request` gave no `stop`, or the
   `stop` `blocked`. Print the call's `print`. On an exit other than 0,
   act as [Backlog errors](#backlog-errors) says.

   ```bash
   lets go epic stack <parent> <i>
   ```

   The call reads the story's branch, its pull request and its open
   blockers itself, and moves the base of its pull request off a
   blocker's branch that has merged. Act on the `result` of its `stack`
   key:
   - **`stacked`:** the story stacks on a blocker's branch. The
     `blocker`, `blocker-branch` and `blocker-pr` keys of `stack` are
     `<blocker>`, `<blocker-branch>` and `<blocker-pr>`. Go on, below.
   - **`not-stacked`:** go on, below.
   - **`settled`:** the call gave the story its line, and when the story
     stopped, the line of each story that depends on it. That claims
     nothing and does not end the epic run. Go back to
     [Run the epic](references/epic-run.md#run-the-epic), which picks
     again. Do not go on with the story.

   That decides the story's blockers: skip the rest of this decision.

   Otherwise, when `blockers` is not empty and the command did not stop,
   the branch exists, here or on `origin`: the user has stacked it by
   hand. Name each open blocker by its `label`, and go on.

   Outside an epic run, nothing stacks.
3. Skip [Find the source of demand](#find-the-source-of-demand) for an
   epic, so
   [Check the prerequisite](references/glossary-handoff.md#check-the-prerequisite)
   does not run on the epic: each story's own check runs when the epic
   run ranks it. Go on to [Confirm the packet](#confirm-the-packet),
   below. For any other issue, run
   [Find the source of demand](#find-the-source-of-demand) for `<i>`.
   Its first case runs
   [Check the prerequisite](references/glossary-handoff.md#check-the-prerequisite)
   for the issue. On its result:
   - **`found`:** go on to [Confirm the packet](#confirm-the-packet),
     below.
   - **`unresolved`:** report the unresolved owner or checkpoint it
     carries, and stop, even on a stacked branch.
4. Run [Confirm the packet](#confirm-the-packet). When a result below
   runs
   [Find the input's discovery](references/shape.md#find-the-inputs-discovery)
   or the shape step for `#<i>`, first name the issue's shape step:

   ```bash
   lets go shape-name --issue <i>
   ```

   Keep the `name` it prints as `<shape-name>`, in place of an idea's,
   and its `answers` as the issue's answers file. When it exits
   non-zero, show the user its stderr, and stop. On the result:
   - **`complete`:** check one case first. When the body has an
     `Input:` line that names `#<i>` itself, the issue is an epic that
     discovery shaped in place into this one story. That discovery may
     have stopped before it finished: run
     [Find the input's discovery](references/shape.md#find-the-inputs-discovery)
     for `#<i>`. When it finds `#<i>`, act on the result as on
     `needs-shape`, below, with the reason that its discovery of `#<i>`
     is in progress. Otherwise, go on to the shape line, below.
   - **`needs-shape`:** [run the shape step](#run-the-shape-step) for
     `#<i>` when all of these hold:
     - the user named `<i>`, or said in
       [Start from an idea](#start-from-an-idea) that it is the same
       work;
     - the `change-branch` that the blocker read printed has no branch,
       here or on `origin`;
     - no shape step has run in this run.

     Otherwise, when the branch exists, first say that the change has
     started on `<name>`. Show the `message` it carries, say to run the
     `lets-shape` skill on `#<i>`, and stop.
   - **`epic`:** outside a checkout at the default branch, say that an
     epic run needs the default branch, and stop. In a checkout at the
     default branch, sort the epic by the sub-issues the result carries. The first of these that matches
     wins:
     1. **An empty epic:** the `subIssues` field and the
        `closedSubIssues` field are both empty. The epic has no stories yet. When no shape step has run
        in this run, [run the shape step](#run-the-shape-step) for
        `#<i>`, claiming nothing and creating no branch before it. Its
        `lets-shape` shapes the epic in place. When one has, say that
        `#<i>` has no stories after shaping, say to run the `lets-shape`
        skill on `#<i>`, and stop. Before you stop,
        name the maps' edits, as
        [Name the maps' edits](references/shape.md#name-the-maps-edits)
        says for a run that stops after discovery and before
        `lets go enter`.
     2. **A finished epic:** the `subIssues` field is empty, and the
        `closedSubIssues` field is not. Every story under the epic is closed.
        With `<i>` as `<parent>`, print:

        ```text
        #<parent> is finished: every story under it is closed.
        ```

        Then stop. Claim nothing, create no branch, run no step, and
        leave the epic open.
     3. **An epic with a stopped discovery:** run
        [Find the input's discovery](references/shape.md#find-the-inputs-discovery)
        for `#<i>`. An earlier round may have stopped after Phase 5
        filed some stories, so the epic is only half shaped. When it
        finds one or more, say that a discovery of `#<i>` is in progress
        at each `#<parent>` it found. When no shape step has run in this
        run, [run the shape step](#run-the-shape-step) for the *shape
        input* that the lookup returned with the discovery: its round
        resumes the discovery, or finishes its Finalize.
        The shape input is `#<i>`, or the idea or the issue that the
        epic's `Input:` line names, when the lookup found that input's
        answers. When the lookup returns several discoveries with
        different shape inputs, run the shape step for `#<i>`:
        `lets-shape` asks which one.
        When a shape step has run in this run, say to run the
        `lets-shape` skill on `#<i>`, and stop. Before you stop, name
        the maps' edits, as
        [Name the maps' edits](references/shape.md#name-the-maps-edits)
        says for a run that stops after discovery and before
        `lets go enter`.
        When it finds none, go on to the next item.
     4. **Any other epic:** When a shape step reported `done` in this
        run, and the run has not printed the `Done shape` line, print it
        first, as [The step lines](#the-step-lines) says. Then go to
        [Run the epic](references/epic-run.md#run-the-epic) with `<i>`
        as `<parent>`, and the
        open sub-issues the result carries.
5. When [Confirm the packet](#confirm-the-packet) returns `complete`,
   shape is done. Print shape's line, as
   [The step lines](#the-step-lines) says.

Next: [Run the shape step](#run-the-shape-step) when
[Confirm the packet](#confirm-the-packet) returned `needs-shape`, or
`epic` for an empty epic or one whose discovery stopped, and shape can
run; [Run the epic](references/epic-run.md#run-the-epic) when it
returned `epic` for any other
epic in a checkout at the default branch, or when
`lets go epic stack` settled the story; otherwise [Route](#route).

## Run the shape step

Follow its steps in
[the shape file](references/shape.md#run-the-shape-step).

Next: [Check the issue](#check-the-issue), with the issue or the parent
the step shaped.

## Route

Print the `line` of the `route` key that the blocker read in
[Check the issue](#check-the-issue) printed. Keep that line as
`<route line>`: the plan step puts it in the proposal commit message.
Keep its `schema` for [Enter the branch](#enter-the-branch).

Next: [Enter the branch](#enter-the-branch).

## Enter the branch

In an epic run, each stop in this part ends only its story's run, as
[A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run)
says.

When the issue's body has a **Glossary handoff** section, and the
`change-branch` that [Check the issue](#check-the-issue) read has the
branch neither here nor on `origin`, run
[Glossary preflight](references/glossary-handoff.md#glossary-preflight)
first. Otherwise its result is `no-owned-edits`, and you read no file.
On its result:

- **`no-owned-edits` or `verified`:** go on, below.
- **`unresolved`:** report the owner or the definitions it carries,
  and stop, claiming nothing, even for an issue that `next` picked.
- **`checkpoint-failed`:** report what the check found, and stop.

Then claim the issue and enter the change's branch with one command.
`<schema>` is the schema that [Route](#route) picked. Leave out
`--start <start>` when `<start>` is `null`. Add
`--base origin/<blocker-branch>` only for a story that
`lets go epic stack` stacked in [Check the issue](#check-the-issue),
and `--worktree` only in an epic run. On an error, act as
[Backlog errors](#backlog-errors) says.

```bash
lets go enter <i> --name <name> --schema <schema> --start <start> --base origin/<blocker-branch> --worktree
```

The command looks for the branch again, just before it acts. It claims
the issue and creates the branch only when the branch is neither here
nor on `origin`. Otherwise it claims nothing, enters the branch that
exists and brings it up to date from `origin`. In an epic run, it
enters the branch in the story's own worktree, and the epic run's
checkout stays where it is. `lets go enter --help` says what each key
and each stop holds.

Act on what `lets go enter` prints:

- **exit 1:** act as [Backlog errors](#backlog-errors) says.
- **exit 4:** show its stderr, and stop.
- **No stop:** keep its `schema` as `<schema>` and its `claim` as
  `<claim>`. In an epic run, keep its `path` as `<path>`: from here on,
  every command of the story that reads or writes its branch runs in
  `<path>`, each Git command with `git -C <path>` and each file read
  under `<path>`. This holds for the import, the child session, and the
  walk in this session when no child session can start. Stay on
  `<name>` for the whole run.

  When `created` is `false` outside an epic run, the branch can hold
  another config, so run `lets go team` again. If it exits non-zero,
  show its stderr and stop. When its `line` differs from the one
  [Read the settings](#read-the-settings) read, print it, or
  `Team guidance: none.` when it is now `null`.

  When `created` is `true` and
  [Glossary preflight](references/glossary-handoff.md#glossary-preflight)
  returned `verified`, run
  [Import the glossary checkpoint](references/glossary-handoff.md#import-the-glossary-checkpoint)
  with the commits it carries. In an epic run, when the import fails,
  remove the worktree with `git worktree remove <path>` before its
  recovery deletes the branch. Act on its result:
  - **`imported`:** go on, below.
  - **`import-failed`:** report each cleanup failure it carries, and
    what was kept, with how to recover, and stop.

  Then, when `created` is `true` and a shape step ran in this run,
  [commit the discovery map](references/shape.md#commit-the-discovery-map).
  In an epic run, use its
  [epic-run form](references/shape.md#commit-the-map-in-an-epic-run),
  in the epic run's own checkout and `<path>`, for the first story
  this epic run claims, and for no later one. On its result:
  - **`committed`:** go on.
  - **`commit-failed`:** say Git's error, and stop, as
    [A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run)
    says: the story's reason is Git's error.
  - **`restore-failed`:** say Git's error, and that the story's branch
    holds the maps' edits, so the copies left in the epic run's
    checkout can be discarded. Then stop, as
    [A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run)
    says: the story's reason is Git's error.

  A run with no shape step has no map to commit, and reads no part of
  `references/shape.md`.
- **`taken`:** another session has the issue. In an epic run, run
  `lets go epic settle <parent> <story> --taken <logins>`, where
  `<logins>` is each login in `assignees`, joined by commas, and print
  its `print`. Count no lost claim, and go back to
  [Run the epic](references/epic-run.md#run-the-epic), which picks
  again. Otherwise, when the user named `<i>` or confirmed it, say who
  has it, and stop. Otherwise `next` picked it: count the lost claim.
  After the third lost claim in this run, say that other sessions keep
  taking the picked issues, and to run `lets-go` again. Stop, claiming
  nothing. This stop applies outside an epic run only: an epic run's
  stories are a fixed set, so it always ends. Before that, leave out
  every issue lost in this run: run
  `lets go request --start <start> --exclude <lost>`, with no request,
  where `<lost>` is the keys of the issues for which `lets go enter`
  stopped with `taken`, joined with `,`, such as `149`. Leave out
  `--start <start>` when `<start>` is `null`. On an error, act as
  [Backlog errors](#backlog-errors) says. Otherwise act on its result
  as the table of [Read the request](#read-the-request) says. Keep the
  lines printed for the lost issue.
- **`diverged`:** the
  [records disagree](references/records.md#records-that-disagree).
  Print what it says for a diverged branch, and stop.
- **`worktree-changed`, `claim-failed`, `branch-failed`, `git-failed`, `sync-failed` or `schema-unreadable`:**
  show the stop's `message`, and stop. In an epic run, the story's
  reason is that message.

In an epic run, on a stop too, keep `path` as `<path>` when it is not
`null`: the story's line ends with it, as
[A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run)
says.

Next: [Set the question mode](#set-the-question-mode);
[Read the request](#read-the-request) after a lost claim; in an epic
run, [Run the epic](references/epic-run.md#run-the-epic) after a lost
claim.

## Set the question mode

Set `<mode>`, the question mode. Take the first of these that is set:
1. The question mode the user named in the request that started the
   run.
2. The question mode `lets go questions` printed in
   [Read the settings](#read-the-settings), when it is not `null`.
3. The Kind's: `auto` for a Chore or a Bug, and `ask` for any
   other Kind, a Story included. Before a shape step, the Kind does
   not count, even when the Project has one, as for a Bug whose packet
   lacks a line. So before a shape step, the third source is `ask`.

Never ask the user which question mode to use. The question mode holds
for this run only. Do not run `lets go questions` again. Print the line
for the source you used. `<Kind>` is the `kind` field of the `issue` key of
the blocker read in [Check the issue](#check-the-issue). The last line
is for the third source, before a shape step:

```text
Questions: <mode>, because you asked for it.
Questions: <mode>, because your lets config sets go.questions.
Questions: <mode>, because #<i> is a <Kind>.
Questions: ask, because shape has not run yet.
```

At `auto`, this session answers each question that has a
recommendation, and asks the user the rest. At `ask`, it asks the
user every question.

Next: [Give out the work](#give-out-the-work); in an epic run,
[Start the story run](references/epic-run.md#start-the-story-run)
instead.

## Give out the work

In an epic run, each stop in this part ends only its story's run, as
[A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run)
says.

After [Set the question mode](#set-the-question-mode), on the branch
`<name>`, run this once from the repo root, before the first
assignment:

```bash
lets go records <name>
```

It reads the tree, the pull request, the archive folder, the change
state and the schema, and prints one JSON object. `done` maps each
step's key to `true` or `false`. `steps` lists the steps in the order
they run, each with its `step`, `done`, `skill`, `for`, `session`,
`line` and `settled`. `checks` holds what the change touched after each
review. `disagreements` lists the records that disagree,
and `pull-request` holds the pull request's state. The command's `--help`
says how it decides each one.

Act on the output in this order. These are the loop's three stops:

1. **The command exits non-zero.** Show the user its stderr, and stop.
   Run no step. A change state that the loop does not know stops here
   too: stderr names it and holds the CLI's instruction.
2. **`pull-request` is `MERGED` or `CLOSED`.** For `MERGED`, say that
   the change is merged and the run is finished. For `CLOSED`, say that
   the change was rejected and there is nothing to resume. Stop, and
   run no step. `lets go request` stops a merged or closed pull request
   before the claim, so these stops run only when a pull request merges
   or closes while the run gives out the work, after `lets go request`
   has read it.
3. **`disagreements` is not empty.** The
   [records disagree](references/records.md#records-that-disagree).
   Stop as that section says.

Then go through the entries of the `steps` key, in their order.
[Check the issue](#check-the-issue) has printed shape's line already.
Read each entry from the latest output of `lets go records <name>`: the
one from before the first assignment, the one from after the last
`done` or `needs-input` report, or the one from after the last recorded
choice. Run no other read to decide which step
is due or what a line says. For review plan, the command applies
*Check an earlier review* in the `lets-review-plan` skill, so do not
apply that rule here. At each entry, the first of these that matches
wins:

- **Its step has a line in this run,** a `Skipped` or a `Done` line,
  **or its `settled` is `true`:** pass over it, even when the output now
  says that it is not done. A settled step is one that an earlier run on
  the goal finished: print no line for it. Review plan and build are the
  exceptions: while the `done` of one of them is `false`, do not pass
  over it. A later step then edited the plan, or added an unticked task.
  Before you choose or give out one of them again, judge if the work
  converges, as [Raise a flag](#raise-a-flag) says.
- **`done` is `true`:** print its `line` as it is, and run nothing.
  Fill no line yourself.
- **`done` is `false`, the step is review plan or review build, and the
  choice of its review is due:** [choose the checks](#choose-the-checks),
  which then goes through the entries again.
- **`done` is `false`:** give the step to a delegate, as
  [Run a step](#run-a-step) says, with the entry's `step` as `<step>`,
  its `for` as `<for>` and its `session` as `<session>`. Then
  [read its report](#read-the-report). After a `done` or `needs-input`
  report, it runs `lets go records <name>` again and checks the report.
  When a `done` report passes the check, go through the entries of
  that newer output from the first entry again: the step changed the
  records. When a `needs-input` report passes the check, that newer
  output is the latest output, and the loop goes on only when the
  step's next round reports.

The loop ends when every entry has a line in this run or is settled, and
review plan and build are done.

Next: [End of the run](#end-of-the-run), when the loop ends;
in an epic run, [Run the epic](references/epic-run.md#run-the-epic)
instead, which settles the story and picks the next one; in a story
run's child, [End the story run](references/story-run.md#end-the-story-run),
also when the loop stops.

## End of the run

The loop prints each step's line when it reaches the step's entry, as
[The step lines](#the-step-lines) says. A failed step ends the loop.

When review build reports `done`, and
[Read the report](#read-the-report) has checked it against the records,
its [Finish the change](../lets-review-build/SKILL.md#finish-the-change)
has marked the pull request ready for review. When the loop is over,
print the pull request's URL. A failed shape has none: there is no
branch yet. Nor does a step that failed before the branch had a pull
request: say that the branch has no pull request yet.

```bash
gh pr view <name> --json url --jq .url
```

In an epic run, run `lets go epic lines <parent>`, and print its
`print`, instead of a pull request's URL:
[Run the epic](references/epic-run.md#run-the-epic) has settled every
story, and each built story's line holds its pull request's URL.

Then close the run's assignment record, so that a later run on the
goal settles no step from this one. Outside an epic run, skip this
when the loop ended on a failed step: the run is unfinished, and a new
run on the goal goes on from it.

```bash
lets go assignments '<goal>' --end
```

`lets-go` keeps no state of its own. Its files in `.workspace/lets-go/`
are scratch, except the assignment record that `lets` keeps there:
without the record, a new run can give out again a step that an earlier
run settled.

The run is over.

## Procedures

A part or another procedure runs each procedure below, as
[Check the issue](#check-the-issue) runs
[Confirm the packet](#confirm-the-packet).
Each one returns its result to what ran it.

### Find the source of demand

Parallel sessions share the backlog, so claim the issue before you
create its change branch, OpenSpec artifacts or code. When shaping runs,
it comes first and may create the issue, its parent and stories, and a
glossary holding branch.

Each `lets backlog` command it runs acts on an error as
[Backlog errors](#backlog-errors) says.

A **Glossary handoff** is the section `lets-shape` writes in a story's
issue body when shaping added glossary terms. It records which issue
owns the definitions, and where the owner's glossary commits are. Read
[the glossary handoff](references/glossary-handoff.md) only for an
issue whose body has a **Glossary handoff** section. For an issue with
none,
[Check the prerequisite](references/glossary-handoff.md#check-the-prerequisite)
returns `resolved`, and you read no file.

Take the first case that applies:

1. **The run has an issue, `<i>`.** Use it.
   The blocker read in [Check the issue](#check-the-issue) has read its
   blockers already, and decided on an open one. Run
   [Check the prerequisite](references/glossary-handoff.md#check-the-prerequisite)
   for it. The result is `found` when that returns `resolved`, and
   `unresolved` when it returns `unresolved`.
2. **The run has described work, but no issue.** Search open issue
   titles for it. Pass only the idea, as one argument in single quotes,
   so the shell passes `$`, quotes and backticks unchanged. Write an
   apostrophe as `'\''`. The command limits the search to titles.

   ```bash
   lets backlog find '<idea>'
   # example
   lets backlog find 'fix user'\''s $HOME display'
   ```

   The result is `matches` when it found issues, or `no-match` when it
   found none.
3. **Otherwise, take `next`.** Outside an epic run, the candidates are
   the `candidates` that `lets go request` printed, in their order: it
   lists them as `lets backlog ready` does. In an epic run, they are the
   `candidates` that `lets go epic next` printed, as
   [Run the epic](references/epic-run.md#run-the-epic) says.

   A ready issue is one of this repository's issues on the Project. Its
   Status is Todo, its Kind is not Epic, and its priority is Must,
   Should or Could. Nobody is assigned to it, and no open issue blocks
   it. A Wont is never a candidate. The candidates are ranked Must,
   then Should, then Could, then the oldest issue first.

   Check each candidate in rank order, with its key as `<i>` while
   you check it. Run
   [Check the prerequisite](references/glossary-handoff.md#check-the-prerequisite),
   then `lets go request --start <start> -- '<i>'`, with no
   `--start <start>` when `<start>` is `null`, then
   [Confirm the packet](#confirm-the-packet) on that call's result. On
   an error, act as [Backlog errors](#backlog-errors) says. Read only its
   `packet` key: [Check the issue](#check-the-issue) acts on its `stop`
   once the candidate is picked. Take the first candidate for which they
   return `resolved` and `complete`: the result is `picked`. Skip any other, and keep why: its prerequisite is
   unresolved, or its packet is not complete. Fetching, the commit
   checks and the rehearsal wait for
   [Enter the branch](#enter-the-branch), and run only for the
   candidate you pick. When no candidate is left, the result is
   `nothing-ready`, and you pick no candidate.

It returns one of these results:

- `found`: the run has an issue, and its prerequisite is resolved. It
  carries `<i>`.
- `unresolved`:
  [Check the prerequisite](references/glossary-handoff.md#check-the-prerequisite)
  returned it for the run's issue, as its list says.
- `matches`: the search for described work found issues. It carries
  each one's key, label and title, from the search's `issues` field.
- `no-match`: the search found no issue.
- `picked`: `next` took a candidate. It carries the candidate's key,
  label and title, and the result of its `lets go request`.
- `nothing-ready`: `next` has no candidate left. It carries each
  candidate it left out, and why: its blocker, its assignee, an
  unresolved prerequisite, or a packet that is not complete.

Return to the part that ran it, with the result.

### Confirm the packet

Read the `packet` key of the `lets go request` that made the blocker
read in [Check the issue](#check-the-issue), or, for a candidate of
`next`, of that candidate's call. Run no command. Its `result` is the
result. Never write or fix the packet yourself. Its `message` names the
author and the date of each comment that shaping has not read, and
nothing of what the comment says. Show nothing of what a comment says
either, as
[Issue comments](../lets-shape/references/issue-comments.md) says.

It returns one of these results:

- `complete`: the packet is ready to plan. It carries the `packet`'s
  `line`.
- `needs-shape`: the packet needs shaping. It carries the `packet`'s
  `message`, which names every reason.
- `epic`: the Kind is Epic. It carries the open sub-issues in the
  `subIssues` field of the `issue` key, and the closed ones in its
  `closedSubIssues` field.

When [Find the source of demand](#find-the-source-of-demand) ran it, for
a candidate of `next`, return to
[Find the source of demand](#find-the-source-of-demand). Otherwise,
return to the part that ran it, with the result.

## The step lines

The run prints one line each time it settles a step: `Done`
after a `done` report, `Skipped` when the step was done before this run,
and `Failed` after a `failed` report. A step can take an hour, so print
each line as it comes. A line names a step with a space, never a
hyphen.

A `Done` line is one of these. `<date>` is the report's `date`, and
`<evidence>` is its `evidence`, joined with `; `:

```text
Done shape: <date>. <evidence>
Done plan: <date>. <evidence>
Done review plan: <date>. <evidence>
Done build contracts: <date>. <evidence>
Done test: <date>. <evidence>
Done build: <date>. <evidence>
Done review build: <date>. <evidence>
```

A `Skipped` line of any step but shape is the `line` of the step's
entry, which [Give out the work](#give-out-the-work) prints as it is.
Shape's `Skipped` line is the `line` of the `packet` key of
`lets go request`, which [Confirm the packet](#confirm-the-packet)
carries for a complete packet. Print it as it is.

When every step was already done, all seven lines are `Skipped` lines:
shape's line, then the `line` of each entry.

A `Failed` line is `Failed`, the step's name, a colon and the reason,
`<reason>`, such as:

```text
Failed review build: <reason>
Failed shape: <reason>
```

Shape's line prints at most once for an issue. Print `Done shape` after
a shape step reported `done`, once per run, when this run has not
printed it yet: [Check the issue](#check-the-issue) prints it, for
one issue, or before
[Run the epic](references/epic-run.md#run-the-epic) for the epic it
shaped, or [Run the shape step](#run-the-shape-step) when it stops on
the discovery maps' edits. Print `Skipped shape` once for each issue
whose packet [Check the issue](#check-the-issue) finds complete, and
only when no
shape step ran in this run. So a story that an epic run picks after
its shape step prints neither, even after a lost claim.

## Choose the checks

In an epic run, each stop in this section ends only its story's run, as
[A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run)
says.

On the standard flow, this session chooses for each change whether its
two reviews run: `plan-review`, which review plan runs, and
`code-review`, which review build runs. In the output of
`lets go records <name>`, `checks` holds an entry with the facts of
each. When `checks` is `null`, or the entry's `due` is `false`, make no
choice: a choice that stands applies. Otherwise choose `run` or `omit`,
and ask the user nothing:

1. Weigh the [check patterns](references/terms.md#check-pattern)
   against the entry. `covered` is the commit that the review last
   covered, and `planning` and `other` are the paths that the change
   touched after `since`:

   | Name | When it fits | Check |
   |---|---|---|
   | `requirement` | The plan changes a requirement, a design or a decision record | Plan review |
   | `task-list` | The plan holds only a ledger and a task list, and changes no requirement | No plan review |
   | `code` | The change touches code, tests, skill instructions, or configuration that changes behavior | Code review |
   | `dependencies` | The change touches only dependency versions and lock files | No review |
   | `reviewed` | The change touched nothing that the review covers after that review last ran | No second review |

   When the paths do not settle a pattern, read their diff, with
   `git diff <since> HEAD --` and the paths in question: a changed
   `package.json` can hold a new version or a new script.

   The patterns do not bind you. You can ignore one in either
   direction, with a reason. Run the review when no pattern fits, or
   when you are in doubt. `lets go records` applies `reviewed` itself,
   through `due`: no choice is due for a review that still covers the
   change.
2. Record the choice:

   ```bash
   lets go choose-check <name> --check plan-review --choice omit \
     --reason 'task-list: the plan holds only a ledger and a task list.'
   ```

   The reason names the pattern that decided, or says that none fits,
   and says in one sentence what the change touched. When you ignore a
   pattern, it says which one and why, such as
   `I ignored requirement: the edit of design.md only corrects a path.`

   Keep the reason in single quotes, and write a `'` in it as `'\''`:
   inside double quotes, the shell changes a name in backticks. Put a
   name that starts with `@`, such as `@types/node`, in backticks, so
   that GitHub notifies nobody.
3. When the command exits non-zero, show the user its stderr, and stop.
   Otherwise print the `print` of its output, also for `omit`.
4. Run `lets go records <name>` again. When the entry still says
   `"due":true`, stop: name the review, and say that the recorded choice
   does not stand. Do not choose a second time. Otherwise go through the
   entries of `steps` in this output from the first one.

An omitted plan review is then done. Review build runs also when the
code review is omitted, because it finishes the change. When an earlier
run recorded that omitted code review, print it before you give out
review build, from the `choice` of `code-review`:
`Code review: omitted, chosen at `, then its `commit`, a dot, a space
and its `reason`.

## Raise a flag

No number limits how often review plan and build run. Each time before you
choose or give out review plan again, and before you give out build again,
judge if the work converges. These signs guide your judgement, and are not
a limit:

- Two delegates disagree, and neither has new evidence.
- The same problem comes back after a fix.
- The passes continue, but the open work does not get smaller.
- A fix would change the scope, or an answer that the user confirmed.

This session may not have seen the earlier passes, as in a new run or a
new child of a story run. So read these sources first:

- `git log -p <base>..HEAD -- openspec/changes/<name>/`, where `<base>` is
  the base branch of the pull request, such as `origin/main`: the edits of
  the plan and the tasks that each pass added.
- The **Plan review** section of the pull request: the last findings, and
  the verdict of the round before.
- The pairs whose question starts `Flag: ` in
  `.workspace/lets-go/<name>-review-plan-answers.yaml` and
  `.workspace/lets-go/<name>-build-answers.yaml`: each flag that the user
  answered.

When the work converges, go on. When it does not, raise a flag before you
give out more work. Raise no second flag for the same problem without new
evidence.

Tell the user what does not converge, the evidence and your
recommendation, and wait for the answer, at `auto` and at `ask`: never take
your own recommendation as the answer. A story run's child asks the user
nothing: it [passes the flag up](references/story-run.md#pass-a-flag-up)
instead. Then do what the answer says:

- **To stop:** stop, and give out no step. In an epic run, this ends only
  the story's run, as
  [A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run)
  says.
- **Anything else:** append the flag and the answer to the answers file of
  the step that the flag is about, review plan or build, and to no other.
  Write the pair as action 6 of [Relay the questions](#relay-the-questions)
  does, with no marker, and start its question with `Flag: `. Then go on as
  the answer says. When you give out that step, pass the file as
  `--answers-file`. When the answer settles a choice of the plan review,
  [record that choice](#choose-the-checks) with a reason that names the
  answer.

## Run a step

In an epic run, each stop in this section ends only its story's run, as
[A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run)
says.

1. Write the prompt. If the folder is missing, create it first:
   `mkdir -p .workspace/lets-go`. Then, from the repo root, run
   `lets go step-prompt` with the step's values. Send its stdout to a
   new file, and move that file onto the prompt file only when the
   command exits 0:

   ```bash
   lets go step-prompt --for <step> --name '<name>' --issue '<i>' \
     --issue-url '<issue-url>' --schema '<schema>' --route '<route line>' \
     --questions <mode> > .workspace/lets-go/<session>-prompt.md.new &&
     mv .workspace/lets-go/<session>-prompt.md.new .workspace/lets-go/<session>-prompt.md
   ```

   A failed command then leaves an earlier round's prompt as it was.
   [The shape step](references/shape.md) reads that prompt to tell one
   idea's answers from another's.

   Quote each value for the shell, in single quotes, and write a `'`
   inside a value as `'\''`: a route line holds `#` and spaces, and an
   idea can hold any character. The values are the ones the run holds
   for the step:
   - **Every step but shape:** the flags above. `<schema>`,
     `<route line>` and `<mode>` are the ones
     [Enter the branch](#enter-the-branch), [Route](#route) and
     [Set the question mode](#set-the-question-mode) set. In a story
     run's child, they are the ones the story prompt gives, as
     [Take up the story run](references/story-run.md#take-up-the-story-run)
     says.
   - **Shape, for an issue:** `--for shape --issue '<i>'`,
     `--issue-url '<issue-url>'`, `--branch '<start-branch>'` and
     `--questions <mode>`, with the `<mode>` that
     [Run the shape step](#run-the-shape-step) set.
   - **Shape, for an idea:** `--for shape --idea '<idea>'`,
     `--branch '<start-branch>'` and `--questions <mode>`. Add `--searched`
     only when
     [Start from an idea](references/shape.md#start-from-an-idea) ran
     its title search, and the search or the user found no match. Then
     `lets-shape` runs no search of its own.
   - **A stacked story:** add
     `--blocker '<blocker>' --blocker-branch '<blocker-branch>' --blocker-pr '<blocker-pr>'`
     to the command of every step of the story, so that a step resumed
     after `needs-input` still sees the prompt's `## Stack` section. A
     story is stacked when `lets go epic stack` gave `stacked` for it in
     [Check the issue](#check-the-issue), or, in a story run's child,
     when the story prompt holds a `## Stack` section. The three values
     are the ones its `stack` key holds, or the ones the story prompt's
     section names. For
     a story that is not stacked, pass none of the three.
   - **Review build, when the `choice` of `code-review` in the latest
     output is `omit`:** add `--omit-code-review`.
   - **A repeated build:** add the facts about the missed work, as
     [Repeat the build](#repeat-the-build) says.

   The prompt is all the step gets: it has none of this session's
   conversation. If the command exits non-zero, remove
   `.workspace/lets-go/<session>-prompt.md.new`, show the user the
   command's stderr, name the step, and stop. Get no models and run no
   `lets delegate step run` for the step.
2. Get the step's models from the `lets-choose-model` skill
   ([its file](../lets-choose-model/SKILL.md)), for `--for <for>`,
   naming no author family. Give it the model the user allowed for this
   step, when the user allowed one in this session, as below. The skill
   runs `lets delegate step instructions --for <for>` and ranks the
   listed models. This skill holds no ranking rule of its own.

   The session takes the guidance of the role `<for>`; a step has none
   of its own. So the review plan step runs with `--for plan`, and the
   contracts round and the review build step with `--for build`. The
   reviewers that the review steps start have the roles `review-plan`
   and `review-build`. Never pass `--for review-plan` or
   `--for review-build`: the review step's own skill starts that
   read-only reviewer. `lets delegate step instructions` lists the
   models outside the builder's family first, so rank the test step's
   models as any other step's.

   Act on the skill's result:
   - **`ranked`:** run the step with its models, as the next action
     says.
   - **`none-listed`:** pass your own family, `gpt`, `claude` or
     `gemini`, as the one model.
   - **`failed`:** show the user the stderr it carries, name the step,
     and stop.
   - **`none-allowed`:** the guidance rules out every listed model. In
     a story run's child, which asks the user nothing, start no session
     and stop as
     [End the story run](references/story-run.md#end-the-story-run)
     says for a guidance that allows no listed model. At the top level
     of a run, put the skill's question to the user, at
     either question mode: it carries no recommendation. Wait for the
     answer, and start no session before it. Then get the models from
     the skill again, giving it the model the user allowed:
     - When the skill returns `ranked`, run the step with its models.
     - When it returns `none-allowed` again, the answer named no listed
       model. Put the skill's new question, which names the rejected
       answer, to the user, and wait again.

     The answer holds for this step's rounds in this session only:
     action 7 of [Relay the questions](#relay-the-questions) gives the
     same model to the skill again for the step's next round, and asks
     the user nothing. Write the answer to no file and change no config.
     At any later step where the skill returns `none-allowed`, ask
     again.
3. Print the assignment line, then run the step. The line says who has
   the work:

   ```text
   Assigning <assignment> to <session>: role <for>; models <models>.
   ```

   `<assignment>` is the step or build round as its `Done` line names
   it, such as `review plan`, and `<models>` is the models the command
   passes as `--model`, best first, joined with `, `. Print it before
   each round: a later round is a new delegate. Print no line for a
   session that this session does not start, such as a step's reviewer,
   or when no session starts.

   Run the step with one `--model` per ranked option, best first. An
   earlier run may have left answers for this step, and so may an
   earlier pass of review plan or build in this run. When
   `.workspace/lets-go/<session>-answers.yaml` exists before the
   first round, and holds at least one pair, add
   `--answers-file` with that file to the first round, as in
   [Relay the questions](#relay-the-questions). An empty or unreadable
   file counts as absent.

   ```bash
   lets delegate step run --for <for> --name <session> \
     --prompt-file .workspace/lets-go/<session>-prompt.md \
     --effort high --model <first> --model <second> \
     > .workspace/lets-go/<session>-report.json 2> .workspace/lets-go/<session>-meta.txt
   ```

4. Act on its exit code:
   - **0**: the report file holds the report, one JSON line.
   - **3**: no fresh session can run here, for example because no
     resolver started one, or every model was refused. When the meta
     file names a saved prompt, take the
     [subagent step](references/subagent.md#run-a-step-in-a-subagent).
     When it names none, show the user the meta file, name the step, and
     stop.
   - **Anything else**: show the user the meta file, name the step, and
     stop. Do not run the step again.

### Repeat the build

A repeated build is a build that was done before and whose `done` is now
`false`. Its session is new, so its prompt says what the earlier build
missed. Before you write a build prompt, read
`.workspace/lets-go/<name>-build-prompt.md`, when it exists. The build is
a repeated one when any of these holds:

- Build has a line in this run, or its `settled` is `true`.
- An earlier output of `lets go records <name>` in this run said that
  build was done.
- That prompt file holds a `## Missed work` section: an earlier repeated
  build stopped.

Any other build gets none of the flags below, also when an earlier run
stopped in the middle of it. For a repeated build, add one line for each
fact to the `lets go step-prompt` command, quoted as its other values:

```bash
--missed-by 'review plan, round 3' \
--missed-work 'task 2.4: exit 4 when the base branch is missing' \
--missed-evidence 'finding 1 of the Plan review section of pull request #484, fixed in 1a2b3c4'
```

- `--missed-by` is the step or the delegate that found the missed work.
- `--missed-work` is each unticked task: its number, and what it asks for.
- `--missed-evidence` is where the proof is, such as the finding and the
  commit that added the task.

Take the facts from the report of the step that found the work, from
`tasks.md`, from the commit that added the task, and from the **Plan
review** section of the pull request. State no fact that you did not find
there. When none of them says who found the work, `--missed-by` names the
commit that added the task. A later round of this build keeps the prompt
file.

## Read the report

In an epic run, each stop in this section ends only its story's run, as
[A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run)
says.

Read `outcome` from `.workspace/lets-go/<session>-report.json`.

A shape step's `done` report must name what it shaped. Its first
evidence line is one of these:

- `issue #<i>: <title>`: one issue, `<i>`.
- `epic #<parent>: <title>`: the parent issue of a discovery, and
  `<parent>` is its number. Each `story #<story>: <title>` line after it
  names one story, in the order discovery created them.

When the first line is in neither form, the report is `failed`, and its
reason is that the shape step named no issue. When it is an `epic` line
and no `story` line follows, the report is `failed`, and its reason is
that the shape step named no story.

Once shape reports `done` or `failed`, remove the step's answers
file, `.workspace/lets-go/<shape-name>-shape-answers.yaml`. Nothing resumes a
finished shape. A later idea, or a second shape of the same issue, must
start with no answers.

On `done` or `failed`, when the step ran for an epic `#<i>` whose
`Input:` line names another input, remove that input's answers file
too: the `answers` that `lets go shape-name` prints for that input.
Run it as
[Find the input's discovery](references/shape.md#find-the-inputs-discovery)
says: `--issue` with the issue's number, or `--idea` with the idea.
When it exits non-zero, that input has no answers file: remove nothing
for it, and go on. A stopped round of that input leaves its answers, and
[Find the input's discovery](references/shape.md#find-the-inputs-discovery)
would find them when the run goes back to
[Check the issue](#check-the-issue), and stop the run. On
`needs-input`, remove neither file: the next round needs them.

On `done` with an `epic #<parent>` line, also remove the epic's own
answers file, whatever input the step ran for: the `answers` that this
prints, `.workspace/lets-go/issue-<parent>-shape-answers.yaml`.

```bash
lets go shape-name --issue <parent>
```

The discovery of `#<parent>` has finished, but a
stopped round of `lets-go #<parent>` may have left answers there, and
the lookup back in [Check the issue](#check-the-issue) would find them
and stop the run.

- **`done`, from shape**: go on as
  [Run the shape step](#run-the-shape-step) says.
- **`done` or `needs-input`, from any step but shape**: check the report
  against the records first. The step may have changed any of them, so
  the output from before the step cannot answer. Run
  `lets go records <name>` again. A non-zero exit, and a `MERGED` or
  `CLOSED` pull request, stop the run as the
  [loop](#give-out-the-work) does before its first assignment. Then:
  - **`done`:** records that disagree stop the run as the loop's third
    stop does. Then read the step's answer from `done` in this output:
    - **`true`:** print the step's `Done` line, as
      [The step lines](#the-step-lines) says, and go on with the loop,
      from the first entry of this output.
    - **`false`:** the step failed. Its reason is
      `the step reported done, but lets go records <name> says it is not done`.
      Go on as for `failed`, below.
  - **`needs-input`:** the round must leave the records in agreement
    and the step not done. Act on the first of these that matches:
    1. **`disagreements` is not empty:** the step failed. The reason is
       `the step reported needs-input, but lets go records <name> finds records that disagree: `,
       then each entry's `row`, a colon, a space and its `found`, with
       `; ` between two entries. Print the fix for each entry's `row`
       from [Records that disagree](references/records.md#records-that-disagree),
       and say to make each fix by hand first. Otherwise the next run
       stops on the same records.
    2. **`done` maps the step to `true`:** the step failed: a commit
       finished it before it asked. The reason is
       `the step reported needs-input, but lets go records <name> says it is done`.
       Say that the step's questions have no answers, and that the next
       run treats the step as done unless the user takes the commit that
       finished it off the branch.
    3. **Otherwise:** [relay its questions](#relay-the-questions). In a
       story run's child,
       [pass them up](references/story-run.md#pass-the-questions-up)
       instead.

    When the step failed here, write no answers pair, add no line to a
    rounds file, run no dispute round, and go on as for `failed`,
    below. Say what item 1 or 2 says to say after the `Failed` line,
    and before you say that a new run carries on.
- **`needs-input`, from shape**: [relay its questions](#relay-the-questions).
- **`failed`, for shape**: there is no branch yet. Print shape's
  `Failed` line, as [The step lines](#the-step-lines) says. Say to run
  `lets-shape` on the idea, or on `#<i>`, and name no branch. Stop.
- **`failed`**: print its `Failed` line, as
  [The step lines](#the-step-lines) says. The loop ends here. Name the
  step and the branch `<name>`, and say that running `lets-go` again on
  that branch carries on from the first unfinished step. The step may
  have opened the pull request, so look for it again:

  ```bash
  gh pr view <name> --json url --jq .url
  ```

  When it finds one, print the pull request's URL. When it finds none,
  print no URL, and say that the branch has no pull request yet. Stop.
  Never run a failed step again. In a story run's child, print the
  `Failed` line, then end as
  [End the story run](references/story-run.md#end-the-story-run) says,
  with no URL.

## Relay the questions

In an epic run, each stop in this section ends only its story's run, as
[A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run)
says.

The answers go in `.workspace/lets-go/<session>-answers.yaml`, one
file per step.

1. If any question's exact text is already in that file, the step did
   not read its answers. Say that the step asked a settled question
   again, name the step, show the user the report, and stop.
2. Count the step's `needs-input` reports in this run, this one
   included. The count is per step and per run: a new run, or another
   step, starts again at none. A step that runs again in this run goes
   on with its count.
3. For the code round, the build step, before its sixth `needs-input`
   report in this run: when a question holds a `dispute` key, the build
   agent disputes a test writer's test. Before you relay anything,
   [run a dispute round](#run-a-dispute-round) for each such question,
   at either question mode. That section says which questions remain
   for the actions below, or runs the build step again itself when none
   remain. From the code round's sixth report, run no dispute round: a
   question with a `dispute` key goes to the user, as every other
   question of that report does. Ignore a `dispute` key on a question
   from any other step.
4. From the step's sixth `needs-input` report in this run, relay every
   question of the step as at `ask`, whatever `<mode>` is: ask the user
   each one, show the `recommendation` as the suggested answer, and
   write the answer as the user gave it, with no marker. Before the
   first such question, print this line once:

   ```text
   Questions: ask for the rest of this step, because it asked for input five times.
   ```

   The settled-question stop above still holds.

5. Otherwise, go through the questions in the report's order, as
   `<mode>` says:
   - **At `auto`, with a `recommendation`**: take it as the answer.
     Say which question you answered, and the answer you gave. Write the
     answer as the recommendation followed by
     ` (lets-go accepted the step's recommendation; the user did not
     decide)`.
   - **At `auto`, without one**: ask the user that question alone.
     Wait for the answer before the next question. The build step's
     question about a test writer's test, a disputed test or an
     untested requirement, is one of these: it never carries a
     recommendation, so the user answers it at either mode. A disputed
     test reaches the user only after its dispute round, or from the
     code round's sixth report.
   - **At `ask`**: ask the user every question, one at a time. Show the
     `recommendation`, when there is one, as the suggested answer. Wait
     for each answer before the next question. Write the answer as the
     user gave it, with no marker, even when they took the
     recommendation: the step records it as the user's.
6. Append each pair, in order, to the answers file. It is a YAML list of
   `question` and `answer` mappings, and keeps the pairs of earlier
   rounds. Quote each value, so YAML keeps it whole:

   ```yaml
   - question: "Which schema should the change use?"
     answer: "lets-minimal (lets-go accepted the step's recommendation; the user did not decide)"
   - question: "Do you confirm the ledger?"
     answer: "yes"
   ```

7. [Run the step](#run-a-step) again with the same prompt file. Add
   `--answers-file .workspace/lets-go/<session>-answers.yaml` to
   `lets delegate step run`. Get the models from the `lets-choose-model`
   skill again, as action 2 of [Run a step](#run-a-step) says. When the
   user allowed a model for this step after `none-allowed`, give the
   skill that model again, and do not ask the user again. Exit 3 goes to
   the subagent step as before.

A step's rounds go on until its report is `done` or `failed`. From
its sixth `needs-input` report, the user answers its questions, as the
limit above says.

## Run a dispute round

In an epic run, each stop in this section ends only its story's run, as
[A stop in an epic run](references/epic-run.md#a-stop-in-an-epic-run)
says. In a story run's child,
[Pass the questions up](references/story-run.md#pass-the-questions-up)
runs this section, and a failed round ends the child as that section
says.

Read this when the code round's `needs-input` report holds a question
with a `dispute` key, as [Relay the questions](#relay-the-questions)
says. A [dispute round](references/terms.md#dispute-round) sends a test
that the build agent disputes back to the
[test writer](references/terms.md#test-writer) once, before the user is
asked. The test writer settles it from the specs: it changes the test,
keeps it with a reason, or finds a gap in the specs. Run the round at
either question mode, and ask the user nothing before it. Never answer
a disputed test's question yourself: it carries no recommendation.

Take each question that holds a `dispute` key, in the report's order,
one round at a time. For that question, `<question>` is its `question`
text, and `<test>` and `<file>` are its dispute's `test` and `file`.
The build step's session is `<name>-build`, so its report is
`.workspace/lets-go/<name>-build-report.json` and its answers file is
`.workspace/lets-go/<name>-build-answers.yaml`.

### Start the round

The round's session is `<name>-test-dispute`: wherever
[Run a step](#run-a-step) or the
[subagent step](references/subagent.md#run-a-step-in-a-subagent) names
`<session>`, use `<name>-test-dispute`, so the round's prompt, message
and report never overwrite the build step's or the test step's.

1. Write `<question>` to `.workspace/lets-go/<name>-test-dispute.md`,
   with your file writing tool, not with a shell command: quotes and
   backticks in the question would break the command.
2. Write the prompt for the test step, as [Run a step](#run-a-step)
   writes a prompt, with the run's values for the test step, the stack
   flags when the story is stacked, and `--dispute-file`:

   ```bash
   lets go step-prompt --for test --name '<name>' --issue '<i>' \
     --issue-url '<issue-url>' --schema '<schema>' --route '<route line>' \
     --questions <mode> --dispute-file .workspace/lets-go/<name>-test-dispute.md \
     > .workspace/lets-go/<name>-test-dispute-prompt.md.new &&
     mv .workspace/lets-go/<name>-test-dispute-prompt.md.new .workspace/lets-go/<name>-test-dispute-prompt.md
   ```

   If the command exits non-zero, act as [Run a step](#run-a-step)
   says for a prompt that cannot be written, and name the dispute
   round as the step.
3. Print this line:

   ```text
   Dispute round: the build step disputes <test> in <file>; sending it to the test writer.
   ```

4. Run the session as [Run a step](#run-a-step) runs the test step,
   from its action 2: the models from the `lets-choose-model` skill for
   `--for test`, the same actions on its result, the assignment line
   with `dispute round` as `<assignment>`, and the same exit-code
   rules, with exit 3 going to the
   [subagent step](references/subagent.md#run-a-step-in-a-subagent).
   Give no `--answers-file`, even when a file of that name exists:

   ```bash
   lets delegate step run --for test --name <name>-test-dispute \
     --prompt-file .workspace/lets-go/<name>-test-dispute-prompt.md \
     --effort high --model <first> --model <second> \
     > .workspace/lets-go/<name>-test-dispute-report.json 2> .workspace/lets-go/<name>-test-dispute-meta.txt
   ```

### Act on the round's outcome

1. Run `lets go records <name>`, and act on it as the
   [loop](#give-out-the-work) does before its first assignment: its three
   stops come first.
2. Compare the `commit` of its `test` record with the one in the latest
   output of `lets go records <name>` from before the round. When they
   differ, or the record is now `null` where it named a commit before,
   the round failed with the reason
   `the dispute round moved the test record`. Fail the round as action 4
   says. In the stop, also say to take the round's commit off the
   branch before running `lets-go` again, and say why:
   - **The record names a commit:** name it. A new run would read it as
     the test step's commit.
   - **The record is `null`:** say that a commit of the round changed a
     path under `openspec/changes/<name>/` or `docs/decisions/`, which
     voids the `test` record. Name no commit as the record's.
3. Read `.workspace/lets-go/<name>-test-dispute-report.json`. When its
   `outcome` is `done`, act on its first evidence line:
   - **`test changed: commit <sha>`,** where `<sha>` is the commit
     that changed the test: print

     ```text
     Dispute round: the test writer changed <test> in commit <sha>.
     ```

     Append to the build's answers file the pair of `<question>` and
     `The test writer changed the test in commit <sha>. (the test writer settled this in a dispute round; the user did not decide)`.
   - **`test kept: <reason>`:** print

     ```text
     Dispute round: the test writer kept <test>: <reason>
     ```

     Append to the build's answers file the pair of `<question>` and
     `The test writer kept the test: <reason> (the test writer settled this in a dispute round; the user did not decide)`.
   - **`gap in the specs: <note>`,** where `<note>` is the test
     writer's note on the gap: print

     ```text
     Dispute round: the specs leave a gap for <test>; the question goes to the user.
     ```

     In `.workspace/lets-go/<name>-build-report.json`, replace that
     question with one whose text is `<question>`, a blank line, and
     `The test writer found a gap in the specs: <note>`, with no
     `recommendation` and no `dispute`. That question goes to the user,
     at either question mode, and you write the user's answer with no
     marker. The gap line tells the build agent that the test has had
     its round.

   Append the pairs as [Relay the questions](#relay-the-questions)
   does: a YAML list that keeps the pairs of earlier rounds, each value
   quoted.
4. The round failed when its report is `failed` or `needs-input`, or is
   `done` with a first evidence line that starts with none of the three
   above. Print this line, with the report's `reason`, or, for a
   `needs-input` or `done` report, the reason
   `the dispute round named no outcome`:

   ```text
   Failed dispute round: <reason>
   ```

   Then stop as
   [Read the report](#read-the-report) stops on a `failed` report from
   the build step: name the build step and the branch `<name>`, say
   that running `lets-go` again on the branch carries on from the first
   unfinished step, and print the pull request's URL when there is
   one. Run no other dispute round and no build step.

### After the rounds

When every question of the report held a `dispute` key, and each
round ended with a changed or a kept test, every question is settled.
Run the build step again, as action 7 of
[Relay the questions](#relay-the-questions) says, with
`--answers-file .workspace/lets-go/<name>-build-answers.yaml`.

Otherwise, some questions remain: each question with no `dispute` key,
and each question that a gap replaced. Read them again from
`.workspace/lets-go/<name>-build-report.json`, in its order. Relay them
as action 5 of [Relay the questions](#relay-the-questions) says, append
their pairs as its action 6 says, and run the build step again as its
action 7 says. In a story run's child,
[Pass the questions up](references/story-run.md#pass-the-questions-up)
says what to do after the rounds instead.
