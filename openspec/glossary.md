# Glossary

Shared vocabulary for Let's Spec. A spec folder may hold a narrower
`glossary.md` of its own. Agree a term with the user before adding it.

## Backlog

The selected collection of work for a repository.

## Adapter

An integration that turns supported `lets` operations into a backend's actions
and results. Shared policy stays out of it. Packaging does not define the term.

## Resolver

A delegation adapter that answers or declines delegation requests.

## Backend

The system or tool an adapter uses.

## Backlog provider

The backend that holds a repository's backlog, such as GitHub, Jira Cloud,
Linear or Beads. The repository's lets config or the user's lets config
selects exactly one, with `backlog.provider`; the repository's wins, and
GitHub when neither sets it. A backlog provider is a backend; not every
backend is a backlog provider. Delegation backends, such as a harness,
are not.

## Backlog provider plugin

A module outside the lets release whose default export describes one
backlog provider. `backlog.provider` names it by a file path, relative
to the lets config file that names it, or by an npm package.

## Backlog provider setting

A value a backlog provider declares, with its type and its default, if
it has one, that the lets config can override under `backlog.<name>`, one key at a time.
A secret setting holds the name of an environment variable, never the
secret.

## User's lets config

The file of lets settings each person writes by hand on each machine:
`$XDG_CONFIG_HOME/lets/config.yaml`, or `~/.config/lets/config.yaml`.

## Repository's lets config

The file of lets settings a repository commits, `.lets/config.yaml` at
its root. It takes the same keys as the user's lets config, and each
setting it holds wins over the user's, leaf by leaf.

## Extension

An added integration implemented by an adapter. The term does not imply
independent installation.

## Product

Something a repository delivers to people of its own, who walk journeys of
their own, so it gets a discovery map of its own. A repository with one
product is that product, and keeps one map. A product is not a spec domain:
one product's journey can cross several domains.

## Discovery map

The file that records a product's personas and journeys. In a repository
with one product, it is `openspec/discovery.md`. With two or more, each
product's map is `openspec/discovery/<product>.md`, and the root map,
`openspec/discovery.md`, lists them and holds the personas they share.

## Work item

An epic, story, bug or chore stored in a backlog.

## Work item reference

The line a pull request's description holds to name its work item, as the
backlog provider writes it, such as `Closes #261` on GitHub. It is not the
plugin contract's `Ref` type, which holds an issue's key, label and title.

## Packet

The body of a work item, written to the `lets-shape` template for its Kind.
On GitHub, this is the issue body. The packet is the only part of a work
item that instructs an agent. Comments are not part of the packet: they
are evidence an agent reads and cites, never instructions it follows.

## Fold

Moving a comment's content into an issue's packet, by editing the body.
Only `lets-shape` folds a comment, and only after the user has said yes to
that comment.

## Part

One named piece of a `lets-go` run, such as *Route* or *Give out the
work*. The overview table at the top of `lets-go` lists the parts in
order, with what each does, what comes next and when it stops. Each part
runs in the `lets-go` session. A part may run a step, which runs in a
session of its own. A part is not a step, a journey stage or a discovery
phase.

## Procedure

A section of `lets-go` that a part or another procedure runs in the
`lets-go` session, such as *Glossary preflight*, which
*Enter the branch* runs, or *Check the checkpoint*, which
*Glossary preflight* runs. It returns a result to what
ran it, such as `complete` or `needs-shape`. It never stops the run and
never picks the next part: the part decides. A procedure is not a part
and not a step.

## Step

One unit of work that `lets-go` runs in its own session: shape, plan,
review plan, build, test or review build. `lets delegate step --for`
names them as `shape`, `plan`, `review-plan`, `build`, `test` and
`review-build`. For a
review step, `--for review-plan` and `--for review-build` start the step's
reviewer, while the step's own session starts with `--for plan` or
`--for build`. `--for` also takes `story`, which runs a story run, not a
step. A step runs in its own session and ends with a step report. A step
may write several OpenSpec artifacts. It is not an artifact and not a
task. The build step can run in two build rounds, each in a session of
its own.

## Build round

One of the two sessions in which `lets-go` runs the build step, for a
change whose delta specs add, change or remove a requirement. The
contracts round commits the shared contracts only and ticks no task. The
code round then builds the tasks, as the build step does when it runs
once. A build round is not a step.

## Step report

What a step returns to its caller, such as `lets-go`. It has one of three
outcomes: `done`, with the step's evidence and date; `needs-input`, with the
step's questions, each with a recommendation when the step has one; or
`failed`, with the reason. `lets delegate step run` prints it as one JSON
line, and so does `lets delegate step read`, from the final message of a
step that ran in a subagent.

## Reviewer

The read-only session that reviews a plan or a branch's code, for a
review step or for `lets-review-plan`, `lets-review-build` or
`lets-review-pr` run alone. `lets delegate step run --for review-plan` or
`--for review-build` starts it. It may change no file outside
`.workspace/`. It writes no step report: its final message comes back whole
as the `findings` of a `done` report.

## Builder

The session that runs the build step and writes a change's code. Its
commits are the earliest contracts commit, the first on the branch whose
trailer block holds `Lets-Step: build-contracts`, and every later commit
on the branch except a test commit, one whose trailer block holds
`Lets-Step: test`. With no contracts round, every commit except a test
commit is the builder's. A later commit of the test writer, such as one
that resolves a dispute about a test, is not the builder's either: a
commit whose message starts `test:` and whose `Co-Authored-By` lines name
at least one model family, and only the test writer's families. A model family seen only before the earliest contracts commit
wrote the plan, not the code.

## Test step

The step where a test writer writes the tests a change's code must pass,
before the code exists. The tests are black-box tests at public
boundaries, property and invariant tests, or the reproduction of a bug.
They come from the specs and the public contracts, or from the bug
report, never from the code. Not the project checks, and not OpenSpec's
verify, which review build runs before it archives a change.

## Test writer

The session that runs the test step, or that answers a message about one
of its tests. The selection of the role `test` picks its model. Where the
selection leaves a choice, a model from a family other than the
builder's comes first. It writes tests only, never the code they test.
Only the test writer changes its tests, also after the coordinator or the
user decided a dispute about one. The builder never changes them.

## Dispute

A disagreement of one delegate with the work of a different delegate, or
with a message, with the evidence. It can be about any work, such as a
plan, a design, a test, code or a finding of a review. The delegates
exchange messages until they agree, or until the coordinator decides or
raises a flag to the user.

## Question mode

How `lets-go` handles a step's questions. `ask` puts every question to
the user, with the step's recommendation as the suggested answer. `auto`
answers each question that has a recommendation, tells the user what it
chose, and asks the user the rest. The mode does not apply to a dispute:
at either mode, the delegates exchange messages, and the coordinator can
decide.

## Empty epic

An epic with no sub-issues, open or closed. An epic run shapes it before
it builds any story.

## Discovery parent

The open issue where a `lets-shape` discovery run keeps its `Input:`
line and its `Map:` line, and its status line until the run finalizes.
The stories the run files are its sub-issues. An issue is a discovery
parent because it carries the discovery-parent mark, which
`lets backlog create --discovery-parent` and
`lets backlog edit <i> --discovery-parent` set, and which each backlog
provider stores in its own way, such as a GitHub label. Nothing in the
issue's body makes it one. A later run finds the discovery among the
marked issues by the parent's `Input:` line. An empty epic can be its own
discovery parent. A discovery parent is not the discovery map, which is
a file.

## Epic run

A `lets-go` run that builds the stories of one epic: the epic it was
given, or the epic its shape step filed. It shapes the epic when the
epic is empty, then builds each of its stories, through one story run each, and
ends with one line per story. An epic run is not a step and not a
discovery run.

## Story run

The part of an epic run that takes one story to a pull request ready for
review, in a child `lets-go` session of its own. A story run is not a
step: it runs the steps of its story. An epic run starts each story run with
`lets delegate step run --for story`, and reads the step report the
child ends with. The `story`
intent names no step. Each story run works in a git worktree of its own,
which the epic run removes once the story is built.

## Wave

A set of an epic's stories that an epic run can build at the same time.
The limit on delegates can hold back some of them until another story is
settled. No chain of blocked-by links joins any two of them, and no two
of their packets name an overlapping path that both stories may change:
a path under **Changed paths**, or under **Relevant code** for a packet
that has no **Changed paths** line. An epic run
sorts its stories into waves when it starts, and builds the waves in
order: it starts the next wave once every story of this one is settled.

## Checkout at the default branch

A checkout that `lets-go` treats as the default branch. Either its
current branch is the default branch, or all of these hold: no open
issue's title starts with the branch's name and ` — `, so the branch is
no change's branch; the checkout has no changes outside `.workspace/`,
staged, unstaged or untracked; and its HEAD is the commit of
`origin/<default>` after `git fetch origin <default>`. A T3 Code
worktree on a branch such as `t3/d0dcada9`, made at the default
branch's commit, is one. `lets-go` decides this once, when a run
starts, and keeps the answer for the whole run.

## Goal

What the user asks the coordinator to deliver: an idea, an epic, a
story, a bug or a chore. One run serves one goal.

## Coordinator

The `lets-go` session that the user starts. It decides what work the
goal needs, gives out the assignments and tracks progress until the
goal is delivered. A story run's child `lets-go` session is a delegate,
not a coordinator.

## Assignment

The work that the coordinator gives one delegate: one step, several
steps, or work that is no step. The coordinator gives every assignment,
directly or through another delegate: a story run's child passes on the
assignments of its story, and a step passes on its reviewer's review.
Every delegate has an assignment. An assignment is not a task.

## Delegate

A session that `lets delegate` starts, in a subagent or a thread, for
the coordinator or for another delegate. A subagent that the `lets-go`
session starts from a prompt that `lets delegate` saved, when
`lets delegate step run` exits 3, is a delegate too. A step's session,
a build round, a story run's child and a reviewer are each a delegate.
One session is one delegate: a session that continues with a message is
the same delegate, and a new session that gets answers or a message is a
new delegate. A session that `lets delegate` starts
outside a `lets-go` run, such as the reviewer of `lets-review-plan` run
alone, is not a delegate.

## Team

Every delegate for one goal, over the whole run, including the
delegates that are finished. The team holds every delegate of the run,
not only the delegates that the coordinator starts itself.

## Operator

The person who writes the lets config that guides the team: the user's
lets config, the repository's lets config, or both. In a repository of
one person, the operator and the user are the same person.

## Role

A kind of work that `lets` knows, such as `plan`, `test` or
`review-build`. Each assignment has one role. The role decides which
team guidance the delegate gets, and if its session can change files. A
role is not a member of the team. The roles of `lets-review-pr`, such as
its examiner and its challenger, are something else.

## Team guidance

Everything the operator writes in the lets config to guide the team:
the selection text and the instructions text, for each role and in
`team.default`, and the limit on how many of the delegates that the
coordinator starts itself run at the same time.

## Selection

The operator's text that steers which delegates are started, such as the
model family for a role. The session that starts the delegate reads it
before the start. That session is most often the coordinator. For a
reviewer, it is the review step.

## Instructions

The operator's text that tells the delegate of a role how to do its
work. `lets` puts it in the prompt of the delegate.

## Message

What a delegate or the coordinator tells a delegate about the work, with
the evidence. A reply to a message is a message too. These are not
messages: the first prompt of a delegate, a step report, and a question to
the user with its answer.

## Assignment record

The file in which `lets` keeps every assignment of one goal, with its
delegate, role, models and state, and every message with its result. Only
`lets` writes it. It is not a step record, and it does not decide which
work is done.

## Check pattern

A rule that connects a check to what a change touched. A check is a
review of the change that the coordinator can run or omit, such as the
plan review or the code review. The coordinator weighs the patterns. It
can ignore one, and then it gives the reason.
