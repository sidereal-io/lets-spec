## ADDED Requirements

### Requirement: The contracts round stops after the contracts
`skills/lets-build/SKILL.md` SHALL have a section for the contracts round. It SHALL apply only when the step prompt says to invoke `lets-build` in its contracts round. In that round, the build agent SHALL run the apply as usual through Phase 1 only, SHALL write no test and no task's code, and SHALL tick no task, not even a shared-contracts task. It SHALL commit the contracts in exactly one commit. When Phase 1 changes no file, that commit SHALL be empty, and its message SHALL say that the specs are the only contracts. Without the contracts round in the prompt, `lets-build` SHALL build the change as before: contracts, then failing tests, then the code.

#### Scenario: A contracts round with new entry points
- **WHEN** a build agent runs `lets-build` with a prompt that says to invoke it in its contracts round, and Phase 1 adds two type signatures and a stub
- **THEN** the round makes exactly one commit, holding those contracts, and adds no test file and no task's code

#### Scenario: The contracts round ticks no task
- **WHEN** a change's tasks.md holds two shared-contracts tasks and one behavior task, and a build agent runs its contracts round
- **THEN** the round's commit changes no line of tasks.md, and all three tasks are still unticked

#### Scenario: A contracts round with nothing to write
- **WHEN** a build agent runs the contracts round on a change whose specs are its only contracts
- **THEN** the round makes exactly one empty commit, and its message says the specs are the only contracts

#### Scenario: A build run alone
- **WHEN** someone runs `lets-build` on a `lets-standard` change outside `lets-go`, with no prompt that names the contracts round, and the pull request has no **Tests** section
- **THEN** the build agent writes the contracts, then the failing tests, then the code, as before

### Requirement: The contracts round records its commit
At the end of the contracts round, the build agent SHALL push the branch, so that the commit it names is on the remote. Then it SHALL make sure the branch's pull request body has a line `## Tests`, adding it at the end of the body when it is missing. The line after it SHALL be `Contracts: <sha>`, the short hash of the round's commit. When a `Contracts: ` line is already in the section, the build agent SHALL replace it, and SHALL remove from the section the two lines a test step writes, those that start `Tests: ` and `- **Test writer:** `, because tests written against the old contracts no longer count as the change's tests. It SHALL also remove every line in the section that starts `- **Held deviation:** `, because those notes belong to an older round, before it writes any of its own. When the round holds a `## Deviations Ledger` note from Phase 1, which the apply instruction keeps out of tasks.md until the first Phase 3 commit, it SHALL add the note to the section as a line that starts `- **Held deviation:** `. It SHALL leave every other line of the body as it was. Then it SHALL stop with a `done` report. The build round that writes the code SHALL move each `- **Held deviation:** ` note into `## Deviations Ledger` with its first commit that ticks a task, and then remove the line from the section, as *The builder keeps a test writer's tests* says.

#### Scenario: The first contracts round
- **WHEN** the contracts round commits `4e1a2b3`, and pull request #167's body has no `## Tests` line
- **THEN** the body ends with a `## Tests` line, then a `Contracts: 4e1a2b3` line, and every line it held before is unchanged

#### Scenario: A deviation found in the contracts round
- **WHEN** the contracts round records a small departure from the plan during Phase 1
- **THEN** it commits no edit to tasks.md for it, the **Tests** section gains a line that starts `- **Held deviation:** ` with the note, and the code round's first commit that ticks a task adds the note under `## Deviations Ledger` and the section no longer holds that line

#### Scenario: A contracts round run again
- **WHEN** the body's **Tests** section already holds `Contracts: 1111111`, and the round commits `4e1a2b3`
- **THEN** the section holds `Contracts: 4e1a2b3` and no `Contracts: 1111111`

#### Scenario: A contracts round run again after the test step
- **WHEN** the body's **Tests** section holds `Contracts: 1111111`, `Tests: 9c0ffee` and `- **Test writer:** gpt/gpt-6-luna`, and the round commits `4e1a2b3`
- **THEN** the section holds `Contracts: 4e1a2b3`, and no line that starts `Tests: ` or `- **Test writer:** `

#### Scenario: A contracts round run again with an old held note
- **WHEN** the body's **Tests** section holds `Contracts: 1111111` and `- **Held deviation:** 2026-12-10: renamed a type`, and the round commits `4e1a2b3` and holds no note of its own
- **THEN** the section holds `Contracts: 4e1a2b3`, and no line that starts `- **Held deviation:** `

#### Scenario: The commit is pushed first
- **WHEN** the contracts round has committed `4e1a2b3`
- **THEN** the build agent pushes the branch before it writes `Contracts: 4e1a2b3` in the pull request body

### Requirement: The builder keeps a test writer's tests
The apply instruction of `lets-standard` SHALL say what the build agent does when `lets go records <name>` prints a `test` record that is not `null`, because a test writer, running the `lets-test` skill, then wrote the change's tests. `lets go records` reads that record from the **Tests** section's `Tests: ` line, and makes it `null` in the cases *Test's record comes from the Tests section* in the `go-records` capability lists, such as a `Tests: ` line whose commit is not an ancestor of `HEAD`. A `Tests: ` line in the body with a `null` `test` record SHALL not turn these rules on: the build then writes its own Phase 2 tests, as without a test writer. The instruction SHALL name the `lets-test` skill there. The test writer's tests are every test that the commit the `test` record names adds or changes.

- It SHALL skip Phase 2: the commit the `test` record names holds the change's tests.
- In its first commit that ticks a task, it SHALL tick the shared-contracts tasks, which the contracts round left unticked, and move each `- **Held deviation:** ` note from the **Tests** section into `## Deviations Ledger`, then remove that line from the section. That commit SHALL be its first Phase 3 commit that holds a task's code or, when every task is a shared-contracts task, a commit of its own that holds only those edits to tasks.md. Until that commit, it SHALL commit no edit to tasks.md, because before a task is ticked `lets-go` reads an edit to tasks.md as a change to the plan. When a resumed build finds a `- **Held deviation:** ` line whose note is already under `## Deviations Ledger`, as when the session that moved it stopped before it edited the pull request body, it SHALL remove that line from the section.
- It SHALL tick a behavior task when the test writer's tests for the requirements that task builds pass after the task's code. It SHALL write the command it ran as the tick's evidence, even when that command differs from the task's planned verify command, and SHALL not edit the planned command. A run that executes no test SHALL never count as a pass, even when it exits 0.
- It SHALL never change, delete or weaken one of those tests on its own judgment. The Phase 3 rule that lets the build agent fix a mistake in a test it wrote SHALL not cover them.
- When it thinks one of those tests is wrong, or finds a requirement in the change's specs with new or changed behavior and no test, it SHALL stop with a `needs-input` report that names the test or the requirement and the spec scenario it reads against. That question SHALL carry no recommendation, so that `lets-go` puts it to the user at either question mode. A requirement that the message of the commit the `test` record names lists as having no test, because no test can check its wording, SHALL not count as a requirement with no test.
- When a resumed build's answer approves a change to the tests, and the answer does not end with `(lets-go accepted the step's recommendation; the user did not decide)`, it SHALL make only the change the answer states, in a commit of its own whose message starts `test:`. When a task is already ticked, that commit SHALL record the change under `## Deviations Ledger` in tasks.md. When no task is ticked yet, the commit SHALL change no line of tasks.md, and the build agent SHALL add the note to the **Tests** section as a line that starts `- **Held deviation:** `, for its first commit that ticks a task to move into the ledger.
- When the answer ends with that marker, it SHALL change no test, and SHALL stop with a `failed` report whose reason names the test and says that `lets-go` accepted a recommendation the question should not have had. It SHALL not ask the question again, because `lets-go` stops when a step asks a settled question again.

The apply instruction of `lets-minimal` SHALL not change.

#### Scenario: A build after the test step
- **WHEN** a build agent builds a `lets-standard` change for which `lets go records` prints a `test` record whose commit is `9c0ffee`
- **THEN** the apply instruction tells it to write no Phase 2 tests and to go on to Phase 3

#### Scenario: A tests line the branch no longer holds
- **WHEN** a build agent builds a `lets-standard` change whose pull request's **Tests** section holds `Tests: 9c0ffee`, the branch was reset to the commit before `9c0ffee`, and `lets go records` so prints a `null` `test` record
- **THEN** the apply instruction tells it to write and commit its own Phase 2 tests, as on a build with no test writer

#### Scenario: A test the builder thinks is wrong
- **WHEN** a build agent's code returns 41 where a test in commit `9c0ffee` expects 42, and the build agent thinks the spec means 41
- **THEN** the apply instruction tells it to stop with a `needs-input` report that names the test and the spec scenario, and forbids changing the test

#### Scenario: A requirement with no test
- **WHEN** a build agent finds that a requirement in the change's specs has no test in commit `9c0ffee`
- **THEN** the apply instruction tells it to stop with a `needs-input` report that names the requirement, and not to write the test itself

#### Scenario: A requirement the test writer listed as wording
- **WHEN** a requirement in the change's specs has no test in commit `9c0ffee`, and that commit's message names it as a requirement about wording that no test can check
- **THEN** the apply instruction tells the build agent not to stop for that requirement

#### Scenario: A tick on the test writer's tests
- **WHEN** a behavior task's planned verify command names `tests/go/walk.test.ts`, the test writer put the tests for the requirement that task builds in `tests/go/rows.test.ts`, and those tests pass after the task's code
- **THEN** the apply instruction tells the build agent to tick the task with the command it ran on `tests/go/rows.test.ts` as the evidence, and to leave the planned verify command as it is

#### Scenario: A run that executes no test
- **WHEN** a behavior task's verify command uses a test-name pattern that matches none of the test writer's tests, so it runs no test and exits 0
- **THEN** the apply instruction tells the build agent that the run is not a pass, and the task stays unticked

#### Scenario: A held line already in the ledger
- **WHEN** a resumed build finds the **Tests** section's line `- **Held deviation:** 2026-12-10: renamed a type`, and tasks.md's `## Deviations Ledger` already holds that note
- **THEN** the apply instruction tells the build agent to remove the line from the section, and not to add the note to the ledger again

#### Scenario: The user approves a change
- **WHEN** a resumed build's answer says to change a test's expected value from 42 to 41, and one task is already ticked
- **THEN** the apply instruction tells the build agent to make only that change, in its own commit whose message starts `test:`, and to record it under `## Deviations Ledger` in that commit

#### Scenario: The user approves a change before any task is ticked
- **WHEN** a resumed build's answer says to change a test's expected value from 42 to 41, and no task is ticked yet
- **THEN** the apply instruction tells the build agent to make only that change, in its own commit whose message starts `test:` and that changes no line of tasks.md, to add the note to the **Tests** section as a line that starts `- **Held deviation:** `, and to move the note into `## Deviations Ledger` with its first commit that ticks a task

#### Scenario: The question carries no recommendation
- **WHEN** a build agent stops because it thinks a test in commit `9c0ffee` is wrong
- **THEN** the apply instruction tells it to give that question no recommendation

#### Scenario: An answer lets-go accepted for the user
- **WHEN** a resumed build's answer says to change a test's expected value from 42 to 41, and ends with `(lets-go accepted the step's recommendation; the user did not decide)`
- **THEN** the apply instruction tells the build agent to change no test, and to stop with a `failed` report whose reason names the test and says that `lets-go` accepted a recommendation the question should not have had, and not with a `needs-input` report

#### Scenario: The code round ticks the shared-contracts tasks
- **WHEN** a build agent builds a `lets-standard` change for which `lets go records` prints a `test` record whose commit is `9c0ffee`, with one unticked shared-contracts task and two behavior tasks
- **THEN** the apply instruction tells it to tick the shared-contracts task in its first Phase 3 commit that holds a task's code

#### Scenario: Every task is a shared-contracts task
- **WHEN** a build agent builds a `lets-standard` change for which `lets go records` prints a `test` record whose commit is `9c0ffee`, its pull request's **Tests** section holds `- **Held deviation:** 2026-12-10: renamed a type`, and every task is an unticked shared-contracts task
- **THEN** the apply instruction tells it to make one commit that ticks every task and adds the note under `## Deviations Ledger`, and to remove the `- **Held deviation:** ` line from the section

#### Scenario: The instruction names the test writer's skill
- **WHEN** a reader reads the apply instruction of `lets-standard`
- **THEN** its rules for a test writer's tests name the `lets-test` skill

#### Scenario: The minimal apply instruction
- **WHEN** a reader reads the apply instruction of `lets-minimal`
- **THEN** it does not mention a **Tests** section or a `Tests: ` line

## MODIFIED Requirements

### Requirement: Commit the contracts, then the failing tests, then each task's code

Both apply instructions SHALL tell the build agent to commit in this
pattern:

- one commit for all Phase 1 contracts, with the ticks of the
  shared-contracts tasks;
- one `test:` commit for all Phase 2 tests, which fail;
- one commit per task in Phase 3, holding that task's code and its tick.

A phase that changes no file SHALL make no commit, with two exceptions on
`lets-standard`. The contracts round always makes its one commit, empty
when Phase 1 changes no file, as *The contracts round stops after the
contracts* says. When a test writer wrote the change's tests, the build
makes no Phase 2 commit, as *The builder keeps a test writer's tests*
says. In the contracts round, the contracts commit holds no tick: the
code round ticks the shared-contracts tasks in its first commit that
ticks a task, as *The builder keeps a test writer's tests* says. On
`lets-standard`, the apply instruction SHALL tell the build agent to
hold a `## Deviations Ledger` note from Phase 1 or Phase 2 until the
first Phase 3 commit, or, after a test step, until the code round's
first commit that ticks a task,
because before a task is ticked `lets-go` reads an edit to tasks.md as a
change to the plan. When the build agent stops before then, it SHALL put the
held note in what it tells the user.

#### Scenario: A change with shared contracts and three behavior tasks
- **WHEN** a build agent builds a change with one shared-contracts task and three behavior tasks
- **THEN** the apply instruction asks for five commits: one for the contracts, one `test:` commit for the three tests, and one for each behavior task's code

#### Scenario: A chore with no behavior to test
- **WHEN** a build agent builds a change whose tasks add no black-box or invariant test
- **THEN** the apply instruction asks for no Phase 2 commit

#### Scenario: The failing tests are committed
- **WHEN** a build agent has written every Phase 2 test
- **THEN** the apply instruction tells it to run them, to check that each fails because the behavior it checks is missing, and to commit them in one `test:` commit while they fail

#### Scenario: A departure found in Phase 1
- **WHEN** a build agent on a `lets-standard` change records a small departure from the plan during Phase 1
- **THEN** the apply instruction tells it to commit the `## Deviations Ledger` note with the first Phase 3 commit, not with the contracts

#### Scenario: A stop before Phase 3 with a held note
- **WHEN** a build agent on a `lets-standard` change holds a `## Deviations Ledger` note from Phase 1 and then stops in Phase 2 to ask the user
- **THEN** the apply instruction tells it to put the note in what it tells the user

#### Scenario: An empty contracts round
- **WHEN** a build agent runs the contracts round on a `lets-standard` change, and Phase 1 changes no file
- **THEN** the round makes one empty commit, though the phase changed no file

#### Scenario: A code round after the test step
- **WHEN** a build agent builds a `lets-standard` change for which `lets go records` prints a `test` record whose commit is `9c0ffee`, with three behavior tasks
- **THEN** the apply instruction asks for no Phase 2 commit, and one commit for each behavior task's code

### Requirement: Check requirement coverage per task, and in full at the end

Both apply instructions SHALL say that, when a task ends, the skill's
requirement-coverage check covers only the spec requirements that task
builds. The integration task, which runs last, SHALL check that every
requirement in the change's specs has at least one black-box or invariant
test. On `lets-standard`, when a test writer wrote the change's tests, as
*The builder keeps a test writer's tests* says, both checks SHALL skip
each requirement that the message of the commit the `test` record names
lists as a requirement about wording that no test can check.

#### Scenario: A task covers some requirements
- **WHEN** a build agent finishes a task that builds two of the change's five requirements
- **THEN** the apply instruction asks it to check that those two have a black-box or invariant test, and not the other three

#### Scenario: The integration task ends
- **WHEN** a build agent finishes the integration task
- **THEN** the apply instruction asks it to check that every requirement in the change's specs has a black-box or invariant test

#### Scenario: A requirement the test writer listed as wording at the end
- **WHEN** a build agent finishes the integration task of a `lets-standard` change, the `test` record names commit `9c0ffee`, and that commit's message lists one of the change's five requirements as a requirement about wording that no test can check
- **THEN** the apply instruction asks it to check that the other four have a black-box or invariant test, and not to stop for the fifth

#### Scenario: A task that builds a requirement listed as wording
- **WHEN** a build agent finishes a task that builds two requirements, and the message of commit `9c0ffee`, which the `test` record names, lists one of them as a requirement about wording that no test can check
- **THEN** the apply instruction asks it to check that the other one has a black-box or invariant test

### Requirement: Tick a task when its test passes after its code

Both apply instructions SHALL tell the build agent to tick a behavior task
only when its black-box or invariant test passes after Phase 3 has written
the task's code. A task in the shared-contracts section SHALL be ticked in
Phase 1, when the project's static check passes on its contracts, except
when the build runs in two rounds on `lets-standard`. Then the contracts
round SHALL tick no task, as *The contracts round stops after the
contracts* says, and the code round SHALL tick the shared-contracts tasks
in its first commit that ticks a task, as *The builder keeps a test
writer's tests* says. In that code round, a behavior task SHALL be
ticked when the test writer's tests for the requirements it builds
pass, with the command the build agent ran as the evidence, as the same
requirement says. In Phase 3, the skill's last exit criterion, that
the full test suite passes, SHALL allow the failing Phase 2 tests of tasks
not yet built, and the failing tests of a test writer for tasks not yet
built; the integration task SHALL run the full suite with every test
passing.

#### Scenario: Later tasks' tests still fail
- **WHEN** a build agent finishes the first of three behavior tasks in Phase 3, its own test passes, and the Phase 2 tests of the other two still fail
- **THEN** the apply instruction tells it that the full test suite may still hold those failing tests, so it ticks and commits the first task

#### Scenario: A behavior task's test passes in Phase 3
- **WHEN** a build agent finishes a behavior task's code in Phase 3 and the task's verify command passes
- **THEN** the apply instruction tells it to tick the task, with the evidence on the same line

#### Scenario: A behavior task in the code round
- **WHEN** a build agent finishes a behavior task's code in a `lets-standard` code round, and the test writer's tests for the requirements that task builds pass
- **THEN** the apply instruction tells it to tick the task, with the command it ran as the evidence on the same line

#### Scenario: A behavior task's test fails in Phase 2
- **WHEN** a build agent has written a behavior task's test in Phase 2 and the test fails, as it must
- **THEN** the apply instruction tells it to leave the task unticked

#### Scenario: A shared-contracts task
- **WHEN** a build agent finishes a shared-contracts task in Phase 1 of a build that runs in one session, and the project's static check passes
- **THEN** the apply instruction tells it to tick the task in Phase 1

#### Scenario: A shared-contracts task in two rounds
- **WHEN** a `lets-standard` change has one shared-contracts task and two behavior tasks, its contracts round has committed, and `lets go records` prints a `test` record whose commit is `9c0ffee`
- **THEN** the shared-contracts task is still unticked when the code round starts, and the apply instruction tells the build agent to tick it in the code round's first commit that ticks a task

### Requirement: Describe the build's order the same way everywhere

`skills/lets-build/SKILL.md` and the README's `lets-build` row SHALL
describe the build as contracts first, then failing tests, then code. On
the `standard` flow, the README's *Building* cell and its apply stage's
row SHALL say that the build writes the contracts, then a test writer
writes the failing tests, then the build writes the code. On the
`minimal` flow, the *Building* cell SHALL say contracts, then failing
tests, then code. None of them SHALL say the build makes one commit per
task.

#### Scenario: The build skill describes the order
- **WHEN** a reader opens `skills/lets-build/SKILL.md`
- **THEN** its description and its Apply section say the build writes the contracts, then failing tests, then the code

#### Scenario: The README is read
- **WHEN** a reader reads the README's step-skills table and its two flow tables
- **THEN** the `lets-build` row and the `minimal` column's *Building* cell say contracts, then failing tests, then code; the `standard` column's *Building* cell and the apply stage's row say that a test writer writes the failing tests between the contracts and the code; and none says "One commit per task"
