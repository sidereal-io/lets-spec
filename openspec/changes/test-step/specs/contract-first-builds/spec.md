## ADDED Requirements

### Requirement: The contracts round stops after the contracts
`skills/lets-build/SKILL.md` SHALL have a section for the contracts round. It SHALL apply only when the step prompt says to invoke `lets-build` in its contracts round. In that round, the build agent SHALL run the apply as usual through Phase 1 only, and SHALL write no test and no task's code. It SHALL commit the contracts in exactly one commit. When Phase 1 changes no file, that commit SHALL be empty, and its message SHALL say that the specs are the only contracts. Without the contracts round in the prompt, `lets-build` SHALL build the change as before: contracts, then failing tests, then the code.

#### Scenario: A contracts round with new entry points
- **WHEN** a build agent runs `lets-build` with a prompt that says to invoke it in its contracts round, and Phase 1 adds two type signatures and a stub
- **THEN** the round makes exactly one commit, holding those contracts, and adds no test file and no task's code

#### Scenario: A contracts round with nothing to write
- **WHEN** a build agent runs the contracts round on a change whose specs are its only contracts
- **THEN** the round makes exactly one empty commit, and its message says the specs are the only contracts

#### Scenario: A build run alone
- **WHEN** someone runs `lets-build` on a `lets-standard` change outside `lets-go`, with no prompt that names the contracts round, and the pull request has no **Tests** section
- **THEN** the build agent writes the contracts, then the failing tests, then the code, as before

### Requirement: The contracts round records its commit
At the end of the contracts round, the build agent SHALL make sure the branch's pull request body has a line `## Tests`, adding it at the end of the body when it is missing. The line after it SHALL be `Contracts: <sha>`, the short hash of the round's commit. When a `Contracts: ` line is already in the section, the build agent SHALL replace it. When the round holds a `## Deviations Ledger` note from Phase 1, which the apply instruction keeps out of tasks.md until the first Phase 3 commit, it SHALL add the note to the section as a line that starts `- **Held deviation:** `. It SHALL leave every other line of the body as it was. Then it SHALL stop with a `done` report. The build round that writes the code SHALL move each `- **Held deviation:** ` note into `## Deviations Ledger` with its first Phase 3 commit, and then remove the line from the section.

#### Scenario: The first contracts round
- **WHEN** the contracts round commits `4e1a2b3`, and pull request #167's body has no `## Tests` line
- **THEN** the body ends with a `## Tests` line, then a `Contracts: 4e1a2b3` line, and every line it held before is unchanged

#### Scenario: A deviation found in the contracts round
- **WHEN** the contracts round records a small departure from the plan during Phase 1
- **THEN** it commits no edit to tasks.md for it, the **Tests** section gains a line that starts `- **Held deviation:** ` with the note, and the code round's first Phase 3 commit adds the note under `## Deviations Ledger` and the section no longer holds that line

#### Scenario: A contracts round run again
- **WHEN** the body's **Tests** section already holds `Contracts: 1111111`, and the round commits `4e1a2b3`
- **THEN** the section holds `Contracts: 4e1a2b3` and no `Contracts: 1111111`

### Requirement: The builder keeps a test writer's tests
The apply instruction of `lets-standard` SHALL say what the build agent does when the branch's pull request body has a **Tests** section with a `Tests: ` line, because a test writer then wrote the change's tests:

- It SHALL skip Phase 2: the commit the `Tests: ` line names holds the change's tests.
- It SHALL never change, delete or weaken one of those tests on its own judgment. The Phase 3 rule that lets the build agent fix a mistake in a test it wrote SHALL not cover them.
- When it thinks one of those tests is wrong, or finds a requirement in the change's specs with no test, it SHALL stop with a `needs-input` report that names the test or the requirement and the spec scenario it reads against.
- When a resumed build's answer approves a change to the tests, it SHALL make only the change the answer states, in a commit of its own whose message starts `test:`, and record it under `## Deviations Ledger` in tasks.md.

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

#### Scenario: The minimal apply instruction
- **WHEN** a reader reads the apply instruction of `lets-minimal`
- **THEN** it does not mention a **Tests** section or a `Tests: ` line
