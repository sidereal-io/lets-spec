## ADDED Requirements

### Requirement: On lets-standard the build runs in two rounds around the test step
The step table SHALL have a `build-contracts` row and a `test` row, after `review-plan` and before `build`. The `build-contracts` row SHALL run the `lets-build` skill in its contracts round, with `--for build`, and its record SHALL be the **Tests** section's `Contracts: ` line. The `test` row SHALL run the `lets-test` skill, with `--for test`, and its record SHALL be the **Tests** section's `Tests: ` line. The `build` row SHALL keep its skill, its record and its Skip line. `lets-go` SHALL take each new row's done answer from the `done` key of `lets go records <name>`, as for every row. Prose and printed lines SHALL name the rows "build contracts" and "test". The skill SHALL say that build contracts and build are two rounds of the build step, and that on `lets-minimal` neither build contracts nor test runs.

#### Scenario: The table's new rows
- **WHEN** a reader reads the step table of `lets-go`
- **THEN** the `build-contracts` row names the `lets-build` skill and the **Tests** section's `Contracts: ` line, and the `test` row names the `lets-test` skill and the **Tests** section's `Tests: ` line

#### Scenario: Two rounds of one step
- **WHEN** a reader reads *The step table* in `skills/lets-go/SKILL.md`
- **THEN** it says that build contracts and build are two rounds of the build step, and that neither build contracts nor test runs on `lets-minimal`

### Requirement: The build contracts and test rows print their own lines
`skills/lets-go/SKILL.md` SHALL hold each of these lines, exactly as written, and print them as *The step lines* says for every row. A line may wrap across lines in the skill.

- `Done build contracts: <date>. <evidence>`
- `Done test: <date>. <evidence>`
- `Skipped build contracts: the Tests section in pull request #<pr> names the contracts commit <sha>, committed <date>.`
- `Skipped build contracts: not in the lets-minimal route.`
- `Skipped build contracts: no contracts round on record for this branch, and every task is ticked.`
- `Skipped test: the Tests section in pull request #<pr> names the tests commit <sha>, committed <date>, by <writer>; fallback: <fallback>.`
- `Skipped test: not in the lets-minimal route.`
- `Skipped test: no test step on record for this branch, and every task is ticked.`

For a row that was done before this run, `lets-go` SHALL print the row's `not in the lets-minimal route` line when the change's schema is `lets-minimal`. Otherwise, when the row's record is `null`, it SHALL print the row's `on record for this branch` line: the change was built before the round existed, or was rebased after every task was ticked, and either way the code is built. Otherwise it SHALL fill the first Skip line from the row's record: `<pr>` from its `pr`, `<sha>` from its `commit`, `<date>` from its `date`, and for test `<writer>` from its `writer` and `<fallback>` from its `fallback`. A `writer` or `fallback` that is `null` SHALL print as `unknown`. A `Failed` line SHALL name the row as `build contracts` or `test`. The section of the skill that holds the test row's Skip line SHALL say what `<writer>` and `<fallback>` stand for, the test writer's model and whether it was the fallback, and how they are filled. No other section SHALL use them, so `## Placeholders` has no row for them. *Walk the step table*, which says how to fill the other rows' Skip lines, SHALL say that *The step table* says how to fill the build contracts and test lines. `tests/contracts/test-step-lines.test.ts` SHALL check that `skills/lets-go/SKILL.md` holds each of the eight lines above, so that an edit to one fails a test.

#### Scenario: A test step done before this run
- **WHEN** the `test` record is `{"commit":"9c0ffee","date":"2026-12-10","pr":167,"writer":"gpt/gpt-6-luna","fallback":"no"}`, and `done` maps `test` to `true`
- **THEN** `lets-go` prints `Skipped test: the Tests section in pull request #167 names the tests commit 9c0ffee, committed 2026-12-10, by gpt/gpt-6-luna; fallback: no.`

#### Scenario: A contracts round done before this run
- **WHEN** the `build-contracts` record is `{"commit":"4e1a2b3","date":"2026-12-10","pr":167,"authors":["claude/claude-opus-5-5"]}`
- **THEN** `lets-go` prints `Skipped build contracts: the Tests section in pull request #167 names the contracts commit 4e1a2b3, committed 2026-12-10.`

#### Scenario: A test step that ran in this run
- **WHEN** the test step reports `done` with the date `2026-12-10T11:00:00Z` and the evidence `Tests: 9c0ffee by gpt/gpt-6-luna, fallback: no` and `pull request #167`
- **THEN** `lets-go` prints `Done test: 2026-12-10T11:00:00Z. Tests: 9c0ffee by gpt/gpt-6-luna, fallback: no; pull request #167`

#### Scenario: The test writer's placeholders
- **WHEN** a reader lists the sections of `skills/lets-go/SKILL.md` and its reference files that use `<writer>` or `<fallback>`
- **THEN** exactly one section uses them, it says what each stands for before its first use, and `## Placeholders` has no row for either

#### Scenario: The walk points to the step table
- **WHEN** a reader reads *Walk the step table* in `skills/lets-go/SKILL.md`
- **THEN** it says that *The step table* says how to fill the build contracts and test Skip lines, and holds neither `<writer>` nor `<fallback>`

#### Scenario: A renamed Skip line
- **WHEN** an edit changes `Skipped test: not in the lets-minimal route.` in `skills/lets-go/SKILL.md` to `Skipped test: not in this route.`
- **THEN** `tests/contracts/test-step-lines.test.ts` fails, and names `skills/lets-go/SKILL.md` and the line

#### Scenario: A change rebased after its code round
- **WHEN** the change says `schema: lets-standard`, every task is ticked, `done` maps `build-contracts` and `test` to `true`, and both records are `null` because a rebase dropped the commits the **Tests** section names
- **THEN** `lets-go` prints `Skipped build contracts: no contracts round on record for this branch, and every task is ticked.` and `Skipped test: no test step on record for this branch, and every task is ticked.`

#### Scenario: A change built before the test step existed
- **WHEN** the change says `schema: lets-standard`, `done` maps `build-contracts` and `test` to `true`, and both records are `null`
- **THEN** `lets-go` prints `Skipped build contracts: no contracts round on record for this branch, and every task is ticked.` and `Skipped test: no test step on record for this branch, and every task is ticked.`

### Requirement: lets-go ranks the test writer outside the builder's family
For the test step, *Run a step* SHALL rank the options from `lets delegate step instructions --for test` in this order: the guidance first, then the models whose family is not a builder's family, then the order the options came in. A builder's family SHALL be the family of a value in the `authors` list of the `build-contracts` record, in the latest output of `lets go records <name>`. That list holds only the `Co-Authored-By` values in the form `lets` writes, as *Build contracts' record comes from the Tests section* in the `go-records` capability says, so a harness's trailer names no builder's family. A model's family SHALL be the part of its name before the first `/`, or the whole name when it holds no `/`. When `authors` is empty, the test step's options SHALL be ranked as for any other step. The guidance SHALL only rank and filter the listed models, as for every step. `lets-go` SHALL pass every ranked option to `lets delegate step run`, the builder's family included, so that a fresh session of the builder's family writes the tests when no other family can run.

#### Scenario: Another family is listed
- **WHEN** the `build-contracts` record's `authors` is `["claude/claude-opus-5-5"]`, `step instructions --for test` lists `claude/claude-opus-5-5` and `gpt/gpt-6-luna` in that order, and the guidance is `null`
- **THEN** `lets-go` runs `step run --for test` with `--model gpt/gpt-6-luna --model claude/claude-opus-5-5`

#### Scenario: Only the builder's family is listed
- **WHEN** the `authors` list is `["claude/claude-opus-5-5"]`, and `step instructions --for test` lists only `claude/claude-sonnet-5-5`
- **THEN** `lets-go` runs `step run --for test` with `--model claude/claude-sonnet-5-5`

#### Scenario: The guidance comes first
- **WHEN** the `authors` list is `["claude/claude-opus-5-5"]`, the options are `gpt/gpt-6-luna` and `claude/claude-sonnet-5-5`, and the guidance prefers `claude`
- **THEN** `lets-go` runs `step run --for test` with `--model claude/claude-sonnet-5-5 --model gpt/gpt-6-luna`

#### Scenario: A contracts commit with no author
- **WHEN** the `authors` list is `[]`, and the options are `claude/claude-opus-5-5` and `gpt/gpt-6-luna`, in that order, with no guidance
- **THEN** `lets-go` runs `step run --for test` with `--model claude/claude-opus-5-5 --model gpt/gpt-6-luna`

## MODIFIED Requirements

### Requirement: Each step runs through lets delegate step
`lets-go` SHALL run shape, when it is needed, then plan, review plan, build contracts, test, build and review build, in that order. On `lets-minimal`, review plan, build contracts and test never run. It SHALL run shape when *Check the issue* or *Start from an idea* sends the run to *Run the shape step*, before the walk. It SHALL run each other step when the walk of *lets-go walks the step table* reaches its row and finds it not done. For each step it SHALL write the prompt to `.workspace/lets-go/<session>-prompt.md`. `<step>` is `shape`, `plan`, `review-plan`, `build-contracts`, `test`, `build` or `review-build`. `<for>` is the `--for` value that starts the step's own session: `<step>` for shape, plan, test and build, `plan` for review plan, and `build` for build contracts and for review build. `lets-go` SHALL NOT pass `--for review-plan` or `--for review-build`, which start a read-only reviewer, as *delegate-step* says; the review step's own skill starts that reviewer. `<session>` is the step's session label: `<name>-<step>`, where `<name>` is the change's name, for every step but shape. For the shape step, it is `<shape-name>-shape`, where `<shape-name>` is the name `lets go shape-name` prints for the step's input, as *The shape step shapes an idea or an unshaped issue* says. It SHALL run `lets delegate step instructions --for <for>` and read `options` and `guidance`. So build contracts, like build and review build, reads `delegate.build.guidance`, and the test step reads `delegate.test.guidance`. It SHALL rank the options by the guidance first, then the order the options came in, except for the test step, which *lets-go ranks the test writer outside the builder's family* ranks. It SHALL leave out a model the guidance rules out. The guidance SHALL only rank and filter the listed models. When `options` is empty, it SHALL pass its own family as the one model. It SHALL then run `lets delegate step run --for <for> --name <session> --prompt-file <that file> --effort high`, with one `--model` per ranked option, best first. `.workspace/lets-go/<session>-answers.yaml` can exist before the step's first round. When it holds at least one pair, that round SHALL add `--answers-file` with that file, as a resumed round does. An empty or unreadable answers file SHALL count as absent. Stdout SHALL go to `.workspace/lets-go/<session>-report.json` and stderr to `.workspace/lets-go/<session>-meta.txt`. When `step instructions` exits non-zero, or `step run` exits non-zero other than 3, it SHALL show the user the command's stderr and stop.

#### Scenario: The skill names both commands
- **WHEN** a reader reads `skills/lets-go/SKILL.md`
- **THEN** the reader finds `lets delegate step instructions --for <for>`, `lets delegate step run --for <for>`, `delegate.plan.guidance`, `delegate.build.guidance`, `delegate.test.guidance`, `the guidance first, then the order the options came in`, `The guidance only ranks and filters the listed models` and `When \`options\` is empty, pass your own family`, and does not find `delegate.step.`

#### Scenario: The skill names the key each review step reads
- **WHEN** a reader reads *Run a step* in `skills/lets-go/SKILL.md`
- **THEN** it says that the review plan step runs with `--for plan` and reads `delegate.plan.guidance`, that the review build step runs with `--for build` and reads `delegate.build.guidance`, and that `delegate.review-plan` and `delegate.review-build` steer the reviewers those steps start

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
- **THEN** `lets-go` writes `.workspace/lets-go/lets-go-story-review-plan-prompt.md`, and runs `step run --for plan --name lets-go-story-review-plan` with it

#### Scenario: The review build step's own session
- **WHEN** the walk reaches review build for the change `lets-go-story` and finds it not done
- **THEN** `lets-go` runs `step instructions --for build`, then `step run --for build --name lets-go-story-review-build`, and runs no `step run --for review-build`

#### Scenario: The contracts round's own session
- **WHEN** the walk reaches build contracts for the change `lets-go-story` and finds it not done
- **THEN** `lets-go` writes `.workspace/lets-go/lets-go-story-build-contracts-prompt.md` with `lets go step-prompt --for build-contracts`, runs `step instructions --for build`, then `step run --for build --name lets-go-story-build-contracts`

#### Scenario: The test step's session
- **WHEN** the walk reaches test for the change `lets-go-story` and finds it not done
- **THEN** `lets-go` runs `step instructions --for test`, then `step run --for test --name lets-go-story-test`

### Requirement: Review plan runs as a step, or is not in the route
When the schema is `lets-minimal`, review plan never runs. `lets-go` SHALL print `Skipped review plan: not in the lets-minimal route.` after the plan step is done, and before the build contracts step's line. That line SHALL carry no date. When the schema is not `lets-minimal`, review plan SHALL be a step of its own. It SHALL run as *Each step runs through lets delegate step* says, with `--for plan` and `--name <name>-review-plan`. Its prompt SHALL say to invoke the `lets-review-plan` skill for the change, as *lets go step-prompt prints a walk step's prompt* in the `go-step-prompt` capability says. That skill reviews the plan, or lets its *Check an earlier review* decide, runs its own rounds, and records the review in the pull request description under **Plan review**. When the walk reaches review plan, `lets-go` SHALL take whether it is done from the `review-plan` key of the `done` key that `lets go records <name>` prints. The command applies *Check an earlier review*, as *go-records* says, and `lets-go` SHALL not apply its rules itself. When the answer is `false`, review plan SHALL run, whatever the change's `state`. So a `ready` change with no covering review goes to review plan, not build contracts or build. The answer SHALL come from the command's latest output, so a pull request that a step in this run opened or changed is read after that step. When review plan was done before this run, `lets-go` SHALL print `Skipped review plan: the Plan review in pull request #<pr> says <verdict> for <sha>, committed <date>.`, filled from the `review-plan` record, as *A skipped step's line carries its evidence and date* says. `lets-go` SHALL not cut the **Plan review** section out of the body to fill the line, and SHALL not run `git log` for its date. When the review plan step reports `done` in this run, `lets-go` SHALL print `Done review plan: <date>. <evidence>`, with the report's `date` and its `evidence` joined with `; `, as for any other step. The schema that picks the line SHALL be the `schema:` line of the first of these files that exists: the change's `openspec/changes/<name>/.openspec.yaml`, then the archived change's `openspec/changes/archive/<YYYY-MM-DD>-<name>/.openspec.yaml`. When neither exists, it SHALL be the route's schema. So an archived change keeps the schema it was built with, even when the route would now pick another.

#### Scenario: A chore's route
- **WHEN** the schema is `lets-minimal` and the plan step reports `done`
- **THEN** `lets-go` prints `Skipped review plan: not in the lets-minimal route.` and goes on to the build contracts row

#### Scenario: A review that ran in this run
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the walk reached review plan with no **Plan review** section in pull request #167, and the review plan step reported `done` with the date `2026-11-05T10:00:00Z` and the evidence `Plan review: APPROVE for 7d16565` and `pull request #167`
- **THEN** `lets-go` prints `Done review plan: 2026-11-05T10:00:00Z. Plan review: APPROVE for 7d16565; pull request #167` before it runs build contracts

#### Scenario: A schema with a review
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `lets go records lets-go-chore` maps `review-plan` to `true` under `done` and prints the `review-plan` record `{"commit":"7d16565","date":"2026-11-03","pr":167,"verdict":"APPROVE"}`
- **THEN** `lets-go` prints `Skipped review plan: the Plan review in pull request #167 says APPROVE for 7d16565, committed 2026-11-03.` and runs no review plan step

#### Scenario: A ready change with no review
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `lets go records lets-go-chore` maps `plan` to `true` and `review-plan` to `false` under `done`
- **THEN** the next step to run is review plan, with `--for plan` and `--name <name>-review-plan`, and build contracts runs only after it reports `done`

#### Scenario: A stale review
- **WHEN** the **Plan review** section says `Reviewed: 7d16565` and `- **Verdict:** APPROVE`, a later commit changed `design.md` that no rebuttal names, and so `lets go records lets-go-chore` maps `review-plan` to `false`
- **THEN** `lets-go` runs the review plan step, whose `lets-review-plan` runs a new round

#### Scenario: The body is read when the row is reached
- **WHEN** the plan step reported `done` in this run, and its brainstorm opened the pull request
- **THEN** `lets-go` takes review plan's answer from the output of `lets go records <name>` that it ran after the plan step's `done` report, not from the output before the walk

#### Scenario: An archived change on lets-minimal
- **WHEN** `openspec/changes/archive/2026-11-04-lets-go-chore/.openspec.yaml` says `schema: lets-minimal`, the issue's Size has since changed to M so that the route would pick `lets-standard`, and pull request #167's body has no **Plan review** section
- **THEN** `lets-go` prints `Skipped review plan: not in the lets-minimal route.`, and prints no `Records disagree:` line, because `lets go records lets-go-chore` reports no disagreement

### Requirement: lets-go walks the step table
After *Set the question mode*, on the change's branch, `lets-go` SHALL run `lets go records <name>` from the repo root, once, before the walk. It SHALL act on what the command prints, in this order:

1. When the command exits non-zero, `lets-go` SHALL show the user its stderr, stop, and run no step.
2. When the `pull-request` key is `MERGED` or `CLOSED`, `lets-go` SHALL stop as *A closed pull request ends the run* says.
3. When the `disagreements` key is not empty, `lets-go` SHALL stop as *Records that disagree stop the run* says.

Then `lets-go` SHALL walk the step table from the top: plan, review plan, build contracts, test, build, review build. The step table SHALL have no row for shape: shape runs before the walk, in *Run the shape step*, and *Check the issue* prints its `Skipped shape` or `Done shape` line. At each row, the row's step SHALL be done when the `done` key of the command's latest output maps the row's *Step* key to `true`, and not done when it maps it to `false`. `lets-go` SHALL not run `git status`, `gh pr view` or `openspec instructions apply` to decide whether a step is done, and SHALL not restate a done test: *go-records* says each one. The step table SHALL not restate one either. A done step SHALL print its line, as *A skipped step's line carries its evidence and date* says, and run no command. An unfinished step SHALL run, as *Each step runs through lets delegate step* says. Its report SHALL be read as *A run ends on done, failed, or a repeated question* says. After a `done` report, the walk SHALL run `lets go records <name>` again and check the report, as *A done report is checked against its record* says, and go on to the next row only when the check passes. The rows after it SHALL use that newer output, because the step changed the records they read. A row that is done reads the latest output and runs the command no more: no step has run since that output.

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
- **THEN** `lets-go` prints the shape and plan skip lines, runs review plan, runs `lets go records lets-go-chore` again after review plan reports `done`, and runs build contracts when that output maps `build-contracts` to `false`

#### Scenario: Every task ticked
- **WHEN** `done` maps `plan`, `review-plan`, `build-contracts`, `test` and `build` to `true`, and `review-build` to `false`
- **THEN** `lets-go` prints six skip lines, shape's included, then runs review build

#### Scenario: An archived change
- **WHEN** `done` maps every step to `true`, and `disagreements` is `[]`
- **THEN** `lets-go` prints a skip line for each of the six rows, and runs no step

#### Scenario: A built change whose review is missing
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the pull request has no **Tests** section, and `done` maps `plan`, `build-contracts`, `test` and `build` to `true`, and `review-plan` and `review-build` to `false`
- **THEN** `lets-go` prints the shape and plan skip lines, runs review plan, prints `Skipped build contracts: no contracts round on record for this branch, and every task is ticked.`, `Skipped test: no test step on record for this branch, and every task is ticked.` and `Skipped build: every task is ticked, last task commit <date> (<sha>).` with the `build` record of the output after review plan's `done` report, and runs review build

#### Scenario: A review round adds a task
- **WHEN** the output before the walk mapped `build` to `true`, the review plan step ran in this run, and its `REVISE` round added an unticked task to `tasks.md` before its `APPROVE`, so the output after its `done` report maps `build` to `false`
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

#### Scenario: A lets-standard change after review plan
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `done` maps `plan` and `review-plan` to `true`, and `build-contracts`, `test`, `build` and `review-build` to `false`
- **THEN** `lets-go` runs build contracts, then test, then build, each after `lets go records lets-go-chore` checked the step before it

#### Scenario: A lets-minimal change after plan
- **WHEN** the change's `.openspec.yaml` says `schema: lets-minimal`, and `done` maps `plan`, `review-plan`, `build-contracts` and `test` to `true`, and `build` to `false`
- **THEN** `lets-go` prints `Skipped review plan: not in the lets-minimal route.`, `Skipped build contracts: not in the lets-minimal route.` and `Skipped test: not in the lets-minimal route.`, then runs build

### Requirement: lets-go names a step in plain words in prose
In prose, `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/` SHALL name a step as *The step table* says: shape, plan, review plan, build contracts, test, build or review build, in plain words. Code font SHALL stay for a `--for` value, a file name, a config key and the step table's *Step* column.

#### Scenario: The steps named in code font are plain
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** none of them says ``Run the `shape` step``, ``When `review-build` reports``, ``after `shape`, go on`` or ``When `build-contracts` reports``

#### Scenario: The `--for` names stay in code font
- **WHEN** a reader reads *The step table*
- **THEN** it still says that `--name` and file names use `shape`, `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`, and that a review step's own session runs with `--for plan` or `--for build`, and build contracts' with `--for build`

### Requirement: lets-go keeps its steps in one table
`lets-go` SHALL keep its steps in one table, in `SKILL.md` or in one file in `skills/lets-go/references/`. The table SHALL have exactly one row for each of `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`, in that order, and each row's first cell SHALL be the step's name in code font, such as `` `plan` ``. The table SHALL have no `shape` row: the shape step runs before the walk.

#### Scenario: The table as it stands
- **WHEN** a reader reads the step table of `lets-go`
- **THEN** it has one row each for `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`, in that order, and no `shape` row

#### Scenario: No second table of steps
- **WHEN** a reader searches `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/` for a table row whose first cell is `` `build` ``
- **THEN** the reader finds exactly one, in the same table as the rows for `plan`, `review-plan`, `build-contracts`, `test` and `review-build`

### Requirement: A done report is checked against its record
After a `done` report from any row of the step table, the walk SHALL check the report before it prints the step's line. It SHALL run `lets go records <name>` again, because the step may have changed any record, and act on its output as before the walk: a non-zero exit, a merged or closed pull request, or a disagreement stops the run. When the records disagree, `lets-go` SHALL stop as *Records that disagree stop the run* says. Otherwise, when the `done` key maps the row's step to `true`, the walk SHALL print the step's `Done` line and go on. When it maps the step to `false`, the step has failed. `lets-go` SHALL print its `Failed` line, whose reason is `the step reported done, but lets go records <name> says it is not done`. It SHALL end the walk as for a `failed` report, and SHALL not run the step again. A shape step's `done` report SHALL need no check of its own: *Check the issue* runs *Confirm the packet* after it, and a second `needs-shape` stops the run.

#### Scenario: Plan reports done on a blocked change
- **WHEN** the plan step reports `done`, and `lets go records lets-go-chore` then maps `plan` to `false`
- **THEN** `lets-go` prints `Failed plan: the step reported done, but lets go records lets-go-chore says it is not done`, prints no `Done plan:` line, and runs no review plan

#### Scenario: Review plan reports done with no section
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the review plan step reports `done`, and `lets go records lets-go-chore` then maps `review-plan` to `false`
- **THEN** `lets-go` prints a line that starts `Failed review plan: the step reported done, but`, and runs no build contracts

#### Scenario: Review build reports done on a draft
- **WHEN** the review build step reports `done`, and `lets go records lets-go-chore` then prints the entry `{"row":"archive-not-ready","found":"isDraft: true"}`
- **THEN** `lets-go` prints `Records disagree:`, names `isDraft: true`, and prints no `Done review build:` line

#### Scenario: Plan leaves a file uncommitted
- **WHEN** the plan step reports `done`, and `lets go records lets-go-chore` then prints the entry `{"row":"dirty-tree","found":"openspec/changes/lets-go-chore/tasks.md"}`
- **THEN** `lets-go` prints `Records disagree:`, names the path, prints no `Done plan:` line, and runs no review plan

#### Scenario: A report the records agree with
- **WHEN** the build step reports `done`, and `lets go records lets-go-chore` then maps `build` to `true`
- **THEN** `lets-go` prints `Done build:` with the report's date and evidence, and goes on to review build

#### Scenario: A contracts round that wrote no Tests section
- **WHEN** the build contracts step reports `done`, and `lets go records lets-go-chore` then maps `build-contracts` to `false`
- **THEN** `lets-go` prints `Failed build contracts: the step reported done, but lets go records lets-go-chore says it is not done`, and runs no test step

### Requirement: Review build ends the run
The review build step SHALL run the `lets-review-build` skill. When the flow's schema, the `schema:` line of `openspec/config.yaml`, is `lets-standard`, that skill reviews the code first, whatever the change's schema is. *Start* in `skills/lets-review-build/SKILL.md` SHALL say that only the flow's schema decides the code review, and that the change's schema and the route line in a `lets-go` step prompt do not. On every flow it then follows the project's finishing rules, verifies, archives, and marks the pull request ready. When it reports `done` and the check that *A done report is checked against its record* sets passes, or when the walk of *lets-go walks the step table* found every step done, the walk SHALL have printed one line per step, in order. A skipped step prints its skip line from *A skipped step's line carries its evidence and date*. On `lets-minimal`, build contracts and test print their `not in the lets-minimal route` lines. A done step prints `Done`, the step's spoken name, a colon, the report's `date` and its evidence: `Done build: <date>. <evidence>`. Review plan prints the line *Review plan runs as a step, or is not in the route* sets. A failed step prints `Failed`, the spoken name, a colon and the reason: `Failed review build: <reason>`. The spoken name has a space, never a hyphen. `lets-go` SHALL then print the pull request's URL and stop. In an epic run, it SHALL instead settle the story with its line and go on, as *An epic run picks each story as next picks it* says. It SHALL keep no state of its own outside `.workspace/`, and SHALL need none: without its files in `.workspace/lets-go/`, a run reaches the same step.

#### Scenario: A finished run
- **WHEN** review build reports `done` with evidence `archive commit 9a1b2c3` and `pull request #167 ready`
- **THEN** `lets-go` prints a line for shape, plan, review plan, build contracts, test, build and review build, then the pull request's URL

#### Scenario: A finished run on lets-standard
- **WHEN** the review plan step and the build step ran in this run on `lets-standard`, and review build reports `done`
- **THEN** the third line starts `Done review plan: `, the fourth `Done build contracts: `, the fifth `Done test: ` and the sixth `Done build: `

#### Scenario: A finished story in an epic run
- **WHEN** an epic run on #278 is building #279, and review build reports `done` for it with pull request #392 ready for review
- **THEN** `lets-go` prints `#279 epic-run-skeleton: https://github.com/sidereal-io/lets-spec/pull/392`, switches to the default branch, and ranks the epic's stories again, and the run is not over

#### Scenario: Every step was already done
- **WHEN** Start finds the archive folder `openspec/changes/archive/2026-11-04-lets-go-chore`, and pull request #167 is ready for review with a `Code review` section
- **THEN** `lets-go` runs no step, prints seven `Skipped` lines, one for shape and one for each of the six rows, then the pull request's URL

#### Scenario: A lets-minimal change on a lets-standard flow
- **WHEN** a reader reads *Start* in `skills/lets-review-build/SKILL.md`
- **THEN** it says that only the flow's schema, the `schema:` line of `openspec/config.yaml`, decides the code review, and that neither the change's schema nor the route line in a `lets-go` step prompt does

### Requirement: The prose holds the fixed lines the tests check
`skills/lets-go/SKILL.md`, or a file in `skills/lets-go/references/`, SHALL hold each of these strings, exactly as written: they are lines `lets-go` prints, commands it runs, and names, paths and markers that its steps and other skills read. A string may wrap across lines. `## Placeholders` SHALL be in `SKILL.md` itself, as *Each placeholder in lets-go names one thing* says:

- `Skipped shape: #<i>'s packet is complete, last edited <date>.`
- `Skipped shape: #<i>'s packet is complete; the backlog gives no edit date.`
- `Done shape: <date>. <evidence>`
- `Done plan: <date>. <evidence>`
- `Done review plan: <date>. <evidence>`
- `Done build contracts: <date>. <evidence>`
- `Done test: <date>. <evidence>`
- `Done build: <date>. <evidence>`
- `Done review build: <date>. <evidence>`
- `Skipped plan: the plan is ready, tasks.md committed <date> (<sha>).`
- `Skipped review plan: not in the lets-minimal route.`
- `Skipped review plan: the Plan review in pull request #<pr> says <verdict> for <sha>, committed <date>.`
- `Skipped build contracts: the Tests section in pull request #<pr> names the contracts commit <sha>, committed <date>.`
- `Skipped build contracts: not in the lets-minimal route.`
- `Skipped build contracts: no contracts round on record for this branch, and every task is ticked.`
- `Skipped test: the Tests section in pull request #<pr> names the tests commit <sha>, committed <date>, by <writer>; fallback: <fallback>.`
- `Skipped test: not in the lets-minimal route.`
- `Skipped test: no test step on record for this branch, and every task is ticked.`
- `Skipped build: every task is ticked, last task commit <date> (<sha>).`
- `Skipped review build: archived <date> (<sha>); pull request #<pr> is ready for review.`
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

Below, the skill means `SKILL.md` together with its reference files. The skill SHALL not hold `review.md`, `VERDICT:`, `#152 adds`, `#153 adds` or `#154 adds`. The skill SHALL not hold `Mark these open issues as discovery parents`: only `lets-setup-backlog` asks that question. The skill SHALL not say that `lets-go` takes chores only, or that `lets-go` needs an issue number on the default branch. The skill SHALL not say that review plan runs inside plan or inside build, or that `lets-go` reuses the `lets-build` skill. The skill SHALL not hold `Done review plan: the Plan review` or `with a Code review section`. The skill SHALL not hold the in-progress-only discovery query `gh issue list --state open --search '"Discovery status: in-progress" in:body' --json number,title,body`, which matches no parent during Finalize, and SHALL not hold the old parent query `gh issue list --state open --limit 500 --search '"Input:" in:body' --json number,title,body`, which stopped at 500 issues. The skill SHALL not say that a too-large idea ends the shape step with a `failed` report. The skill SHALL not hold `the first ready story under`, and SHALL have no heading *Pick the first ready story*. The skill SHALL not hold `--diff-filter` or `--format=%as`, and SHALL have no heading *Read the records*: `lets go records` makes those reads. The skill SHALL not hold `openspec instructions apply`, `isDraft,body`, `git merge-base --is-ancestor <sha>` or `git show`, because `lets go records` makes the done tests' reads too. The skill SHALL not hold `idea-<slug>` or `<slug>`, and SHALL have no heading *The shape step's name*: the `go-shape-name` capability holds the naming rule. The README's `lets-go` section SHALL not say that an idea too large for one issue stops the run, or that review plan runs inside build.

#### Scenario: The fixed lines
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds every string this requirement lists, and does not find `review.md`, `VERDICT:`, `#152 adds`, `#153 adds`, `#154 adds`, `Mark these open issues as discovery parents`, `reuses the \`lets-build\` skill`, `runs inside build`, `Done review plan: the Plan review` or `with a Code review section`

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

### Requirement: A skipped step's line carries its evidence and date
Each done step SHALL print one line when the walk reaches its row, in step order. When the walk settles a row as done before this run, `lets-go` SHALL fill the row's Skip line from the record under the row's *Step* key, in the latest output of `lets go records <name>`: `<date>` from the record's `date`, `<sha>` from its `commit`, `<pr>` from its `pr` and `<verdict>` from its `verdict`. The latest output is the one from before the walk, or from after the last `done` report, so it holds the records as they are when the walk reaches the row. It SHALL not run `git log`, or cut a section out of the pull request's body, to fill a Skip line. The step table names each step's record. The lines and their records are:

- Plan: `Skipped plan: the plan is ready, tasks.md committed <date> (<sha>).`, from the `plan` record, the commit that added `openspec/changes/<name>/tasks.md`.
- Review plan: `Skipped review plan: the Plan review in pull request #<pr> says <verdict> for <sha>, committed <date>.`, from the `review-plan` record, as *Review plan runs as a step, or is not in the route* says. On `lets-minimal` the line is `Skipped review plan: not in the lets-minimal route.`, and `lets-go` reads no record for it.
- Build contracts and test: the lines and the rules that *The build contracts and test rows print their own lines* sets, from the `build-contracts` and `test` records.
- Build: `Skipped build: every task is ticked, last task commit <date> (<sha>).`, from the `build` record, the last commit that changed `openspec/changes/<name>/tasks.md`.
- Review build: `Skipped review build: archived <date> (<sha>); pull request #<pr> is ready for review.`, from the `review-build` record, the commit that added the archive folder's `tasks.md`, and the pull request. The line is the same on every flow.

The record of plan and of build SHALL be the same after archive as before, as *go-records* says. A `null` record for a step that is done is a disagreement that the command reports, as *Records that disagree stop the run* says, so the walk stops before it reaches the row. Build contracts and test are the exception: a `lets-minimal` change, and a change built before the test step existed, leave them done with a `null` record and no disagreement, and the walk prints the line the rule for those rows names. The shape line is set by its own requirement.

#### Scenario: A skipped propose
- **WHEN** commit `2bbc7d0` of 2026-11-03 added `openspec/changes/lets-go-chore/tasks.md`, so `lets go records lets-go-chore` prints the `plan` record `{"commit":"2bbc7d0","date":"2026-11-03"}`
- **THEN** `lets-go` prints `Skipped plan: the plan is ready, tasks.md committed 2026-11-03 (2bbc7d0).`

#### Scenario: A skipped apply
- **WHEN** the last commit that modified `openspec/changes/lets-go-chore/tasks.md` is `3222c70` of 2026-11-03, so the `build` record is `{"commit":"3222c70","date":"2026-11-03"}`
- **THEN** `lets-go` prints `Skipped build: every task is ticked, last task commit 2026-11-03 (3222c70).`

#### Scenario: A skipped apply review
- **WHEN** commit `1d253bd` of 2026-11-04 added `openspec/changes/archive/2026-11-04-lets-go-chore/tasks.md`, pull request #167 is open and not a draft, and the `review-build` record is `{"commit":"1d253bd","date":"2026-11-04","pr":167}`
- **THEN** `lets-go` prints `Skipped review build: archived 2026-11-04 (1d253bd); pull request #167 is ready for review.`

#### Scenario: A rebased branch
- **WHEN** the branch was rebased after the last task commit, so its committer date is today
- **THEN** the build skip line's date is the `build` record's `date`, the commit's author date, not today

#### Scenario: A skipped review build on the minimal flow
- **WHEN** `openspec/config.yaml` says `schema: lets-minimal`, `lets go records lets-go-chore` maps every step to `true` with `"disagreements":[]`, and the `review-build` record is `{"commit":"1d253bd","date":"2026-11-04","pr":167}`
- **THEN** `lets-go` prints the same `Skipped review build:` line, and no disagreement

#### Scenario: Each row reads the records again
- **WHEN** the walk settles plan as done, then runs the review plan step in this run, then settles build as done
- **THEN** `lets-go` runs `lets go records <name>` twice, before the walk and after review plan's `done` report, fills the build line from the second output, and runs no `git log` command for either line

#### Scenario: The command fails
- **WHEN** `lets go records lets-go-chore` exits 4 before the walk, with `lets go: gh pr view: HTTP 502` on stderr
- **THEN** `lets-go` shows that stderr, stops, and runs no step

### Requirement: Each placeholder in lets-go names one thing
`skills/lets-go/SKILL.md` SHALL hold a `## Placeholders` section after the overview of its parts and before the first part. It SHALL hold a table with one row for each placeholder that more than one section of the skill uses, in `SKILL.md` or in a file in `skills/lets-go/references/`: the placeholder, the one thing it stands for, and where the run sets it. A section is the text under one heading of any level, up to the next heading, and a line inside a code fence is never a heading; the `## Placeholders` section itself does not count as a use. A placeholder that only one section uses SHALL have no row. That section SHALL say what the placeholder stands for, at or before its first use there. Six placeholders that one section uses SHALL keep their rows: `<word>`, `<kebab-name>`, `<one-line outcome>`, `<skill>`, `<plain-language-path>` and `<the sentence above>`. Each placeholder SHALL have at most one row, and SHALL name one thing everywhere in the skill. One thing SHALL have one placeholder. The names SHALL be these:

- `<i>` is the run's issue, as its key: the key the user named, the issue `next` or *Run the epic* picked, or the issue or parent a shape step shaped. `<issue-url>` is its URL.
- `<parent>` is a parent issue: an epic that discovery filed, or a discovery in progress.
- `<story>` is one story that a shape step's report names.
- `<pr>` is the change's pull request.
- `<name>` is the change's name, the part of `<i>`'s title before ` — `. On a change's branch it is `<branch>`. *Check the issue* sets it from the blocker read's title, so after a shape step it is set again from the shaped issue's title.
- `<shape-name>` is the shape step's name: the `name` that `lets go shape-name` prints for the step's input.
- `<session>` is a step's session label: `<name>-<step>` for plan, review plan, build contracts, test, build and review build, and `<shape-name>-shape` for shape.
- `<claim>` is the unique session token returned by `lets backlog claim <i>`, kept by *Claim* for release.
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
- **THEN** the rows are those of `<word>`, `<kebab-name>`, `<one-line outcome>`, `<skill>`, `<plain-language-path>` and `<the sentence above>`, and no other

#### Scenario: A placeholder with no row
- **WHEN** an edit adds `<base>` to *Claim* in `SKILL.md` and to *Stack the story* in `skills/lets-go/references/epic-run.md`, and adds no row for it
- **THEN** the edit breaks this requirement, because two sections use `<base>` and it has no row under `## Placeholders`

#### Scenario: A placeholder with no row, in a reference file
- **WHEN** an edit adds `<base>` to *Stack the story* in `skills/lets-go/references/epic-run.md` only, adds no row for it, and does not say there what it stands for
- **THEN** the edit breaks this requirement, because the one section that uses `<base>` does not explain it

#### Scenario: A one-section placeholder with a row
- **WHEN** an edit adds a row for `<keys>`, which only *Run the epic* uses
- **THEN** the edit breaks this requirement, because `<keys>` is not one of the six that keep their rows

#### Scenario: The old names are gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and each file in `skills/lets-go/references/`
- **THEN** the reader finds none of `<n>`, `<p>`, `<url>`, `<issue URL>` and `<words>`

#### Scenario: The Project and the issue
- **WHEN** `lets-go` claims #197
- **THEN** it runs `lets backlog claim 197`, and no placeholder stands for the Project

#### Scenario: The change's name after shape
- **WHEN** the shape step ran as `issue-180-shape` and reported `done` with `issue #181: lets-sync-quiet — lets sync takes a --quiet flag`
- **THEN** `<name>` is `lets-sync-quiet`, and *Claim* creates the branch `lets-sync-quiet`, not `issue-180`

### Requirement: A story run's child ends with one step report
A story run's child SHALL end its session with one step report, as the story prompt says, and SHALL print no pull request URL and no epic line in place of it:

- When the walk ends with every row done, it SHALL end with a `done` report whose first evidence line is `pull request #<pr>: <pr-url>`, the change's pull request.
- When a step fails, including a `done` report that its record does not bear out, it SHALL end with a `failed` report whose reason is `failed at <step name>: <reason>`, with the step's name in plain words, as its `Failed` line names it.
- At any other stop of the walk, such as records that disagree, a pull request that is merged or closed, a settled question asked again, or a `lets delegate step run` exit code that stops the walk, it SHALL end with a `failed` report whose reason is `stopped: <reason>`, where the reason is what the stop says.

#### Scenario: Every step done
- **WHEN** the child's review build step reports `done`, and its record shows the pull request #301 ready for review
- **THEN** the child ends with a `done` report whose first evidence line is `pull request #301: <pr-url>`

#### Scenario: Every step done before the child started
- **WHEN** every row of the walk is done when the child reads it
- **THEN** the child prints the six `Skipped` lines, one for each row of the step table, and ends with a `done` report whose first evidence line names the pull request

#### Scenario: A failed build
- **WHEN** the build step reports `failed` with the reason `tests fail on main`
- **THEN** the child ends with a `failed` report whose reason is `failed at build: tests fail on main`

#### Scenario: Records that disagree
- **WHEN** the child finds an archive folder and `openspec/changes/<name>/` both present
- **THEN** the child ends with a `failed` report whose reason starts `stopped: `
