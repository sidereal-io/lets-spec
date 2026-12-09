## ADDED Requirements

### Requirement: lets-go runs the plan reviewer as the review plan step
When the walk reaches review plan and finds it not done, `lets-go` SHALL start the plan reviewer itself. It SHALL prepare the reviewer as the `lets-review-plan` skill says, from *Find the author* through *Check what the review read*: find every author family, set the effort, resolve the vocabulary, write the reviewer's prompt, ask `lets delegate step instructions --for review-plan` what can run, rank the allowed models, and check what the review read. It SHALL write the prompt to `.workspace/lets-go/<name>-review-plan-prompt.md`, and SHALL not run `lets go step-prompt` for review plan. It SHALL then run `lets delegate step run --for review-plan --name <name>-review-plan --prompt-file .workspace/lets-go/<name>-review-plan-prompt.md --source-family <family> --effort <tier>`, with one `--model` per ranked allowed model, best first, stdout to `.workspace/lets-go/<name>-review-plan-report.json` and stderr to `.workspace/lets-go/<name>-review-plan-meta.txt`. `<family>` SHALL be an author family that *Find the author* found. It SHALL pass no `--answers-file`. When `options` is empty, `lets-go` SHALL run no `lets delegate step run`, and SHALL run the reviewer in a read-only subagent, as for exit 3 below, subject to the guidance exclusions, as *Review in a subagent* in `lets-review-plan` says.

`lets-go` SHALL act on the command as follows:

- **Exit 0 and a `done` report:** the report's `findings` are the reviewer's findings. `lets-go` SHALL check what the review read. When the check passes, it SHALL record the findings in the pull request, as *Record the findings* in `lets-review-plan` says.
- **Exit 0 and a `failed` report:** `lets-go` SHALL print `Failed review plan: <reason>` with the report's `reason`, and end the walk as for a `failed` step.
- **Exit 3:** `lets-go` SHALL run the reviewer in a read-only subagent, as *Review in a subagent* in `lets-review-plan` says. It SHALL compare `git status --porcelain` before and after, and stop when they differ. It SHALL treat the subagent's final message as the findings, and SHALL not pass it to `lets delegate step read`.
- **Any other exit:** `lets-go` SHALL show the user the meta file, name review plan, and stop.

When the check of what the review read fails, `lets-go` SHALL record no findings, show the user what `lets-review-plan` says to show, and stop. When `lets-review-plan` says to ask the user, such as when the guidance rules out every listed model, `lets-go` SHALL ask the user in its own session, whatever the question mode. A story run's child has no user, so it SHALL ask no one: it SHALL end the story run with a `failed` report, as *End the story run* says for any other stop of the walk, whose reason names the question. No step session SHALL start a plan reviewer in a `lets-go` run.

#### Scenario: A reviewer with a resolver
- **WHEN** the walk reaches review plan for `lets-go-story`, the plan's commits carry `Co-Authored-By: claude/claude-opus-5-5`, and `lets delegate step instructions --for review-plan` lists `claude/claude-opus-5-5` and `gpt/gpt-6-luna` with no guidance
- **THEN** `lets-go` runs `lets delegate step run --for review-plan --name lets-go-story-review-plan --prompt-file .workspace/lets-go/lets-go-story-review-plan-prompt.md --source-family claude` with `--model gpt/gpt-6-luna --model claude/claude-opus-5-5`, and runs no `lets go step-prompt --for review-plan` and no `lets delegate step run --for plan --name lets-go-story-review-plan`

#### Scenario: No fresh session can run
- **WHEN** `lets delegate step run --for review-plan` exits 3
- **THEN** `lets-go` runs the reviewer's prompt in a read-only subagent, compares `git status --porcelain` before and after, and runs no `lets delegate step read` for it

#### Scenario: No model is listed
- **WHEN** `lets delegate step instructions --for review-plan` prints empty `options`
- **THEN** `lets-go` runs no `lets delegate step run --for review-plan`, and runs the reviewer's prompt in a read-only subagent that the guidance does not rule out

#### Scenario: A question in a story run's child
- **WHEN** a story run's child reaches review plan, and the guidance rules out every model that `lets delegate step instructions --for review-plan` lists
- **THEN** the child asks no one, runs no reviewer, and ends with a `failed` report whose reason starts `stopped: ` and names the question

#### Scenario: A reviewer that failed
- **WHEN** `lets delegate step run --for review-plan` exits 0 with a `failed` report whose `reason` says the session changed files outside `.workspace/`
- **THEN** `lets-go` prints `Failed review plan: ` followed by that reason, writes no **Plan review** section, and runs neither plan nor build

#### Scenario: The review read another commit
- **WHEN** the reviewer's findings end with a `Read:` line whose commit is not the commit `lets-go` noted before the review
- **THEN** `lets-go` writes no **Plan review** section, shows the user the meta file and the `Read:` line, and stops

### Requirement: The plan step answers the reviewer's findings before review plan is settled
After the reviewer's findings are recorded, `lets-go` SHALL run `lets go records <name>` again and act on its three stops, as before the walk. Then it SHALL go on by the first of these that matches:

1. **`done` maps `review-plan` to `true`.** The review had no findings, and the **Plan review** section says `APPROVE`. `lets-go` SHALL print the reviewer's no-findings line, as *The run prints a line for the plan reviewer* says, and go on to build.
2. **`done` maps `plan` to `false`.** The findings wait for the author's answer. `lets-go` SHALL print the reviewer's findings line. It SHALL then run the plan step again, as *Each step runs through lets delegate step* says, with `--for plan`, `--name <name>-plan` and a new plan prompt, and read its report as for any step. After its `done` report passes the check of *A done report is checked against its record*, `lets-go` SHALL print its `Done plan` line, and settle review plan again from that newer output: when `done` maps `review-plan` to `true`, it SHALL go on to build and print no other line for review plan; when it maps it to `false`, it SHALL run the plan reviewer again.
3. **Otherwise.** The findings did not reach the pull request. `lets-go` SHALL print `Failed review plan: the reviewer's findings are not in the pull request's Plan review section`, and end the walk as for a `failed` step.

A run that starts while findings wait for the author's answer SHALL find plan not done, because `lets go records` says so, and SHALL run the plan step first, as for any row that is not done. When the plan step ran in this run while `done` mapped `review-plan` to `false`, and the output after that round maps `review-plan` to `true`, the review plan row SHALL print no `Skipped review plan` line, and the walk SHALL go on to build.

#### Scenario: A review with no findings
- **WHEN** the reviewer found nothing, `lets-go` wrote the **Plan review** section with `- **Verdict:** APPROVE`, and `lets go records lets-go-story` then maps `review-plan` to `true`
- **THEN** `lets-go` prints the reviewer's no-findings line, runs no plan step, and runs build next

#### Scenario: Findings that the author approves with changes
- **WHEN** the reviewer reported three findings, `lets go records lets-go-story` then maps `plan` to `false`, and the plan step's next round reports `done` with the first evidence line `Plan review: APPROVE_WITH_CHANGES for 7d16565`, after which `lets go records lets-go-story` maps `plan` and `review-plan` to `true`
- **THEN** `lets-go` prints `Done review plan: <date>. <family/model> reviewed 7d16565: 3 findings.`, then `Done plan: <date>. Plan review: APPROVE_WITH_CHANGES for 7d16565` followed by the round's other evidence, prints no second review plan line, and runs build

#### Scenario: A REVISE verdict starts a new review
- **WHEN** the plan step's round after the reviewer reports `done` with `Plan review: REVISE for 7d16565`, and `lets go records lets-go-story` then maps `plan` to `true` and `review-plan` to `false`
- **THEN** `lets-go` prints the round's `Done plan` line and runs the plan reviewer again

#### Scenario: A run that stopped before the author's round
- **WHEN** an earlier run recorded the reviewer's findings and stopped, and the new run's first `lets go records lets-go-story` maps `plan` to `false` while `openspec/changes/lets-go-story/tasks.md` is committed
- **THEN** the first step the new run runs is plan. When the output after that round maps `review-plan` to `true`, the run prints no `Skipped review plan` line and runs build; the plan reviewer runs again only when that output maps `review-plan` to `false`

#### Scenario: Findings that never reached the pull request
- **WHEN** the reviewer reported findings, and `lets go records lets-go-story` then maps `plan` to `true` and `review-plan` to `false`
- **THEN** `lets-go` prints `Failed review plan: the reviewer's findings are not in the pull request's Plan review section`, and runs neither plan nor build

### Requirement: The run prints a line for the plan reviewer
When the plan reviewer's findings are recorded, `lets-go` SHALL print one of these lines, as *The plan step answers the reviewer's findings before review plan is settled* says:

- With findings: `Done review plan: <date>. <family/model> reviewed <sha>: <count> findings.`, where `<count>` is the number of findings, and the line says `1 finding` when there is one.
- With no findings: `Done review plan: <date>. <family/model> reviewed <sha>: no findings; Plan review: APPROVE.`

`<date>` SHALL be the reviewer report's `date`. After a subagent review, which has no report, it SHALL be the time `lets-go` recorded the findings, in ISO 8601 UTC. `<family/model>` SHALL be the family and model the meta line names. After a subagent review it SHALL be the family the subagent tool identifies, or `subagent` when the tool identifies none. `<sha>` SHALL be the short form of the commit the review read. The author's round prints the `Done plan: <date>. <evidence>` line of any plan round, whose evidence starts with `Plan review: <verdict> for <sha>`. The `Skipped review plan` lines SHALL stay as they are.

#### Scenario: Two findings
- **WHEN** `gpt/gpt-6-luna` reviewed commit `7d16565`, its report's `date` is `2026-12-08T10:00:00Z`, and `lets-go` recorded two findings
- **THEN** `lets-go` prints `Done review plan: 2026-12-08T10:00:00Z. gpt/gpt-6-luna reviewed 7d16565: 2 findings.`

#### Scenario: One finding
- **WHEN** `gpt/gpt-6-luna` reviewed commit `7d16565` on `2026-12-08T10:00:00Z`, and `lets-go` recorded one finding
- **THEN** `lets-go` prints `Done review plan: 2026-12-08T10:00:00Z. gpt/gpt-6-luna reviewed 7d16565: 1 finding.`

#### Scenario: No findings
- **WHEN** `gemini/gemini-3-pro` reviewed commit `7d16565` on `2026-12-08T10:00:00Z` and found nothing
- **THEN** `lets-go` prints `Done review plan: 2026-12-08T10:00:00Z. gemini/gemini-3-pro reviewed 7d16565: no findings; Plan review: APPROVE.`

### Requirement: lets-plan answers a plan review that waits for its author
`skills/lets-plan/SKILL.md` SHALL check, before it invokes `openspec-propose`, whether a plan review waits for the plan's author. When `openspec/changes/<name>/` exists, it SHALL run `lets go records <name>` and `openspec instructions apply --change <name> --json`. When `lets go records` exits non-zero, it SHALL show the user its stderr and stop. When the change state is `ready` or `all_done` and `done` maps `plan` to `false`, the plan review waits for the author: `lets-plan` SHALL follow *Answer the findings* in the `lets-review-plan` skill, and stop where it stops. It SHALL then invoke no `openspec-propose` and start no reviewer. In every other case it SHALL go on to plan as before. The first evidence line of a `done` report from such a round SHALL be `Plan review: <verdict> for <sha>`.

#### Scenario: Findings with no verdict
- **WHEN** the change state is `ready`, and the pull request's **Plan review** section holds `Reviewed: 7d16565` and findings but no `- **Verdict:** ` line, so `lets go records` maps `plan` to `false`
- **THEN** `lets-plan` follows *Answer the findings*, invokes no `openspec-propose`, and runs no `lets delegate step run --for review-plan`

#### Scenario: A plan in progress
- **WHEN** the change state is `blocked`
- **THEN** `lets-plan` invokes `openspec-propose` for the change, as before

#### Scenario: The skill names the check
- **WHEN** a reader reads `skills/lets-plan/SKILL.md`
- **THEN** it names `lets go records <name>` and the `lets-review-plan` skill's *Answer the findings*, before the part that invokes `openspec-propose`

## MODIFIED Requirements

### Requirement: Review plan runs as a step, or is not in the route
When the schema is `lets-minimal`, review plan never runs. `lets-go` SHALL print `Skipped review plan: not in the lets-minimal route.` after the plan step is done, and before the build step. That line SHALL carry no date. When the schema is not `lets-minimal`, review plan SHALL be a step of its own: the read-only plan reviewer, which `lets-go` starts as *lets-go runs the plan reviewer as the review plan step* says. Its session ends with findings, not a step report. Review plan SHALL have no other session: `lets-go` SHALL not run it with `--for plan`, and the plan step answers its findings, as *The plan step answers the reviewer's findings before review plan is settled* says. When the walk reaches review plan, `lets-go` SHALL take whether it is done from the `review-plan` key of the `done` key that `lets go records <name>` prints. The command applies *Check an earlier review*, as *go-records* says, and `lets-go` SHALL not apply its rules itself. When the answer is `false`, review plan SHALL run, whatever the change's `state`. So a `ready` change with no covering review goes to review plan, not build. The answer SHALL come from the command's latest output, so a pull request that a step in this run opened or changed is read after that step. When review plan was done before this run, `lets-go` SHALL print `Skipped review plan: the Plan review in pull request #<pr> says <verdict> for <sha>, committed <date>.`, filled from the `review-plan` record, as *A skipped step's line carries its evidence and date* says. `lets-go` SHALL not cut the **Plan review** section out of the body to fill the line, and SHALL not run `git log` for its date. When the reviewer runs in this run, `lets-go` SHALL print the line that *The run prints a line for the plan reviewer* sets. The schema that picks the line SHALL be the `schema:` line of the first of these files that exists: the change's `openspec/changes/<name>/.openspec.yaml`, then the archived change's `openspec/changes/archive/<YYYY-MM-DD>-<name>/.openspec.yaml`. When neither exists, it SHALL be the route's schema. So an archived change keeps the schema it was built with, even when the route would now pick another.

#### Scenario: A chore's route
- **WHEN** the schema is `lets-minimal` and the plan step reports `done`
- **THEN** `lets-go` prints `Skipped review plan: not in the lets-minimal route.` and goes on to build

#### Scenario: A review that ran in this run
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the walk reached review plan with no **Plan review** section in pull request #167, and `gpt/gpt-6-luna` reviewed commit `7d16565` with a report dated `2026-11-05T10:00:00Z` and no findings
- **THEN** `lets-go` prints `Done review plan: 2026-11-05T10:00:00Z. gpt/gpt-6-luna reviewed 7d16565: no findings; Plan review: APPROVE.` before it runs build

#### Scenario: A schema with a review
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `lets go records lets-go-chore` maps `review-plan` to `true` under `done` and prints the `review-plan` record `{"commit":"7d16565","date":"2026-11-03","pr":167,"verdict":"APPROVE"}`
- **THEN** `lets-go` prints `Skipped review plan: the Plan review in pull request #167 says APPROVE for 7d16565, committed 2026-11-03.` and starts no plan reviewer

#### Scenario: A ready change with no review
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `lets go records lets-go-chore` maps `plan` to `true` and `review-plan` to `false` under `done`
- **THEN** the next step to run is review plan, with `--for review-plan` and `--name lets-go-chore-review-plan`, and build runs only after review plan is settled

#### Scenario: A stale review
- **WHEN** the **Plan review** section says `Reviewed: 7d16565` and `- **Verdict:** APPROVE`, a later commit changed `design.md` that no rebuttal names, and so `lets go records lets-go-chore` maps `review-plan` to `false`
- **THEN** `lets-go` starts the plan reviewer for a new round

#### Scenario: The body is read when the row is reached
- **WHEN** the plan step reported `done` in this run, and its brainstorm opened the pull request
- **THEN** `lets-go` takes review plan's answer from the output of `lets go records <name>` that it ran after the plan step's `done` report, not from the output before the walk

#### Scenario: An archived change on lets-minimal
- **WHEN** `openspec/changes/archive/2026-11-04-lets-go-chore/.openspec.yaml` says `schema: lets-minimal`, the issue's Size has since changed to M so that the route would pick `lets-standard`, and pull request #167's body has no **Plan review** section
- **THEN** `lets-go` prints `Skipped review plan: not in the lets-minimal route.`, and prints no `Records disagree:` line, because `lets go records lets-go-chore` reports no disagreement

### Requirement: Each step runs through lets delegate step
`lets-go` SHALL run shape, when it is needed, then plan, review plan, build and review build, in that order. It SHALL run shape when *Check the issue* or *Start from an idea* sends the run to *Run the shape step*, before the walk. It SHALL run each other step when the walk of *lets-go walks the step table* reaches its row and finds it not done, and SHALL run plan again when *The plan step answers the reviewer's findings before review plan is settled* says. Review plan runs as *lets-go runs the plan reviewer as the review plan step* says, and the rest of this requirement does not apply to it. For each other step it SHALL write the prompt to `.workspace/lets-go/<session>-prompt.md`. `<step>` is `shape`, `plan`, `review-plan`, `build` or `review-build`. `<for>` is the `--for` value that starts the step's session: `<step>` for shape, plan, review plan and build, and `build` for review build. `lets-go` SHALL NOT pass `--for review-build`, which starts a read-only reviewer, as *delegate-step* says; the review build step's own skill starts that reviewer. `<session>` is the step's session label: `<name>-<step>`, where `<name>` is the change's name, for every step but shape. For the shape step, it is `<shape-name>-shape`, where `<shape-name>` is the name `lets go shape-name` prints for the step's input, as *The shape step shapes an idea or an unshaped issue* says. It SHALL run `lets delegate step instructions --for <for>` and read `options` and `guidance`. It SHALL rank the options by the guidance first, then the order the options came in. It SHALL leave out a model the guidance rules out. The guidance SHALL only rank and filter the listed models. When `options` is empty, it SHALL pass its own family as the one model. It SHALL then run `lets delegate step run --for <for> --name <session> --prompt-file <that file> --effort high`, with one `--model` per ranked option, best first. `.workspace/lets-go/<session>-answers.yaml` can exist before the step's first round. When it holds at least one pair, that round SHALL add `--answers-file` with that file, as a resumed round does. An empty or unreadable answers file SHALL count as absent. Stdout SHALL go to `.workspace/lets-go/<session>-report.json` and stderr to `.workspace/lets-go/<session>-meta.txt`. When `step instructions` exits non-zero, or `step run` exits non-zero other than 3, it SHALL show the user the command's stderr and stop.

#### Scenario: The skill names both commands
- **WHEN** a reader reads `skills/lets-go/SKILL.md`
- **THEN** the reader finds `lets delegate step instructions --for <for>`, `lets delegate step run --for <for>`, `delegate.plan.guidance`, `delegate.build.guidance`, `the guidance first, then the order the options came in`, `The guidance only ranks and filters the listed models` and `When \`options\` is empty, pass your own family`, and does not find `delegate.step.`

#### Scenario: The skill names the key each review step reads
- **WHEN** a reader reads *Run a step* and *Run the plan reviewer* in `skills/lets-go/SKILL.md`
- **THEN** they say that the plan reviewer runs with `--for review-plan` and reads `delegate.review-plan.guidance`, that the review build step runs with `--for build` and reads `delegate.build.guidance`, and that `delegate.review-build` steers the reviewer the review build step starts

#### Scenario: A step with a resolver
- **WHEN** `step instructions --for plan` lists `claude/claude-opus-5-5` and `gpt/gpt-6-luna`, and the guidance prefers `gpt`
- **THEN** `lets-go` runs `step run --for plan --name lets-go-chore-plan` with `--model gpt/gpt-6-luna --model claude/claude-opus-5-5`

#### Scenario: A run that starts at apply
- **WHEN** the first step the walk finds not done is build
- **THEN** `lets-go` writes no plan prompt and no review plan prompt, and the first `step run` is `--for build`

#### Scenario: An answers file from an interrupted run
- **WHEN** `.workspace/lets-go/lets-go-chore-plan-answers.yaml` exists with one pair before the plan step's first round
- **THEN** that round's `step run` carries `--answers-file .workspace/lets-go/lets-go-chore-plan-answers.yaml`

#### Scenario: An empty answers file
- **WHEN** `.workspace/lets-go/lets-go-chore-plan-answers.yaml` exists and is empty
- **THEN** the first round's `step run` carries no `--answers-file`

#### Scenario: A timeout
- **WHEN** `step run` exits 6
- **THEN** `lets-go` shows the user the meta file, names the step, and stops without running the step again

#### Scenario: The shape step's answers file
- **WHEN** the user runs `lets-go add a --quiet flag to lets sync` again after a run stopped, and `.workspace/lets-go/idea-add-a-quiet-flag-to-f1ade72f-shape-answers.yaml` holds two pairs
- **THEN** the shape step's first round carries `--answers-file` with that file

#### Scenario: The review plan step's name
- **WHEN** the walk reaches review plan for the change `lets-go-story` and finds it not done
- **THEN** `lets-go` writes `.workspace/lets-go/lets-go-story-review-plan-prompt.md`, and runs `step run --for review-plan --name lets-go-story-review-plan` with it, and no `step run --for plan --name lets-go-story-review-plan`

#### Scenario: The review build step's own session
- **WHEN** the walk reaches review build for the change `lets-go-story` and finds it not done
- **THEN** `lets-go` runs `step instructions --for build`, then `step run --for build --name lets-go-story-review-build`, and runs no `step run --for review-build`

### Requirement: lets-go walks the step table
After *Set the question mode*, on the change's branch, `lets-go` SHALL run `lets go records <name>` from the repo root, once, before the walk. It SHALL act on what the command prints, in this order:

1. When the command exits non-zero, `lets-go` SHALL show the user its stderr, stop, and run no step.
2. When the `pull-request` key is `MERGED` or `CLOSED`, `lets-go` SHALL stop as *A closed pull request ends the run* says.
3. When the `disagreements` key is not empty, `lets-go` SHALL stop as *Records that disagree stop the run* says.

Then `lets-go` SHALL walk the step table from the top: plan, review plan, build, review build. The step table SHALL have no row for shape: shape runs before the walk, in *Run the shape step*, and *Check the issue* prints its `Skipped shape` or `Done shape` line. At each row, the row's step SHALL be done when the `done` key of the command's latest output maps the row's *Step* key to `true`, and not done when it maps it to `false`. `lets-go` SHALL not run `git status`, `gh pr view` or `openspec instructions apply` to decide whether a step is done, and SHALL not restate a done test: *go-records* says each one. The step table SHALL not restate one either. A done step SHALL print its line, as *A skipped step's line carries its evidence and date* says, and run no command. An unfinished step SHALL run, as *Each step runs through lets delegate step* says. Its report SHALL be read as *A run ends on done, failed, or a repeated question* says. After a `done` report, the walk SHALL run `lets go records <name>` again and check the report, as *A done report is checked against its record* says, and go on to the next row only when the check passes. Review plan's row SHALL go on as *The plan step answers the reviewer's findings before review plan is settled* says, which may run plan again before the walk leaves the row. The rows after a step SHALL use the newer output, because the step changed the records they read. A row that is done reads the latest output and runs the command no more: no step has run since that output.

#### Scenario: A branch with no change
- **WHEN** `lets go records lets-go-chore` exits 0 with `"disagreements":[]`, `"pull-request":null` and `done` mapping every step to `false`
- **THEN** the first step the walk runs is plan, and `lets-go` prints only the shape skip line before it

#### Scenario: A plan in progress
- **WHEN** the change state is `blocked`, so `lets go records lets-go-chore` maps `plan` to `false`
- **THEN** the first step the walk runs is plan

#### Scenario: A name that ends another change's name
- **WHEN** the change is `go-chore`, the archive holds `2026-11-04-lets-go-chore` and no folder `<YYYY-MM-DD>-go-chore`, and `lets go records go-chore` maps `plan` to `false`
- **THEN** the first step the walk runs for `go-chore` is plan

#### Scenario: A ready plan
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `done` maps `plan` to `true` and the other steps to `false`
- **THEN** `lets-go` prints the shape and plan skip lines, starts the plan reviewer, runs `lets go records lets-go-chore` again after it records the findings, and runs build once review plan is settled and that output maps `build` to `false`

#### Scenario: Every task ticked
- **WHEN** `done` maps `plan`, `review-plan` and `build` to `true`, and `review-build` to `false`
- **THEN** `lets-go` prints four skip lines, then runs review build

#### Scenario: An archived change
- **WHEN** `done` maps every step to `true`, and `disagreements` is `[]`
- **THEN** `lets-go` prints a skip line for each of the four rows, and runs no step

#### Scenario: A built change whose review is missing
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `done` maps `plan` and `build` to `true`, and `review-plan` and `review-build` to `false`
- **THEN** `lets-go` prints the shape and plan skip lines, runs review plan, prints `Skipped build: every task is ticked, last task commit <date> (<sha>).` with the `build` record of the output from after review plan is settled, and runs review build

#### Scenario: A review round adds a task
- **WHEN** the output before the walk mapped `build` to `true`, and the plan step's round after a REVISE verdict added an unticked task to `tasks.md`, so the output from after review plan is settled maps `build` to `false`
- **THEN** `lets-go` runs build instead of printing `Skipped build:`

#### Scenario: An unknown change state
- **WHEN** `lets go records lets-go-chore` exits 4, and its stderr names the state `no_tasks` and holds the CLI's `instruction`
- **THEN** `lets-go` shows that stderr, stops, and runs no step

#### Scenario: The walk runs no done test itself
- **WHEN** a reader reads *Walk the step table*
- **THEN** the reader finds `lets go records <name>`, and does not find `gh pr view <name> --json number,url,state,isDraft,body` or `openspec instructions apply`

#### Scenario: The step table has no done column
- **WHEN** a reader reads the step table of `lets-go`
- **THEN** its header has no *Done when* column

### Requirement: A done report is checked against its record
After a `done` report from plan, build or review build, the walk SHALL check the report before it prints the step's line. It SHALL run `lets go records <name>` again, because the step may have changed any record, and act on its output as before the walk: a non-zero exit, a merged or closed pull request, or a disagreement stops the run. When the records disagree, `lets-go` SHALL stop as *Records that disagree stop the run* says. Otherwise, when the `done` key maps the row's step to `true`, the walk SHALL print the step's `Done` line and go on. When it maps the step to `false`, the step has failed. `lets-go` SHALL print its `Failed` line, whose reason is `the step reported done, but lets go records <name> says it is not done`. It SHALL end the walk as for a `failed` report, and SHALL not run the step again. This check SHALL also hold for a plan round that answers the reviewer's findings: plan is done only once that round has written a verdict that leaves no answer waiting. The plan reviewer has no step report: *The plan step answers the reviewer's findings before review plan is settled* checks what it left. A shape step's `done` report SHALL need no check of its own: *Check the issue* runs *Confirm the packet* after it, and a second `needs-shape` stops the run.

#### Scenario: Plan reports done on a blocked change
- **WHEN** the plan step reports `done`, and `lets go records lets-go-chore` then maps `plan` to `false`
- **THEN** `lets-go` prints `Failed plan: the step reported done, but lets go records lets-go-chore says it is not done`, prints no `Done plan:` line, and starts no plan reviewer

#### Scenario: Review plan reports done with no section
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the plan reviewer's report is `done` with findings, and `lets go records lets-go-chore` then maps `plan` to `true` and `review-plan` to `false`
- **THEN** `lets-go` prints `Failed review plan: the reviewer's findings are not in the pull request's Plan review section`, and runs no build

#### Scenario: The author's round writes no verdict
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the plan step's round after the reviewer reports `done`, and the **Plan review** section still has no `- **Verdict:** ` line, so `lets go records lets-go-chore` maps `plan` to `false`
- **THEN** `lets-go` prints `Failed plan: the step reported done, but lets go records lets-go-chore says it is not done`, and runs no build

#### Scenario: Review build reports done on a draft
- **WHEN** the review build step reports `done`, and `lets go records lets-go-chore` then prints the entry `{"row":"archive-not-ready","found":"isDraft: true"}`
- **THEN** `lets-go` prints `Records disagree:`, names `isDraft: true`, and prints no `Done review build:` line

#### Scenario: Plan leaves a file uncommitted
- **WHEN** the plan step reports `done`, and `lets go records lets-go-chore` then prints the entry `{"row":"dirty-tree","found":"openspec/changes/lets-go-chore/tasks.md"}`
- **THEN** `lets-go` prints `Records disagree:`, names the path, prints no `Done plan:` line, and starts no plan reviewer

#### Scenario: A report the records agree with
- **WHEN** the build step reports `done`, and `lets go records lets-go-chore` then maps `build` to `true`
- **THEN** `lets-go` prints `Done build:` with the report's date and evidence, and goes on to review build

### Requirement: The prose holds the fixed lines the tests check
`skills/lets-go/SKILL.md`, or a file in `skills/lets-go/references/`, SHALL hold each of these strings, exactly as written: they are lines `lets-go` prints, commands it runs, and names, paths and markers that its steps and other skills read. A string may wrap across lines. `## Placeholders` SHALL be in `SKILL.md` itself, as *Each placeholder in lets-go names one thing* says:

- `Skipped shape: #<i>'s packet is complete, last edited <date>.`
- `Skipped shape: #<i>'s packet is complete; the backlog gives no edit date.`
- `Done shape: <date>. <evidence>`
- `Done plan: <date>. <evidence>`
- `Done review plan: <date>. <family/model> reviewed <sha>: <count> findings.`
- `Done review plan: <date>. <family/model> reviewed <sha>: no findings; Plan review: APPROVE.`
- `Done build: <date>. <evidence>`
- `Done review build: <date>. <evidence>`
- `Skipped plan: the plan is ready, tasks.md committed <date> (<sha>).`
- `Skipped review plan: not in the lets-minimal route.`
- `Skipped review plan: the Plan review in pull request #<pr> says <verdict> for <sha>, committed <date>.`
- `Skipped build: every task is ticked, last task commit <date> (<sha>).`
- `Skipped review build: archived <date> (<sha>); pull request #<pr> is ready for review.`
- `Failed review plan: the reviewer's findings are not in the pull request's Plan review section`
- `Records disagree:`
- `Questions: <mode>, because #<i> is a <Kind>.`
- `Questions: <mode>, because you asked for it.`
- `Questions: ask, because shape has not run yet.`
- `Questions: <mode>, because your lets config sets go.questions.`
- `lets go questions`
- `issue #<i>: <title>`
- `epic #<parent>: <title>`
- `story #<story>: <title>`
- `Plan review: <verdict> for <sha>`
- `Picked #<i>: <title>, the next ready issue.`
- `docs: the discovery map from #<parent>`
- `Discovery status: in-progress`
- `lets backlog parents`
- `lets go shape-name --issue <i>`
- `lets go shape-name --idea`
- `--for review-plan`
- `--source-family`
- `.workspace/lets-go/<name>-review-plan-prompt.md`
- `lets go records <name>`
- `the step reported done, but lets go records <name> says it is not done`
- `git status --porcelain`
- `git fetch origin <name>`
- `git merge --ff-only origin/<name>`
- `git switch <name>`
- `.workspace/lets-go/<session>-prompt.md`
- `.workspace/lets-go/<session>-answers.yaml`
- `--answers-file`
- `.workspace/lets-delegate/<session>.prompt.md`
- `step-report`
- `asked a settled question again`
- `**3**: no fresh session can run here`
- `## Placeholders`
- `<shape-name>`
- `<session>`

Below, the skill means `SKILL.md` together with its reference files. The skill SHALL not hold `review.md`, `VERDICT:`, `#152 adds`, `#153 adds` or `#154 adds`. The skill SHALL not hold `Mark these open issues as discovery parents`: only `lets-setup-backlog` asks that question. The skill SHALL not say that `lets-go` takes chores only, or that `lets-go` needs an issue number on the default branch. The skill SHALL not say that review plan runs inside plan or inside build, or that `lets-go` reuses the `lets-build` skill. The skill SHALL not hold `Done review plan: the Plan review`, `Done review plan: <date>. <evidence>` or `with a Code review section`. The skill SHALL not hold `` `plan` for review plan `` or `--for plan --name <name>-review-plan`: review plan has no session of its own. The skill SHALL not hold the in-progress-only discovery query `gh issue list --state open --search '"Discovery status: in-progress" in:body' --json number,title,body`, which matches no parent during Finalize, and SHALL not hold the old parent query `gh issue list --state open --limit 500 --search '"Input:" in:body' --json number,title,body`, which stopped at 500 issues. The skill SHALL not say that a too-large idea ends the shape step with a `failed` report. The skill SHALL not hold `the first ready story under`, and SHALL have no heading *Pick the first ready story*. The skill SHALL not hold `--diff-filter` or `--format=%as`, and SHALL have no heading *Read the records*: `lets go records` makes those reads. The skill SHALL not hold `openspec instructions apply`, `isDraft,body`, `git merge-base --is-ancestor <sha>` or `git show`, because `lets go records` makes the done tests' reads too. The skill SHALL not hold `idea-<slug>` or `<slug>`, and SHALL have no heading *The shape step's name*: the `go-shape-name` capability holds the naming rule. The README's `lets-go` section SHALL not say that an idea too large for one issue stops the run, or that review plan runs inside build.

#### Scenario: The fixed lines
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds every string this requirement lists, and does not find `review.md`, `VERDICT:`, `#152 adds`, `#153 adds`, `#154 adds`, `Mark these open issues as discovery parents`, `reuses the \`lets-build\` skill`, `runs inside build`, `Done review plan: the Plan review`, `Done review plan: <date>. <evidence>` or `with a Code review section`

#### Scenario: Review plan's own session is gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `--for review-plan` and `--source-family`, and does not find `` `plan` for review plan `` or `--for plan --name <name>-review-plan`

#### Scenario: The too-large idea
- **WHEN** a reader reads `skills/lets-go/SKILL.md`, the files in `skills/lets-go/references/` and `README.md`
- **THEN** the skill does not say `end with a failed report that says so and names`, and the README does not say `An idea too large for one issue stops the run`

#### Scenario: The first-ready-story pick is gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader does not find `the first ready story under`, and no heading is `Pick the first ready story`

#### Scenario: The old discovery query
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `lets backlog parents`, and does not find `gh issue list --state open --limit 500 --search '"Input:" in:body' --json number,title,body` or `gh issue list --state open --search '"Discovery status: in-progress" in:body' --json number,title,body`

#### Scenario: The record reads are gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `lets go records <name>`, does not find `--diff-filter` or `--format=%as`, and no heading is `Read the records`

#### Scenario: The done tests' reads are gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader does not find `openspec instructions apply`, `isDraft,body`, `git merge-base --is-ancestor <sha>` or `git show`

#### Scenario: The step table header changes
- **WHEN** an edit changes the step table's header from `| Step | Skill | Done when | Record | Skip line |`
- **THEN** the edit breaks no part of this requirement, because the header is not one of the fixed lines

#### Scenario: The slug rule is gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `lets go shape-name --issue <i>` and `lets go shape-name --idea`, does not find `idea-<slug>`, `<slug>` or `Join the first five words`, and no heading is `The shape step's name`

### Requirement: lets-go names a step in plain words in prose
In prose, `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/` SHALL name a step as *The step table* says: shape, plan, review plan, build or review build, in plain words. Code font SHALL stay for a `--for` value, a file name, a config key and the step table's *Step* column.

#### Scenario: The steps named in code font are plain
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** none of them says ``Run the `shape` step``, ``When `review-build` reports`` or ``after `shape`, go on``

#### Scenario: The `--for` names stay in code font
- **WHEN** a reader reads *The step table*
- **THEN** it still says that `--name` and file names use `shape`, `plan`, `review-plan`, `build` and `review-build`, that review plan runs with `--for review-plan`, and that the review build step's own session runs with `--for build`

### Requirement: lets-go writes each step's prompt with lets go step-prompt
Before it runs a step other than review plan, *Run a step* SHALL create `.workspace/lets-go` when it is missing, run `lets go step-prompt --for <step>` from the repo root with the step's values, and send its stdout to `.workspace/lets-go/<session>-prompt.md`. The `go-step-prompt` capability says what each prompt holds. The values SHALL be the ones the run holds for the step:

- For every step but shape: `--name <name> --issue <i> --issue-url <issue-url> --schema <schema> --route <route line> --questions <mode>`. In a story run's child, `<schema>`, the route line and `<mode>` are the ones the story prompt gives.
- For shape on an issue: `--issue <i> --issue-url <issue-url> --branch <default> --questions <mode>`.
- For shape on an idea: `--idea <idea> --branch <default> --questions <mode>`, and `--searched` only when *Start from an idea* ran its title search and the search or the user found no match.
- For a stacked story, the stack flags that *A stacked story's pull request targets its blocker's branch* names.

For review plan, `lets-go` SHALL write the reviewer's prompt as *The prompt* in the `lets-review-plan` skill says, as *lets-go runs the plan reviewer as the review plan step* says, and SHALL run no `lets go step-prompt` for it. When the command exits non-zero, `lets-go` SHALL show the user its stderr, name the step, and stop, and SHALL run no `lets delegate step` command for that step. No file of `skills/lets-go/` SHALL hold a copy of a prompt's text for `lets-go` to fill in.

#### Scenario: The plan prompt
- **WHEN** the walk reaches plan for the change `lets-go-chore`, issue `149`, on `lets-minimal`, at the question mode `auto`
- **THEN** `lets-go` runs `lets go step-prompt --for plan --name lets-go-chore --issue 149` with `--issue-url`, `--schema lets-minimal`, the route line as `--route` and `--questions auto`, sends its stdout to `.workspace/lets-go/lets-go-chore-plan-prompt.md`, and then runs `lets delegate step run --for plan --name lets-go-chore-plan --prompt-file .workspace/lets-go/lets-go-chore-plan-prompt.md`

#### Scenario: The plan reviewer's prompt
- **WHEN** the walk reaches review plan for the change `lets-go-story` and finds it not done
- **THEN** `lets-go` writes `.workspace/lets-go/lets-go-story-review-plan-prompt.md` as `lets-review-plan` says, and runs no `lets go step-prompt --for review-plan`

#### Scenario: The shape prompt for a searched idea
- **WHEN** *Start from an idea* searched the open issue titles for `add a --quiet flag to lets sync` and found no match, on a repository whose default branch is `main`, at `auto`
- **THEN** `lets-go` runs `lets go step-prompt --for shape --idea "add a --quiet flag to lets sync" --branch main --questions auto --searched`, and sends its stdout to `.workspace/lets-go/idea-add-a-quiet-flag-to-shape-prompt.md`

#### Scenario: The shape prompt for an issue
- **WHEN** the shape step runs for `#180` on a repository whose default branch is `main`
- **THEN** its `lets go step-prompt` command carries `--issue 180`, `--branch main` and no `--idea`, `--schema` or `--route`

#### Scenario: The command fails
- **WHEN** `lets go step-prompt` exits 2 because the plain-language reference is not installed
- **THEN** `lets-go` shows the user its stderr, names the step, stops, and runs no `lets delegate step instructions` and no `lets delegate step run` for it

#### Scenario: No prompt frame in the skill
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `lets go step-prompt` in *Run a step* and in *Start the story run*, and no line `The question mode is <mode>. At auto, the lets-go session answers each` and no line `You run a story run of a lets-go epic run: #<i>, for the change <name>, under #<parent>.`
