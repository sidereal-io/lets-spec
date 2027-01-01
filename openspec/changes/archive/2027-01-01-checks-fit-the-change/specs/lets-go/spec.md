## ADDED Requirements

### Requirement: lets-go chooses the reviews from what the change touched
When the loop reaches review plan or review build, its `done` is `false`, and the `checks` key of the latest output holds `"due":true` for the review of that step, `lets-go` SHALL choose `run` or `omit` for that review before it gives out the step. The review of review plan is `plan-review`, and the review of review build is `code-review`. So the plan review is chosen when the plan is ready, and the code review when every task is ticked. When `checks` is `null` or `due` is `false`, `lets-go` SHALL make no choice: it gives out the step, and a choice that stands applies.

`lets-go` SHALL choose from the entry's `covered`, `planning` and `other`, and from the check patterns. When the paths do not settle a pattern, it SHALL read `git diff <since> HEAD -- <path>` for the paths in question. It SHALL ask the user nothing for the choice. It SHALL then run `lets go choose-check <name>` with `--check`, `--choice` and `--reason`, and print the `print` of its output, also for `omit`. The reason SHALL name the pattern that decided, and say in one sentence what the change touched. When `lets-go` ignores a pattern, the reason SHALL say which one and why. `lets-go` SHALL pass the reason in single quotes, with each `'` in it written as `'\''`, because the shell changes a name in backticks inside double quotes. A name that starts with `@`, such as `@types/node`, SHALL stand in backticks in the reason, so that GitHub notifies nobody. When the command exits non-zero, `lets-go` SHALL show its stderr and stop, as for any stop of the loop.

After the choice, `lets-go` SHALL run `lets go records <name>` again and go through the entries of that output from the first entry. When that output still holds `"due":true` for the same review, `lets-go` SHALL stop, name the review, and say that the recorded choice does not stand. It SHALL not choose a second time. An omitted plan review is then done. Review build runs also when the code review is omitted: `lets-go` SHALL then add `--omit-code-review` to its `lets go step-prompt` command. When the omitted code review is a choice that stands from an earlier run, `lets-go` SHALL first print `Code review: omitted, chosen at <commit>. <reason>`, from the `choice` of the `code-review` entry. So each run that omits the code review says so. In an epic run, the child session of a story run chooses for its own story.

#### Scenario: A new requirement
- **WHEN** the plan is ready, and the `plan-review` entry holds `"due":true` and a `planning` list with `openspec/changes/csv-export/specs/export/spec.md`
- **THEN** `lets-go` records `run` with a reason that names `requirement`, prints a line that starts `Plan review: run, chosen at `, and gives out review plan

#### Scenario: A chore that changes no requirement
- **WHEN** the plan is ready, and `planning` holds only the `.openspec.yaml`, `brainstorm.md` and `tasks.md` of the change
- **THEN** `lets-go` records `omit` with a reason that names `task-list`, prints a line that starts `Plan review: omitted, chosen at `, and starts no session for review plan

#### Scenario: A dependency bump
- **WHEN** every task is ticked, and the `other` list of `code-review` holds only `package.json` and `pnpm-lock.yaml`, whose diff changes only versions
- **THEN** `lets-go` records `omit` with a reason that names `dependencies`, prints a line that starts `Code review: omitted, chosen at `, and gives out review build with a prompt that has a `## Omitted review` section

#### Scenario: A package file with a new script
- **WHEN** every task is ticked, and the diff of `package.json` also adds a script
- **THEN** `lets-go` records `run` for the code review

#### Scenario: An ignored pattern
- **WHEN** the build changed `design.md` after the plan review, the diff only corrects a file path in it, and `lets-go` omits the second plan review
- **THEN** the printed line and the **Check choices** section both name `requirement` as the ignored pattern and give the reason, and `lets-go` asks the user nothing

#### Scenario: A new run with a choice that stands
- **WHEN** an earlier run recorded `run` for the plan review and stopped before the review, and the first output of the new run holds that `choice` and `"due":false`
- **THEN** `lets-go` records no new choice and gives out review plan

#### Scenario: A new run with an omitted code review
- **WHEN** an earlier run recorded the code review as omitted at `9c0ffee` with the reason `dependencies: only package.json and the lock file changed.` and stopped, and the first output of the new run holds that `choice`, `"due":false`, and `"done":false` only for review build
- **THEN** `lets-go` prints `Code review: omitted, chosen at 9c0ffee. dependencies: only package.json and the lock file changed.`, and gives out review build with `--omit-code-review`

#### Scenario: A recorded choice that does not stand
- **WHEN** `lets go choose-check` exits 0 for the plan review, and the output of `lets go records <name>` right after it still holds `"due":true` for `plan-review`
- **THEN** `lets-go` stops, says that the recorded choice of the plan review does not stand, and runs no second `lets go choose-check`

#### Scenario: A reason with a name in backticks
- **WHEN** a reader reads *Choose the checks* in `skills/lets-go/SKILL.md`
- **THEN** its example of `lets go choose-check` holds the reason in single quotes, and the section says how to write a `'` and a name that starts with `@`

#### Scenario: The minimal flow
- **WHEN** `lets go records <name>` prints `"checks":null` for a change on the minimal flow
- **THEN** `lets-go` runs no `lets go choose-check`, and its run is the same as before this requirement

### Requirement: The check patterns are in one section of lets-go
`skills/lets-go/SKILL.md` SHALL hold a section *Choose the checks* with these five check patterns, each with its name, when it fits, and the check it asks for:

| Name | When it fits | Check |
|---|---|---|
| `requirement` | The plan changes a requirement, a design or a decision record | Plan review |
| `task-list` | The plan holds only a ledger and a task list, and changes no requirement | No plan review |
| `code` | The change touches code, tests, skill instructions, or configuration that changes behavior | Code review |
| `dependencies` | The change touches only dependency versions and lock files | No review |
| `reviewed` | The change touched nothing that the review covers after that review last ran | No second review |

The section SHALL say that the patterns do not bind `lets-go`: it weighs them, and can ignore one in either direction, with a reason. It SHALL say that the review runs when no pattern fits or when `lets-go` is in doubt. It SHALL say that `lets go records` applies `reviewed` itself, through `due`, so that no choice is due for a review that still covers the change. No other file under `skills/` and no schema SHALL hold a pattern. A skill that needs the patterns SHALL link to the section or name it.

#### Scenario: One list
- **WHEN** a reader looks for the check patterns in `skills/` and `schemas/`
- **THEN** the reader finds the five names only in *Choose the checks* of `skills/lets-go/SKILL.md`

#### Scenario: No pattern fits
- **WHEN** every task is ticked, and the change touched only `README.md`
- **THEN** no pattern fits, and `lets-go` records `run` for the code review with a reason that says so

### Requirement: lets-go tells a repeated build about the missed work
A build is a repeated build when build was done before and its `done` is now `false`: its entry has a line in this run, its `settled` is `true`, an earlier output of `lets go records <name>` in this run said that it was done, or its prompt file `.workspace/lets-go/<name>-build-prompt.md` already holds a `## Missed work` section. The last sign is for a repeated build that stopped: `settled` reads only the last session of the step, so it is then `false`. `lets-go` SHALL read that file before it writes the new prompt. When `lets-go` gives out a repeated build, it SHALL add `--missed-by`, `--missed-work` and `--missed-evidence` to its `lets go step-prompt` command, so that the prompt holds the three facts, as *A repeated build's prompt names the missed work* in the `go-step-prompt` capability says:

- **Who found it:** the step or the delegate that found the missed work, such as `review plan, round 3`.
- **What is missing:** each unticked task, with its number and what it asks for.
- **The evidence:** where the proof is, such as the finding in the **Plan review** section and the commit that added the task.

`lets-go` SHALL take the facts from the report of the step that found the work, from `tasks.md`, from the commit that added the task, and from the **Plan review** section. It SHALL state no fact that it did not find there. When none of them says who found the work, the first fact SHALL name the commit that added the task. `lets-go` SHALL pass each value in single quotes, with each `'` in it written as `'\''`. A repeated build SHALL be a new session, and a later round of it SHALL keep the same prompt file. A first build SHALL get none of the three flags, also when an earlier run stopped in the middle of it.

#### Scenario: A second plan review adds a task
- **WHEN** `lets-go` printed `Done build:` in this run, the review plan step then ran again and added the unticked task 2.4 in commit `1a2b3c4` for its finding 1, and `lets-go` gives out build
- **THEN** the prompt of build holds a `## Missed work` section that names review plan, task 2.4, and finding 1 with the commit `1a2b3c4`

#### Scenario: A new run gives out a repeated build
- **WHEN** an earlier run settled build, its second plan review added an unticked task, and a new run gives out build because its `done` is `false`
- **THEN** `lets-go` reads `tasks.md`, the commit that added the task and the **Plan review** section, and the prompt of build holds the three facts

#### Scenario: A build that stopped
- **WHEN** an earlier run stopped in the middle of its first build, and the first output of a new run says `"done":false` and `"settled":false` for build, and the prompt file of build holds no `## Missed work` section
- **THEN** the new prompt of build holds no `## Missed work` section

#### Scenario: A repeated build that stopped
- **WHEN** an earlier run gave out a repeated build whose session ended as `failed`, the first output of a new run says `"done":false` and `"settled":false` for build, and `.workspace/lets-go/<name>-build-prompt.md` holds a `## Missed work` section
- **THEN** `lets-go` finds the three facts again, and the new prompt of build holds a `## Missed work` section

### Requirement: lets-go raises a flag when the work does not converge
`lets-go` SHALL set no limit on the number of times that review plan and build run. It SHALL judge if the work converges each time before it chooses or gives out review plan again, and before it gives out build again. `skills/lets-go/SKILL.md` SHALL hold a section *Raise a flag* with these four signs, and SHALL say that they guide a judgement and are not a limit:

- Two delegates disagree, and neither has new evidence.
- The same problem comes back after a fix.
- The passes continue, but the open work does not get smaller.
- A fix would change the scope, or an answer that the user confirmed.

A session can have no memory of the earlier passes: a new run has none, and each new child of a story run has none. So when `lets-go` judges, it SHALL read these sources, and *Raise a flag* SHALL name them:

- `git log -p <base>..HEAD -- openspec/changes/<name>/`, where `<base>` is the base of the pull request: the edits of the plan and the tasks that each pass added.
- The **Plan review** section of the pull request: the last findings, and the verdict of the round before.
- The pairs whose question starts `Flag: ` in `.workspace/lets-go/<name>-review-plan-answers.yaml` and `.workspace/lets-go/<name>-build-answers.yaml`: each flag that the user answered.

When `lets-go` judges that the work does not converge, it SHALL raise a flag before it gives out more work. It SHALL tell the user what does not converge, the evidence, and its recommendation, and wait for the answer. This SHALL hold at `auto` and at `ask`: `lets-go` SHALL never take its own recommendation as the answer to a flag.

On the answer, `lets-go` SHALL do what the user says. When the user says to stop, it SHALL stop, as for any stop of the loop. Otherwise it SHALL append the pair of the flag and the answer, with no marker, to the answers file of the step that the flag is about, which is review plan or build. The question of that pair SHALL start `Flag: `, at the top level of a run too. When `lets-go` gives out that step, it SHALL pass `--answers-file` with that file, so that the delegate reads the answer as the user's. When the flag comes before a choice of the plan review, `lets-go` SHALL make that choice as the answer says. It SHALL give the pair to no other step. It SHALL raise no second flag for the same problem without new evidence.

The child of a story run asks the user nothing. It SHALL raise a flag as it passes up a question: it ends its session with a `needs-input` report that holds one question. The question SHALL start `Flag: `, name the step that the flag is about, and hold what does not converge, the evidence and the recommendation. It SHALL have no `recommendation` key and no `ask` key, so that the epic run puts it to the user at either question mode, as *The epic run relays a story run's questions* says. When the user says to stop, the child SHALL end with a `failed` report whose reason starts `stopped: `, as *A story run's child ends with one step report* says.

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

#### Scenario: The user says to stop
- **WHEN** the user answers a flag with `Stop, I want to change the story.`
- **THEN** `lets-go` stops, and gives out no step

#### Scenario: A flag in a story run
- **WHEN** the child of a story run judges that two delegates disagree with no new evidence, at the question mode `auto`
- **THEN** it ends with a `needs-input` report with one question that starts `Flag: ` and holds the recommendation in its text, with no `recommendation` and no `ask`, and the epic run puts that question to the user

#### Scenario: The signs in the skill
- **WHEN** a reader reads *Raise a flag* in `skills/lets-go/SKILL.md`
- **THEN** the reader finds the four signs, the three sources, that the signs are not a limit, that `lets-go` waits for the answer in both question modes, and a link to what the child of a story run does

### Requirement: The README and the schema say how the reviews are chosen
`README.md` SHALL say that on the standard flow `lets-go` chooses the plan review and the code review from what the change touched, and that the **Check choices** section of the pull request holds each choice and its reason. It SHALL say that a `lets-minimal` change on the standard flow can get both reviews, that the minimal flow has none, and that a run can omit a review. It SHALL not say that review plan runs on `lets-standard` only. It SHALL link the section *Choose the checks* and repeat no pattern. The apply instruction of `schemas/lets-standard/schema.yaml` SHALL say that before the build, `lets-go` chooses if the `lets-review-plan` skill reviews the plan. It SHALL not say that the plan was reviewed.

#### Scenario: A reader looks for the reviews
- **WHEN** a reader reads the `lets-go` section and the section *The flows* of `README.md`
- **THEN** the reader finds `Check choices` and who chooses the reviews, and finds no sentence that says that review plan runs on `lets-standard` only

#### Scenario: A builder reads the apply instruction
- **WHEN** the plan review was omitted, and the build step reads the apply instruction of `lets-standard`
- **THEN** the instruction says that `lets-go` chooses the plan review, and holds no sentence that says that the plan was reviewed

## MODIFIED Requirements

### Requirement: Review plan runs as a step, or is not in the route
On the minimal flow, when the schema is `lets-minimal`, review plan never runs. `lets-go` SHALL print `Skipped review plan: not in the lets-minimal route.` after the plan step is done, and before the build step. That line SHALL carry no date. On the standard flow, whatever the change's schema is, review plan runs or is omitted, as *lets-go chooses the reviews from what the change touched* says. When it runs, review plan SHALL be a step of its own. It SHALL run as *Each step runs through lets delegate step* says, with `--for plan` and `--name <name>-review-plan`. Its prompt SHALL say to invoke the `lets-review-plan` skill for the change, as *lets go step-prompt prints a walk step's prompt* in the `go-step-prompt` capability says. That skill reviews the plan, or lets its *Check an earlier review* decide, runs its own rounds, and records the review in the pull request description under **Plan review**. When the walk reaches review plan, `lets-go` SHALL take whether it is done from the `review-plan` key of the `done` key that `lets go records <name>` prints. The command applies *Check an earlier review*, as *go-records* says, and `lets-go` SHALL not apply its rules itself. When the answer is `false`, `lets-go` SHALL choose the plan review when the choice is due, and review plan SHALL run unless that choice omits it, whatever the change's `state`. So a `ready` change with no covering review and no omitted review goes to review plan, not build. The answer SHALL come from the command's latest output, so a pull request that a step in this run opened or changed is read after that step. When a review covers the plan before this run, `lets-go` SHALL print `Skipped review plan: the Plan review in pull request #<pr> says <verdict> for <sha>, committed <date>.`, the `line` of review plan's entry in the `steps` key, which *go-records* fills from the `review-plan` record, as *lets-go prints a done step's line as lets go records gives it* says. When the plan review is omitted, in this run or before it, that `line` is `Skipped review plan: omitted at <sha>, as the Check choices of pull request #<pr> say.` `lets-go` SHALL not cut the **Plan review** section out of the body to fill the line, and SHALL not run `git log` for its date. When the review plan step reports `done` in this run, `lets-go` SHALL print `Done review plan: <date>. <evidence>`, with the report's `date` and its `evidence` joined with `; `, as for any other step. The change's schema that picks the line SHALL be the `schema:` line of the first of these files that exists: the change's `openspec/changes/<name>/.openspec.yaml`, then the archived change's `openspec/changes/archive/<YYYY-MM-DD>-<name>/.openspec.yaml`. When neither exists, it SHALL be the route's schema. So an archived change keeps the schema it was built with, even when the route would now pick another.

#### Scenario: A chore's route
- **WHEN** `openspec/config.yaml` says `schema: lets-minimal`, the change's schema is `lets-minimal`, and the plan step reports `done`
- **THEN** `lets-go` prints `Skipped review plan: not in the lets-minimal route.` and goes on to build

#### Scenario: A chore on the standard flow
- **WHEN** `openspec/config.yaml` says `schema: lets-standard`, the change's schema is `lets-minimal`, its plan holds only `brainstorm.md` and `tasks.md`, the plan step reports `done`, and `lets-go` omits the plan review at `7d16565`
- **THEN** `lets-go` prints the choice with its reason, then `Skipped review plan: omitted at 7d16565, as the Check choices of pull request #167 say.`, and goes on to build

#### Scenario: A review that ran in this run
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the walk reached review plan with no **Plan review** section in pull request #167, and the review plan step reported `done` with the date `2026-11-05T10:00:00Z` and the evidence `Plan review: APPROVE for 7d16565` and `pull request #167`
- **THEN** `lets-go` prints `Done review plan: 2026-11-05T10:00:00Z. Plan review: APPROVE for 7d16565; pull request #167` before it runs build

#### Scenario: A schema with a review
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `lets go records lets-go-chore` maps `review-plan` to `true` under `done` and prints the `review-plan` record `{"commit":"7d16565","date":"2026-11-03","pr":167,"verdict":"APPROVE"}`
- **THEN** `lets-go` prints `Skipped review plan: the Plan review in pull request #167 says APPROVE for 7d16565, committed 2026-11-03.` and runs no review plan step

#### Scenario: A ready change with no review
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `lets go records lets-go-chore` maps `plan` to `true` and `review-plan` to `false` under `done`, and the choice for the plan review is `run`
- **THEN** the next step to run is review plan, with `--for plan` and `--name <name>-review-plan`, and build runs only after it reports `done`

#### Scenario: A stale review
- **WHEN** the **Plan review** section says `Reviewed: 7d16565` and `- **Verdict:** APPROVE`, a later commit changed `design.md` that no rebuttal names, so `lets go records lets-go-chore` maps `review-plan` to `false`, and `lets-go` then chooses `run`
- **THEN** `lets-go` runs the review plan step, whose `lets-review-plan` runs a new round

#### Scenario: The body is read when the row is reached
- **WHEN** the plan step reported `done` in this run, and its brainstorm opened the pull request
- **THEN** `lets-go` takes review plan's answer from the output of `lets go records <name>` that it ran after the plan step's `done` report, not from the output before the walk

#### Scenario: An archived change on lets-minimal
- **WHEN** `openspec/changes/archive/2026-11-04-lets-go-chore/.openspec.yaml` says `schema: lets-minimal`, the issue's Size has since changed to M so that the route would pick `lets-standard`, and pull request #167's body has no **Plan review** section
- **THEN** `lets-go` prints `Skipped review plan: not in the lets-minimal route.`, and prints no `Records disagree:` line, because `lets go records lets-go-chore` reports no disagreement

### Requirement: Review build ends the run
The review build step SHALL run the `lets-review-build` skill. When the flow's schema, the `schema:` line of `openspec/config.yaml`, is `lets-standard`, that skill reviews the code first, whatever the change's schema is, unless the step prompt says that `lets-go` omitted the code review. *Start* in `skills/lets-review-build/SKILL.md` SHALL say that the flow's schema decides the code review, that the change's schema and the route line in a `lets-go` step prompt do not, and that a `## Omitted review` section of the step prompt can omit it. On every flow it then follows the project's finishing rules, verifies, archives, and marks the pull request ready. When it reports `done` and the check that *A done report is checked against its record* sets passes, or when the loop of *lets-go gives out the work that is due* found every step done, the run SHALL have printed one line for shape and at least one for each entry of the `steps` key that no earlier run settled. The first lines of the entries SHALL be in the order of the entries. A step that runs again, as *lets-go gives out the work that is due* allows for review plan and build, SHALL print a `Done` line for each time. A step done before this run prints its entry's `line`, as *lets-go prints a done step's line as lets go records gives it* says. A done step prints `Done`, the step's spoken name, a colon, the report's `date` and its evidence: `Done build: <date>. <evidence>`. Review plan prints the line *Review plan runs as a step, or is not in the route* sets. A failed step prints `Failed`, the spoken name, a colon and the reason: `Failed review build: <reason>`. The spoken name has a space, never a hyphen. `lets-go` SHALL then print the pull request's URL and stop. In an epic run, it SHALL instead settle the story with its line and go on, as *An epic run picks each story as next picks it* says. It SHALL keep no state of its own outside `.workspace/`, and SHALL need none: without its files in `.workspace/lets-go/`, a run reaches the same step.

#### Scenario: A finished run
- **WHEN** review build reports `done` with evidence `archive commit 9a1b2c3` and `pull request #167 ready`
- **THEN** `lets-go` prints a line for shape, plan, review plan, build contracts, test, build and review build, then the pull request's URL

#### Scenario: A finished run on lets-standard
- **WHEN** the review plan step, the contracts round, the test step and the code round ran in this run on `lets-standard`, and review build reports `done`
- **THEN** the third line starts `Done review plan: `, the fourth starts `Done build contracts: `, the fifth starts `Done test: ` and the sixth starts `Done build: `

#### Scenario: A finished story in an epic run
- **WHEN** an epic run on #278 is building #279, and review build reports `done` for it with pull request #392 ready for review
- **THEN** `lets-go` prints `#279 epic-run-skeleton: https://github.com/sidereal-io/lets-spec/pull/392`, switches to the default branch, and ranks the epic's stories again, and the run is not over

#### Scenario: Every step was already done
- **WHEN** Start finds the archive folder `openspec/changes/archive/2026-11-04-lets-go-chore`, and pull request #167 is ready for review with a `Code review` section or a recorded omitted code review
- **THEN** `lets-go` runs no step, prints seven `Skipped` lines, then the pull request's URL

#### Scenario: A lets-minimal change on a lets-standard flow
- **WHEN** a reader reads *Start* in `skills/lets-review-build/SKILL.md`
- **THEN** it says that the flow's schema, the `schema:` line of `openspec/config.yaml`, decides the code review, that neither the change's schema nor the route line in a `lets-go` step prompt does, and that the review is omitted only when the step prompt's `## Omitted review` section says so

### Requirement: lets-go gives out the work that is due
After *Set the question mode*, on the change's branch, `lets-go` SHALL run `lets go records <name>` from the repo root, once, before the first assignment. It SHALL act on what the command prints, in this order:

1. When the command exits non-zero, `lets-go` SHALL show the user its stderr, stop, and run no step.
2. When the `pull-request` key is `MERGED` or `CLOSED`, `lets-go` SHALL stop as *A closed pull request ends the run* says.
3. When the `disagreements` key is not empty, `lets-go` SHALL stop as *Records that disagree stop the run* says.

Then `lets-go` SHALL go through the entries of the `steps` key of the latest output, in their order, and pass over each entry whose step already has a line in this run, a `Skipped` line or a `Done` line, and each entry whose `settled` is `true`, printing no line for it: an earlier run on the same goal settled that step, as *go-records* says. Review plan and build are the two exceptions: when the latest output says that the `done` of one of them is `false`, `lets-go` SHALL not pass over its entry, even with a line in this run or `settled` `true`. For review plan, a later step then touched the plan, and no review asked for that edit. For build, `tasks.md` then holds an unticked task, such as one that a plan review after the build added. For an entry whose `done` is `true`, it SHALL print the entry's `line`, as *lets-go prints a done step's line as lets go records gives it* says. At the first entry whose `done` is `false`, it SHALL first choose the review of that step when the step is review plan or review build and the choice is due, as *lets-go chooses the reviews from what the change touched* says. It SHALL then give the step to a delegate, unless the choice omits the plan review, as *Each step runs through lets delegate step* says, with the entry's `step` as `<step>`, its `for` as `<for>` and its `session` as `<session>`. It SHALL read the step's report as *A run ends on done, failed, or a repeated question* says. After a `done` report, it SHALL run `lets go records <name>` again and check the report, as *A done report is checked against its record* says. When that check passes, it SHALL print the step's `Done` line and go through the entries of that newer output from the first entry again, because the step changed the records. After a `needs-input` report, it SHALL run the command again and check the report, as *A needs-input report is checked against the records* says. When that check passes, that newer output becomes the latest output, and `lets-go` SHALL act on the questions as that requirement says: relay them, or in a story run's child, pass them up. It SHALL not go through the entries again until the step's next round reports. The loop SHALL end when every entry has a line in this run or is settled, and the `done` of review plan and of build is `true`. Each further pass needs a new unticked task, or a new edit of the plan that no review asked for. No number limits the passes: before each one, `lets-go` judges if the work converges, as *lets-go raises a flag when the work does not converge* says. A repeated build SHALL get the facts of *lets-go tells a repeated build about the missed work* in its prompt. A step that runs again SHALL keep its answers file and its count of `needs-input` reports: an answer of the user holds for the whole run, and the user answers the questions of a step that asked five times.

The latest output is the one from before the first assignment, the one from after the last `done` or `needs-input` report, or the one from after the last choice that `lets-go` recorded. `lets-go` SHALL make no other read to decide which step is due or what a line says. Only the choice of a review, the facts of the missed work and the evidence of a flag can read more, as their requirements say, and none of them decides which step is due. It SHALL not run `git status`, `gh pr view` or `openspec instructions apply` to decide whether a step is done, and SHALL not restate a done test: *go-records* says each one. `lets-go` SHALL hold no table of the steps and no list of their order: the order of the entries is the order of the steps. An entry of plan, build contracts or test whose step already has a line in this run, or whose `settled` is `true`, SHALL never run again while the run on the goal is unfinished, even when a later output says that it is not done. So the builder writes the contracts and the tests of a task that a plan review after the build added. Review plan and build can run again, as the exceptions above say. The loop SHALL be the part *Give out the work* of `skills/lets-go/SKILL.md`. For review plan, `lets go records` applies *Check an earlier review* in the `lets-review-plan` skill, so the loop SHALL not apply that rule itself.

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
- **THEN** `lets-go` gives out build with a prompt that has a `## Missed work` section, and prints no `line` for build

#### Scenario: A step that a later step undoes
- **WHEN** `lets-go` printed a `Done` line for review plan, build contracts, test and build in this run, a commit of the build changed a decision record, `lets-go` then omitted the second plan review, and the output after that choice says `"done":false` only for review build
- **THEN** `lets-go` prints no second line for a step, and goes on to the choice of the code review

#### Scenario: The build edits the plan
- **WHEN** `lets-go` printed `Done review plan:` in this run, the build step changed `design.md` and reports `done`, and the output after it says `"done":false` for review plan and `"due":true` for `plan-review`
- **THEN** `lets-go` prints `Done build:`, then chooses the plan review again and prints the choice with its reason, before it chooses the code review

#### Scenario: A plan review after the build adds a task
- **WHEN** `lets-go` printed `Done build contracts:`, `Done test:` and `Done build:` in this run, review plan then ran again and added a requirement and an unticked task, and the output after its `done` report says `"done":true` for plan, review plan and test, because a task is ticked, and `"done":false` for build contracts, build and review build
- **THEN** `lets-go` prints a second `Done review plan:` line, passes over build contracts and test, gives out build with a prompt that has a `## Missed work` section, and after its checked `done` report prints a second `Done build:` line, before it chooses the code review

#### Scenario: A plan review after the build adds no task
- **WHEN** `lets-go` printed `Done build:` in this run, review plan then ran again and its fixes needed no build, and the output after its `done` report says `"done":true` for review plan and build
- **THEN** `lets-go` gives out no build, and goes on to the choice of the code review

#### Scenario: A second plan review keeps the answers
- **WHEN** the user answered a question of the first plan review in this run, review plan reported `done`, and `lets-go` gives out review plan again after the build
- **THEN** `lets-go` gives it out with `--answers-file .workspace/lets-go/<name>-review-plan-answers.yaml`, and the file still holds that answer

#### Scenario: A new run finds an unticked task after a settled build
- **WHEN** an earlier run on #442 printed `Done build:`, its second plan review added an unticked task, the run then stopped, and in the new run the output before the first assignment says `"settled":true` for every entry but review build, `"done":false` for build contracts, build and review build, and `"done":true` for plan, review plan and test
- **THEN** `lets-go` prints no line for the settled steps, and gives out build, with a prompt that has a `## Missed work` section, before review build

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

### Requirement: A story run's child passes its steps' questions up
A story run's child SHALL answer no step's question, at either question mode. When a step reports `needs-input`, the child SHALL first check the report against the records, as *A needs-input report is checked against the records* says, and end as that requirement says when the check fails. Then it SHALL apply the settled-question stop of *Relay the questions*, and end with a `failed` report whose reason is `stopped: the <step name> session asked a settled question again` when it stops there. Otherwise it SHALL append one line to `.workspace/lets-go/<session>-rounds.txt`, and count the step's rounds in this story run as the lines in that file. It SHALL end with a `needs-input` report that holds the step's questions, in the step's order, each with the step's `recommendation` when it has one. From the step's sixth round, each question SHALL also hold `ask: true`.

When the story prompt ends with an `## Answers` section, the child SHALL give those answers to the step they answer: at the first entry of the `steps` key whose `done` is `false` and that *lets-go gives out the work that is due* does not pass over, when that step's `.workspace/lets-go/<session>-report.json` holds a `needs-input` report, it SHALL append each answer pair whose question is one of that report's questions to `.workspace/lets-go/<session>-answers.yaml`, as *Relay the questions* writes pairs, then run the step with `--answers-file` that file, in place of giving the step out as that loop does, and read its report. Before it writes any pair, it SHALL check that report. When the report is not `needs-input`, or a pair matches no question of that report, the child SHALL write nothing, run no step, and end with a `failed` report whose reason is `stopped: the answers match no question the <step name> session asked`. A stop reason SHALL say "the <step name> session", never "the <step name> step": `<step name>` can be build contracts, which is a build round and not a step.

A pair whose question starts `Flag: ` answers a flag that the child raised, as *lets-go raises a flag when the work does not converge* says, and no question of a step. For such a pair, the child SHALL not check the report of the step. It SHALL act on the answer as that requirement says. The epic run does the same when it walks the story itself, as *With no child session, the epic run walks the story itself* says. *Give the answers to the step* in `skills/lets-go/references/story-run.md` SHALL hold this exception in its first action, where the child and the epic run both read it.

#### Scenario: A question with a recommendation at auto
- **WHEN** the story prompt says the question mode is `auto`, and the plan step reports `needs-input` with one question that has a recommendation
- **THEN** the child answers nothing, appends a line to `.workspace/lets-go/<name>-plan-rounds.txt`, and ends with a `needs-input` report holding that question and its recommendation, with no `ask`

#### Scenario: The sixth round
- **WHEN** `.workspace/lets-go/<name>-plan-rounds.txt` holds five lines, and the plan step reports `needs-input` again
- **THEN** the child ends with a `needs-input` report each of whose questions holds `ask: true`

#### Scenario: The answers reach the step
- **WHEN** the child starts with a story prompt whose `## Answers` section holds the answer to `Which schema?`, plan is the first entry not done, and `.workspace/lets-go/<name>-plan-report.json` holds a `needs-input` report asking `Which schema?`
- **THEN** the child appends that pair to `.workspace/lets-go/<name>-plan-answers.yaml`, and runs the plan step with `--answers-file .workspace/lets-go/<name>-plan-answers.yaml`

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

### Requirement: lets-go prints a done step's line as lets go records gives it
Each step that was done before this run, and a plan review that `lets-go` omits in this run, SHALL print one line when the loop of *lets-go gives out the work that is due* reaches its entry. The line SHALL be the entry's `line`, from the `steps` key of the latest output of `lets go records <name>`, printed as it is. *go-records* says what each line holds and which record fills it. *lets-go gives out the work that is due* says which output is the latest one, so it holds the records as they are when the loop reaches the entry. `lets-go` SHALL fill no Skip line itself: it SHALL not run `git log`, cut a section out of the pull request's body, or read a record's `commit`, `date`, `pr` or `verdict` to make a line. A `null` record for a step that is done, other than build contracts and test, is a disagreement that the command reports, as *Records that disagree stop the run* says, so the loop stops before it reaches the entry. The shape line is set by its own requirement.

#### Scenario: A skipped plan
- **WHEN** `lets go records lets-go-chore` prints the `steps` entry for plan with `"done":true` and `"line":"Skipped plan: the plan is ready, tasks.md committed 2026-11-03 (2bbc7d0)."`
- **THEN** `lets-go` prints `Skipped plan: the plan is ready, tasks.md committed 2026-11-03 (2bbc7d0).`

#### Scenario: A skipped review build
- **WHEN** the `steps` entry for review build has `"done":true` and `"line":"Skipped review build: archived 2026-11-04 (1d253bd); pull request #167 is ready for review."`
- **THEN** `lets-go` prints that line, unchanged

#### Scenario: Each entry reads the records again
- **WHEN** the loop prints plan's line, then gives out the review plan step in this run, then reaches build's entry with `"done":true`
- **THEN** `lets-go` runs `lets go records <name>` twice, before the first assignment and after review plan's `done` report, prints build's `line` from the second output, and runs no `git log` command for either line

#### Scenario: A plan review omitted in this run
- **WHEN** `lets-go` records `omit` for the plan review, and the output of `lets go records <name>` after that choice holds `"done":true` for review plan and the `line` `Skipped review plan: omitted at 7d16565, as the Check choices of pull request #167 say.`
- **THEN** `lets-go` prints that line, unchanged, when the loop reaches review plan's entry

#### Scenario: The command fails
- **WHEN** `lets go records lets-go-chore` exits 4 before the first assignment, with `lets go: gh pr view: HTTP 502` on stderr
- **THEN** `lets-go` shows that stderr, stops, and gives out no step

### Requirement: With no child session, the epic run walks the story itself
When `lets delegate step wait` names a story's child with exit 3, the epic run SHALL keep the story until no other child of the wave runs. It SHALL then print `No child session could start for #<i>, so this session walks its steps.` and give out the story's work in its own session, with the story's worktree as the repository root, as *Give out the work* says, with each step in a fresh session or a subagent, as *Run a step* says. It SHALL walk such stories one at a time, in the order their children ended, and settle each as *Run the epic* does when its walk ends, removing its worktree when it is built. It SHALL NOT run the story prompt in a subagent, even when the meta file names a saved prompt.

When the child that `lets delegate step wait` names with exit 3 had been started again after the epic run relayed its questions, the epic run SHALL first give the pairs of `.workspace/lets-go/<name>-story-answers.yaml` in the epic run's checkout to the step that asked, as the child does with an `## Answers` section: at the first entry of the `steps` key whose `done` is `false` and that the loop does not pass over, it SHALL check the step's last report and append the pairs to `.workspace/lets-go/<session>-answers.yaml` in the story's worktree, or stop the story's run when a pair matches none of its questions. A pair whose question starts `Flag: ` is the exception: the epic run SHALL act on it as *A story run's child passes its steps' questions up* says for the child, and SHALL not check a step's report for it. That step's count of `needs-input` reports SHALL start from the lines in its `.workspace/lets-go/<session>-rounds.txt` in the story's worktree.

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

### Requirement: lets-go carries the glossary's entries for its own terms
`skills/lets-go/references/terms.md` SHALL hold the entries of `openspec/glossary.md` for *Part*, *Procedure*, *Step*, *Build round*, *Step report*, *Test writer*, *Dispute round*, *Question mode*, *Packet*, *Checkout at the default branch*, *Assignment*, *Delegate*, *Assignment record* and *Check pattern*. Each entry SHALL be a `##` heading with the term, as in the glossary, and its text SHALL be the glossary entry's text, word for word. The file SHALL hold no other entry. An installed skill cannot link `openspec/glossary.md`: in a project that installs `lets-go`, that path is the project's own glossary. So this file is how the definitions travel with the skill. The Node terms check, `tests/contracts/terms.test.ts`, SHALL fail when an entry's text differs from the glossary's, or when the glossary has no entry for a term that `terms.md` holds, and SHALL name the term. It SHALL read the terms from the `##` headings of `terms.md`, not from a list typed into the test. An entry missing from `terms.md` that `lets-go` links fails the Node link check instead.

#### Scenario: The copy matches the glossary
- **WHEN** the Node terms check reads `skills/lets-go/references/terms.md` and `openspec/glossary.md`
- **THEN** each of the fourteen terms has a `##` heading in both files, the text under each heading is the same once whitespace is collapsed, and the check passes

#### Scenario: The glossary changes and the copy does not
- **WHEN** a small glossary written for the test has a *Procedure* entry that says `run by a part`, and a small `terms.md` says `run by a part or another procedure`
- **THEN** the check fails, and its output names `Procedure`

#### Scenario: A term missing from the glossary
- **WHEN** a small `terms.md` written for the test has a `## Packet` entry, and the small glossary beside it has no `## Packet` heading
- **THEN** the check fails, and its output names `terms.md` and `Packet`

#### Scenario: A term missing from the copy
- **WHEN** an edit takes the `## Step report` entry out of `terms.md`, and `SKILL.md` still links `references/terms.md#step-report`
- **THEN** the Node link check fails, and its output names `SKILL.md` and the link
