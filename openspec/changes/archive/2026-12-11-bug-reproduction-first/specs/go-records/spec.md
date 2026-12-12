## ADDED Requirements

### Requirement: A change recorded as a bug needs a test step
A change SHALL be recorded as a bug when the tree of `HEAD` holds `openspec/changes/<name>/.openspec.yaml` with a line that is `issue_kind: Bug` once its trailing spaces and tabs are removed. The command SHALL read that file from the tree of `HEAD` with `git`, not from the working tree, and SHALL read it line by line, not as YAML. A change recorded as a bug SHALL need a test step, whatever its delta specs hold: with no delta spec, as with `skip_specs: true`, with delta specs that only remove or rename requirements, and with delta specs that add or change one. The change's schema SHALL not decide it. Any other value of `issue_kind`, such as `Chore` or `Story`, and a file with no `issue_kind` line SHALL leave the rule of *A change needs a test step when its delta specs add or change a requirement* to decide alone. The command SHALL read the file only when the change state is `ready`.

#### Scenario: A bug with no delta spec
- **WHEN** the change state is `ready`, `HEAD` holds `openspec/changes/lets-go-bug/.openspec.yaml` with the lines `schema: lets-minimal`, `skip_specs: true` and `issue_kind: Bug`, no task is ticked, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `build-contracts` to `true`, `test` to `false` and `build` to `false`

#### Scenario: A bug whose delta specs only remove a requirement
- **WHEN** the change state is `ready`, `HEAD` holds `openspec/changes/lets-go-bug/.openspec.yaml` with the line `issue_kind: Bug`, the change's only delta spec has a `## REMOVED Requirements` section with one `### Requirement:` line, commit `5e1f0aa` carries the trailer `Lets-Step: build-contracts`, no task is ticked, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `build-contracts` to `true` and `test` to `false`

#### Scenario: A bug on lets-standard
- **WHEN** the change state is `ready`, `HEAD` holds `openspec/changes/lets-go-bug/.openspec.yaml` with the lines `schema: lets-standard` and `issue_kind: Bug`, the change has no delta spec, no task is ticked, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `test` to `false`

#### Scenario: A chore with no delta spec
- **WHEN** the change state is `ready`, `HEAD` holds `openspec/changes/lets-go-chore/.openspec.yaml` with the lines `schema: lets-minimal`, `skip_specs: true` and `issue_kind: Chore`
- **THEN** `done` maps `test` to `true`, and the `test` record is `null`

#### Scenario: A bug's Kind only in the working tree
- **WHEN** the change state is `ready`, the change has no delta spec, `.openspec.yaml` in the working tree holds `issue_kind: Bug`, and `.openspec.yaml` in `HEAD` has no `issue_kind` line
- **THEN** `done` maps `test` to `true`

#### Scenario: A bug with a ticked task
- **WHEN** the change state is `ready`, `HEAD` holds `openspec/changes/lets-go-bug/.openspec.yaml` with the line `issue_kind: Bug`, `openspec/changes/lets-go-bug/tasks.md` in `HEAD` holds one ticked task, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `test` to `true`, and the `test` record is `null`

## MODIFIED Requirements

### Requirement: A change needs a test step when its delta specs add or change a requirement
A change SHALL need a test step when the tree of `HEAD` holds a file named `spec.md` at any depth under `openspec/changes/<name>/specs/` that has an `## ADDED Requirements` or `## MODIFIED Requirements` section holding at least one `### Requirement:` line before the next `## ` line. A heading line SHALL count with its trailing spaces and tabs removed. A change recorded as a bug SHALL also need a test step, as *A change recorded as a bug needs a test step* says. Any other change SHALL need none: one with no such file, as with `skip_specs: true`, one whose delta specs only remove requirements, and one whose delta specs only rename them. The change's schema SHALL not decide it, so a `lets-minimal` change can need a test step. The command SHALL read the delta specs from the tree of `HEAD` with `git`, not from the working tree, and only when the change state is `ready`.

#### Scenario: An added requirement
- **WHEN** the change state is `ready`, and `HEAD` holds `openspec/changes/lets-go-chore/specs/go-records/spec.md` with an `## ADDED Requirements` section that holds one `### Requirement:` line
- **THEN** the change needs a test step

#### Scenario: A modified requirement at a nested path
- **WHEN** the change state is `ready`, and `HEAD` holds `openspec/changes/lets-go-chore/specs/identity/user-auth/spec.md` with a `## MODIFIED Requirements` section that holds one `### Requirement:` line
- **THEN** the change needs a test step

#### Scenario: A removed requirement only
- **WHEN** the change state is `ready`, the change is not recorded as a bug, and the change's only delta spec has a `## REMOVED Requirements` section with one `### Requirement:` line
- **THEN** the change needs no test step, though it needs a contracts round

#### Scenario: A heading with a trailing space
- **WHEN** the change state is `ready`, and the change's only delta spec has the line `## MODIFIED Requirements ` with a trailing space, followed by one `### Requirement:` line
- **THEN** the change needs a test step

#### Scenario: A lets-minimal change
- **WHEN** the change's `.openspec.yaml` says `schema: lets-minimal`, the change state is `ready`, its delta spec adds one requirement, commit `5e1f0aa` carries the trailer `Lets-Step: build-contracts`, no task is ticked, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `test` to `false`

#### Scenario: The command calls openspec only for the state
- **WHEN** the change state is `ready`, and the change needs a test step
- **THEN** the stand-in `openspec` was called only with `instructions apply`

### Requirement: Test's record is the newest test commit after the contracts commit
When the `build-contracts` record is not `null`, the `test` record SHALL be the most recent commit reachable from `HEAD` that meets both of these conditions:

- Its trailers hold `Lets-Step: test`, as `git interpret-trailers --parse` reads the trailers of the commit's message. So the key matches in any case, as Git matches trailer keys, and a trailer whose value is `plan, test` does not count. A line `Lets-Step: test` in any other part of the message SHALL not count.
- It comes after the commit that the `build-contracts` record names: that commit is an ancestor of it, and is not the same commit.

So a change to the plan voids the `test` record whenever it voids the `build-contracts` record, and a new contracts round after a plan change leaves the old test commit before the new contracts commit, where it does not count.

When the `build-contracts` record is `null`, as for a change that needs no contracts round, the `test` record SHALL be the most recent commit reachable from `HEAD` whose trailers hold `Lets-Step: test`, read as above, and whose own tree holds `openspec/changes/<name>/tasks.md`. The tree ties the commit to this change, as for the `build-contracts` record. The record SHALL then be `null` when a commit after it reachable from `HEAD` changes the plan, by the rule that *Build contracts' record is the newest contracts commit since the plan last changed* gives for the contracts commit: a change to a path under `openspec/changes/<name>/` or `docs/decisions/`, where a change to `tasks.md` does not count once that file in `HEAD` holds a ticked task.

Either way, the record SHALL be `null` when no such commit exists, and when that commit itself changes a path under `openspec/changes/<name>/` or `docs/decisions/`, `tasks.md` included. When a Git command that the command runs to read this record fails, the command SHALL exit 4, as for any read that fails, and SHALL not treat the failure as a missing commit. The record holds `commit` and `date`, as every record does.

#### Scenario: A test commit
- **WHEN** commit `5e1f0aa` is the `build-contracts` record's commit, and a later commit `9c0ffee`, authored 2026-12-12, carries the trailer `Lets-Step: test` in its message's last paragraph and changes only `tests/go/records.test.ts`
- **THEN** the `test` record is `{"commit":"9c0ffee","date":"2026-12-12"}`

#### Scenario: No test commit
- **WHEN** the `build-contracts` record is not `null`, and no commit after its commit carries the trailer `Lets-Step: test`
- **THEN** the `test` record is `null`

#### Scenario: No contracts record
- **WHEN** commit `9c0ffee` carries the trailer `Lets-Step: test`, and the `build-contracts` record is `null` because a later commit changed `openspec/changes/lets-go-chore/design.md`
- **THEN** the `test` record is `null`

#### Scenario: A test commit with no contracts round
- **WHEN** no commit carries the trailer `Lets-Step: build-contracts`, commit `9c0ffee`, authored 2026-12-12, carries the trailer `Lets-Step: test`, changes only `tests/go/records.test.ts`, and its tree holds `openspec/changes/lets-go-bug/tasks.md`, and no later commit changes the plan
- **THEN** the `test` record of `lets go records lets-go-bug` is `{"commit":"9c0ffee","date":"2026-12-12"}`

#### Scenario: Another change's test commit with no contracts round
- **WHEN** no commit carries the trailer `Lets-Step: build-contracts`, and the only commit that carries the trailer `Lets-Step: test` has a tree that holds `openspec/changes/other-bug/tasks.md` but no `openspec/changes/lets-go-bug/tasks.md`
- **THEN** the `test` record of `lets go records lets-go-bug` is `null`

#### Scenario: A tick after a test commit with no contracts round
- **WHEN** no commit carries the trailer `Lets-Step: build-contracts`, commit `9c0ffee` carries the trailer `Lets-Step: test` and its tree holds `openspec/changes/lets-go-bug/tasks.md`, and a later commit ticks a task in that file
- **THEN** the `test` record's `commit` is `9c0ffee`

#### Scenario: A test commit before the contracts commit
- **WHEN** commit `9c0ffee` carries the trailer `Lets-Step: test`, a later commit changes `openspec/changes/lets-go-chore/design.md`, and a commit after that, `7c2d9b4`, carries the trailer `Lets-Step: build-contracts`
- **THEN** the `build-contracts` record's `commit` is `7c2d9b4`, and the `test` record is `null`

#### Scenario: A test commit on another branch of history
- **WHEN** the `build-contracts` record's commit is `5e1f0aa`, and the only commit that carries the trailer `Lets-Step: test` is `4b8a1d2`, which a merge brought into the branch from `main` and which does not have `5e1f0aa` as an ancestor
- **THEN** the `test` record is `null`

#### Scenario: The line is not a trailer
- **WHEN** the only commit after the contracts commit whose message holds the line `Lets-Step: test` holds it in a paragraph that another paragraph follows
- **THEN** the `test` record is `null`

#### Scenario: A trailer key in lower case
- **WHEN** commit `9c0ffee`, after the contracts commit, carries the trailer `lets-step: test` in its message's last paragraph
- **THEN** the `test` record's `commit` is `9c0ffee`

#### Scenario: Two test commits
- **WHEN** commits `9c0ffee` and then `3a7e5b1`, both after the contracts commit, carry the trailer `Lets-Step: test`
- **THEN** the `test` record's `commit` is `3a7e5b1`

#### Scenario: The test commit edits the plan
- **WHEN** commit `9c0ffee`, after the contracts commit, carries the trailer `Lets-Step: test` and also changes `openspec/changes/lets-go-chore/specs/go-records/spec.md`
- **THEN** the `test` record is `null`

#### Scenario: A tick after the test commit
- **WHEN** commit `9c0ffee`, after the contracts commit, carries the trailer `Lets-Step: test`, and a later commit ticks a task in `openspec/changes/lets-go-chore/tasks.md`
- **THEN** the `test` record's `commit` is `9c0ffee`

### Requirement: The help says what each record holds
`lets go --help` SHALL name `records`. `lets go records --help` SHALL name the six record keys `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`; say which commit each record names, that the `build-contracts` record is the newest commit with a `Lets-Step: build-contracts` trailer whose tree holds the change's `tasks.md`, since the plan last changed, and that the `test` record is the newest commit with a `Lets-Step: test` trailer that comes after the `build-contracts` record's commit, or, when that record is `null`, the newest such commit whose tree holds the change's `tasks.md`, since the plan last changed; say when a change needs a contracts round, and when it needs a test step, naming `issue_kind: Bug` in `.openspec.yaml` as one reason; name the fields `commit`, `date`, `pr` and `verdict`; and say that a record is `null` when the step left none. It SHALL also name the keys `done`, `disagreements` and `pull-request`; say that `done` maps each step to `true` or `false`; name the entry keys `row` and `found` and the six rows `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review` and `null-record`; cite *Check an earlier review* in the `lets-review-plan` skill as the rule review plan's answer applies; and name the exit codes 0, 2 and 4.

#### Scenario: The group's help
- **WHEN** the user runs `lets go --help`
- **THEN** the output names `questions` and `records`

#### Scenario: The command's help
- **WHEN** the user runs `lets go records --help`
- **THEN** the output names `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `Lets-Step: build-contracts`, `Lets-Step: test`, `ADDED`, `MODIFIED`, `REMOVED`, `issue_kind: Bug`, `.openspec.yaml`, `commit`, `date`, `pr`, `verdict`, `null`, `tasks.md`, `Plan review`, `done`, `disagreements`, `pull-request`, `row`, `found`, `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review`, `null-record`, `Check an earlier review`, `lets-review-plan`, and the exit codes `0`, `2` and `4`
