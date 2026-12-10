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
- `Skipped build contracts: the pull request records no contracts round, and every task is ticked.`
- `Skipped test: the Tests section in pull request #<pr> names the tests commit <sha>, committed <date>, by <writer>; fallback: <fallback>.`
- `Skipped test: not in the lets-minimal route.`
- `Skipped test: the pull request records no test step, and every task is ticked.`

For a row that was done before this run, `lets-go` SHALL print the row's `not in the lets-minimal route` line when the change's schema is `lets-minimal`. Otherwise, when the row's record is `null`, it SHALL print the row's `records no` line. Otherwise it SHALL fill the first Skip line from the row's record: `<pr>` from its `pr`, `<sha>` from its `commit`, `<date>` from its `date`, and for test `<writer>` from its `writer` and `<fallback>` from its `fallback`. A `writer` or `fallback` that is `null` SHALL print as `unknown`. A `Failed` line SHALL name the row as `build contracts` or `test`.

#### Scenario: A test step done before this run
- **WHEN** the `test` record is `{"commit":"9c0ffee","date":"2026-12-10","pr":167,"writer":"gpt/gpt-6-luna","fallback":"no"}`, and `done` maps `test` to `true`
- **THEN** `lets-go` prints `Skipped test: the Tests section in pull request #167 names the tests commit 9c0ffee, committed 2026-12-10, by gpt/gpt-6-luna; fallback: no.`

#### Scenario: A contracts round done before this run
- **WHEN** the `build-contracts` record is `{"commit":"4e1a2b3","date":"2026-12-10","pr":167,"authors":["claude/claude-opus-5-5"]}`
- **THEN** `lets-go` prints `Skipped build contracts: the Tests section in pull request #167 names the contracts commit 4e1a2b3, committed 2026-12-10.`

#### Scenario: A test step that ran in this run
- **WHEN** the test step reports `done` with the date `2026-12-10T11:00:00Z` and the evidence `Tests: 9c0ffee by gpt/gpt-6-luna, fallback: no` and `pull request #167`
- **THEN** `lets-go` prints `Done test: 2026-12-10T11:00:00Z. Tests: 9c0ffee by gpt/gpt-6-luna, fallback: no; pull request #167`

#### Scenario: A change built before the test step existed
- **WHEN** the change says `schema: lets-standard`, `done` maps `build-contracts` and `test` to `true`, and both records are `null`
- **THEN** `lets-go` prints `Skipped build contracts: the pull request records no contracts round, and every task is ticked.` and `Skipped test: the pull request records no test step, and every task is ticked.`

### Requirement: lets-go ranks the test writer outside the builder's family
For the test step, *Run a step* SHALL rank the options from `lets delegate step instructions --for test` in this order: the guidance first, then the models whose family is not a builder's family, then the order the options came in. A builder's family SHALL be the family of a value in the `authors` list of the `build-contracts` record, in the latest output of `lets go records <name>`. A model's family SHALL be the part of its name before the first `/`. When `authors` is empty, the test step's options SHALL be ranked as for any other step. The guidance SHALL only rank and filter the listed models, as for every step. `lets-go` SHALL pass every ranked option to `lets delegate step run`, the builder's family included, so that a fresh session of the builder's family writes the tests when no other family can run.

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
`lets-go` SHALL run shape, when it is needed, then plan, review plan, build contracts, test, build and review build, in that order. On `lets-minimal`, review plan, build contracts and test never run. It SHALL run shape when *Check the issue* or *Start from an idea* sends the run to *Run the shape step*, before the walk. It SHALL run each other step when the walk of *lets-go walks the step table* reaches its row and finds it not done. For each step it SHALL write the prompt to `.workspace/lets-go/<session>-prompt.md`. `<step>` is `shape`, `plan`, `review-plan`, `build-contracts`, `test`, `build` or `review-build`. `<for>` is the `--for` value that starts the step's own session: `<step>` for shape, plan, test and build, `plan` for review plan, and `build` for build contracts and for review build. `lets-go` SHALL NOT pass `--for review-plan` or `--for review-build`, which start a read-only reviewer, as *delegate-step* says; the review step's own skill starts that reviewer. `<session>` is the step's session label: `<name>-<step>`, where `<name>` is the change's name, for every step but shape. For the shape step, it is `<shape-name>-shape`, where `<shape-name>` is the name `lets go shape-name` prints for the step's input, as *The shape step shapes an idea or an unshaped issue* says. It SHALL run `lets delegate step instructions --for <for>` and read `options` and `guidance`. It SHALL rank the options by the guidance first, then the order the options came in, except for the test step, which *lets-go ranks the test writer outside the builder's family* ranks. It SHALL leave out a model the guidance rules out. The guidance SHALL only rank and filter the listed models. When `options` is empty, it SHALL pass its own family as the one model. It SHALL then run `lets delegate step run --for <for> --name <session> --prompt-file <that file> --effort high`, with one `--model` per ranked option, best first. `.workspace/lets-go/<session>-answers.yaml` can exist before the step's first round. When it holds at least one pair, that round SHALL add `--answers-file` with that file, as a resumed round does. An empty or unreadable answers file SHALL count as absent. Stdout SHALL go to `.workspace/lets-go/<session>-report.json` and stderr to `.workspace/lets-go/<session>-meta.txt`. When `step instructions` exits non-zero, or `step run` exits non-zero other than 3, it SHALL show the user the command's stderr and stop.

#### Scenario: The skill names both commands
- **WHEN** a reader reads `skills/lets-go/SKILL.md`
- **THEN** the reader finds `lets delegate step instructions --for <for>`, `lets delegate step run --for <for>`, `delegate.plan.guidance`, `delegate.build.guidance`, `the guidance first, then the order the options came in`, `The guidance only ranks and filters the listed models` and `When \`options\` is empty, pass your own family`, and does not find `delegate.step.`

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
- **THEN** `lets-go` prints the shape and plan skip lines, runs review plan, prints `Skipped build contracts: the pull request records no contracts round, and every task is ticked.`, `Skipped test: the pull request records no test step, and every task is ticked.` and `Skipped build: every task is ticked, last task commit <date> (<sha>).` with the `build` record of the output after review plan's `done` report, and runs review build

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

#### Scenario: A contracts round that wrote no Tests section
- **WHEN** the build contracts step reports `done`, and `lets go records lets-go-chore` then maps `build-contracts` to `false`
- **THEN** `lets-go` prints `Failed build contracts: the step reported done, but lets go records lets-go-chore says it is not done`, and runs no test step
