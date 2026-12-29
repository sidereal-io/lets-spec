## MODIFIED Requirements

### Requirement: lets go records prints one record for each step
`lets go records <name>` SHALL print one JSON line on stdout and exit 0. The line SHALL be an object with exactly ten keys, in this order: `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `done`, `steps`, `disagreements` and `pull-request`. Each of the first six keys SHALL hold that step's record, or `null` when the step has no record. A record SHALL hold these keys, in this order:

- every record: `commit`, the commit's short hash as `git log`'s `%h` prints it, and `date`, the commit's author date as `YYYY-MM-DD`, as `git log`'s `%as` prints it;
- `review-plan` also: `pr`, the pull request's number, and `verdict`, the plan review's verdict;
- `review-build` also: `pr`, the pull request's number, or `null`.

The `done`, `steps`, `disagreements` and `pull-request` keys hold what the requirements below say. The command SHALL write nothing to the repository, the branch or the pull request. The six records SHALL not depend on the schema, so on a `lets-minimal` change review plan's record is `null` unless the pull request holds a **Plan review** section, and the records of build contracts and test are each `null` unless a commit carries its trailer.

#### Scenario: Every step has a record
- **WHEN** the repository's commits added and ticked `openspec/changes/lets-go-chore/tasks.md` and then archived it, and pull request #167 for the branch `lets-go-chore` has a **Plan review** section
- **THEN** `lets go records lets-go-chore` exits 0, stdout is one line, and the line parses as an object whose keys are `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `done`, `steps`, `disagreements` and `pull-request`, in that order, and none of `plan`, `review-plan`, `build` and `review-build` is `null`

#### Scenario: A new change
- **WHEN** the branch `lets-go-chore` has a clean tree, no commit that touches `openspec/changes/lets-go-chore/`, and no pull request
- **THEN** `lets go records lets-go-chore` exits 0, and stdout is `{"plan":null,"review-plan":null,"build-contracts":null,"test":null,"build":null,"review-build":null,"done":{"plan":false,"review-plan":false,"build-contracts":false,"test":false,"build":false,"review-build":false},"steps":[{"step":"plan","done":false,"skill":"lets-plan","for":"plan","session":"lets-go-chore-plan","line":null},{"step":"review-plan","done":false,"skill":"lets-review-plan","for":"plan","session":"lets-go-chore-review-plan","line":null},{"step":"build-contracts","done":false,"skill":"lets-build","for":"build","session":"lets-go-chore-build-contracts","line":null},{"step":"test","done":false,"skill":"lets-test","for":"test","session":"lets-go-chore-test","line":null},{"step":"build","done":false,"skill":"lets-build","for":"build","session":"lets-go-chore-build","line":null},{"step":"review-build","done":false,"skill":"lets-review-build","for":"build","session":"lets-go-chore-review-build","line":null}],"disagreements":[],"pull-request":null}`

#### Scenario: The date is the author date
- **WHEN** the commit that added `openspec/changes/lets-go-chore/tasks.md` has the author date 2026-11-03 and the committer date 2026-11-20, as after a rebase
- **THEN** the `plan` record's `date` is `2026-11-03`

#### Scenario: The command writes nothing
- **WHEN** `lets go records lets-go-chore` runs in a repository with a clean tree and a change folder `openspec/changes/lets-go-chore/`
- **THEN** `git status --porcelain` prints nothing afterwards, `HEAD` is the same commit, the stand-in `gh` was called only with `pr view`, and the stand-in `openspec` was called only with `instructions apply`

### Requirement: The help says what each record holds
`lets go --help` SHALL name `records`. `lets go records --help` SHALL name the six record keys `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`; say which commit each record names, that the `build-contracts` record is the newest commit with a `Lets-Step: build-contracts` trailer whose tree holds the change's `tasks.md`, since the plan last changed, and that the `test` record is the newest commit with a `Lets-Step: test` trailer that comes after the `build-contracts` record's commit, or, when that record is `null`, the newest such commit whose tree holds the change's `tasks.md`, since the plan last changed; say when a change needs a contracts round, and when it needs a test step, naming `issue_kind: Bug` in `.openspec.yaml` as one reason; name the fields `commit`, `date`, `pr` and `verdict`; and say that a record is `null` when the step left none. It SHALL also name the keys `done`, `steps`, `disagreements` and `pull-request`; say that `done` maps each step to `true` or `false`; name the entry keys `step`, `done`, `skill`, `for`, `session` and `line` of the `steps` key, and say that `line` is the step's `Skipped` line, or `null` when the step is not done or a value that the line needs is `null`; name the entry keys `row` and `found` and the six rows `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review` and `null-record`; cite *Check an earlier review* in the `lets-review-plan` skill as the rule review plan's answer applies; and name the exit codes 0, 2 and 4.

#### Scenario: The group's help
- **WHEN** the user runs `lets go --help`
- **THEN** the output names `questions` and `records`

#### Scenario: The command's help
- **WHEN** the user runs `lets go records --help`
- **THEN** the output names `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `Lets-Step: build-contracts`, `Lets-Step: test`, `ADDED`, `MODIFIED`, `REMOVED`, `issue_kind: Bug`, `.openspec.yaml`, `commit`, `date`, `pr`, `verdict`, `null`, `tasks.md`, `Plan review`, `done`, `steps`, `skill`, `for`, `session`, `line`, `Skipped plan:`, `disagreements`, `pull-request`, `row`, `found`, `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review`, `null-record`, `Check an earlier review`, `lets-review-plan`, and the exit codes `0`, `2` and `4`

## ADDED Requirements

### Requirement: The steps key gives out each step of the walk
The `steps` key SHALL hold a list of six entries, one for each step of `lets-go`'s loop, in the order in which the steps can start: plan, review plan, build contracts, test, build and review build. This order is the only place that holds the sequence of the steps. Each entry SHALL be an object with these keys, in this order:

- `step`: the step's key, `plan`, `review-plan`, `build-contracts`, `test`, `build` or `review-build`.
- `done`: the value that the `done` key gives the same step.
- `skill`: the skill that the step runs: `lets-plan` for plan, `lets-review-plan` for review plan, `lets-build` for build contracts and for build, `lets-test` for test, and `lets-review-build` for review build.
- `for`: the `--for` value that starts the step's own session: `plan` for plan and for review plan, `build` for build contracts, build and review build, and `test` for test. No entry SHALL hold `review-plan` or `review-build` as its `for`: those values start a read-only reviewer, which the review step's own skill starts.
- `session`: the step's session label, `<name>`, a hyphen and the step's key, such as `lets-go-chore-review-plan`.
- `line`: the step's `Skipped` line, as *A done step's line is its Skipped line* says, when `done` is `true`; `null` when `done` is `false`.

The entries SHALL not depend on the pull request, the change state or any record, except `done` and `line`. The `skill`, `for` and `session` of each entry SHALL be the same on every schema and in every state of the change.

#### Scenario: A new change
- **WHEN** the branch `lets-go-chore` has a clean tree, no commit that touches `openspec/changes/lets-go-chore/`, and no pull request
- **THEN** the `steps` key is `[{"step":"plan","done":false,"skill":"lets-plan","for":"plan","session":"lets-go-chore-plan","line":null},{"step":"review-plan","done":false,"skill":"lets-review-plan","for":"plan","session":"lets-go-chore-review-plan","line":null},{"step":"build-contracts","done":false,"skill":"lets-build","for":"build","session":"lets-go-chore-build-contracts","line":null},{"step":"test","done":false,"skill":"lets-test","for":"test","session":"lets-go-chore-test","line":null},{"step":"build","done":false,"skill":"lets-build","for":"build","session":"lets-go-chore-build","line":null},{"step":"review-build","done":false,"skill":"lets-review-build","for":"build","session":"lets-go-chore-review-build","line":null}]`

#### Scenario: The entries follow the done key
- **WHEN** the change state is `ready`, the change needs no contracts round and is not a bug, and the `plan` record is `{"commit":"2bbc7d0","date":"2026-11-03"}`
- **THEN** the entries for plan, build contracts and test hold `"done":true` and a `line` that is not `null`, and the entries for build and review build hold `"done":false` and `"line":null`

#### Scenario: Every entry agrees with the done key
- **WHEN** a test runs `lets go records` on each repository of this spec's scenarios
- **THEN** in every output, the `steps` key lists the six step keys in the order `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, each entry's `done` equals the `done` key's value for its step, and each entry's `line` is `null` exactly when one of these holds: its `done` is `false`; the `disagreements` key has a `null-record` entry whose `found`, a list of steps joined with `, `, names its step; its step is `review-plan` and the `disagreements` key has an `archive-without-plan-review` entry; or its step is `review-build` and the `disagreements` key has an `archive-not-ready` entry whose `found` is `no pull request`

### Requirement: A done step's line is its Skipped line
When a step's entry has `"done":true`, its `line` SHALL be the step's `Skipped` line, filled from the record under the step's key in the same output: `<date>` from the record's `date`, `<sha>` from its `commit`, `<pr>` from its `pr` and `<verdict>` from its `verdict`. The lines are:

- Plan: `Skipped plan: the plan is ready, tasks.md committed <date> (<sha>).`, from the `plan` record.
- Review plan: `Skipped review plan: the Plan review in pull request #<pr> says <verdict> for <sha>, committed <date>.`, from the `review-plan` record. When the change's schema is `lets-minimal`, the schema that review plan's `done` answer reads, the line SHALL be `Skipped review plan: not in the lets-minimal route.`, and no record fills it.
- Build contracts: `Skipped build contracts: contracts committed <date> (<sha>).`, from the `build-contracts` record. When that record is `null`, the line SHALL be `Skipped build contracts: every task is ticked, and no contracts round is on record since the plan last changed.` when the `done` key maps `build` to `true`, and `Skipped build contracts: the delta specs add, change or remove no requirement.` when it maps `build` to `false`.
- Test: `Skipped test: failing tests committed <date> (<sha>).`, from the `test` record. When that record is `null`, the line SHALL be `Skipped test: every task is ticked, and no test step is on record since the contracts round.` when the `done` key maps `build` to `true`, and `Skipped test: no test step is due: the delta specs add, change or remove no requirement, or a task is already ticked.` when it maps `build` to `false`.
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
- **WHEN** the change state is `all_done`, and the `test` record is `null`
- **THEN** test's entry holds `"line":"Skipped test: every task is ticked, and no test step is on record since the contracts round."`

#### Scenario: A bug's test commit with no contracts round
- **WHEN** the change's `.openspec.yaml` holds `issue_kind: Bug`, its delta specs add no requirement, the `build-contracts` record is `null`, and the `test` record is `{"commit":"9c0ffee","date":"2026-12-12"}`
- **THEN** build contracts' entry holds `"line":"Skipped build contracts: the delta specs add, change or remove no requirement."`, and test's entry holds `"line":"Skipped test: failing tests committed 2026-12-12 (9c0ffee)."`

#### Scenario: An archived change with no pull request
- **WHEN** `openspec/changes/archive/2026-11-04-lets-go-chore/` exists, and the branch has no pull request
- **THEN** review build's entry holds `"done":true` and `"line":null`, and `disagreements` holds the entry `{"row":"archive-not-ready","found":"no pull request"}`
