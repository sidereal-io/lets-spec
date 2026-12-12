## ADDED Requirements

### Requirement: The plan step records the issue's Kind in the change
`skills/lets-plan/SKILL.md` SHALL tell the step, where it runs `lets backlog item <i>` and keeps the `reference` field, to keep the `kind` field too. Where the brainstorm instruction of `schemas/lets-standard/schema.yaml` and of `schemas/lets-minimal/schema.yaml` commits `brainstorm.md`, it SHALL tell the step to add the line `issue_kind: <kind>` to the change's `.openspec.yaml`, with the kept `kind` field unchanged, such as `issue_kind: Bug`, and to commit it in the same commit as `brainstorm.md`. When the kept `kind` field is `null` or empty, the step SHALL add no `issue_kind` line. When `.openspec.yaml` already holds an `issue_kind` line, the step SHALL leave it as it is. No skill, schema or record SHALL read the issue's Kind from the backlog to decide whether a change gets a reproduction: `lets go records` and `lets-test` read the `issue_kind` line on the branch.

#### Scenario: lets-plan keeps the Kind
- **WHEN** a reader reads the paragraph or list item of `skills/lets-plan/SKILL.md` that names `lets backlog item`
- **THEN** it names the `reference` field and the `kind` field

#### Scenario: The schemas write the Kind
- **WHEN** a reader reads the brainstorm instruction of `schemas/lets-standard/schema.yaml` and of `schemas/lets-minimal/schema.yaml`
- **THEN** each names `issue_kind`, `.openspec.yaml` and the `kind` field, and says to commit the line with `brainstorm.md`

#### Scenario: A bug's brainstorm commit
- **WHEN** the plan step brainstorms the change `lets-go-bug` for an issue whose `lets backlog item` output holds the `kind` field `Bug`
- **THEN** the commit that adds `openspec/changes/lets-go-bug/brainstorm.md` also adds the line `issue_kind: Bug` to `openspec/changes/lets-go-bug/.openspec.yaml`

### Requirement: The README names a bug's reproduction
The README's `lets-go` section SHALL say that, for a change whose issue's Kind is Bug, the test step also writes a failing test that reproduces the bug from the issue's **Expected**, **Actual** and **How to reproduce** lines, before the fix, on every schema, and that the code round then fixes the bug until that test passes. It SHALL say that a chore gets no reproduction.

#### Scenario: The README's lets-go section
- **WHEN** a reader reads the `lets-go` section of `README.md`
- **THEN** it says that a bug's test step reproduces the bug before the fix, that this holds on every schema, and that a chore gets no reproduction

## MODIFIED Requirements

### Requirement: A skipped step's line carries its evidence and date
Each done step SHALL print one line when the walk reaches its row, in step order. When the walk settles a row as done before this run, `lets-go` SHALL fill the row's Skip line from the record under the row's *Step* key, in the latest output of `lets go records <name>`: `<date>` from the record's `date`, `<sha>` from its `commit`, `<pr>` from its `pr` and `<verdict>` from its `verdict`. The latest output is the one from before the walk, or from after the last `done` report, so it holds the records as they are when the walk reaches the row. It SHALL not run `git log`, or cut a section out of the pull request's body, to fill a Skip line. The step table names each step's record. The lines and their records are:

- Plan: `Skipped plan: the plan is ready, tasks.md committed <date> (<sha>).`, from the `plan` record, the commit that added `openspec/changes/<name>/tasks.md`.
- Review plan: `Skipped review plan: the Plan review in pull request #<pr> says <verdict> for <sha>, committed <date>.`, from the `review-plan` record, as *Review plan runs as a step, or is not in the route* says. On `lets-minimal` the line is `Skipped review plan: not in the lets-minimal route.`, and `lets-go` reads no record for it.
- Build contracts: `Skipped build contracts: contracts committed <date> (<sha>).`, from the `build-contracts` record, the newest commit with a `Lets-Step: build-contracts` trailer since the plan last changed. When that record is `null`, the row is done without a contracts round on record, and `lets-go` prints a fixed line and fills nothing: `Skipped build contracts: every task is ticked, and no contracts round is on record since the plan last changed.` when the same output maps `build` to `true`, and `Skipped build contracts: the delta specs add, change or remove no requirement.` when it maps `build` to `false`.
- Test: `Skipped test: failing tests committed <date> (<sha>).`, from the `test` record, the newest commit with a `Lets-Step: test` trailer after the contracts commit, or, when the `build-contracts` record is `null`, since the plan last changed, as for a bug whose change needs no contracts round. When that record is `null`, the row is done without a test step on record, and `lets-go` prints a fixed line and fills nothing: `Skipped test: every task is ticked, and no test step is on record since the contracts round.` when the same output maps `build` to `true`, and `Skipped test: no test step is due: the delta specs add or change no requirement, or a task is already ticked.` when it maps `build` to `false`.
- Build: `Skipped build: every task is ticked, last task commit <date> (<sha>).`, from the `build` record, the last commit that changed `openspec/changes/<name>/tasks.md`.
- Review build: `Skipped review build: archived <date> (<sha>); pull request #<pr> is ready for review.`, from the `review-build` record, the commit that added the archive folder's `tasks.md`, and the pull request. The line is the same on every flow.

The record of plan and of build SHALL be the same after archive as before, as *go-records* says. A `null` record for a row that is done, other than build contracts and test, is a disagreement that the command reports, as *Records that disagree stop the run* says, so the walk stops before it reaches the row. The shape line is set by its own requirement.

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

#### Scenario: A skipped contracts round
- **WHEN** `lets go records lets-go-chore` maps `build-contracts` to `true` and prints the `build-contracts` record `{"commit":"5e1f0aa","date":"2026-12-11"}`
- **THEN** `lets-go` prints `Skipped build contracts: contracts committed 2026-12-11 (5e1f0aa).`

#### Scenario: A change with no requirement to build contracts for
- **WHEN** `lets go records lets-go-chore` maps `build-contracts` to `true` and `build` to `false`, and the `build-contracts` record is `null`
- **THEN** `lets-go` prints `Skipped build contracts: the delta specs add, change or remove no requirement.`

#### Scenario: A change built before contracts rounds existed
- **WHEN** `lets go records lets-go-chore` maps `build-contracts` and `build` to `true`, and the `build-contracts` record is `null`
- **THEN** `lets-go` prints `Skipped build contracts: every task is ticked, and no contracts round is on record since the plan last changed.`

#### Scenario: A test commit on record
- **WHEN** `lets go records lets-go-chore` maps `test` to `true` and prints the `test` record `{"commit":"9c0ffee","date":"2026-12-12"}`
- **THEN** `lets-go` prints `Skipped test: failing tests committed 2026-12-12 (9c0ffee).`

#### Scenario: No test step due
- **WHEN** `lets go records lets-go-chore` maps `test` to `true` and `build` to `false`, and the `test` record is `null`
- **THEN** `lets-go` prints `Skipped test: no test step is due: the delta specs add or change no requirement, or a task is already ticked.`

#### Scenario: Every task ticked with no test commit
- **WHEN** `lets go records lets-go-chore` maps `test` and `build` to `true`, and the `test` record is `null`
- **THEN** `lets-go` prints `Skipped test: every task is ticked, and no test step is on record since the contracts round.`

#### Scenario: A bug's test commit with no contracts round
- **WHEN** `lets go records lets-go-bug` maps `build-contracts` and `test` to `true`, prints a `null` `build-contracts` record, and prints the `test` record `{"commit":"9c0ffee","date":"2026-12-12"}`
- **THEN** `lets-go` prints `Skipped build contracts: the delta specs add, change or remove no requirement.` and `Skipped test: failing tests committed 2026-12-12 (9c0ffee).`
