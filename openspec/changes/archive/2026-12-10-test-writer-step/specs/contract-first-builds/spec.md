## ADDED Requirements

### Requirement: The code round keeps the test writer's tests
In this requirement, the test commit is the commit that the `test` record of `lets go records <name>` names, as its `commit`. *Test's record is the newest test commit after the contracts commit*, in *go-records*, says which commit that is. The test writer's tests are each test that the test commit's `Tested:` paragraph names, and every test, helper and fixture that the test commit adds or changes.

When `lets-build` runs without the words `contracts round` in its prompt, it reads `lets go records <name>` before it builds, as *The code round picks up after the contracts round* says. When the `test` record is not `null`, `skills/lets-build/SKILL.md` SHALL tell the build agent to read the test commit's message and its full diff, which shows each test, helper and fixture it adds or changes, and then:

- in Phase 2, to write no test for a requirement that the `Tested:` paragraph names, and to write failing tests, as the apply instruction says, for every other requirement that the pending tasks build. It may add these tests to the same files as the test writer's tests;
- never to change, delete, skip or weaken a test writer's test, helper or fixture. The apply instruction's rule that lets the build agent fix a mistake in a Phase 2 test SHALL apply only to its own tests;
- when it thinks a test writer's test is wrong, to change nothing in that test, and to stop with a `failed` report whose reason names the test and its file;
- to tick a behavior task only when, after the task's code, the test writer's tests for the requirements that the task builds pass, and its own tests for the task's other requirements pass too. The integration task's check that every requirement has a test SHALL count the test writer's tests.

When the `test` record is `null`, the build agent SHALL build as the apply instruction says, with no override from this requirement. This holds inside `lets-go` and when someone runs `lets-build` alone.

#### Scenario: Phase 2 after the test step
- **WHEN** the code round builds a change whose test commit's `Tested:` paragraph names two of its three requirements, and its `No test:` paragraph names the third, whose contract was missing
- **THEN** the skill tells the agent to write a failing test for the third requirement only, in Phase 2

#### Scenario: A test writer's test the code does not pass
- **WHEN** the code round's code for task 2.1 returns 41, and a test writer's test, taken from a scenario, expects 42
- **THEN** the skill forbids changing the test, and tells the agent to change the code until the test passes

#### Scenario: A test writer's test the code round thinks is wrong
- **WHEN** the code round finds that a test writer's test in `tests/go/records.test.ts` expects a key that no scenario names
- **THEN** the skill tells the agent to leave the test as it is, and to stop with a `failed` report whose reason names the test and `tests/go/records.test.ts`

#### Scenario: A behavior task's tick
- **WHEN** the code round finishes the code of task 2.1, which builds one requirement that the `Tested:` paragraph names with two tests, and both tests pass
- **THEN** the skill tells the agent to tick task 2.1

#### Scenario: A helper the test writer added
- **WHEN** the test commit adds a helper function to `tests/support/lets.ts`, and the code round wants to change its arguments
- **THEN** the skill forbids the change, because the helper is one of the test writer's

#### Scenario: No test record
- **WHEN** `lets go records lets-go-chore` prints a `null` `test` record, because a task was ticked before the test step could run
- **THEN** the skill tells the agent to write the failing tests in Phase 2 as the apply instruction says

#### Scenario: lets-build run by hand after the test step
- **WHEN** a person asks an agent to build the change on the current branch outside `lets-go`, and `lets go records <name>` prints a `test` record that is not `null`
- **THEN** `lets-build` writes no test for a requirement that the test commit's `Tested:` paragraph names, and changes none of the test writer's tests

## MODIFIED Requirements

### Requirement: The code round picks up after the contracts round
In this requirement, the contracts commit of the change is the commit that the `build-contracts` record of `lets go records <name>` names, as its `commit`. *Build contracts' record is the newest contracts commit since the plan last changed*, in *go-records*, says which commit that is, so `lets-build` applies the same tree check and the same plan rule as `lets go records`. The branch holds no contracts commit of the change when the record is `null`: for example, when the only commit with the trailer belongs to another change, belongs to an archived change that had the same name, or comes before a change to the plan.

When `lets-build` runs without the words `contracts round` in its prompt, `skills/lets-build/SKILL.md` SHALL tell the build agent to run `lets go records <name>` from the repo root before it builds. When that command exits non-zero, the agent SHALL show its stderr, build nothing and stop. When the record is not `null`, the skill SHALL tell the agent that a contracts round ran. The agent SHALL build as the apply instruction says, with one override of its own: it SHALL not tick a shared-contracts task in Phase 1, as the apply instruction says, but only in its first commit that ticks a task, as this requirement says. When the `test` record is not `null`, the overrides of *The code round keeps the test writer's tests* apply too. The contracts are already committed, so a Phase 1 tick would commit an edit to `tasks.md` before any behavior task is ticked.

The agent SHALL hand off from the contracts round only while `openspec/changes/<name>/tasks.md` is the same in `HEAD` as in the contracts commit: `git diff --quiet <commit> HEAD -- openspec/changes/<name>/tasks.md` exits 0. Then its first commit that ticks a task SHALL also:

- tick each shared-contracts task whose contracts are committed, with its evidence on the same line;
- when `tasks.md` has a `## Deviations Ledger` heading, copy each `- ` line of the `Deviations Ledger:` paragraph of the contracts commit's message into it.

When that command exits 1, a commit after the contracts commit changed `tasks.md`: an earlier session's hand-off, or an edit to `tasks.md` made while a task was already ticked, which does not void the record. The agent SHALL copy no note; the notes stay in the contracts commit's message. Its first commit that ticks a task SHALL still tick each shared-contracts task whose contracts are committed and that is not yet ticked, so no such task is left unticked. After a hand-off, every such task is ticked, and the agent ticks nothing extra. When it exits with any other code, the agent SHALL show its stderr and stop. When `tasks.md` has no `## Deviations Ledger` heading, as on `lets-minimal`, the agent SHALL add none and copy nothing: the notes stay in the contracts commit's message, as `lets-minimal` keeps its notes in commit messages. When every pending task is a shared-contracts task, the hand-off commit SHALL be a commit of its own. Before that commit, the agent SHALL commit no edit to `tasks.md`.

#### Scenario: The first behavior task
- **WHEN** the code round finishes the code of the first behavior task, after a contracts commit whose message holds a `Deviations Ledger:` paragraph with one note, on a change with one shared-contracts task, and `tasks.md` is unchanged since the contracts commit
- **THEN** the skill tells the agent to tick the behavior task and the shared-contracts task, and to add the note under `## Deviations Ledger`, in that one commit

#### Scenario: Only shared-contracts tasks
- **WHEN** the code round runs on a change whose only pending task is a shared-contracts task whose contracts the contracts commit holds
- **THEN** the skill tells the agent to tick that task in a commit of its own

#### Scenario: Two contracts commits
- **WHEN** two commits carry `Lets-Step: build-contracts`, because the plan changed between them, each message holds a `Deviations Ledger:` paragraph, and the `build-contracts` record names the newer one
- **THEN** the skill tells the agent to copy only the newer commit's notes

#### Scenario: A resumed code round
- **WHEN** an earlier code round session ticked task 1.1 and the shared-contracts task and copied the contracts commit's note, then stopped, so `tasks.md` in `HEAD` differs from the contracts commit's copy, and a new session builds the change
- **THEN** the skill tells the agent to tick no extra task and to copy no note, so the note appears once under `## Deviations Ledger`

#### Scenario: A task list edited after the contracts commit
- **WHEN** task 1.1 was ticked before the contracts commit, a later commit edits only the wording of task 2.2 in `tasks.md`, so the `build-contracts` record still names the contracts commit, and the shared-contracts task 2.1 is unticked
- **THEN** the skill tells the agent to tick task 2.1 in its first commit that ticks a task, and to copy no note

#### Scenario: No record
- **WHEN** `lets-build` runs without the words `contracts round` in its prompt for the change `lets-go-chore`, and `lets go records lets-go-chore` prints a `null` `build-contracts` record, because the only commit that carries `Lets-Step: build-contracts` belongs to another change or to an archived change that was also named `lets-go-chore`
- **THEN** the skill tells the agent to build as *lets-build run alone builds in one session* says, and to copy no note from that commit

#### Scenario: The records cannot be read
- **WHEN** `lets-build` runs without the words `contracts round` in its prompt, and `lets go records lets-go-chore` exits 4
- **THEN** the skill tells the agent to show the command's stderr, build nothing and stop

#### Scenario: A lets-minimal change
- **WHEN** the code round runs on a `lets-minimal` change whose `tasks.md` has no `## Deviations Ledger` heading, after a contracts commit of the change whose message holds a `Deviations Ledger:` paragraph
- **THEN** the skill tells the agent to add no `## Deviations Ledger` heading to `tasks.md` and to copy no note

