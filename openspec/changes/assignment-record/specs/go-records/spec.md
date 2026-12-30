## ADDED Requirements

### Requirement: A step entry says whether the run has settled the step
When the repository root that `lets go records <name>` runs in holds the pointer `.workspace/lets-go/goal.json`, and the record it names is `open`, an entry's `settled` SHALL be `true` when the record holds a session whose label is the entry's `session`, that ended with a `done` report, and whose end is confirmed as `done`, as *A step settles once its end is confirmed* says. In every other case `settled` SHALL be `false`: with no pointer, with a record that is `none` or `closed`, for a step whose last session ended `failed` or `needs-input`, and for a step that no session of the record ran. `settled` SHALL NOT change `done` or `line`: the records in Git and GitHub still decide which step is done.

#### Scenario: Review plan settled in an earlier run
- **WHEN** the open record of 442 holds `assignment-record-review-plan` as ended `done` and confirmed, and the build step has since made review plan's `done` `false`
- **THEN** `lets go records assignment-record` prints the review plan entry with `"done":false` and `"settled":true`

#### Scenario: A finished run
- **WHEN** the record of 442 is `closed`, and holds `assignment-record-plan` as ended `done` and confirmed
- **THEN** `lets go records assignment-record` prints the plan entry with `"settled":false`

#### Scenario: Outside a run
- **WHEN** the checkout holds no `.workspace/lets-go/goal.json`
- **THEN** every entry of `steps` holds `"settled":false`

### Requirement: A step settles once its end is confirmed
The first `lets go records <name>` call after a session of an entry ends with a `done` report SHALL record in the open record whether that step's `done` is `true` in its own output. The end is confirmed as `done` when it is `true`, and as not done when it is `false`; a later call SHALL NOT change it. A session that ended with any other outcome SHALL get no confirmation. The call SHALL write nothing else to the record, and SHALL write nothing when there is no pointer or the record is not `open`.

#### Scenario: The check passes
- **WHEN** `assignment-record-plan` ended `done`, and the next `lets go records assignment-record` finds plan's `done` `true`
- **THEN** that call prints the plan entry with `"settled":false`, and the call after it prints `"settled":true`

#### Scenario: The check fails
- **WHEN** `assignment-record-plan` ended `done`, and the next `lets go records assignment-record` finds plan's `done` `false`
- **THEN** every later call prints the plan entry with `"settled":false`, even when plan's `done` becomes `true`

## MODIFIED Requirements

### Requirement: lets go records prints one record for each step
`lets go records <name>` SHALL print one JSON line on stdout and exit 0. The line SHALL be an object with exactly ten keys, in this order: `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `done`, `steps`, `disagreements` and `pull-request`. Each of the first six keys SHALL hold that step's record, or `null` when the step has no record. A record SHALL hold these keys, in this order:

- every record: `commit`, the commit's short hash as `git log`'s `%h` prints it, and `date`, the commit's author date as `YYYY-MM-DD`, as `git log`'s `%as` prints it;
- `review-plan` also: `pr`, the pull request's number, and `verdict`, the plan review's verdict;
- `review-build` also: `pr`, the pull request's number, or `null`.

The `done`, `steps`, `disagreements` and `pull-request` keys hold what the requirements below say. The command SHALL write nothing to the repository, the branch or the pull request; it writes only to the assignment record, as *A step settles once its end is confirmed* says. The six records SHALL not depend on the schema, so on a `lets-minimal` change review plan's record is `null` unless the pull request holds a **Plan review** section, and the records of build contracts and test are each `null` unless a commit carries its trailer.

#### Scenario: Every step has a record
- **WHEN** the repository's commits added and ticked `openspec/changes/lets-go-chore/tasks.md` and then archived it, and pull request #167 for the branch `lets-go-chore` has a **Plan review** section
- **THEN** `lets go records lets-go-chore` exits 0, stdout is one line, and the line parses as an object whose keys are `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `done`, `steps`, `disagreements` and `pull-request`, in that order, and none of `plan`, `review-plan`, `build` and `review-build` is `null`

#### Scenario: A new change
- **WHEN** the branch `lets-go-chore` has a clean tree, no commit that touches `openspec/changes/lets-go-chore/`, and no pull request
- **THEN** `lets go records lets-go-chore` exits 0, and stdout is `{"plan":null,"review-plan":null,"build-contracts":null,"test":null,"build":null,"review-build":null,"done":{"plan":false,"review-plan":false,"build-contracts":false,"test":false,"build":false,"review-build":false},"steps":[{"step":"plan","done":false,"skill":"lets-plan","for":"plan","session":"lets-go-chore-plan","line":null,"settled":false},{"step":"review-plan","done":false,"skill":"lets-review-plan","for":"plan","session":"lets-go-chore-review-plan","line":null,"settled":false},{"step":"build-contracts","done":false,"skill":"lets-build","for":"build","session":"lets-go-chore-build-contracts","line":null,"settled":false},{"step":"test","done":false,"skill":"lets-test","for":"test","session":"lets-go-chore-test","line":null,"settled":false},{"step":"build","done":false,"skill":"lets-build","for":"build","session":"lets-go-chore-build","line":null,"settled":false},{"step":"review-build","done":false,"skill":"lets-review-build","for":"build","session":"lets-go-chore-review-build","line":null,"settled":false}],"disagreements":[],"pull-request":null}`

#### Scenario: The date is the author date
- **WHEN** the commit that added `openspec/changes/lets-go-chore/tasks.md` has the author date 2026-11-03 and the committer date 2026-11-20, as after a rebase
- **THEN** the `plan` record's `date` is `2026-11-03`

#### Scenario: The command writes nothing
- **WHEN** `lets go records lets-go-chore` runs in a repository with a clean tree and a change folder `openspec/changes/lets-go-chore/`
- **THEN** `git status --porcelain` prints nothing afterwards, `HEAD` is the same commit, the stand-in `gh` was called only with `pr view`, and the stand-in `openspec` was called only with `instructions apply`

### Requirement: The steps key gives out each step of the walk
The `steps` key SHALL hold a list of six entries, one for each step of `lets-go`'s loop, in the order in which the steps can start: plan, review plan, build contracts, test, build and review build. This order is the only place that holds the sequence of the steps. Each entry SHALL be an object with these keys, in this order:

- `step`: the step's key, `plan`, `review-plan`, `build-contracts`, `test`, `build` or `review-build`.
- `done`: the value that the `done` key gives the same step.
- `skill`: the skill that the step runs: `lets-plan` for plan, `lets-review-plan` for review plan, `lets-build` for build contracts and for build, `lets-test` for test, and `lets-review-build` for review build.
- `for`: the `--for` value that starts the step's own session: `plan` for plan and for review plan, `build` for build contracts, build and review build, and `test` for test. No entry SHALL hold `review-plan` or `review-build` as its `for`: those values start a read-only reviewer, which the review step's own skill starts.
- `session`: the step's session label, `<name>`, a hyphen and the step's key, such as `lets-go-chore-review-plan`.
- `line`: the step's `Skipped` line, as *A done step's line is its Skipped line* says, when `done` is `true`; `null` when `done` is `false`.
- `settled`: `true` when the assignment record of the run holds the step as settled, as *A step entry says whether the run has settled the step* says; else `false`.

The entries SHALL not depend on the pull request, the change state or any record, except `done`, `line` and `settled`. The `skill`, `for` and `session` of each entry SHALL be the same on every schema and in every state of the change.

#### Scenario: A new change
- **WHEN** the branch `lets-go-chore` has a clean tree, no commit that touches `openspec/changes/lets-go-chore/`, and no pull request
- **THEN** the `steps` key is `[{"step":"plan","done":false,"skill":"lets-plan","for":"plan","session":"lets-go-chore-plan","line":null,"settled":false},{"step":"review-plan","done":false,"skill":"lets-review-plan","for":"plan","session":"lets-go-chore-review-plan","line":null,"settled":false},{"step":"build-contracts","done":false,"skill":"lets-build","for":"build","session":"lets-go-chore-build-contracts","line":null,"settled":false},{"step":"test","done":false,"skill":"lets-test","for":"test","session":"lets-go-chore-test","line":null,"settled":false},{"step":"build","done":false,"skill":"lets-build","for":"build","session":"lets-go-chore-build","line":null,"settled":false},{"step":"review-build","done":false,"skill":"lets-review-build","for":"build","session":"lets-go-chore-review-build","line":null,"settled":false}]`

#### Scenario: The entries follow the done key
- **WHEN** the change state is `ready`, the change needs no contracts round and is not a bug, and the `plan` record is `{"commit":"2bbc7d0","date":"2026-11-03"}`
- **THEN** the entries for plan, build contracts and test hold `"done":true` and a `line` that is not `null`, and the entries for build and review build hold `"done":false` and `"line":null`

#### Scenario: Every entry agrees with the done key
- **WHEN** a test runs `lets go records` on each repository of this spec's scenarios
- **THEN** in every output, the `steps` key lists the six step keys in the order `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, each entry's `done` equals the `done` key's value for its step, and each entry's `line` is `null` exactly when one of these holds: its `done` is `false`; the `disagreements` key has a `null-record` entry whose `found`, a list of steps joined with `, `, names its step; its step is `review-plan` and the `disagreements` key has an `archive-without-plan-review` entry; or its step is `review-build` and the `disagreements` key has an `archive-not-ready` entry whose `found` is `no pull request`

### Requirement: The help says what each record holds
`lets go --help` SHALL name `records`. `lets go records --help` SHALL name the six record keys `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`; say which commit each record names, that the `build-contracts` record is the newest commit with a `Lets-Step: build-contracts` trailer whose tree holds the change's `tasks.md`, since the plan last changed, and that the `test` record is the newest commit with a `Lets-Step: test` trailer that comes after the `build-contracts` record's commit, or, when that record is `null`, the newest such commit whose tree holds the change's `tasks.md`, since the plan last changed; say when a change needs a contracts round, and when it needs a test step, naming `issue_kind: Bug` in `.openspec.yaml` as one reason; name the fields `commit`, `date`, `pr` and `verdict`; and say that a record is `null` when the step left none. It SHALL also name the keys `done`, `steps`, `disagreements` and `pull-request`; say that `done` maps each step to `true` or `false`; name the entry keys `step`, `done`, `skill`, `for`, `session`, `line` and `settled` of the `steps` key, say that `line` is the step's `Skipped` line, or `null` when the step is not done or a value that the line needs is `null`, and say that `settled` comes from the assignment record; name the entry keys `row` and `found` and the six rows `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review` and `null-record`; cite *Check an earlier review* in the `lets-review-plan` skill as the rule review plan's answer applies; and name the exit codes 0, 2 and 4.

#### Scenario: The group's help
- **WHEN** the user runs `lets go --help`
- **THEN** the output names `questions` and `records`

#### Scenario: The command's help
- **WHEN** the user runs `lets go records --help`
- **THEN** the output names `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `Lets-Step: build-contracts`, `Lets-Step: test`, `ADDED`, `MODIFIED`, `REMOVED`, `issue_kind: Bug`, `.openspec.yaml`, `commit`, `date`, `pr`, `verdict`, `null`, `tasks.md`, `Plan review`, `done`, `steps`, `skill`, `for`, `session`, `line`, `settled`, `assignment record`, `Skipped plan:`, `disagreements`, `pull-request`, `row`, `found`, `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review`, `null-record`, `Check an earlier review`, `lets-review-plan`, and the exit codes `0`, `2` and `4`
