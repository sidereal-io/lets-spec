## ADDED Requirements

### Requirement: lets-go handles each open message
`lets-go` SHALL read each message before it is passed on, and before it gives out more work. It SHALL read the open messages with `lets go assignments`, with no goal: the objects of `messages` whose `open` is `true` and whose `checkout` is this repository root. A message that an earlier run left open is one of them. It SHALL take them in their order. For each one it SHALL read the file that `file` names, and print this line once:

```text
Message <id>, <from> to <to>: <what it says>
```

`<from>` is the `session` of the message, or `coordinator` when it has none: a role does not name one session, because the own session of a review step has the role `plan` or `build` too. `<what it says>` is one sentence in plain words. Then `lets-go` SHALL do one of these, and SHALL judge which:

- **Pass it on** to the session that did the work, as *lets-go passes a message on to the session that did the work* says.
- **Send it to a different role,** when the work in question is that role's. It gives the reason.
- **Answer it,** when the specs, the records or an earlier answer of the user settle it: `lets go message settle <id> --result answered`. When `waits` of the session that sent it is `true`, `lets-go` SHALL also write the answer with `lets go message write --answers <id>`.
- **Decide that no work is needed:** `--result no-work`, with the reason, and a reply as for an answer.
- **Decide a dispute,** as *The coordinator decides a dispute that the delegates do not settle* says.

It SHALL print the `print` of each `lets go message settle`. What only the user can decide SHALL go to the user at `auto` and at `ask`, as a flag. When a command of `lets go message` exits non-zero, `lets-go` SHALL show its stderr and stop. The procedure SHALL be *Handle the messages* in `skills/lets-go/references/messages.md`, and the loop SHALL link it.

#### Scenario: The build found a wrong test
- **WHEN** the build of `lets-go-story` reports `needs-input` with one message to `test`, `3f2a9c1d`, and no question
- **THEN** `lets-go` asks the user nothing, prints a line that starts `Message 3f2a9c1d, lets-go-story-build to test: `, and gives the message to the session `lets-go-story-test`, at `auto` and at `ask`

#### Scenario: The records settle it
- **WHEN** a message of the code review to `build` asks for a fix that commit `1a2b3c4` already holds
- **THEN** `lets-go` records `no-work` with a reason that names `1a2b3c4`, prints the command's `print`, writes a reply for the review build step that waits, and starts no build session

#### Scenario: A message for the wrong role
- **WHEN** a message to `build` is about a requirement that contradicts a second one
- **THEN** `lets-go` gives it to the session of the role `plan`, with a reason, and the record holds `rerouted`

#### Scenario: A run that stopped with an open message
- **WHEN** an earlier run on the goal stopped after the build's report, and its message `3f2a9c1d` is open
- **THEN** the new run handles `3f2a9c1d` before its first assignment

### Requirement: lets-go runs a waiting session again
A session outside the loop can end with a `needs-input` report too: the plan step is done, its session gets a message, and then it asks the user or sends a message of its own. No entry of the `steps` key brings that session back. A run can also stop before it writes the reply that a session waits for. So each time after it handled the open messages, `lets-go` SHALL look for waiting sessions in `lets go assignments`: each assignment whose `waits` is `true` and whose `checkout` is this repository root. This SHALL hold in a new run and in a new child of a story run too, because the record holds what the earlier session knew.

First, for every waiting session, also one that the loop will give out as a step, `lets-go` SHALL write each reply that is missing. A reply is missing when the last report of the session holds a message that is not open, that is not with a session that still works or that waits itself, and that no message of the record answers. A message that replaced it counts as that message. `lets-go` SHALL write the reply with `lets go message write --answers <id>`, from the last report of the session that got the message, or from the result that the message has. The loop then gives the step out with that reply.

Then `lets-go` SHALL run each waiting session again whose `messages` holds an id and that the loop will not give out as a step. It SHALL leave such a session alone while a message that it sent is open, or is with a session that still works or that waits itself. For every other one, it SHALL act in this order:

1. Read the session's last report, `.workspace/lets-go/<session>-report.json`. When it holds a question that has no answer in `.workspace/lets-go/<session>-answers.yaml`, relay its questions as for a step, or in a story run's child, pass them up.
2. Run the session again, once, as *lets-go passes a message on to the session that did the work* says: with `--answers-file` when its answers file exists, and with `--message` for each open message to it. With answers alone, it is a new session, and `lets` gives it the earlier messages again. Its assignment is `message <id>`, with the ids that the waiting assignment holds.

A message to a waiting session whose last report holds a question with no answer SHALL stay open until the question has its answer, so that the session gets both in one run. The procedure SHALL be a part of *Handle the messages* in `skills/lets-go/references/messages.md`.

#### Scenario: The run stops while the user is asked
- **WHEN** the plan step is done, `lets-go-story-plan` got `3f2a9c1d` and asked `Message 3f2a9c1d: do you confirm the new row D9?`, and the run stopped before the user answered
- **THEN** the new run asks the user that question before it gives out a step, and runs `lets delegate step run --for plan --name lets-go-story-plan --answers-file .workspace/lets-go/lets-go-story-plan-answers.yaml`

#### Scenario: The run stops before the reply
- **WHEN** `lets-go-story-plan` waits for a reply to `5e6f7a8b`, the test writer ended `done` with the evidence `commit 4d5e6f7` and no message, and the run stopped then
- **THEN** the new run writes a message that answers `5e6f7a8b` and names `4d5e6f7`, and gives it to `lets-go-story-plan`

#### Scenario: The answer is for the loop's step
- **WHEN** `lets-go-story-build` has `"waits":true`, and the latest output maps `build` to `false`
- **THEN** `lets-go` does not run it as a waiting session: the loop gives out build

#### Scenario: The build waits for a reply that nobody wrote
- **WHEN** `lets-go-story-build` ended `needs-input` with the message `3f2a9c1d` to `test`, `lets-go-story-test` got it and ended `done` with the evidence `The test matches the scenario A plan commit.` and no message, and the run stopped then
- **THEN** the new run writes a message that answers `3f2a9c1d` and holds that evidence, and gives out build with `--message` and the id of that reply

#### Scenario: The message is with the build
- **WHEN** `lets-go-story-plan` waits for a reply to a message to `build`, and that message is open until the loop gives out build
- **THEN** `lets-go` goes through the entries and gives out build with the message, and does not run `lets-go-story-plan` before the reply

### Requirement: lets-go passes a message on to the session that did the work
`lets-go` SHALL choose the session that gets a message in this way:

- A message whose `replyTo` names a session goes to that session: it is a reply.
- Any other message goes to the session that made the work in question. For a role, that is the last assignment of that role in `lets go assignments` that made the work in question, such as `<name>-plan`, `<name>-test` or `<name>-build`, and for a reviewer `<name>-plan-review` or `<name>-code-review`. The own session of a review step has the role `plan` or `build` too, but it made neither the plan nor the code.

There SHALL be no fixed list of roles, so a role that `lets` adds later needs no new rule. When that session belongs to a step that the loop will give out, the message SHALL stay open, and the loop SHALL give the step out with it. That is a step whose `done` is `false` in the latest output and whose entry the loop does not pass over. Otherwise `lets-go` SHALL give the message to the session at once: also when the `done` of plan, build contracts or test is `false` after an edit of the plan, and the loop passes over the entry. Either way it SHALL do so as *Run a step* runs a step, with `--message <id>` for each open message to that session, and `--reason` in one line. The prompt file is the one of that step, or the prompt that the review step wrote for its reviewer: `lets` uses it only when it must start a new session. `lets-go` SHALL add `--new-session` when it has a reason to start one, and `--reason` SHALL then give it. For a reviewer, it SHALL pass the `models` of the reviewer's assignment.

Two kinds of message need care:

- **A message to the test writer.** Before it is passed on, `lets-go` SHALL check that it holds no code, and no text of the plan except the specs. When it does, `lets-go` SHALL write a message without that text, with `lets go message write --to test --replaces <id>`, and pass that one on. `lets` cannot make this check.
- **A message to a reviewer.** The reviewer answers about its finding in its own session. That is not a second review and sets no verdict. A second review of changed work SHALL get a new session, which the review step starts.

#### Scenario: The test step is done
- **WHEN** `3f2a9c1d` is a message from the build about a test, and the latest output maps `test` to `true`
- **THEN** `lets-go` runs `lets delegate step run --for test --name lets-go-story-test --message 3f2a9c1d` with a `--reason`, and the record line says if the session went on

#### Scenario: The plan changed before the first ticked task
- **WHEN** the test step has its `Done` line, the build disputed the plan before it ticked a task, the plan session then changed a spec, so that the latest output maps `test` to `false`, and a message to `test` says that the edit made a test old
- **THEN** `lets-go` gives the message to `lets-go-story-test` at once, with the assignment `message <id>`, does not run the test step again, and after the test writer's `done` report goes on with the build

#### Scenario: The reply waits for the build
- **WHEN** the test writer replied with `77b0c1e2` to the build's message, and the latest output maps `build` to `false`
- **THEN** the loop gives out build with `--name lets-go-story-build --message 77b0c1e2`, and prints `Assigning build to lets-go-story-build:` before it

#### Scenario: A fix of the plan gets its review first
- **WHEN** the build sent a message to `plan`, and the plan session changed `design.md` and replied
- **THEN** `lets-go` chooses the plan review again, because its choice is due, before it gives out build with the reply

#### Scenario: A message to the test writer that holds code
- **WHEN** the build's message to `test` quotes the function that it wrote
- **THEN** `lets-go` writes a message with the test, the spec line and the difference, and without the function, and passes on only that one

#### Scenario: A dispute about a finding
- **WHEN** the review plan step sent a message to `review-plan` about finding 2
- **THEN** `lets-go` gives it to the session `lets-go-story-plan-review`, and gives the answer to the session `lets-go-story-review-plan`, which then finishes its review

### Requirement: lets-go reads the report of a session that got a message
For a session that the loop gave out as a step, `lets-go` SHALL read the report as it reads any report of that step. For every other session that got a message, a reviewer included, `lets-go` SHALL run `lets go records <name>` and stop as before the first assignment when the records say so. A `done` report SHALL then stand, unless one of these is true:

- The step was done before the session got the message, and is not done now.
- The `test` record named a commit before the session got the message, and now names a different one or is `null`. Then the record no longer names the commit of the test step, and its tests lose their protection.

For a report that stands, `lets-go` SHALL print this line, with `the reviewer answered` as the evidence of a reviewer:

```text
Done message <id>: <date>. <evidence>
```

Then it SHALL handle the messages of the report. When `waits` of the session that sent the message is `true`, and the report holds no reply, `lets-go` SHALL write the reply itself from the evidence of the report. On a `failed` report, and when a `done` report does not stand, it SHALL print this line and stop, as it stops on a failed step:

```text
Failed message <id>: <reason>
```

When the `test` record moved, the reason SHALL be `the session moved the test record`. When the record names a commit, the stop SHALL name it, and say to take it off the branch before `lets-go` runs again: a new run would read it as the commit of the test step. When the record is `null`, the stop SHALL name no commit as the record's, and say that a commit of the session with the trailer `Lets-Step: test` also changed a path under `openspec/changes/<name>/` or `docs/decisions/`, and must come off the branch.

#### Scenario: The session moved the test record
- **WHEN** the `test` record named `9c0ffee`, the session `lets-go-story-test` got `3f2a9c1d` and committed `4d5e6f7` with the trailer `Lets-Step: test`, and the `test` record now names `4d5e6f7`
- **THEN** `lets-go` prints `Failed message 3f2a9c1d: the session moved the test record`, names `4d5e6f7`, says to take it off the branch, and gives out no more work

#### Scenario: The test writer changed its test
- **WHEN** the session `lets-go-story-test` got `3f2a9c1d`, and reports `done` with the evidence `commit 4d5e6f7` and a reply to `build`
- **THEN** `lets-go` prints a line that starts `Done message 3f2a9c1d: ` and holds `commit 4d5e6f7`, prints no second `Done test:` line, and gives the build the reply

#### Scenario: No reply in the report
- **WHEN** the session reports `done` with the evidence `commit 4d5e6f7` and no message, and the build waits
- **THEN** `lets-go` writes a message to `build` that names `4d5e6f7` and answers `3f2a9c1d`

#### Scenario: The session failed
- **WHEN** the session reports `failed` with the reason `the tests do not run`
- **THEN** `lets-go` prints `Failed message 3f2a9c1d: the tests do not run`, names the branch, says that a new run carries on, and gives out no more work

### Requirement: The coordinator decides a dispute that the delegates do not settle
Any delegate can dispute the work of a different delegate, or a message. The delegates exchange messages through `lets-go` until they agree. When the delegate that owns the work keeps it, and the other one still does not agree, `lets-go` SHALL decide, at `auto` and at `ask`. It SHALL judge from the specs, the records and the evidence in the messages, and run `lets go message settle <id> --result decided --reason <reason>` on the last message of the dispute. The reason SHALL say what was in dispute, what it decided, and why, so that the user can judge it from the pull request. Then `lets-go` SHALL write the decision as a message to the delegate that must act on it, and as a reply to the one that waits.

Only the delegate that owns the work SHALL change it, also after the coordinator or the user decided. So only the test writer changes its tests.

`lets-go` SHALL NOT decide against a requirement, against an answer that the user confirmed or against the scope, and SHALL NOT fill a gap in the specs. For these it SHALL raise a flag, as *lets-go raises a flag when the work does not converge* says. The user's answer goes as a message to the delegate that owns the work: to `plan`, when the specs must change. When a decided dispute comes back with no new evidence, `lets-go` SHALL raise a flag and SHALL NOT decide it again.

#### Scenario: The test writer keeps its test
- **WHEN** the test writer replied that the scenario *A plan commit* names the planned key, and the build still does not agree and gives no new evidence
- **THEN** `lets-go` asks the user nothing, records `decided` with its reason, the **Coordinator decisions** section of the pull request lists it, and the build gets a message that says to change the code

#### Scenario: The decision is for the builder
- **WHEN** `lets-go` decides that the test does not match the scenario
- **THEN** the session of the test writer gets the decision and changes the test, and the build changes no test

#### Scenario: A dispute about a design
- **WHEN** the build disputes a choice in `design.md`, the plan session keeps it, and no requirement depends on it
- **THEN** `lets-go` decides, and the session of the plan changes `design.md` when the decision is for the build

#### Scenario: A gap in the specs
- **WHEN** the test writer replies that no requirement says what the key is
- **THEN** `lets-go` raises a flag at `auto` and at `ask`, and gives the user's answer to `plan`, which changes the spec

#### Scenario: A decided dispute comes back
- **WHEN** `lets-go` decided a dispute for the test writer, and the build sends the same point again with no new evidence
- **THEN** `lets-go` raises a flag, and records no second `decided`

### Requirement: The plan session answers a message about the plan
`skills/lets-plan/SKILL.md` SHALL tell the plan session what to do with a `## Messages` section, in the session that wrote the plan and in a new one. When the change state is `blocked`, the plan is not ready: the session SHALL continue it with `openspec-propose`, with the messages in mind. Otherwise it SHALL NOT invoke `openspec-propose`. It SHALL judge each message from the confirmed ledger, the issue's packet, the specs and the evidence in the message, and then do one of these:

- **It does not agree:** it changes nothing for that message, and replies with its evidence.
- **It agrees:** it revises the plan with the `openspec-update-change` skill, and commits the edit. The message stands for the confirmation that this skill asks for, because nobody can answer in the session. It keeps the ledger, the specs, the design, the ADR manifest with its records and the tasks in agreement with each other.
- **The change needs the user:** an edit that goes against a requirement that the user confirmed, a row of the ledger whose source is the user, or the scope. It changes nothing for that message, and asks with a `needs-input` report.

When an edit changes what the code must do, and a task is already ticked, the session SHALL add an unticked task that names the changed requirement and its verify command. It SHALL NOT untick a task. Without that task, the build stays done against a spec that it does not meet. When the edit makes a test of the test writer wrong or old, the session SHALL also send a message `to: test` that names the test and the changed scenario: the test step does not run again in this run.

#### Scenario: A dispute about the design after the build
- **WHEN** every task is ticked, a message from the code review says that *Records print as JSON* must name the exit code, and the session of the plan agrees
- **THEN** it changes the spec with `openspec-update-change`, adds an unticked task for *Records print as JSON*, commits both, and replies with the commit, and `lets go records` then maps `build` to `false`

#### Scenario: A new session gets the message
- **WHEN** a new session gets the prompt of the plan step with a `## Messages` section, and the change state is `ready`
- **THEN** it does not invoke `openspec-propose`, and answers the message

#### Scenario: The session does not agree
- **WHEN** the message asks for a design that contradicts a requirement, and the evidence does not show that the requirement is wrong
- **THEN** the session commits nothing, and its reply names the requirement

#### Scenario: A row that the user decided
- **WHEN** the message asks for an edit that contradicts a row of the ledger whose source is the user
- **THEN** the session commits nothing for it, and ends with a `needs-input` report whose question starts `Message 3f2a9c1d: ` and names the row

#### Scenario: The edit makes a test old
- **WHEN** the edit changes what the scenario *A plan commit* expects, and the test commit's `Tested:` paragraph names a test of its requirement
- **THEN** the report holds a message `to: test` that names that test and the scenario

### Requirement: A repeated build gets a message about the missed work
A build is a repeated build when `lets go assignments` holds a session `<name>-build` of this run that ended with a `done` report, and the `done` of build is now `false`. When `lets-go` gives out a repeated build, the build SHALL get a message that says who found the missed work, which unticked tasks are open and what each one asks for, and where the evidence is. The step that found the work sends it in its report. When no open message to that session holds these facts, `lets-go` SHALL write one with `lets go message write --to build`, from the report of the step, `tasks.md`, the commit that added the task and the **Plan review** section. It SHALL state no fact that it did not find there. A build that stopped in the middle is not a repeated build, and SHALL get no such message.

#### Scenario: A second plan review adds a task
- **WHEN** `lets-go` printed `Done build:` in this run, the review plan step ran again and added the unticked task 2.4, and its `done` report holds a message to `build` about it
- **THEN** `lets-go` gives out build with that message, and writes none of its own

#### Scenario: No message names the task
- **WHEN** build is a repeated build, and no message to it is open
- **THEN** `lets-go` writes a message that names who found the work, the task and the evidence, and gives out build with it

#### Scenario: A build that stopped
- **WHEN** an earlier run stopped in the middle of its first build
- **THEN** the new run gives out build with no `--message`, in a new session

### Requirement: A story run's child handles the messages of its story
In an epic run, the child session of a story run gives out the steps of its story, so it SHALL handle the messages of that story itself, as *lets-go handles each open message* says, and SHALL decide its disputes. It SHALL pass up no message, and no message SHALL go to a story run. It SHALL pass a flag up, as *lets-go raises a flag when the work does not converge* says. It SHALL leave the message that the flag is about open, so that the next child of the story finds it, records `raised` with the user's answer, and writes the answer as a message. When a session fails on a message, the child SHALL end with a `failed` report whose reason is `failed at message <id>: ` followed by the session's reason.

#### Scenario: A child settles a dispute
- **WHEN** in a story run's child, the build sends a message to `test`, and the test writer changes its test
- **THEN** the child gives the reply to the build, and ends with no `needs-input` report for the dispute

#### Scenario: A flag about a message
- **WHEN** the child finds a gap in the specs through the message `3f2a9c1d`, and passes a flag up
- **THEN** it ends with a `needs-input` report with one question that starts `Flag: ` and names `3f2a9c1d`, and `3f2a9c1d` is still open

#### Scenario: The next child acts on the answer
- **WHEN** the story prompt's `## Answers` section answers that flag
- **THEN** the child records `raised` for `3f2a9c1d` with the answer, and writes a message to `plan` that holds it

### Requirement: The README says which fixes go out as messages
The README's `lets-go` section SHALL say, in words that a user with no knowledge of the code can follow:

- which fixes a review step makes itself: the small ones that its findings name;
- which fixes go out as messages: a fix in work that a different delegate must change, such as a test, a task that a review adds after the build, or a fix that is larger than its finding;
- what this saves: a review with only small findings starts no more sessions;
- what it costs: the session that wrote the work does not see a small fix, and the step that reads the findings both judges them and fixes them;
- that delegates can dispute each other's work, that the coordinator can decide, and that the **Coordinator decisions** section of the pull request lists each decision before the merge;
- that `lets go assignments` shows the messages, and until when.

It SHALL NOT name a dispute round.

#### Scenario: The user asks who fixed a finding
- **WHEN** a user reads the `lets-go` section of `README.md`
- **THEN** the reader can say which fixes the review step makes, which ones it sends out, what that saves and what it costs, and where the decisions are

#### Scenario: The old term is gone
- **WHEN** a test reads `README.md` and every file under `skills/`
- **THEN** none of them holds `dispute round`, in any case

## MODIFIED Requirements

### Requirement: lets-go gives out the work that is due
After *Set the question mode*, on the change's branch, `lets-go` SHALL run `lets go records <name>` from the repo root, once, before the first assignment. It SHALL act on what the command prints, in this order:

1. When the command exits non-zero, `lets-go` SHALL show the user its stderr, stop, and run no step.
2. When the `pull-request` key is `MERGED` or `CLOSED`, `lets-go` SHALL stop as *A closed pull request ends the run* says.
3. When the `disagreements` key is not empty, `lets-go` SHALL stop as *Records that disagree stop the run* says.

Before the first assignment, and after the check of each `done` or `needs-input` report, `lets-go` SHALL handle the open messages, as *lets-go handles each open message* says, and then the waiting sessions, as *lets-go runs a waiting session again* says. Then `lets-go` SHALL go through the entries of the `steps` key of the latest output, in their order, and pass over each entry whose step already has a line in this run, a `Skipped` line or a `Done` line, and each entry whose `settled` is `true`, printing no line for it: an earlier run on the same goal settled that step, as *go-records* says. Review plan and build are the two exceptions: when the latest output says that the `done` of one of them is `false`, `lets-go` SHALL not pass over its entry, even with a line in this run or `settled` `true`. For review plan, a later step then touched the plan, and no review asked for that edit. For build, `tasks.md` then holds an unticked task, such as one that a plan review after the build added. For an entry whose `done` is `true`, it SHALL print the entry's `line`, as *lets-go prints a done step's line as lets go records gives it* says. At the first entry whose `done` is `false`, it SHALL first choose the review of that step when the step is review plan or review build and the choice is due, as *lets-go chooses the reviews from what the change touched* says. It SHALL then give the step to a delegate, unless the choice omits the plan review, as *Each step runs through lets delegate step* says, with the entry's `step` as `<step>`, its `for` as `<for>` and its `session` as `<session>`. It SHALL read the step's report as *A run ends on done, failed, or a repeated question* says. After a `done` report, it SHALL run `lets go records <name>` again and check the report, as *A done report is checked against its record* says. When that check passes, it SHALL print the step's `Done` line and go through the entries of that newer output from the first entry again, because the step changed the records. After a `needs-input` report, it SHALL run the command again and check the report, as *A needs-input report is checked against the records* says. When that check passes, that newer output becomes the latest output, and `lets-go` SHALL act on the report as that requirement says: handle its messages, then relay its questions, or in a story run's child, pass them up. When the report holds a question, it SHALL not go through the entries again until the step's next round reports. When the `session` of an entry that it does not pass over has open messages that wait for it, `lets-go` SHALL give the step out with those messages, as *lets-go passes a message on to the session that did the work* says. The loop SHALL end when every entry has a line in this run or is settled, the `done` of review plan and of build is `true`, no message of this checkout is open, and no session waits that *lets-go runs a waiting session again* must run. Each further pass needs a new unticked task, or a new edit of the plan that no review asked for. No number limits the passes: before each one, `lets-go` judges if the work converges, as *lets-go raises a flag when the work does not converge* says. A repeated build SHALL get a message, as *A repeated build gets a message about the missed work* says. A step that runs again SHALL keep its answers file and its count of `needs-input` reports: an answer of the user holds for the whole run, and the user answers the questions of a step that asked five times.

The latest output is the one from before the first assignment, the one from after the last `done` or `needs-input` report, or the one from after the last choice that `lets-go` recorded. `lets-go` SHALL make no other read to decide which step is due or what a line says. Only the choice of a review, a message and the evidence of a flag can read more, as their requirements say, and none of them decides which step is due. It SHALL not run `git status`, `gh pr view` or `openspec instructions apply` to decide whether a step is done, and SHALL not restate a done test: *go-records* says each one. `lets-go` SHALL hold no table of the steps and no list of their order: the order of the entries is the order of the steps. An entry of plan, build contracts or test whose step already has a line in this run, or whose `settled` is `true`, SHALL never run again as a step while the run on the goal is unfinished, even when a later output says that it is not done. Its session can still get a message. So the builder writes the contracts and the tests of a task that a plan review after the build added. Review plan and build can run again, as the exceptions above say. The loop SHALL be the part *Give out the work* of `skills/lets-go/SKILL.md`. For review plan, `lets go records` applies *Check an earlier review* in the `lets-review-plan` skill, so the loop SHALL not apply that rule itself.

#### Scenario: A branch with no change
- **WHEN** `lets go records lets-go-chore` exits 0 with `"disagreements":[]`, `"pull-request":null` and every entry of `steps` with `"done":false`
- **THEN** the first step `lets-go` gives out is plan, with `--for plan` and `--name lets-go-chore-plan`, and `lets-go` prints only the shape skip line before it

#### Scenario: A ready plan
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and the entries of `steps` say `"done":true` for plan and `"done":false` for the other steps
- **THEN** `lets-go` prints the shape line and plan's `line`, chooses the plan review, gives out review plan when the choice is `run`, runs `lets go records lets-go-chore` again after review plan reports `done`, and gives out build contracts when that output's entry for build contracts says `"done":false`

#### Scenario: Every task ticked
- **WHEN** the entries of `steps` say `"done":true` for plan, review plan, build contracts, test and build, and `"done":false` for review build
- **THEN** `lets-go` prints the shape line and five `line` values, chooses the code review when the choice is due, then gives out review build

#### Scenario: An archived change
- **WHEN** every entry of `steps` says `"done":true`, and `disagreements` is `[]`
- **THEN** `lets-go` prints the shape line and the `line` of each of the six entries, in their order, and gives out no step

#### Scenario: A built change whose review is missing
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and the entries of `steps` say `"done":true` for plan, build contracts, test and build, and `"done":false` for review plan and review build
- **THEN** `lets-go` prints the shape line and plan's `line`, chooses `run` for the plan review, gives out review plan, then prints the `line` of build contracts, test and build from the output after review plan's `done` report, chooses the code review, and gives out review build

#### Scenario: A lets-minimal change keeps the order of its lines
- **WHEN** `openspec/config.yaml` and the change's `.openspec.yaml` both say `schema: lets-minimal`, and before the first assignment the entries of `steps` say `"done":false` for plan and `"done":true` for review plan
- **THEN** `lets-go` gives out plan first, prints `Done plan:` after its checked `done` report, and only then prints review plan's `line`, `Skipped review plan: not in the lets-minimal route.`

#### Scenario: A review round adds a task
- **WHEN** the output before the first assignment said `"done":true` for build, the review plan step ran in this run, and its `REVISE` round added an unticked task to `tasks.md`, so the output after its `done` report says `"done":true` for build contracts and test and `"done":false` for build
- **THEN** `lets-go` gives out build with a message that names the task, and prints no `line` for build

#### Scenario: A step that a later step undoes
- **WHEN** `lets-go` printed a `Done` line for review plan, build contracts, test and build in this run, a commit of the build changed a decision record, `lets-go` then omitted the second plan review, and the output after that choice says `"done":false` only for review build
- **THEN** `lets-go` prints no second line for a step, and goes on to the choice of the code review

#### Scenario: The build edits the plan
- **WHEN** `lets-go` printed `Done review plan:` in this run, the build step changed `design.md` and reports `done`, and the output after it says `"done":false` for review plan and `"due":true` for `plan-review`
- **THEN** `lets-go` prints `Done build:`, then chooses the plan review again and prints the choice with its reason, before it chooses the code review

#### Scenario: A plan review after the build adds a task
- **WHEN** `lets-go` printed `Done build contracts:`, `Done test:` and `Done build:` in this run, review plan then ran again and added a requirement and an unticked task, and the output after its `done` report says `"done":true` for plan, review plan and test, because a task is ticked, and `"done":false` for build contracts, build and review build
- **THEN** `lets-go` prints a second `Done review plan:` line, passes over build contracts and test, gives out build with a message that names the task, and after its checked `done` report prints a second `Done build:` line, before it chooses the code review

#### Scenario: A plan review after the build adds no task
- **WHEN** `lets-go` printed `Done build:` in this run, review plan then ran again and its fixes needed no build, and the output after its `done` report says `"done":true` for review plan and build
- **THEN** `lets-go` gives out no build, and goes on to the choice of the code review

#### Scenario: A second plan review keeps the answers
- **WHEN** the user answered a question of the first plan review in this run, review plan reported `done`, and `lets-go` gives out review plan again after the build
- **THEN** `lets-go` gives it out with `--answers-file .workspace/lets-go/<name>-review-plan-answers.yaml`, and the file still holds that answer

#### Scenario: A new run finds an unticked task after a settled build
- **WHEN** an earlier run on #442 printed `Done build:`, its second plan review added an unticked task, the run then stopped, and in the new run the output before the first assignment says `"settled":true` for every entry but review build, `"done":false` for build contracts, build and review build, and `"done":true` for plan, review plan and test
- **THEN** `lets-go` prints no line for the settled steps, and gives out build, with a message that names the task, before review build

#### Scenario: The loop waits for an open message
- **WHEN** every entry of `steps` has a line in this run, and a message to `plan` is still open
- **THEN** `lets-go` handles that message before the loop ends

#### Scenario: An unknown change state
- **WHEN** `lets go records lets-go-chore` exits 4, and its stderr names the state `no_tasks` and holds the CLI's `instruction`
- **THEN** `lets-go` shows that stderr, stops, and gives out no step

#### Scenario: The loop runs no done test itself
- **WHEN** a reader reads *Give out the work*
- **THEN** the reader finds `lets go records <name>` and the `steps` key, and does not find `gh pr view <name> --json number,url,state,isDraft,body` or `openspec instructions apply`

#### Scenario: The loop names the needs-input check
- **WHEN** a test reads the *Give out the work* section of `skills/lets-go/SKILL.md`, with each line break read as a space
- **THEN** the section names the `needs-input` report where it says that the loop runs `lets go records <name>` again after a step's report

#### Scenario: The loop names the latest output
- **WHEN** a test reads the *Give out the work* section of `skills/lets-go/SKILL.md`, with each line break read as a space
- **THEN** it says that the latest output of `lets go records <name>` is the one from before the first assignment, the one from after the last `done` or `needs-input` report, or the one from after the last recorded choice

#### Scenario: A new run passes over a step an earlier run settled
- **WHEN** an earlier run on #442 printed `Done build contracts:` and stopped during build, and in the new run the output before the first assignment says `"done":false` and `"settled":true` for build contracts, `"done":true` for plan, review plan and test, and `"done":false` for build
- **THEN** `lets-go` prints the `line` of plan, review plan and test, prints no line for build contracts, and gives out build

#### Scenario: A new run finds an edited plan
- **WHEN** an earlier run on #442 printed `Done review plan:` and stopped during build, a commit of that build changed `design.md`, and in the new run the output before the first assignment says `"done":false` and `"settled":true` for review plan and `"due":true` for `plan-review`
- **THEN** `lets-go` chooses the plan review, prints the choice with its reason, and only then goes on to the build step

### Requirement: A done report is checked against its record
After a `done` report from plan, review plan, build contracts, test, build or review build, the walk SHALL check the report before it prints the step's line. It SHALL run `lets go records <name>` again, because the step may have changed any record, and act on its output as before the walk: a non-zero exit, a merged or closed pull request, or a disagreement stops the run. When the records disagree, `lets-go` SHALL stop as *Records that disagree stop the run* says. Otherwise, when the `done` key maps the row's step to `true`, the walk SHALL print the step's `Done` line and go on. When it maps the step to `false`, the step has failed. `lets-go` SHALL print its `Failed` line, whose reason is `the step reported done, but lets go records <name> says it is not done`. It SHALL end the walk as for a `failed` report, and SHALL not run the step again. A session that got a message, and that the loop did not give out as a step, SHALL get no such check: *lets-go reads the report of a session that got a message* says how `lets-go` reads its report. A shape step's `done` report SHALL need no check of its own: *Check the issue* runs *Confirm the packet* after it, and a second `needs-shape` stops the run.

#### Scenario: Plan reports done on a blocked change
- **WHEN** the plan step reports `done`, and `lets go records lets-go-chore` then maps `plan` to `false`
- **THEN** `lets-go` prints `Failed plan: the step reported done, but lets go records lets-go-chore says it is not done`, prints no `Done plan:` line, and runs no review plan

#### Scenario: Review plan reports done with no section
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the review plan step reports `done`, and `lets go records lets-go-chore` then maps `review-plan` to `false`
- **THEN** `lets-go` prints a line that starts `Failed review plan: the step reported done, but`, and runs no build

#### Scenario: Review build reports done on a draft
- **WHEN** the review build step reports `done`, and `lets go records lets-go-chore` then prints the entry `{"row":"archive-not-ready","found":"isDraft: true"}`
- **THEN** `lets-go` prints `Records disagree:`, names `isDraft: true`, and prints no `Done review build:` line

#### Scenario: Plan leaves a file uncommitted
- **WHEN** the plan step reports `done`, and `lets go records lets-go-chore` then prints the entry `{"row":"dirty-tree","found":"openspec/changes/lets-go-chore/tasks.md"}`
- **THEN** `lets-go` prints `Records disagree:`, names the path, prints no `Done plan:` line, and runs no review plan

#### Scenario: A report the records agree with
- **WHEN** the build step reports `done`, and `lets go records lets-go-chore` then maps `build` to `true`
- **THEN** `lets-go` prints `Done build:` with the report's date and evidence, and goes on to review build

#### Scenario: The contracts round reports done with no contracts commit
- **WHEN** the contracts round reports `done`, and `lets go records lets-go-chore` then maps `build-contracts` to `false` because no commit carries a `Lets-Step: build-contracts` trailer
- **THEN** `lets-go` prints `Failed build contracts: the step reported done, but lets go records lets-go-chore says it is not done`, and runs no build

#### Scenario: A test step with no trailer
- **WHEN** the test step reports `done`, and `lets go records lets-go-chore` then maps `test` to `false` because no commit after the contracts commit carries a `Lets-Step: test` trailer
- **THEN** `lets-go` prints `Failed test: the step reported done, but lets go records lets-go-chore says it is not done`, and runs no build

#### Scenario: A message session while the step is not done
- **WHEN** the session `lets-go-chore-test` got the message `3f2a9c1d` after an edit of the plan made the `done` of test `false`, and it reports `done`
- **THEN** `lets-go` prints a line that starts `Done message 3f2a9c1d: `, prints no `Failed test:` line, and goes on

### Requirement: A needs-input report is checked against the records
After a `needs-input` report from plan, review plan, build contracts, test, build or review build, `lets-go` SHALL check the report before it acts on its messages and questions. It SHALL run `lets go records <name>` again, because the step may have changed any record, and act on its output in this order:

1. When the command exits non-zero, or its `pull-request` key is `MERGED` or `CLOSED`, `lets-go` SHALL stop as before the first assignment.
2. When the `disagreements` key is not empty, the step has failed. Its reason SHALL be `the step reported needs-input, but lets go records <name> finds records that disagree: ` followed by each entry as its `row`, a colon, a space and its `found`, with `; ` between two entries.
3. When the `done` key maps the step's key to `true`, the step has failed: a commit finished it before it asked. This SHALL not hold for a session that got a message and that the loop did not give out as a step: its step stays done while the session asks or sends a message. Its reason SHALL be `the step reported needs-input, but lets go records <name> says it is done`.
4. Otherwise, `lets-go` SHALL act on the report: handle its messages, as *lets-go handles each open message* says, and then relay its questions, or in a story run's child, pass them up.

When the step has failed here, `lets-go` SHALL print the step's `Failed` line with that reason, and end the walk as for a `failed` report. It SHALL relay no question, write no answers file pair, pass no question up, add no line to a rounds file, pass no message on, and not run the step again. Before it says that running `lets-go` again carries on from the first unfinished step, it SHALL say what that run finds:

- For records that disagree, it SHALL print the fix for each entry's `row`, as *Records that disagree stop the run* gives it, and say to make each fix by hand before running `lets-go` again. Otherwise the next run stops on the same records.
- For a step that is done, it SHALL say that the step's questions have no answers, and that the next run treats the step as done unless the user takes the commit that finished it off the branch.

A plain walk and a story run's child SHALL make this check alike. A story run's child that fails here SHALL end with a `failed` report whose reason is `failed at <step name>: ` followed by the reason above, so the epic run learns which step broke the rule. A shape step's `needs-input` report SHALL need no check: shape runs before the change has a branch.

`skills/lets-go/SKILL.md` SHALL hold the two reasons' fixed parts, `the step reported needs-input, but lets go records <name> finds records that disagree` and `the step reported needs-input, but lets go records <name> says it is done`, exactly as written, so a test can find them. Each may wrap across lines.

#### Scenario: The fixed parts of the reasons
- **WHEN** a test reads `skills/lets-go/SKILL.md`, with each line break read as a space
- **THEN** it holds `the step reported needs-input, but lets go records <name> finds records that disagree` and `the step reported needs-input, but lets go records <name> says it is done`

#### Scenario: Plan asks and leaves the change folder uncommitted
- **WHEN** the plan step reports `needs-input`, and `lets go records lets-go-chore` then prints the entry `{"row":"dirty-tree","found":"openspec/changes/lets-go-chore/"}`
- **THEN** `lets-go` prints `Failed plan: the step reported needs-input, but lets go records lets-go-chore finds records that disagree: dirty-tree: openspec/changes/lets-go-chore/`, prints the `dirty-tree` fix `Commit or discard the path.`, asks the user no question, and writes no pair to `.workspace/lets-go/lets-go-chore-plan-answers.yaml`

#### Scenario: Plan asks and leaves the brainstorm with no pull request
- **WHEN** the plan step reports `needs-input`, and `lets go records lets-go-chore` then prints the entry `{"row":"brainstorm-without-pull-request","found":"openspec/changes/lets-go-chore/brainstorm.md"}`
- **THEN** `lets-go` prints `Failed plan: the step reported needs-input, but lets go records lets-go-chore finds records that disagree: brainstorm-without-pull-request: openspec/changes/lets-go-chore/brainstorm.md`, and asks the user no question

#### Scenario: Two entries in one reason
- **WHEN** the build step reports `needs-input`, and `lets go records lets-go-chore` then prints the entries `{"row":"dirty-tree","found":"lets/src/go/walk.ts"}` and `{"row":"null-record","found":"build"}`
- **THEN** the reason of the `Failed build:` line ends with `dirty-tree: lets/src/go/walk.ts; null-record: build`

#### Scenario: Plan asks after a commit that finishes it
- **WHEN** the plan step reports `needs-input`, and `lets go records lets-go-chore` then prints `"disagreements":[]` and maps `plan` to `true` under `done`, because the step committed `tasks.md`
- **THEN** `lets-go` prints `Failed plan: the step reported needs-input, but lets go records lets-go-chore says it is done`, asks the user no question, and does not run review plan

#### Scenario: A story run's child passes up no question from a broken round
- **WHEN** in a story run's child, the plan step reports `needs-input`, and `lets go records lets-go-chore` then prints the entry `{"row":"dirty-tree","found":"openspec/changes/lets-go-chore/"}`
- **THEN** the child adds no line to `.workspace/lets-go/lets-go-chore-plan-rounds.txt`, and ends with a `failed` report whose reason is `failed at plan: the step reported needs-input, but lets go records lets-go-chore finds records that disagree: dirty-tree: openspec/changes/lets-go-chore/`

#### Scenario: A round that leaves the records in agreement
- **WHEN** the plan step reports `needs-input` with the question `Which schema?`, and `lets go records lets-go-chore` then prints `"disagreements":[]`, `"pull-request":"OPEN"` and maps `plan` to `false` under `done`
- **THEN** `lets-go` relays `Which schema?` as the question mode says; in a story run's child, the child ends with a `needs-input` report that holds `Which schema?`

#### Scenario: A resumed story run's child reaches the step that asked
- **WHEN** the plan step's last round reported `needs-input` and passed this check, and the epic run starts the child again with an `## Answers` section that answers its questions
- **THEN** the child's `lets go records lets-go-chore` before the walk prints `"disagreements":[]` and maps `plan` to `false` under `done`, and the child runs the plan step with `--answers-file .workspace/lets-go/lets-go-chore-plan-answers.yaml`

#### Scenario: The command fails after needs-input
- **WHEN** the plan step reports `needs-input`, and `lets go records lets-go-chore` then exits 4
- **THEN** `lets-go` shows the user the command's stderr, relays no question, and stops

#### Scenario: A finished step that got a message asks
- **WHEN** the session `lets-go-chore-test` got a message after the test step was done, it reports `needs-input` with one message to `plan`, and `lets go records lets-go-chore` then prints `"disagreements":[]` and maps `test` to `true` under `done`
- **THEN** `lets-go` prints no `Failed` line, and handles the message to `plan`

#### Scenario: Shape asks before there is a branch
- **WHEN** the shape step reports `needs-input`
- **THEN** `lets-go` runs no `lets go records`, and relays the shape step's questions as the question mode says

### Requirement: lets-go raises a flag when the work does not converge
`lets-go` SHALL set no limit on the number of times that review plan and build run. It SHALL judge if the work converges each time before it chooses or gives out review plan again, before it gives out build again, and before it passes on one more message about the same problem. `skills/lets-go/SKILL.md` SHALL hold a section *Raise a flag* with these four signs, and SHALL say that they guide a judgement and are not a limit:

- A dispute comes back after the coordinator decided it, and nobody has new evidence.
- The same problem comes back after a fix.
- The passes continue, but the open work does not get smaller.
- A fix would change the scope, or an answer that the user confirmed.

A session can have no memory of the earlier passes: a new run has none, and each new child of a story run has none. So when `lets-go` judges, it SHALL read these sources, and *Raise a flag* SHALL name them:

- `git log -p <base>..HEAD -- openspec/changes/<name>/`, where `<base>` is the base of the pull request: the edits of the plan and the tasks that each pass added.
- The **Plan review** section of the pull request: the last findings, and the verdict of the round before.
- The pairs whose question starts `Flag: ` in `.workspace/lets-go/<name>-review-plan-answers.yaml` and `.workspace/lets-go/<name>-build-answers.yaml`: each flag that the user answered.
- The `messages` of `lets go assignments`: what the delegates told each other, and what the coordinator decided.

It SHALL also raise a flag for a dispute that the coordinator may not decide, as *The coordinator decides a dispute that the delegates do not settle* says.

When `lets-go` judges that the work does not converge, it SHALL raise a flag before it gives out more work. It SHALL tell the user what does not converge, the evidence, and its recommendation, and wait for the answer. This SHALL hold at `auto` and at `ask`: `lets-go` SHALL never take its own recommendation as the answer to a flag.

On the answer, `lets-go` SHALL do what the user says. When the user says to stop, it SHALL stop, as for any stop of the loop. Otherwise it SHALL append the pair of the flag and the answer, with no marker, to the answers file of the step that the flag is about, which is review plan or build. The question of that pair SHALL start `Flag: `, at the top level of a run too. When `lets-go` gives out that step, it SHALL pass `--answers-file` with that file, so that the delegate reads the answer as the user's. When the flag comes before a choice of the plan review, `lets-go` SHALL make that choice as the answer says. It SHALL give the pair to no other step. When the flag is about a message, `lets-go` SHALL write no pair: it SHALL give the message the result `raised`, with the answer in short in the reason, in one line of at most 500 characters. It SHALL write the whole answer as a message to the delegate that must act on it, and as a reply to the session that waits, when that is a different one. It SHALL raise no second flag for the same problem without new evidence.

The child of a story run asks the user nothing. It SHALL raise a flag as it passes up a question: it ends its session with a `needs-input` report that holds one question. The question SHALL start `Flag: `, name the step that the flag is about, or the id of the message when it is about one, and hold what does not converge, the evidence and the recommendation. It SHALL have no `recommendation` key and no `ask` key, so that the epic run puts it to the user at either question mode, as *The epic run relays a story run's questions* says. When the user says to stop, the child SHALL end with a `failed` report whose reason starts `stopped: `, as *A story run's child ends with one step report* says.

#### Scenario: The same problem comes back at auto
- **WHEN** the question mode is `auto`, the plan review found a gap in a requirement, the build and a second plan review followed, and the third plan review finds the same gap again and adds a task for it
- **THEN** before it gives out build, `lets-go` tells the user what comes back, names the findings as evidence, gives a recommendation, and waits for the answer

#### Scenario: A pass that makes progress
- **WHEN** each of three plan reviews after a build found a different problem, and each had fewer open tasks than the one before
- **THEN** `lets-go` can give out build again with no flag, and no number of passes stops it

#### Scenario: The user says to go on
- **WHEN** the user answers a flag with `Build it once more, and leave the text of the help as it is.`, and build is the next step
- **THEN** `lets-go` appends the flag and that answer, with no marker, to `.workspace/lets-go/<name>-build-answers.yaml`, and gives out build with `--answers-file` that file

#### Scenario: The user says to omit the plan review
- **WHEN** `lets-go` raises a flag before a new choice of the plan review, and the user answers `Omit the review and finish.`
- **THEN** `lets-go` appends the pair to `.workspace/lets-go/<name>-review-plan-answers.yaml`, records `omit` with a reason that names the answer, and gives out review build with no flag among its answers

#### Scenario: A new child judges the passes
- **WHEN** a new child of a story run is about to give out build again, and the commits on `openspec/changes/<name>/` show that two earlier passes each added a task for the same gap
- **THEN** the child raises a flag that names those commits, also when no earlier pass ran in its own session

#### Scenario: The user decides a dispute
- **WHEN** `lets-go` raised a flag about the message `3f2a9c1d`, which is about a requirement, and the user answers `Keep the requirement.`
- **THEN** `lets-go` records `raised` for `3f2a9c1d` with that answer, writes a message to the delegate that must act on it, and adds no pair to an answers file

#### Scenario: A long answer about a message
- **WHEN** the user answers a flag about the message `3f2a9c1d`, which the waiting build sent, with two paragraphs that tell the plan what to change
- **THEN** the reason of `raised` is one line of at most 500 characters, the message to `plan` holds both paragraphs, and the build gets a reply that holds them too

#### Scenario: The user says to stop
- **WHEN** the user answers a flag with `Stop, I want to change the story.`
- **THEN** `lets-go` stops, and gives out no step

#### Scenario: A flag in a story run
- **WHEN** the child of a story run finds that a dispute came back after its decision with no new evidence, at the question mode `auto`
- **THEN** it ends with a `needs-input` report with one question that starts `Flag: ` and holds the recommendation in its text, with no `recommendation` and no `ask`, and the epic run puts that question to the user

#### Scenario: The signs in the skill
- **WHEN** a reader reads *Raise a flag* in `skills/lets-go/SKILL.md`
- **THEN** the reader finds the four signs, the four sources, that the signs are not a limit, that `lets-go` waits for the answer in both question modes, and a link to what the child of a story run does

### Requirement: lets-go prints an assignment line before each session
Before each session that `lets-go` starts, it SHALL print one assignment line, which says who has the work:

```text
Assigning <assignment> to <session>: role <for>; models <models>.
```

- `<assignment>` is the work, in plain words: the step or the build round as its `Done` line names it, such as `plan`, `review plan` or `build contracts`; `message <id>` for a message to a session whose step is done, or to a reviewer, with the ids joined with `, ` when there are several; or `story #<i>` for a story run.
- `<session>` is the session label that the command passes as `--name`.
- `<for>` is the `--for` value that the command passes. It is the delegate's role.
- `<models>` is the models that the command passes as `--model`, in the same order, best first, joined with `, `.

`lets-go` SHALL print the line after it has the session's models and before the command that starts the session. That command is `lets delegate step run` for the shape step, each step and build round of the loop, each later round of a step, and each message, and `lets delegate step start` for each start of a story run's child, the start with answers included. A later round of a step SHALL get a line of its own. When `lets delegate step run` exits 3 and `lets-go` takes the subagent step, it SHALL print the line again before the subagent starts, with `a subagent of this session` as `<models>`. `lets-go` SHALL print no line for a session that it does not start: a session that a step's own skill starts, such as a reviewer for its review, or a session that a story run's child starts, which the child's own lines name. When `lets go step-prompt` exits non-zero, or the `lets-choose-model` skill returns `failed`, or it returns `none-allowed` and the user allows no model, no session starts, and `lets-go` SHALL print no line.

The rule SHALL be written once, in *Run a step*. *Start the story run* and *Relay a story run's questions* in `references/epic-run.md`, *Run a step in a subagent* in `references/subagent.md` and *Pass a message on* in `references/messages.md` SHALL link it, and SHALL not restate the line. Each of them SHALL name the value it gives the line: `story #<i>` as `<assignment>` in the two sections of `epic-run.md`, `a subagent of this session` as `<models>` in `subagent.md`, and `message <id>` as `<assignment>` in *Pass a message on*. So `<step>`, `<for>`, `<session>`, `<assignment>` and `<models>` are each used in two or more sections, and keep their rows under `## Placeholders`.

#### Scenario: The plan step
- **WHEN** `lets-go` gives out plan for the change `lets-go-chore`, and the `lets-choose-model` skill returns `ranked` with `gpt/gpt-6-luna`, then `claude/claude-opus-5-5`
- **THEN** `lets-go` prints `Assigning plan to lets-go-chore-plan: role plan; models gpt/gpt-6-luna, claude/claude-opus-5-5.`, then runs `lets delegate step run --for plan --name lets-go-chore-plan` with `--model gpt/gpt-6-luna --model claude/claude-opus-5-5`

#### Scenario: The contracts round
- **WHEN** `lets-go` gives out build contracts for the change `lets-go-story`, and the skill returns `ranked` with `claude/claude-opus-5-5`
- **THEN** `lets-go` prints `Assigning build contracts to lets-go-story-build-contracts: role build; models claude/claude-opus-5-5.` before `lets delegate step run --for build`

#### Scenario: No listed model
- **WHEN** the skill returns `none-listed` for the review plan step of `lets-go-story`, and this session's family is `claude`
- **THEN** `lets-go` prints `Assigning review plan to lets-go-story-review-plan: role plan; models claude.`

#### Scenario: A later round with answers
- **WHEN** the plan step of `lets-go-chore` reported `needs-input`, and `lets-go` runs the plan step again with `--answers-file .workspace/lets-go/lets-go-chore-plan-answers.yaml`
- **THEN** `lets-go` prints a second `Assigning plan to lets-go-chore-plan:` line before that `lets delegate step run`

#### Scenario: The subagent step
- **WHEN** `lets delegate step run --for plan --name lets-go-chore-plan` exits 3, and the meta file names `.workspace/lets-delegate/lets-go-chore-plan.prompt.md`
- **THEN** `lets-go` prints `Assigning plan to lets-go-chore-plan: role plan; models a subagent of this session.` before the subagent starts

#### Scenario: A dispute round
- **WHEN** the build of `lets-go-chore` sent the message `3f2a9c1d` about a test, the test step is done, and the skill returns `ranked` with `gpt/gpt-6-luna` for `--for test`
- **THEN** `lets-go` prints `Assigning message 3f2a9c1d to lets-go-chore-test: role test; models gpt/gpt-6-luna.` before `lets delegate step run --for test --name lets-go-chore-test --message 3f2a9c1d`

#### Scenario: A story run
- **WHEN** an epic run starts the child for #284, the change `story-run-child-sessions`, and the skill returns `ranked` with `claude/claude-opus-5-5` for `--for story`
- **THEN** the epic run prints `Assigning story #284 to story-run-child-sessions-story: role story; models claude/claude-opus-5-5.` before `lets delegate step start --for story --name story-run-child-sessions-story`

#### Scenario: The shape step
- **WHEN** `lets-go` runs the shape step for #180, whose shape name is `issue-180`, and the skill returns `ranked` with `claude/claude-opus-5-5` for `--for shape`
- **THEN** `lets-go` prints `Assigning shape to issue-180-shape: role shape; models claude/claude-opus-5-5.`

#### Scenario: A prompt that cannot be written
- **WHEN** `lets go step-prompt --for plan` exits non-zero
- **THEN** `lets-go` prints no `Assigning` line, and runs no `lets delegate step run`

#### Scenario: No line for a reviewer
- **WHEN** the review plan step's own session starts its reviewer with `lets delegate step run --for review-plan`
- **THEN** `lets-go` prints no `Assigning` line for the reviewer, because the review step's skill starts it

#### Scenario: The rule is written once
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `Assigning <assignment> to <session>: role <for>; models <models>.` once, in *Run a step*, and finds a link to `#run-a-step` or `../SKILL.md#run-a-step` in *Start the story run*, *Relay a story run's questions*, *Run a step in a subagent* and *Pass a message on*

### Requirement: lets-go relays a needs-input report in auto mode
When a report's outcome is `needs-input`, `lets-go` SHALL go through its questions in order. For a question with a `recommendation`, it SHALL take the recommendation as the answer, and tell the user the question and the answer it gave. It SHALL write that answer as the recommendation followed by ` (lets-go accepted the step's recommendation; the user did not decide)`. For a question without one, it SHALL ask the user that question alone, and wait for the answer before the next. It SHALL append every pair, in order, to `.workspace/lets-go/<session>-answers.yaml`. That file is a YAML list of `question` and `answer` mappings, and keeps the pairs of earlier rounds. `lets-go` SHALL then run the step again with the same `--prompt-file` and `--answers-file <that file>`, through the same `step instructions`, `step run` and exit 3 rules. Answers SHALL start a new session, with one exception: when the report also held a message, and the reply is open, the run of the step SHALL get the reply with `--message` too, so that the same session goes on when it can. A session that got a message, and that the loop did not give out as a step, SHALL get its answers in the same way, and runs again as *lets-go runs a waiting session again* says.

The rounds at `auto` SHALL have a limit. From a step's sixth `needs-input` report in a run, `lets-go` SHALL relay every question of that step as at `ask`: it SHALL ask the user each one, show the recommendation as the suggested answer, and write the answer as the user gave it, with no marker. Before the first such question, it SHALL print `Questions: ask for the rest of this step, because it asked for input five times.` once. The count SHALL be per step and per run: a new run, or another step, starts again at none. A report that holds messages and no question SHALL not count.

#### Scenario: A mixed report
- **WHEN** the plan step reports `needs-input` with `Which schema?` recommended `lets-minimal`, then `Confirm the ledger?` with no recommendation
- **THEN** `lets-go` tells the user it answered `Which schema?` with `lets-minimal`, asks the user `Confirm the ledger?`, writes both pairs to the answers file with the first marked as accepted by `lets-go`, and runs `step run --for plan` again with `--answers-file .workspace/lets-go/lets-go-chore-plan-answers.yaml`

#### Scenario: A second round
- **WHEN** the resumed step reports `needs-input` with one new question
- **THEN** the answers file holds the earlier pairs and the new one, in order, and the step runs a third time with it

#### Scenario: A step that keeps asking
- **WHEN** the question mode is `auto`, and the build step reports `needs-input` for the sixth time in this run, with `Which flag name?` recommended `--quiet`
- **THEN** `lets-go` prints `Questions: ask for the rest of this step, because it asked for input five times.`, asks the user `Which flag name?` with `--quiet` as the suggested answer, and writes the user's answer with no marker

#### Scenario: A report with only messages is no round of questions
- **WHEN** the question mode is `auto`, the build step reported `needs-input` five times with questions, and its next report holds one message and no question
- **THEN** `lets-go` handles the message, and prints no `Questions:` line

#### Scenario: Answers and a reply
- **WHEN** the report of `lets-go-chore-build` holds the question `Which flag name?` and a message to `test`, and the test writer replied with `77b0c1e2`
- **THEN** `lets-go` runs the build step once, with `--answers-file .workspace/lets-go/lets-go-chore-build-answers.yaml` and `--message 77b0c1e2`

#### Scenario: The fifth round is still answered
- **WHEN** the question mode is `auto`, and the build step reports `needs-input` for the fifth time in this run, with every question recommended
- **THEN** `lets-go` takes each recommendation as the answer, as for the first round, and prints no `Questions:` line

### Requirement: Exit 3 runs the step in a subagent
When `step run` exits 3 and its meta file names the prompt `lets` saved, `.workspace/lets-delegate/<session>.prompt.md`, `lets-go` SHALL run the step in a subagent. The subagent SHALL start with no context from the `lets-go` session. Its prompt SHALL be that saved file. It SHALL follow the saved prompt, work only in this repository, on the branch `<name>` or, for shape, on the default branch, and make only the changes that the step calls for. `lets-go` SHALL then save the subagent's final message, unchanged, to `.workspace/lets-go/<session>-message.md`, and run `lets delegate step read --message-file .workspace/lets-go/<session>-message.md`, with its stdout written to `.workspace/lets-go/<session>-report.json`. It SHALL read that report as it reads a report from `step run`. It SHALL NOT read the `step-report` block, check the report or add its date itself: `lets delegate step read` does that, as the `delegate-step` capability says. When `step read` exits with any code but 0, `lets-go` SHALL show the user its stderr, name the step, and stop. In an epic run's walk, `lets-go` SHALL save the message file in the story's worktree and run `step read` from that worktree, as it runs every other walk command there.

When `step run` with `--message` exits 3, its meta file names two prompts. `lets-go` SHALL continue the subagent that did the work with `.workspace/lets-delegate/<session>.messages.md` when its harness can do that. Otherwise a new subagent SHALL get `.workspace/lets-delegate/<session>.prompt.md`. For a reviewer, the subagent SHALL be read-only, and `lets-go` SHALL compare `git status --porcelain` and `git rev-parse HEAD` from before and after, stop when one of them differs, and write the answer as a message with `lets go message write --answers`, in place of `step read`. The text of that message SHALL start with the line `Answer of <session>:`, because the record names the coordinator as its sender.

#### Scenario: The subagent step
- **WHEN** `step run --for build` exits 3 and its stderr names `.workspace/lets-delegate/lets-go-chore-build.prompt.md`
- **THEN** `lets-go` runs a subagent with that prompt file, saves its final message to `.workspace/lets-go/lets-go-chore-build-message.md`, and runs `lets delegate step read --message-file .workspace/lets-go/lets-go-chore-build-message.md` with its stdout written to `.workspace/lets-go/lets-go-chore-build-report.json`

#### Scenario: A message for the subagent that did the work
- **WHEN** `step run --for test --message 3f2a9c1d` exits 3, and the harness can continue the subagent that ran `lets-go-chore-test`
- **THEN** `lets-go` gives that subagent the text of `.workspace/lets-delegate/lets-go-chore-test.messages.md`, and runs `lets delegate step read` on its final message

#### Scenario: What the subagent may change
- **WHEN** a reader reads *Run a step in a subagent*
- **THEN** it says that the subagent follows the saved prompt, works only in this repository on the branch `<name>`, and makes only the changes that the step calls for, and it does not say `may write files`

#### Scenario: A subagent with no block
- **WHEN** the subagent's final message holds no `step-report` block
- **THEN** the report file holds the `failed` report that `lets delegate step read` prints, whose reason names `step-report`, and `lets-go` treats the step as `failed` and stops

#### Scenario: A done report with no evidence
- **WHEN** the subagent's block holds `outcome: done` and no `evidence`
- **THEN** the report file holds the `failed` report that `lets delegate step read` prints, whose reason names `evidence`, and `lets-go` treats the step as `failed` and stops

#### Scenario: A subagent's marked question
- **WHEN** the subagent's block holds `outcome: needs-input` and one question with `ask: true`
- **THEN** `.workspace/lets-go/<session>-report.json` holds that question with `"ask":true`, as `lets delegate step read` printed it

#### Scenario: step read cannot read the message
- **WHEN** `lets delegate step read` exits 2 because it cannot read the message file
- **THEN** `lets-go` shows its stderr, names the step, and stops without reading a report

#### Scenario: A subagent step in an epic run's walk
- **WHEN** an epic run walks the story in the worktree `.workspace/lets-go/worktrees/fix-x`, and a step there exits 3
- **THEN** `lets-go` saves the subagent's final message under `.workspace/lets-go/worktrees/fix-x/.workspace/lets-go/` and runs `lets delegate step read` from `.workspace/lets-go/worktrees/fix-x`

### Requirement: Each placeholder in lets-go names one thing
`skills/lets-go/SKILL.md` SHALL hold a `## Placeholders` section after the overview of its parts and before the first part. It SHALL hold a table with one row for each placeholder that more than one section of the skill uses, in `SKILL.md` or in a file in `skills/lets-go/references/`: the placeholder, the one thing it stands for, and where the run sets it. A section is the text under one heading of any level, up to the next heading, and a line inside a code fence is never a heading; the `## Placeholders` section itself does not count as a use. A placeholder that only one section uses SHALL have no row. That section SHALL say what the placeholder stands for, at or before its first use there. Six placeholders that one section uses SHALL keep their rows: `<request>`, `<kebab-name>`, `<one-line outcome>`, `<skill>`, `<plain-language-path>` and `<the sentence above>`. Each placeholder SHALL have at most one row, and SHALL name one thing everywhere in the skill. One thing SHALL have one placeholder. The names SHALL be these:

- `<i>` is the run's issue, as its key: the key the user named, the issue `next` or *Run the epic* picked, or the issue or parent a shape step shaped. `<issue-url>` is its URL.
- `<parent>` is a parent issue: an epic that discovery filed, or a discovery in progress.
- `<story>` is one story that a shape step's report names.
- `<pr>` is the change's pull request.
- `<name>` is the change's name, the part of `<i>`'s title before ` — `. On a change's branch it is `<branch>`. *Check the issue* sets it from the `name` key of `lets go request`, so after a shape step it is set again from the shaped issue's title.
- `<request>` is the rest of the request after the question mode word is taken off, which *Read the request* passes to `lets go request`.
- `<shape-name>` is the shape step's name: the `name` that `lets go shape-name` prints for the step's input.
- `<session>` is a session label: for each step of the loop, the `session` key of the step's entry in the `steps` key of `lets go records <name>`; `<shape-name>-shape` for shape; the label that *Start the story run* gives its session; and the label of the session that *Pass a message on* gives a message.
- `<assignment>` is the work that one assignment line names: a step or a build round in plain words, as its `Done` line names it, `message <id>`, or `story #<i>`.
- `<models>` is the models that one assignment line names: the ranked models of the session, best first, joined with `, `, or `a subagent of this session` for the subagent step.
- `<claim>` is the unique session token in the `claim` key that `lets go enter` prints, kept for *Import the glossary checkpoint* to release.
- `<idea>` is the idea in the user's words.

Neither `SKILL.md` nor any reference file SHALL hold `<n>`, `<p>`, `<url>`, `<issue URL>`, `<words>`, `<project>`, `<owner>` or `<repo>`. The table's *Where the run sets it* column SHALL name the part or section that sets each placeholder, never a step number.

#### Scenario: Every placeholder has a row
- **WHEN** a reader lists each distinct text in angle brackets that starts with a letter, outside `## Placeholders`, in `skills/lets-go/SKILL.md` and in each file in `skills/lets-go/references/`, and keeps those that two or more sections use
- **THEN** each one is the first cell of exactly one row of the table under `## Placeholders` in `SKILL.md`

#### Scenario: A placeholder one section uses
- **WHEN** a reader looks for `<wave>`, which only *Run the epic* in `skills/lets-go/references/epic-run.md` uses
- **THEN** the table under `## Placeholders` has no row for it, and *Run the epic* says that `<wave>` is a wave's number, counted from 1, before the line that holds it

#### Scenario: The rows that one section's placeholders keep
- **WHEN** a reader lists the rows of the table under `## Placeholders` whose placeholder only one section uses
- **THEN** the rows are those of `<request>`, `<kebab-name>`, `<one-line outcome>`, `<skill>`, `<plain-language-path>` and `<the sentence above>`, and no other

#### Scenario: A placeholder with no row
- **WHEN** an edit adds `<base>` to *Enter the branch* in `SKILL.md` and to *Wait for the wave* in `skills/lets-go/references/epic-run.md`, and adds no row for it
- **THEN** the edit breaks this requirement, because two sections use `<base>` and it has no row under `## Placeholders`

#### Scenario: A placeholder with no row, in a reference file
- **WHEN** an edit adds `<base>` to *Wait for the wave* in `skills/lets-go/references/epic-run.md` only, adds no row for it, and does not say there what it stands for
- **THEN** the edit breaks this requirement, because the one section that uses `<base>` does not explain it

#### Scenario: A one-section placeholder with a row
- **WHEN** an edit adds a row for `<keys>`, which only *Run the epic* uses
- **THEN** the edit breaks this requirement, because `<keys>` is not one of the six that keep their rows

#### Scenario: The old names are gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and each file in `skills/lets-go/references/`
- **THEN** the reader finds none of `<n>`, `<p>`, `<url>`, `<issue URL>` and `<words>`

#### Scenario: The Project and the issue
- **WHEN** `lets-go` claims #197
- **THEN** it runs `lets go enter 197`, and no placeholder stands for the Project

#### Scenario: The change's name after shape
- **WHEN** the shape step ran as `issue-180-shape` and reported `done` with `issue #181: lets-sync-quiet — lets sync takes a --quiet flag`
- **THEN** `<name>` is `lets-sync-quiet`, and `lets go enter` creates the branch `lets-sync-quiet`, not `issue-180`

### Requirement: Every link inside lets-go names one of its headings
This holds for `skills/lets-go/SKILL.md` and for each file in `skills/lets-go/references/`. A link to a place in the same file is written `](#<anchor>)`. Outside code, each such link SHALL match the anchor GitHub makes from one of that file's own headings. GitHub makes it from the heading's text: in lower case, with each space made a hyphen and punctuation dropped. A link to another file is written with a path relative to the linking file, such as `](references/records.md#records-that-disagree)` or `](../SKILL.md#give-out-the-work)`. Outside code, the path SHALL name a file that exists, and an anchor after it SHALL match one of that file's headings. A link SHALL not leave the skills folder: the skill is installed without the rest of the repository. A link that starts with a URL scheme such as `https:`, or whose target holds a placeholder, is not checked here. The Node link check, `tests/contracts/links.test.ts`, SHALL fail on a link that matches no file or no heading, or that leaves the skills folder, and SHALL name the linking file and the link. It SHALL run on the source skills, and on `lets-go` as the release build installs it in each published flow, `standard` and `minimal`.

#### Scenario: Every link resolves
- **WHEN** the Node link check reads `skills/lets-go/SKILL.md`
- **THEN** every `](#...)` link outside code matches one of its headings, such as `#enter-the-branch` for `## Enter the branch` and `#raise-a-flag` for `## Raise a flag`

#### Scenario: A link to a heading that is gone
- **WHEN** a small skills folder written for the test holds `lets-go/SKILL.md` with a link `[Start](#start)` and no heading `Start`
- **THEN** the check fails, and its output names `SKILL.md` and `#start`

#### Scenario: A link in a reference file
- **WHEN** a small skills folder written for the test holds `lets-go/references/glossary-preflight.md`, which links `[Check the prerequisite](#check-the-prerequisite)` and has a heading `## Check the prerequisite`
- **THEN** the check passes for that file

#### Scenario: A link to a heading in another file
- **WHEN** a small skills folder written for the test holds `lets-go/SKILL.md` linking `[records disagree](references/records.md#records-that-disagree)`, and `lets-go/references/records.md` has a heading `## Records that disagree`
- **THEN** the check passes

#### Scenario: A link to a missing file
- **WHEN** a small skills folder written for the test holds `lets-go/SKILL.md` linking `[the frame](references/frame.md)`, and there is no `lets-go/references/frame.md`
- **THEN** the check fails, and its output names `SKILL.md` and `references/frame.md`

#### Scenario: A link to a heading another file does not have
- **WHEN** a small skills folder written for the test holds `lets-go/references/shape.md` linking `[Check the issue](../SKILL.md#check-the-issue)`, and `lets-go/SKILL.md` has no heading `Check the issue`
- **THEN** the check fails, and its output names `references/shape.md` and `../SKILL.md#check-the-issue`

#### Scenario: The links in both published flows
- **WHEN** the release build installs the `standard` flow and the `minimal` flow
- **THEN** every link in each installed file of `lets-go` resolves to a file and a heading inside the installed skills

### Requirement: lets-go keeps what only some runs need in reference files
`skills/lets-go/references/` SHALL hold these eight files, and no other. Each SHALL open with a `#` title and one line that says when a run reads it.

| File | What it holds |
|---|---|
| `epic-run.md` | The part *Run the epic*: how an epic run starts, picks each story, records each story's line and ends |
| `glossary-handoff.md` | *Glossary preflight*, with *Check the prerequisite*, *Check the checkpoint* and *What the preflight returns*, and *Import the glossary checkpoint*, with *Import the commits*, *Recover from a failed import* and *What the import returns* |
| `shape.md` | The steps of *Start from an idea* and *Run the shape step*, *Find the input's discovery* and *Commit the discovery map* |
| `story-run.md` | A story run's child session: how the child takes what the story prompt gives, gives out the work that is due, passes its steps' questions up, and ends with one step report |
| `messages.md` | *Handle the messages*, with *Pass a message on* and *Decide a dispute* |
| `records.md` | *Records that disagree* |
| `subagent.md` | *Run a step in a subagent* |
| `terms.md` | The glossary's entries for the terms `lets-go` uses, as *lets-go carries the glossary's entries for its own terms* says |

`SKILL.md` SHALL hold no heading of a section in this table, except the two shape parts. *Start from an idea* and *Run the shape step* SHALL each keep, in `SKILL.md`, its `##` heading, its row in the overview, a sentence that links its steps in its reference file, and its `Next:` line. `shape.md` SHALL hold the steps of the two shape parts, each under a heading with the part's name. *Run the epic* SHALL have no section in `SKILL.md`: `epic-run.md` SHALL hold the whole part under its `## Run the epic` heading, with its `Next:` line, and every link to the part SHALL name `epic-run.md`. Every link to a moved section SHALL name the file that holds it. The moved text SHALL keep its words, except for heading levels, links that now cross files, and what *lets-go reads the glossary file only for a story with a glossary handoff* and *Exit 3 runs the step in a subagent* change.

#### Scenario: The moved sections are in their files
- **WHEN** a reader lists the headings of each file of `lets-go`
- **THEN** the reader finds *Records that disagree* in `references/records.md`, *Run a step in a subagent* in `references/subagent.md`, *Commit the discovery map* in `references/shape.md`, and *Glossary preflight* and *Import the glossary checkpoint* in `references/glossary-handoff.md`, and none of them in `SKILL.md`; no file of `lets-go` has a heading *What shape runs* or *Read the records*

#### Scenario: A part whose steps moved
- **WHEN** a reader reads the *Run the shape step* section of `SKILL.md`
- **THEN** it links `references/shape.md#run-the-shape-step`, its last paragraph starts `Next:`, and `references/shape.md` has a heading `Run the shape step`

#### Scenario: The epic run's steps are in their file
- **WHEN** a reader reads `SKILL.md` and `references/epic-run.md`
- **THEN** `SKILL.md` has no heading `Run the epic`, each of its links to the part is `references/epic-run.md#run-the-epic`, and `references/epic-run.md` opens with a `#` title and a line that says a run reads it only in an epic run, then holds the heading `## Run the epic`

#### Scenario: The prompt frame is one block to copy
- **WHEN** a reader looks for a step's prompt frame in `lets-go`
- **THEN** no file of `lets-go` holds it: `skills/lets-go/references/` has no `step-prompt.md`, no file has a heading *Write the prompt*, and *Run a step* sends the one block that `lets go step-prompt` prints to `.workspace/lets-go/<session>-prompt.md`

#### Scenario: The messages are in their file
- **WHEN** a reader lists the headings of each file of `lets-go`
- **THEN** *Handle the messages*, *Pass a message on* and *Decide a dispute* are in `references/messages.md` and not in `SKILL.md`, and no file has a heading *Run a dispute round* or *Repeat the build*

#### Scenario: A section left behind
- **WHEN** an edit makes `skills/lets-go/SKILL.md` hold a heading `Records that disagree`
- **THEN** the edit breaks this requirement, because that section belongs in `references/records.md`

#### Scenario: The child's part is in its file
- **WHEN** a reader lists the headings of each file of `lets-go`
- **THEN** `references/story-run.md` opens with a `#` title and a line that says a run reads it only in a story run's child session, and `SKILL.md` holds none of its headings

### Requirement: lets-go carries the glossary's entries for its own terms
`skills/lets-go/references/terms.md` SHALL hold the entries of `openspec/glossary.md` for *Part*, *Procedure*, *Step*, *Build round*, *Step report*, *Test writer*, *Dispute*, *Message*, *Question mode*, *Packet*, *Checkout at the default branch*, *Assignment*, *Delegate*, *Assignment record* and *Check pattern*. Each entry SHALL be a `##` heading with the term, as in the glossary, and its text SHALL be the glossary entry's text, word for word. The file SHALL hold no other entry. An installed skill cannot link `openspec/glossary.md`: in a project that installs `lets-go`, that path is the project's own glossary. So this file is how the definitions travel with the skill. The Node terms check, `tests/contracts/terms.test.ts`, SHALL fail when an entry's text differs from the glossary's, or when the glossary has no entry for a term that `terms.md` holds, and SHALL name the term. It SHALL read the terms from the `##` headings of `terms.md`, not from a list typed into the test. An entry missing from `terms.md` that `lets-go` links fails the Node link check instead.

#### Scenario: The copy matches the glossary
- **WHEN** the Node terms check reads `skills/lets-go/references/terms.md` and `openspec/glossary.md`
- **THEN** each of the fifteen terms has a `##` heading in both files, the text under each heading is the same once whitespace is collapsed, and the check passes

#### Scenario: The glossary changes and the copy does not
- **WHEN** a small glossary written for the test has a *Procedure* entry that says `run by a part`, and a small `terms.md` says `run by a part or another procedure`
- **THEN** the check fails, and its output names `Procedure`

#### Scenario: A term missing from the glossary
- **WHEN** a small `terms.md` written for the test has a `## Packet` entry, and the small glossary beside it has no `## Packet` heading
- **THEN** the check fails, and its output names `terms.md` and `Packet`

#### Scenario: A term missing from the copy
- **WHEN** an edit takes the `## Step report` entry out of `terms.md`, and `SKILL.md` still links `references/terms.md#step-report`
- **THEN** the Node link check fails, and its output names `SKILL.md` and the link

### Requirement: lets-go gives a whole printed line in a text block
`skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/` SHALL give each whole line the run prints in a fenced `text` block. A part of a line, such as the `Records disagree:` prefix, a line named in passing, and a line in a table cell SHALL be an inline code span.

#### Scenario: The Picked line of next
- **WHEN** a reader reads *Read the request* in `skills/lets-go/SKILL.md`
- **THEN** `Picked #<i>: <title>, the next ready issue.` is a line of a `text` block

#### Scenario: The Failed examples
- **WHEN** a reader reads *The step lines*
- **THEN** `Failed review build: <reason>` and `Failed shape: <reason>` are lines of a `text` block

#### Scenario: The dispute round's lines
- **WHEN** a reader reads `skills/lets-go/references/messages.md`
- **THEN** each of `Message <id>, <from> to <to>: <what it says>`, `Done message <id>: <date>. <evidence>` and `Failed message <id>: <reason>` is a line of a `text` block, and no file of `lets-go` holds `Dispute round:`

### Requirement: A failure or a stop skips only the stories that depend on it
While an epic run is on a story, from its pick to its line, a stop SHALL end that story's run, and not the epic run. This holds the same way for every stop of the parts and procedures the story runs through: a failed step, records that disagree, a pull request that is merged or closed, a stop of *Check the prerequisite*, a failed claim write, a `lets backlog` error, a worktree that cannot be created or that has changes that are not committed, and every other stop. The lost claim of *A lost claim drops the issue, and three lost claims stop the run* is unchanged: it settles the story with `not built, taken by <login>` and picks again. A stop between stories, such as a `lets go epic next` error, SHALL still end the epic run, as *A backlog error stops the run* says. When children of the wave still run at that stop, the epic run SHALL first wait for each of them and settle its story, as *An epic run waits for the children of a wave* says, and start no other story: it SHALL run no `lets go epic next` after those settles.

On a stop in a story run, `lets-go` SHALL act in this order:

1. Do what the stop says, such as print the `Failed` line and the pull request's URL.
2. Run `lets go epic settle <parent> <story>` with `--failed <step name> --reason <reason>` for a failed step or a session that failed on a message, or `--stopped <reason>` for any other stop. For a message, `<step name>` is `message <id>`, so the story's line is the same as when it happens in the story's child. Pass `--worktree <path>` too when the story's worktree exists. `<path>` is the `path` key that `lets go enter` printed, on a stop too. Print the lines the call gives: the story's line, then the line of each story that depends on it, which the command settles in the same call. The story's worktree SHALL stay as it is, with any changes that are not committed: they stop no other story.
3. Go back to the next pick: run `lets go epic next` again, wherever the stop came from. The settled story has given back its place under the limit. `lets go epic next` gives none of the stories settled in step 2, and says to wait when no story can start. The epic run SHALL run no `git switch`.

`lets-go` SHALL not retry a failed step in the same run. Running `lets-go` again on the failed story's branch carries on, as for any run. The end of an epic run SHALL print no count of built, failed or skipped stories: the per-story lines are its summary.

The rule's text SHALL appear once, under the heading *A stop in an epic run* in `references/epic-run.md`. Each stop keeps its own text. Each section that holds a stop a story can reach SHALL link the rule, next to its stops, as each `lets backlog` call links *Backlog errors*: *Backlog errors*, *Check the issue*, *Enter the branch*, *Give out the work*, *Run a step*, *Read the report* and *Relay the questions* in `SKILL.md`, and *Records that disagree* in `references/records.md`. The sentence after the overview that says any part stops on a `lets backlog` error SHALL link the rule too, and SHALL say that a stop in a story run ends only that story.

#### Scenario: A failed build
- **WHEN** an epic run on #278 has built #279, the build step of #391 reports `failed` with the reason `tests fail on main`, #392 is blocked by #391, #393 is blocked by #392, and #394 has no open blocker
- **THEN** `lets-go` runs `lets go epic settle 278 391 --failed build --reason 'tests fail on main' --worktree .workspace/lets-go/worktrees/<story-name>`, prints the lines of #391, #392 and #393 that it gives, in that order, runs no `git switch`, and the next `lets go epic next 278` can give #394

#### Scenario: A failed dispute round in a walk
- **WHEN** the epic run walks #391 itself, and the session that got the message `3f2a9c1d` reports `failed` with the reason `the tests do not run`
- **THEN** `lets-go` runs `lets go epic settle 278 391 --failed 'message 3f2a9c1d' --reason 'the tests do not run' --worktree .workspace/lets-go/worktrees/<story-name>`, and #391's line holds `failed at message 3f2a9c1d: the tests do not run`, with no `stopped: ` and no `failed at build: `

#### Scenario: Records that disagree
- **WHEN** the walk of #391 finds that the records disagree, and no story of the epic is blocked by #391
- **THEN** `lets-go` runs `lets go epic settle 278 391 --stopped` with the disagreement and `--worktree`, no story gets a `depends on` line, and the epic run goes on

#### Scenario: A failed claim write
- **WHEN** `lets go enter` for #391 stops with `claim-failed`, and its `path` key is `null`
- **THEN** `lets-go` shows the stop's message, runs `lets go epic settle 278 391 --stopped` with that message and no `--worktree`, and picks again

#### Scenario: Uncommitted changes after a failure
- **WHEN** the build step of #391 reports `failed`, #394 has no open blocker, and `git status` in #391's worktree shows a modified file `skills/lets-go/SKILL.md` that is not committed
- **THEN** #391's line ends with `; its worktree is at .workspace/lets-go/worktrees/<story-name>`, the modified file is still there, and the epic run can still pick #394

#### Scenario: Changes only in .workspace
- **WHEN** the build step of #391 reports `failed`, and the only uncommitted files in #391's worktree are under `.workspace/`
- **THEN** the epic run settles #391 with its worktree ending, its dependents get their lines from the same `lets go epic settle` call, and the epic run goes on, as it does when the worktree has other changes

#### Scenario: A link through an issue outside the epic
- **WHEN** the build step of #391 fails, and #395, a story of the epic, is blocked only by #263, which is not a story of the epic and is blocked by #391
- **THEN** #395 gets no `depends on` line when #391 settles, and gets its own line later, such as `#395 <story-name>: not built, blocked by #263`

#### Scenario: A stop between stories
- **WHEN** the epic run has settled #391 after a failure, no child runs, and the next `lets go epic next` exits 1 with a backlog error
- **THEN** `lets-go` stops as *Backlog errors* says, and picks no other story

#### Scenario: A stop between stories while children run
- **WHEN** the child of #280 runs, and the `lets go epic next` after it exits 1
- **THEN** `lets-go` starts no other story, waits for #280's child and settles #280, then stops as *Backlog errors* says

#### Scenario: The rule is written once
- **WHEN** a reader reads `skills/lets-go/references/epic-run.md`
- **THEN** the reader finds `lets go epic settle <parent> <story> --failed` once across the files of `lets-go`, under the heading *A stop in an epic run*, and finds `the epic run stopped at` in no file of `lets-go`

#### Scenario: Each section with a stop links the rule
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and `skills/lets-go/references/records.md`
- **THEN** the reader finds a link to `epic-run.md#a-stop-in-an-epic-run` in the overview's sentence on `lets backlog` errors, in each of *Backlog errors*, *Check the issue*, *Enter the branch*, *Give out the work*, *Run a step*, *Read the report* and *Relay the questions*, and in *Records that disagree*

#### Scenario: A section with a stop that does not link the rule
- **WHEN** an edit takes the link to `epic-run.md#a-stop-in-an-epic-run` out of *Run a step*
- **THEN** the edit breaks this requirement

#### Scenario: A bad limit while children run
- **WHEN** the children of #280 and #281 run, #281 settles, and the `lets go epic next` after it exits 2 because the config now holds `team.limit: 0`
- **THEN** `lets-go` shows the command's stderr, starts no other story, waits for #280's child and settles #280, runs no `lets go epic next` after that, and stops

### Requirement: A story run's child passes its steps' questions up
A story run's child SHALL answer no step's question, at either question mode. When a step reports `needs-input`, the child SHALL first check the report against the records, as *A needs-input report is checked against the records* says, and end as that requirement says when the check fails. Then it SHALL apply the settled-question stop of *Relay the questions*, and end with a `failed` report whose reason is `stopped: the <step name> session asked a settled question again` when it stops there. It SHALL then handle the messages of the report, as *A story run's child handles the messages of its story* says. When the report holds no question, the child SHALL add no line, pass nothing up, and go on with the loop. Otherwise it SHALL append one line to `.workspace/lets-go/<session>-rounds.txt`, and count the step's rounds in this story run as the lines in that file. It SHALL end with a `needs-input` report that holds the step's questions, in the step's order, each with the step's `recommendation` when it has one. From the step's sixth round, each question SHALL also hold `ask: true`.

When the story prompt ends with an `## Answers` section, the child SHALL give those answers to the session that asked, before it handles the open messages and the waiting sessions. The session that asked is the one whose assignment ended last, of the assignments in `lets go assignments` whose `checkout` is this repository root and whose `waits` is `true`: the child before this one ended when it passed up the questions of that session. With no such assignment, it is the session of the first entry of the `steps` key whose `done` is `false` and that *lets-go gives out the work that is due* does not pass over. When its `.workspace/lets-go/<session>-report.json` holds a `needs-input` report, the child SHALL append each answer pair whose question is one of that report's questions to `.workspace/lets-go/<session>-answers.yaml`, as *Relay the questions* writes pairs. When the loop will give out the step of that session, the child SHALL then run the step with `--answers-file` that file, in place of giving the step out as that loop does, and read its report. Otherwise *lets-go runs a waiting session again* runs the session with that file. Before it writes any pair, the child SHALL check that report. When the report is not `needs-input`, or a pair matches no question of that report, the child SHALL write nothing, run no step, and end with a `failed` report whose reason is `stopped: the answers match no question the <step name> session asked`. A stop reason SHALL say "the <step name> session", never "the <step name> step": `<step name>` can be build contracts, which is a build round and not a step, or `message <id>` for a session that got a message after its step was done.

A pair whose question starts `Flag: ` answers a flag that the child raised, as *lets-go raises a flag when the work does not converge* says, and no question of a step. For such a pair, the child SHALL not check the report of the step. It SHALL act on the answer as that requirement says. The epic run does the same when it walks the story itself, as *With no child session, the epic run walks the story itself* says. *Give the answers to the step* in `skills/lets-go/references/story-run.md` SHALL hold this exception in its first action, where the child and the epic run both read it.

#### Scenario: A question with a recommendation at auto
- **WHEN** the story prompt says the question mode is `auto`, and the plan step reports `needs-input` with one question that has a recommendation
- **THEN** the child answers nothing, appends a line to `.workspace/lets-go/<name>-plan-rounds.txt`, and ends with a `needs-input` report holding that question and its recommendation, with no `ask`

#### Scenario: A report with only a message
- **WHEN** the build step reports `needs-input` with one message to `test` and no question
- **THEN** the child passes the message on, adds no line to `.workspace/lets-go/<name>-build-rounds.txt`, and ends with no `needs-input` report for it

#### Scenario: The sixth round
- **WHEN** `.workspace/lets-go/<name>-plan-rounds.txt` holds five lines, and the plan step reports `needs-input` again
- **THEN** the child ends with a `needs-input` report each of whose questions holds `ask: true`

#### Scenario: The answers reach the step
- **WHEN** the child starts with a story prompt whose `## Answers` section holds the answer to `Which schema?`, plan is the first entry not done, and `.workspace/lets-go/<name>-plan-report.json` holds a `needs-input` report asking `Which schema?`
- **THEN** the child appends that pair to `.workspace/lets-go/<name>-plan-answers.yaml`, and runs the plan step with `--answers-file .workspace/lets-go/<name>-plan-answers.yaml`

#### Scenario: The answers reach a session whose step is done
- **WHEN** plan is done, the session `<name>-plan` got the message `3f2a9c1d` and asked `Message 3f2a9c1d: do you confirm the new row D9?`, the child passed the question up and ended, and the next child starts with its answer while build is the first entry not done
- **THEN** the child appends the pair to `.workspace/lets-go/<name>-plan-answers.yaml`, runs `<name>-plan` with `--answers-file` that file before it gives out build, and does not end with `stopped: the answers match no question the build session asked`

#### Scenario: Answers to no open question
- **WHEN** the story prompt's `## Answers` section answers `Which schema?`, and the plan step's last report asked only `Do you confirm the ledger?`
- **THEN** the child runs no step, and ends with a `failed` report whose reason is `stopped: the answers match no question the plan session asked`

#### Scenario: The answer to a flag
- **WHEN** the child starts with a story prompt whose `## Answers` section holds one pair, whose question starts `Flag: ` and whose answer is `Build it once more.`, build is the first entry not done, and `.workspace/lets-go/<name>-build-report.json` holds a `done` report
- **THEN** the child appends that pair to `.workspace/lets-go/<name>-build-answers.yaml`, gives out build with `--answers-file` that file, and does not end with `stopped: the answers match no question the build session asked`

#### Scenario: The answers pass over a settled contracts round
- **WHEN** a second plan review added a requirement, a repeated build then asked `Which exit code?`, the child starts again with its answer, and the output says `"done":false` and `"settled":true` for build contracts and `"done":false` for build
- **THEN** the child passes over build contracts, appends the pair to `.workspace/lets-go/<name>-build-answers.yaml`, and runs build with it

#### Scenario: A settled question asked again
- **WHEN** the plan step's `needs-input` report asks a question whose exact text is in `.workspace/lets-go/<name>-plan-answers.yaml`
- **THEN** the child ends with a `failed` report whose reason is `stopped: the plan session asked a settled question again`, and passes no question up

#### Scenario: A settled question asked again in the contracts round
- **WHEN** the contracts round's `needs-input` report asks a question whose exact text is in `.workspace/lets-go/<name>-build-contracts-answers.yaml`
- **THEN** the child ends with a `failed` report whose reason is `stopped: the build contracts session asked a settled question again`

### Requirement: With no child session, the epic run walks the story itself
When `lets delegate step wait` names a story's child with exit 3, the epic run SHALL keep the story until no other child of the wave runs. It SHALL then print `No child session could start for #<i>, so this session walks its steps.` and give out the story's work in its own session, with the story's worktree as the repository root, as *Give out the work* says, with each step in a fresh session or a subagent, as *Run a step* says. It SHALL walk such stories one at a time, in the order their children ended, and settle each as *Run the epic* does when its walk ends, removing its worktree when it is built. It SHALL NOT run the story prompt in a subagent, even when the meta file names a saved prompt.

When the child that `lets delegate step wait` names with exit 3 had been started again after the epic run relayed its questions, the epic run SHALL first give the pairs of `.workspace/lets-go/<name>-story-answers.yaml` in the epic run's checkout to the session that asked, as *A story run's child passes its steps' questions up* says for the child with an `## Answers` section. It SHALL find that session with `lets go assignments` in the story's worktree, check its last report and append the pairs to `.workspace/lets-go/<session>-answers.yaml` there, or stop the story's run when a pair matches none of its questions. A pair whose question starts `Flag: ` is the exception: the epic run SHALL act on it as that requirement says, and SHALL not check a step's report for it. That step's count of `needs-input` reports SHALL start from the lines in its `.workspace/lets-go/<session>-rounds.txt` in the story's worktree.

#### Scenario: Only the default resolver
- **WHEN** the config lists only `subagent`, and the epic run starts the child for #279
- **THEN** `lets delegate step wait` names #279's child with exit 3, the epic run prints `No child session could start for #279, so this session walks its steps.`, runs #279's plan step with `lets delegate step run --for plan` from `.workspace/lets-go/worktrees/epic-run-skeleton`, and starts no subagent with the story prompt

#### Scenario: The walk waits for the wave
- **WHEN** #279's child exits 3, and #280's child, of the same wave, still runs
- **THEN** the epic run walks none of #279's steps until #280 has settled

#### Scenario: Two stories with no child session
- **WHEN** the children of #280 and #281 both exit 3, #281's first
- **THEN** the epic run walks #281's steps, settles #281, then walks #280's steps

#### Scenario: Exit 3 after a relay keeps the answers
- **WHEN** the epic run relays the plan step's question `Which schema?`, writes its answer to `.workspace/lets-go/<name>-story-answers.yaml` in the epic run's checkout, starts the child again, and `lets delegate step wait` then names the child with exit 3
- **THEN** the epic run appends that pair to `.workspace/lets-go/<name>-plan-answers.yaml` in the story's worktree, and runs the plan step in its own walk with `--answers-file .workspace/lets-go/<name>-plan-answers.yaml`

#### Scenario: Exit 3 after the answer to a flag
- **WHEN** the child of a story run raised a flag about build, the epic run wrote the pair of the flag and the answer `Build it once more.` to `.workspace/lets-go/<name>-story-answers.yaml` and started the child again, `lets delegate step wait` then names the child with exit 3, and the last report of build is `done`
- **THEN** the epic run appends that pair to `.workspace/lets-go/<name>-build-answers.yaml` in the story's worktree, gives out build in its own walk with `--answers-file` that file, and does not stop the story's run

#### Scenario: Exit 3 after the answer to a question about a message
- **WHEN** the plan step is done, the session `<name>-plan` got the message `3f2a9c1d` and asked a question, the epic run wrote its answer to `.workspace/lets-go/<name>-story-answers.yaml` and started the child again, and `lets delegate step wait` then names the child with exit 3
- **THEN** the epic run appends that pair to `.workspace/lets-go/<name>-plan-answers.yaml` in the story's worktree, runs `<name>-plan` again with `--answers-file` that file, and does not stop the story's run

### Requirement: A story run's child stops when the guidance allows no listed model
A story run's child SHALL ask the user nothing. When the `lets-choose-model` skill returns `none-allowed` for one of the story's steps, the child SHALL start no session for that step, and SHALL end with a `failed` report whose reason starts `stopped: the guidance allows no listed model for <step name>`, followed by the guidance and the listed models. For a session that gets a message, `<step name>` SHALL be `message <id>`, and the reason SHALL NOT start `failed at message <id>: `, because no session ran. The epic run SHALL settle the story from that report, as after any other stop in a child, and SHALL go on with its other stories.

#### Scenario: The test step in a child
- **WHEN** a story run's child reaches the test step, `lets delegate step instructions --for test` lists `gemini/gemini-3-pro` only, and `team.roles.test.selection` is `Never use gemini.`
- **THEN** the child runs no `lets delegate step run --for test`, and ends with a `failed` report whose reason starts `stopped: the guidance allows no listed model for test` and holds `Never use gemini.` and `gemini/gemini-3-pro`

#### Scenario: A dispute round in a child
- **WHEN** a story run's child passes on the message `3f2a9c1d`, and the `lets-choose-model` skill returns `none-allowed` for its `--for test` session
- **THEN** the child starts no session, and ends with a `failed` report whose reason starts `stopped: the guidance allows no listed model for message 3f2a9c1d`

#### Scenario: The epic run goes on
- **WHEN** the child of #284 ends with that report, and the story #285 of the same wave does not depend on #284
- **THEN** the epic run settles #284 from the report and goes on with #285

### Requirement: lets-go starts the assignment record before its first assignment
Outside a story run's child, *Read the request* SHALL start the run's assignment record once it has the goal, before *Check the issue* or *Start from an idea*: `<goal>` is `<i>` when the table of *Read the request* found an issue, the epic's key included, or `<shape-name>` for an idea. It SHALL run `lets go assignments '<goal>' --start`. When its `running` list is not empty, a delegate of an earlier run on the goal still works: `lets-go` SHALL run `lets go assignments '<goal>' --wait --timeout-minutes 5`, and run it again while it exits 6, and SHALL give out no work before it exits 0. When either command exits with any other non-zero code, `lets-go` SHALL show its stderr and stop, claiming nothing and running no step. A story run's child SHALL run neither command: its sessions go into its coordinator's record, which it reads with `lets go assignments` and no goal. An epic run's pick of a story SHALL NOT start the record again.

#### Scenario: A named issue
- **WHEN** the user runs `lets-go #442`, and `lets go request` gives `request: issue` with the key `442`
- **THEN** `lets-go` runs `lets go assignments '442' --start` before *Check the issue*

#### Scenario: An idea
- **WHEN** the request is an idea whose `<shape-name>` is `idea-add-a-quiet-flag-1a2b3c4d`
- **THEN** `lets-go` runs `lets go assignments 'idea-add-a-quiet-flag-1a2b3c4d' --start` before *Start from an idea*

#### Scenario: A child of an earlier run still works
- **WHEN** `lets go assignments '432' --start` lists `assignment-record-story` in `running`, and the first `--wait` exits 6
- **THEN** `lets-go` runs `lets go assignments '432' --wait --timeout-minutes 5` again, and gives out no work until it exits 0

#### Scenario: A story run's child
- **WHEN** the request starts with `You run a story run of a lets-go epic run:`
- **THEN** the session runs no `lets go assignments` with `--start`, `--wait` or `--end`

### Requirement: The README names the test step and lets-test
The README's `lets-go` section SHALL say that, for a change whose delta specs add, change or remove a requirement, `lets-go` runs the test step between the contracts round and the code round: a test writer, in a fresh session, commits failing tests from the specs and contracts, and the code round makes them pass. It SHALL say that only the test writer changes its tests, and that the code round sends it a message when it thinks that one of them is wrong. It SHALL say that the test step runs only while no task is ticked, and that a change gets a test step exactly when it gets a contracts round, or when its issue's Kind is Bug. The README's table of step skills SHALL have a `lets-test` row that says it writes a change's failing tests from its specs and contracts, before the code. The README's *What is this thing?* section SHALL say that five step skills do one step each, where it now says four. In the README's table of flows, the *Skills it adds* cell of both columns SHALL name `lets-test`, and the *Building* cell of both columns SHALL say that a test writer writes the failing tests between the contracts and the code. In the `standard` flow's table of stages, the apply row SHALL say the same.

#### Scenario: The README's lets-go section
- **WHEN** a reader reads the `lets-go` section of `README.md`
- **THEN** it names the test step between the contracts round and the code round, says it runs for a change whose delta specs add, change or remove a requirement, as the contracts round does, says it runs only while no task is ticked, and says that only the test writer changes its tests

#### Scenario: The README names five step skills
- **WHEN** a reader reads the README
- **THEN** its *What is this thing?* section says five step skills do one step each, its table of step skills has a `lets-test` row, and both columns of its table of flows name `lets-test`

## REMOVED Requirements

### Requirement: lets-go runs a dispute round for a disputed test
**Reason**: The dispute round is gone. Any delegate can dispute any work, with a message.
**Migration**: *lets-go handles each open message* and *lets-go passes a message on to the session that did the work*.

### Requirement: lets-go acts on a dispute round's outcome
**Reason**: The dispute round is gone. Any delegate can dispute any work, with a message.
**Migration**: *lets-go reads the report of a session that got a message* and *The coordinator decides a dispute that the delegates do not settle*. A gap in the specs still goes to the user.

### Requirement: A story run's child runs the dispute round itself
**Reason**: The dispute round is gone. Any delegate can dispute any work, with a message.
**Migration**: *A story run's child handles the messages of its story*.

### Requirement: The prose holds the dispute round's fixed lines
**Reason**: The dispute round is gone. Any delegate can dispute any work, with a message.
**Migration**: *lets-go handles each open message* and *lets-go reads the report of a session that got a message* name the lines that the run prints.

### Requirement: lets-go tells a repeated build about the missed work
**Reason**: A message holds the same facts, and the session of the build goes on when it can.
**Migration**: *A repeated build gets a message about the missed work*.
