## MODIFIED Requirements

### Requirement: A done step's line is its Skipped line
When a step's entry has `"done":true`, its `line` SHALL be the step's `Skipped` line, filled from the record under the step's key in the same output: `<date>` from the record's `date`, `<sha>` from its `commit`, `<pr>` from its `pr` and `<verdict>` from its `verdict`. The lines are:

- Plan: `Skipped plan: the plan is ready, tasks.md committed <date> (<sha>).`, from the `plan` record.
- Review plan: `Skipped review plan: the Plan review in pull request #<pr> says <verdict> for <sha>, committed <date>.`, from the `review-plan` record. When the change's schema is `lets-minimal`, the schema that review plan's `done` answer reads, the line SHALL be `Skipped review plan: not in the lets-minimal route.`, and no record fills it.
- Build contracts: `Skipped build contracts: contracts committed <date> (<sha>).`, from the `build-contracts` record. When that record is `null`, the line SHALL be `Skipped build contracts: every task is ticked, and no contracts round is on record since the plan last changed.` when the `done` key maps `build` to `true`, and `Skipped build contracts: the delta specs add, change or remove no requirement.` when it maps `build` to `false`.
- Test: `Skipped test: failing tests committed <date> (<sha>).`, from the `test` record. When that record is `null` and the `done` key maps `build` to `true`, the line SHALL be `Skipped test: every task is ticked, and no test step is on record since the contracts round.` when the `build-contracts` record names a commit, and `Skipped test: every task is ticked, and no test step is on record since the plan last changed.` when the `build-contracts` record is `null`. When that record is `null` and the `done` key maps `build` to `false`, the line SHALL be `Skipped test: no test step is due: the delta specs add, change or remove no requirement, or a task is already ticked.`
- Build: `Skipped build: every task is ticked, last task commit <date> (<sha>).`, from the `build` record.
- Review build: `Skipped review build: archived <date> (<sha>); pull request #<pr> is ready for review.`, from the `review-build` record. The line is the same on every flow.

When a value that the line needs is `null`, such as the record of a done plan, or the `pr` of the `review-build` record, the `line` SHALL be `null`. The `disagreements` key then holds the entry that names that record, so `lets-go` stops before it reads the line. A line SHALL hold no character that the record's value does not hold, so the commit is the short hash as the record writes it, and the date is the author date as `YYYY-MM-DD`.

#### Scenario: A skipped plan
- **WHEN** commit `2bbc7d0` of 2026-11-03 added `openspec/changes/lets-go-chore/tasks.md`, and the change state is `ready`
- **THEN** plan's entry holds `"line":"Skipped plan: the plan is ready, tasks.md committed 2026-11-03 (2bbc7d0)."`

#### Scenario: A skipped review plan
- **WHEN** the change's schema is `lets-standard`, review plan is done, and the `review-plan` record is `{"commit":"7d16565","date":"2026-11-04","pr":167,"verdict":"APPROVE"}`
- **THEN** review plan's entry holds `"line":"Skipped review plan: the Plan review in pull request #167 says APPROVE for 7d16565, committed 2026-11-04."`

#### Scenario: Review plan on lets-minimal
- **WHEN** the change's `.openspec.yaml` says `schema: lets-minimal`, and the pull request has no **Plan review** section
- **THEN** review plan's entry holds `"done":true` and `"line":"Skipped review plan: not in the lets-minimal route."`

#### Scenario: A skipped build
- **WHEN** the change state is `all_done`, and the last commit that modified `openspec/changes/lets-go-chore/tasks.md` is `3222c70` of 2026-11-03
- **THEN** build's entry holds `"line":"Skipped build: every task is ticked, last task commit 2026-11-03 (3222c70)."`

#### Scenario: A skipped review build
- **WHEN** commit `1d253bd` of 2026-11-04 added `openspec/changes/archive/2026-11-04-lets-go-chore/tasks.md`, and pull request #167 is open and not a draft
- **THEN** review build's entry holds `"line":"Skipped review build: archived 2026-11-04 (1d253bd); pull request #167 is ready for review."`

#### Scenario: A rebased branch
- **WHEN** the branch was rebased after the last task commit, so its committer date is later than its author date of 2026-11-03
- **THEN** build's `line` holds `2026-11-03`, the author date

#### Scenario: A skipped contracts round
- **WHEN** build contracts is done, and the `build-contracts` record is `{"commit":"5e1f0aa","date":"2026-12-11"}`
- **THEN** build contracts' entry holds `"line":"Skipped build contracts: contracts committed 2026-12-11 (5e1f0aa)."`

#### Scenario: A change with no requirement to build contracts for
- **WHEN** the change state is `ready`, the change's delta specs add, change or remove no requirement, and the `build-contracts` record is `null`
- **THEN** build contracts' entry holds `"line":"Skipped build contracts: the delta specs add, change or remove no requirement."`

#### Scenario: A change built before contracts rounds existed
- **WHEN** the change state is `all_done`, and the `build-contracts` record is `null`
- **THEN** build contracts' entry holds `"line":"Skipped build contracts: every task is ticked, and no contracts round is on record since the plan last changed."`

#### Scenario: A test commit on record
- **WHEN** test is done, and the `test` record is `{"commit":"9c0ffee","date":"2026-12-12"}`
- **THEN** test's entry holds `"line":"Skipped test: failing tests committed 2026-12-12 (9c0ffee)."`

#### Scenario: No test step due
- **WHEN** the change state is `ready`, test is done, and the `test` record is `null`
- **THEN** test's entry holds `"line":"Skipped test: no test step is due: the delta specs add, change or remove no requirement, or a task is already ticked."`

#### Scenario: Every task ticked with no test commit
- **WHEN** the change state is `all_done`, the `build-contracts` record is `{"commit":"5e1f0aa","date":"2026-12-11"}`, and the `test` record is `null`
- **THEN** test's entry holds `"line":"Skipped test: every task is ticked, and no test step is on record since the contracts round."`

#### Scenario: Every task ticked with no contracts round and no test commit
- **WHEN** the change state is `all_done`, and the `build-contracts` record and the `test` record are both `null`
- **THEN** build contracts' entry holds `"line":"Skipped build contracts: every task is ticked, and no contracts round is on record since the plan last changed."`, and test's entry holds `"line":"Skipped test: every task is ticked, and no test step is on record since the plan last changed."`, which names no contracts round

#### Scenario: A bug's test commit with no contracts round
- **WHEN** the change's `.openspec.yaml` holds `issue_kind: Bug`, its delta specs add no requirement, the `build-contracts` record is `null`, and the `test` record is `{"commit":"9c0ffee","date":"2026-12-12"}`
- **THEN** build contracts' entry holds `"line":"Skipped build contracts: the delta specs add, change or remove no requirement."`, and test's entry holds `"line":"Skipped test: failing tests committed 2026-12-12 (9c0ffee)."`

#### Scenario: An archived change with no pull request
- **WHEN** `openspec/changes/archive/2026-11-04-lets-go-chore/` exists, and the branch has no pull request
- **THEN** review build's entry holds `"done":true` and `"line":null`, and `disagreements` holds the entry `{"row":"archive-not-ready","found":"no pull request"}`
