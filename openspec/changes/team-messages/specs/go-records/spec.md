## ADDED Requirements

### Requirement: A test record is current while the plan and the contracts are the same
The `test` record SHALL be current when it is not `null` and its tests still match the plan that the code must follow:

- With a `build-contracts` record that is not `null`: when the commit of that record is an ancestor of the commit of the `test` record, and is not the same commit. So a new contracts round after a plan change leaves an old test commit before the new contracts commit, where it is not current.
- With a `null` `build-contracts` record, as for a change that needs no contracts round: when no commit after the commit of the `test` record changes the plan, by the rule that *Build contracts' record is the newest contracts commit since the plan last changed* gives for the contracts commit.

Only the `done` answer of test SHALL use this rule. The `test` record, and who may change the tests that it names, SHALL NOT depend on it.

#### Scenario: A plan change before the first ticked task
- **WHEN** the change needs a test step, commit `9c0ffee` is the `test` record's commit, no task is ticked, and a later commit changes `openspec/changes/lets-go-chore/specs/go-records/spec.md`
- **THEN** the `test` record's `commit` is still `9c0ffee`, and `done` maps `test` to `false`

#### Scenario: A test commit after the contracts commit
- **WHEN** the change needs a test step, the `build-contracts` record's commit is `5e1f0aa`, the later commit `9c0ffee` is the `test` record's commit, and no task is ticked
- **THEN** `done` maps `test` to `true`

## MODIFIED Requirements

### Requirement: Test's record is the newest test commit of the change
The `test` record SHALL be the most recent commit reachable from `HEAD` that meets both of these conditions:

- Its trailers hold `Lets-Step: test`, as `git interpret-trailers --parse` reads the trailers of the commit's message. So the key matches in any case, as Git matches trailer keys, and a trailer whose value is `plan, test` does not count. A line `Lets-Step: test` in any other part of the message SHALL not count.
- Its own tree holds `openspec/changes/<name>/tasks.md`. The tree ties the commit to this change, as for the `build-contracts` record.

The tests of the test writer stay its own for as long as the branch holds its test commit. So no later commit SHALL void the record: neither a change to the plan nor a new contracts commit. Whether the test step must run again is a different question, which *A test record is current while the plan and the contracts are the same* answers.

The record SHALL be `null` when no such commit exists, and when that commit itself changes a path under `openspec/changes/<name>/` or `docs/decisions/`, `tasks.md` included. When a Git command that the command runs to read this record fails, the command SHALL exit 4, as for any read that fails, and SHALL not treat the failure as a missing commit. The record holds `commit` and `date`, as every record does.

#### Scenario: A test commit
- **WHEN** commit `5e1f0aa` is the `build-contracts` record's commit, and a later commit `9c0ffee`, authored 2026-12-12, carries the trailer `Lets-Step: test` in its message's last paragraph and changes only `tests/go/records.test.ts`
- **THEN** the `test` record is `{"commit":"9c0ffee","date":"2026-12-12"}`

#### Scenario: No test commit
- **WHEN** the `build-contracts` record is not `null`, and no commit after its commit carries the trailer `Lets-Step: test`
- **THEN** the `test` record is `null`

#### Scenario: No contracts record
- **WHEN** commit `9c0ffee` carries the trailer `Lets-Step: test`, no task is ticked, and the `build-contracts` record is `null` because a later commit changed `openspec/changes/lets-go-chore/design.md`
- **THEN** the `test` record's `commit` is `9c0ffee`, and `done` maps `test` to `false`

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
- **WHEN** commit `9c0ffee` carries the trailer `Lets-Step: test`, a later commit changes `openspec/changes/lets-go-chore/design.md`, a commit after that, `7c2d9b4`, carries the trailer `Lets-Step: build-contracts`, and no task is ticked
- **THEN** the `build-contracts` record's `commit` is `7c2d9b4`, the `test` record's `commit` is `9c0ffee`, and `done` maps `test` to `false`

#### Scenario: A test commit on another branch of history
- **WHEN** the only commit that carries the trailer `Lets-Step: test` is `4b8a1d2`, which a merge brought into the branch from `main`, and whose tree does not hold `openspec/changes/lets-go-chore/tasks.md`
- **THEN** the `test` record is `null`

#### Scenario: A plan change after the first ticked task
- **WHEN** commit `9c0ffee`, after the contracts commit, carries the trailer `Lets-Step: test`, a later commit ticks a task, and a commit after that changes `openspec/changes/lets-go-chore/design.md`
- **THEN** the `build-contracts` record is `null`, the `test` record's `commit` is `9c0ffee`, and `done` maps `test` to `true`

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

### Requirement: A step entry says whether the run has settled the step
When the repository root that `lets go records <name>` runs in holds the pointer `.workspace/lets-go/goal.json`, and the record it names is `open`, an entry's `settled` SHALL be `true` when the record holds a session whose label is the entry's `session`, that ended with a `done` report, and whose end is confirmed as `done`, as *A step settles once its end is confirmed* says. In every other case `settled` SHALL be `false`: with no pointer, with a record that is `none` or `closed`, for a step whose last session ended `failed` or `needs-input`, and for a step that no session of the record ran. Once the entry is settled, a later session with its label that got a message SHALL NOT change `settled`, whatever its outcome: it answers a message, and is no new round of the step. `settled` SHALL NOT change `done` or `line`: the records in Git and GitHub still decide which step is done.

#### Scenario: Review plan settled in an earlier run
- **WHEN** the open record of 442 holds `assignment-record-review-plan` as ended `done` and confirmed, and the build step has since made review plan's `done` `false`
- **THEN** `lets go records assignment-record` prints the review plan entry with `"done":false` and `"settled":true`

#### Scenario: A finished run
- **WHEN** the record of 442 is `closed`, and holds `assignment-record-plan` as ended `done` and confirmed
- **THEN** `lets go records assignment-record` prints the plan entry with `"settled":false`

#### Scenario: Outside a run
- **WHEN** the checkout holds no `.workspace/lets-go/goal.json`
- **THEN** every entry of `steps` holds `"settled":false`

#### Scenario: A message after the step settled
- **WHEN** the open record holds `lets-go-chore-test` as ended `done` and confirmed, a later assignment of `lets-go-chore-test` got the message `3f2a9c1d` and ended with a `needs-input` report, and a change to the plan has made the `done` of test `false`
- **THEN** `lets go records lets-go-chore` prints the test entry with `"done":false` and `"settled":true`

#### Scenario: A step that finishes with a message
- **WHEN** the only confirmed end of `lets-go-chore-build` is of a session that got the message `77b0c1e2`, and that ended `done`
- **THEN** `lets go records lets-go-chore` prints the build entry with `"settled":true`

### Requirement: A step settles once its end is confirmed
The first `lets go records <name>` call after a session of an entry ends with a `done` report SHALL record in the open record whether that step's `done` is `true` in its own output. The end is confirmed as `done` when it is `true`, and as not done when it is `false`; a later call SHALL NOT change it. A session that ended with any other outcome SHALL get no confirmation. Neither SHALL a session that got a message after the step had settled. The call SHALL write nothing else to the record, and SHALL write nothing when there is no pointer or the record is not `open`.

#### Scenario: The check passes
- **WHEN** `assignment-record-plan` ended `done`, and the next `lets go records assignment-record` finds plan's `done` `true`
- **THEN** that call prints the plan entry with `"settled":false`, and the call after it prints `"settled":true`

#### Scenario: The check fails
- **WHEN** `assignment-record-plan` ended `done`, and the next `lets go records assignment-record` finds plan's `done` `false`
- **THEN** every later call prints the plan entry with `"settled":false`, even when plan's `done` becomes `true`

#### Scenario: A message session after the step settled
- **WHEN** `lets-go-chore-test` settled, a later session with that label got a message and ended `done`, and the next `lets go records lets-go-chore` finds the `done` of test `false`
- **THEN** that call writes nothing to the record, and prints the test entry with `"settled":true`

### Requirement: The done key says whether each step is done
The `done` key SHALL hold an object with the keys `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`, in this order. Each SHALL be `true` when that step is done and `false` when it is not. In these requirements, an archive folder is a folder in `openspec/changes/archive/` in the working tree whose whole name is a date as `YYYY-MM-DD`, a hyphen, and `<name>`. One such folder or more counts. The change state is the `state` that `openspec instructions apply --change <name> --json` prints. The command SHALL run that command at most once, and only when `openspec/changes/<name>/` exists and no archive folder does. The first of these that matches SHALL decide:

1. When an archive folder exists, every step SHALL be done.
2. When `openspec/changes/<name>/` does not exist, no step SHALL be done.
3. Otherwise plan SHALL be done when the change state is `ready` or `all_done`, and not done when it is `blocked`. Build contracts SHALL be done when the change state is `all_done`; when it is `ready` and the change needs no contracts round, as *A change needs a contracts round when its delta specs add, change or remove a requirement* says; and when it is `ready` and the `build-contracts` record is not `null`. It SHALL not be done when the change state is `blocked`, or when it is `ready`, the change needs a contracts round and the record is `null`. Test SHALL be done when the change state is `all_done`; when it is `ready` and the change needs no test step, as *A change needs a test step when its delta specs add, change or remove a requirement* says; when it is `ready` and `openspec/changes/<name>/tasks.md` in `HEAD` holds a ticked task, a line that starts `- [x] `; and when it is `ready` and the `test` record is current, as *A test record is current while the plan and the contracts are the same* says. It SHALL not be done when the change state is `blocked`, or when it is `ready`, the change needs a test step, no task is ticked and the record is not current. Build SHALL be done when the change state is `all_done`, and not done when it is `blocked` or `ready`. Review build SHALL not be done.

Review plan's answer SHALL follow *Review plan's done answer applies Check an earlier review* after rules 1 and 2.

#### Scenario: No change folder
- **WHEN** the branch `lets-go-chore` has no `openspec/changes/lets-go-chore/` folder and no archive folder
- **THEN** `done` maps `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build` to `false`, and the stand-in `openspec` was not called

#### Scenario: A plan in progress
- **WHEN** `openspec/changes/lets-go-chore/` exists and the change state is `blocked`
- **THEN** `done` maps `plan`, `build-contracts`, `test` and `build` to `false`

#### Scenario: A ready plan
- **WHEN** the change state is `ready`
- **THEN** `done` maps `plan` to `true`, and `build` and `review-build` to `false`

#### Scenario: Every task ticked
- **WHEN** the change state is `all_done`, and no archive folder exists
- **THEN** `done` maps `plan`, `build-contracts`, `test` and `build` to `true`, and `review-build` to `false`, whether or not a commit carries a `Lets-Step: build-contracts` or a `Lets-Step: test` trailer

#### Scenario: An archived change
- **WHEN** `openspec/changes/archive/2026-11-04-lets-go-chore/` exists, and `openspec/changes/lets-go-chore/` does not
- **THEN** `done` maps all six keys to `true`, and the stand-in `openspec` was not called

#### Scenario: A name that ends another change's name
- **WHEN** the change is `go-chore`, the archive holds `2026-11-04-lets-go-chore` and no folder `<YYYY-MM-DD>-go-chore`, and `openspec/changes/go-chore/` does not exist
- **THEN** `lets go records go-chore` maps `plan` to `false`

#### Scenario: Two archive folders
- **WHEN** the archive holds both `2026-11-06-lets-go-chore` and `2026-11-09-lets-go-chore`
- **THEN** `done` maps all six keys to `true`, the `review-build` record is `null`, and `disagreements` holds a `null-record` entry whose `found` names `review-build`

#### Scenario: A ready plan that needs a contracts round
- **WHEN** the change state is `ready`, `HEAD` holds `openspec/changes/lets-go-chore/specs/go-records/spec.md` with an `## ADDED Requirements` section that holds one `### Requirement:` line, and no commit carries a `Lets-Step: build-contracts` trailer
- **THEN** `done` maps `plan` to `true`, and `build-contracts`, `test` and `build` to `false`

#### Scenario: A ready plan after the contracts round
- **WHEN** the change of the scenario above gains commit `5e1f0aa`, which carries the trailer `Lets-Step: build-contracts`, and no commit after it changes the plan
- **THEN** `done` maps `build-contracts` to `true`, and `test` and `build` to `false`

#### Scenario: A ready plan that needs no contracts round
- **WHEN** the change state is `ready`, the change's `.openspec.yaml` says `skip_specs: true`, and `HEAD` holds no file under `openspec/changes/lets-go-chore/specs/`
- **THEN** `done` maps `build-contracts` and `test` to `true`, the `build-contracts` and `test` records are `null`, and `disagreements` holds no `null-record` entry that names `build-contracts` or `test`

#### Scenario: A change partly built before contracts rounds existed
- **WHEN** the change state is `ready`, `openspec/changes/lets-go-chore/tasks.md` in `HEAD` holds one ticked task and one unticked task, the change's delta specs hold a `## MODIFIED Requirements` section with one requirement, and no commit carries a `Lets-Step: build-contracts` trailer
- **THEN** `done` maps `build-contracts` to `false`

#### Scenario: A ready plan after the test step
- **WHEN** the change of *A ready plan after the contracts round* gains commit `9c0ffee`, after `5e1f0aa`, which carries the trailer `Lets-Step: test`, and no task is ticked
- **THEN** `done` maps `build-contracts` and `test` to `true`, and `build` to `false`

#### Scenario: A ready plan whose delta specs only remove a requirement
- **WHEN** the change state is `ready`, the change's only delta spec has a `## REMOVED Requirements` section with one `### Requirement:` line, commit `5e1f0aa` carries the trailer `Lets-Step: build-contracts`, no task is ticked, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `build-contracts` to `true` and `test` and `build` to `false`, and the `test` record is `null`

#### Scenario: A task ticked before the test step
- **WHEN** the change state is `ready`, the change's delta specs add a requirement, commit `5e1f0aa` carries the trailer `Lets-Step: build-contracts`, `openspec/changes/lets-go-chore/tasks.md` in `HEAD` holds one ticked task and one unticked task, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `test` to `true` and `build` to `false`, and the `test` record is `null`

### Requirement: The help says what each record holds
`lets go --help` SHALL name `records`. `lets go records --help` SHALL name the six record keys `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`; say which commit each record names, that the `build-contracts` record is the newest commit with a `Lets-Step: build-contracts` trailer whose tree holds the change's `tasks.md`, since the plan last changed, and that the `test` record is the newest commit with a `Lets-Step: test` trailer whose tree holds the change's `tasks.md`, also after the plan changed; say when a `test` record is current; say when a change needs a contracts round, and when it needs a test step, naming `issue_kind: Bug` in `.openspec.yaml` as one reason; name the fields `commit`, `date`, `pr` and `verdict`; and say that a record is `null` when the step left none. It SHALL also name the keys `done`, `steps`, `disagreements` and `pull-request`; say that `done` maps each step to `true` or `false`; name the entry keys `step`, `done`, `skill`, `for`, `session`, `line` and `settled` of the `steps` key, say that `line` is the step's `Skipped` line, or `null` when the step is not done or a value that the line needs is `null`, and say that `settled` comes from the assignment record; name the entry keys `row` and `found` and the six rows `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review` and `null-record`; cite *Check an earlier review* in the `lets-review-plan` skill as the rule review plan's answer applies; and name the exit codes 0, 2 and 4.

#### Scenario: The group's help
- **WHEN** the user runs `lets go --help`
- **THEN** the output names `questions` and `records`

#### Scenario: The command's help
- **WHEN** the user runs `lets go records --help`
- **THEN** the output names `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `Lets-Step: build-contracts`, `Lets-Step: test`, `ADDED`, `MODIFIED`, `REMOVED`, `issue_kind: Bug`, `.openspec.yaml`, `commit`, `date`, `pr`, `verdict`, `null`, `tasks.md`, `Plan review`, `done`, `steps`, `skill`, `for`, `session`, `line`, `settled`, `assignment record`, `Skipped plan:`, `disagreements`, `pull-request`, `row`, `found`, `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review`, `null-record`, `Check an earlier review`, `lets-review-plan`, and the exit codes `0`, `2` and `4`

### Requirement: An archive commit and its exact revert change no plan
The archive commit of a change SHALL be a commit that deletes `openspec/changes/<name>/tasks.md` and adds `tasks.md` in a folder of `openspec/changes/archive/` whose whole name is a date as `YYYY-MM-DD`, a hyphen, and `<name>`. Its exact revert SHALL be the first later commit that undoes it: both commits change the same paths, and for each path the content before and after is swapped.

- **For the plan:** the two commits are compared only on the paths under `openspec/changes/<name>/` and `docs/decisions/`. When the revert is exact there, neither commit SHALL count as a change to the plan. This holds for review plan's `done` answer, for the `build-contracts` record, for whether the `test` record is current, for `planning`, and for the recorded choice of the plan review.
- **For the other paths:** the two commits are compared on every path. When the revert is exact there, neither commit SHALL count for `other` or for the recorded choice of the code review.

A revert that also changes a file of the plan is not exact for the plan, so both commits SHALL count. An archive commit with no exact revert SHALL count. A change can be archived and reopened more than once: each revert SHALL belong to one archive commit only.

#### Scenario: A reopened change keeps its plan review
- **WHEN** the **Plan review** section says `Reviewed: 7d16565` and `- **Verdict:** APPROVE`, a later commit archives the change `lets-go-chore`, and `git revert` of that commit follows
- **THEN** `done` maps `review-plan` to `true`, and the `plan-review` entry holds `"planning":[]` and `"due":false`

#### Scenario: A revert that also changes the plan
- **WHEN** the revert commit of the scenario above also changes `openspec/changes/lets-go-chore/design.md`
- **THEN** `done` maps `review-plan` to `false`, and `planning` holds `openspec/changes/lets-go-chore/design.md`

#### Scenario: A revert that also changes a plan file with a non-ASCII name
- **WHEN** the change holds `openspec/changes/lets-go-chore/specs/café/spec.md`, and the revert commit of the archive also changes that file and no other file of the plan
- **THEN** `done` maps `review-plan` to `false`, and `planning` holds `openspec/changes/lets-go-chore/specs/café/spec.md`

#### Scenario: A revert that also changes code
- **WHEN** the revert commit restores each plan file as it was, and also changes `lets/src/go/records.ts`
- **THEN** `done` maps `review-plan` to `true`, and the `other` list of `code-review` holds `lets/src/go/records.ts`

#### Scenario: A change reopened twice
- **WHEN** after the reviewed commit the change is archived, reverted, archived again and reverted again, each time with `git revert`, and no other commit follows
- **THEN** `done` maps `review-plan` to `true`

#### Scenario: A plan edit after the revert
- **WHEN** the change is archived and reverted, and a later commit that no review names changes `openspec/changes/lets-go-chore/design.md`
- **THEN** `done` maps `review-plan` to `false`, and `planning` is `["openspec/changes/lets-go-chore/design.md"]`

## RENAMED Requirements

- FROM: `### Requirement: Test's record is the newest test commit after the contracts commit`
- TO: `### Requirement: Test's record is the newest test commit of the change`
