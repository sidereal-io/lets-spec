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
At the end of the contracts round, the build agent SHALL push the branch, so that the commit it names is on the remote. Then it SHALL make sure the branch's pull request body has a line `## Tests`, adding it at the end of the body when it is missing. The line after it SHALL be `Contracts: <sha>`, the short hash of the round's commit. When a `Contracts: ` line is already in the section, the build agent SHALL replace it, and SHALL remove from the section the four lines a test step writes, those that start `Tests: `, `- **Test writer:** `, `- **Builder's family:** ` and `- **Fallback:** `, because tests written against the old contracts no longer count as the change's tests. When the round holds a `## Deviations Ledger` note from Phase 1, which the apply instruction keeps out of tasks.md until the first Phase 3 commit, it SHALL add the note to the section as a line that starts `- **Held deviation:** `. It SHALL leave every other line of the body as it was. Then it SHALL stop with a `done` report. The build round that writes the code SHALL move each `- **Held deviation:** ` note into `## Deviations Ledger` with its first commit, and then remove the line from the section, as *The builder keeps a test writer's tests* says.

#### Scenario: The first contracts round
- **WHEN** the contracts round commits `4e1a2b3`, and pull request #167's body has no `## Tests` line
- **THEN** the body ends with a `## Tests` line, then a `Contracts: 4e1a2b3` line, and every line it held before is unchanged

#### Scenario: A deviation found in the contracts round
- **WHEN** the contracts round records a small departure from the plan during Phase 1
- **THEN** it commits no edit to tasks.md for it, the **Tests** section gains a line that starts `- **Held deviation:** ` with the note, and the code round's first commit adds the note under `## Deviations Ledger` and the section no longer holds that line

#### Scenario: A contracts round run again
- **WHEN** the body's **Tests** section already holds `Contracts: 1111111`, and the round commits `4e1a2b3`
- **THEN** the section holds `Contracts: 4e1a2b3` and no `Contracts: 1111111`

#### Scenario: A contracts round run again after the test step
- **WHEN** the body's **Tests** section holds `Contracts: 1111111`, `Tests: 9c0ffee`, `- **Test writer:** gpt/gpt-6-luna`, `- **Builder's family:** claude` and `- **Fallback:** no`, and the round commits `4e1a2b3`
- **THEN** the section holds `Contracts: 4e1a2b3`, and no line that starts `Tests: `, `- **Test writer:** `, `- **Builder's family:** ` or `- **Fallback:** `

#### Scenario: The commit is pushed first
- **WHEN** the contracts round has committed `4e1a2b3`
- **THEN** the build agent pushes the branch before it writes `Contracts: 4e1a2b3` in the pull request body

### Requirement: The builder keeps a test writer's tests
The apply instruction of `lets-standard` SHALL say what the build agent does when the branch's pull request body has a **Tests** section with a `Tests: ` line, because a test writer, running the `lets-test` skill, then wrote the change's tests. The instruction SHALL name the `lets-test` skill there.

- It SHALL skip Phase 2: the commit the `Tests: ` line names holds the change's tests.
- In its first commit, it SHALL tick the shared-contracts tasks, which the contracts round left unticked, and move each `- **Held deviation:** ` note from the **Tests** section into `## Deviations Ledger`, then remove that line from the section. That commit SHALL be its first Phase 3 commit or, when every task is a shared-contracts task, a commit of its own that holds only those edits to tasks.md.
- It SHALL never change, delete or weaken one of those tests on its own judgment. The Phase 3 rule that lets the build agent fix a mistake in a test it wrote SHALL not cover them.
- When it thinks one of those tests is wrong, or finds a requirement in the change's specs with no test, it SHALL stop with a `needs-input` report that names the test or the requirement and the spec scenario it reads against. That question SHALL carry no recommendation, so that `lets-go` puts it to the user at either question mode.
- When a resumed build's answer approves a change to the tests, and the answer does not end with `(lets-go accepted the step's recommendation; the user did not decide)`, it SHALL make only the change the answer states, in a commit of its own whose message starts `test:`, and record it under `## Deviations Ledger` in tasks.md.
- When the answer ends with that marker, it SHALL change no test, and SHALL stop with a `failed` report whose reason names the test and says that `lets-go` accepted a recommendation the question should not have had. It SHALL not ask the question again, because `lets-go` stops when a step asks a settled question again.

The apply instruction of `lets-minimal` SHALL not change.

#### Scenario: A build after the test step
- **WHEN** a build agent builds a `lets-standard` change whose pull request's **Tests** section holds `Tests: 9c0ffee`
- **THEN** the apply instruction tells it to write no Phase 2 tests and to go on to Phase 3

#### Scenario: A test the builder thinks is wrong
- **WHEN** a build agent's code returns 41 where a test in commit `9c0ffee` expects 42, and the build agent thinks the spec means 41
- **THEN** the apply instruction tells it to stop with a `needs-input` report that names the test and the spec scenario, and forbids changing the test

#### Scenario: A requirement with no test
- **WHEN** a build agent finds that a requirement in the change's specs has no test in commit `9c0ffee`
- **THEN** the apply instruction tells it to stop with a `needs-input` report that names the requirement, and not to write the test itself

#### Scenario: The user approves a change
- **WHEN** a resumed build's answer says to change a test's expected value from 42 to 41
- **THEN** the apply instruction tells the build agent to make only that change, in its own commit whose message starts `test:`, and to record it under `## Deviations Ledger`

#### Scenario: The question carries no recommendation
- **WHEN** a build agent stops because it thinks a test in commit `9c0ffee` is wrong
- **THEN** the apply instruction tells it to give that question no recommendation

#### Scenario: An answer lets-go accepted for the user
- **WHEN** a resumed build's answer says to change a test's expected value from 42 to 41, and ends with `(lets-go accepted the step's recommendation; the user did not decide)`
- **THEN** the apply instruction tells the build agent to change no test, and to stop with a `failed` report whose reason names the test and says that `lets-go` accepted a recommendation the question should not have had, and not with a `needs-input` report

#### Scenario: The code round ticks the shared-contracts tasks
- **WHEN** a build agent builds a `lets-standard` change whose pull request's **Tests** section holds `Tests: 9c0ffee`, with one unticked shared-contracts task and two behavior tasks
- **THEN** the apply instruction tells it to tick the shared-contracts task in its first Phase 3 commit

#### Scenario: Every task is a shared-contracts task
- **WHEN** a build agent builds a `lets-standard` change whose pull request's **Tests** section holds `Tests: 9c0ffee` and `- **Held deviation:** 2026-12-10: renamed a type`, and every task is an unticked shared-contracts task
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
code round ticks the shared-contracts tasks in its first commit, as
*The builder keeps a test writer's tests* says. On `lets-standard`, the
apply instruction SHALL tell the build agent to hold a `## Deviations
Ledger` note from Phase 1 or Phase 2 until the first Phase 3 commit, or,
after a test step, until the code round's first commit,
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
- **WHEN** a build agent builds a `lets-standard` change whose pull request's **Tests** section holds `Tests: 9c0ffee`, with three behavior tasks
- **THEN** the apply instruction asks for no Phase 2 commit, and one commit for each behavior task's code
