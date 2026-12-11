## MODIFIED Requirements

### Requirement: lets-build run alone builds in one session
When `lets-build` runs without the words `contracts round` in its prompt, and `lets go records <name>` prints a `null` `build-contracts` record, so the branch holds no contracts commit of the change, as *The code round picks up after the contracts round* defines one, it SHALL build as it did before build rounds existed: contracts, then failing tests, then code, in one session, as the apply instruction says. When the `test` record of the same output is not `null`, as for a bug whose change needs no contracts round, the overrides of *The code round keeps the test writer's tests* SHALL apply too. Its commits SHALL carry no `Lets-Step:` trailer.

#### Scenario: Someone builds a change by hand
- **WHEN** a person asks an agent to build the planned change on the current branch, and `lets go records <name>` prints a `null` `build-contracts` record and a `null` `test` record
- **THEN** `lets-build` runs all three phases in that session, ticks the shared-contracts tasks in Phase 1 as the apply instruction says, and no commit it makes carries a `Lets-Step:` trailer

#### Scenario: A bug with a reproduction and no contracts round
- **WHEN** the code round builds the change `lets-go-bug`, and `lets go records lets-go-bug` prints a `null` `build-contracts` record and the `test` record `{"commit":"9c0ffee","date":"2026-12-12"}`
- **THEN** `lets-build` reads commit `9c0ffee`, keeps its reproduction as it is, and changes the code until the reproduction passes

### Requirement: The code round keeps the test writer's tests
In this requirement, the test commit is the commit that the `test` record of `lets go records <name>` names, as its `commit`. *Test's record is the newest test commit after the contracts commit*, in *go-records*, says which commit that is, with or without a contracts commit. The test writer's tests are each test that the test commit's `Tested:` paragraph names, the reproduction of a bug among them, and every test, helper and fixture that the test commit adds or changes.

When `lets-build` runs without the words `contracts round` in its prompt, it reads `lets go records <name>` before it builds, as *The code round picks up after the contracts round* says. It SHALL read the `test` record whether or not the `build-contracts` record is `null`. When the `test` record is not `null`, `skills/lets-build/SKILL.md` SHALL tell the build agent to read the test commit's message and its full diff, which shows each test, helper and fixture it adds or changes, and then:

- in Phase 2, to write no test for a requirement that the `Tested:` paragraph names, and no reproduction of a bug that a `- bug` line of that paragraph names, and to write failing tests, as the apply instruction says, for every other requirement that the pending tasks build. It may add these tests to the same files as the test writer's tests;
- never to change, delete, skip or weaken a test writer's test, helper or fixture. The apply instruction's rule that lets the build agent fix a mistake in a Phase 2 test SHALL apply only to its own tests;
- when it thinks a test writer's test is wrong, to change nothing in that test, and to stop with a `failed` report whose reason names the test and its file;
- to tick a behavior task only when, after the task's code, the test writer's tests for the requirements that the task builds pass, and its own tests for the task's other requirements pass too. The integration task's check that every requirement has a test SHALL count the test writer's tests;
- to tick the task that fixes a bug only when the reproduction that the `- bug` line names passes, and to tick the integration task only when every such reproduction passes.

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

#### Scenario: A bug's fix
- **WHEN** the test commit's `Tested:` paragraph has the line `- bug #412: tests/go/records.test.ts "records: a bug with no delta spec"`, and the code round finishes the code of the task that fixes #412
- **THEN** the skill tells the agent to write no other reproduction of #412, and to tick the task only when that test passes

#### Scenario: A helper the test writer added
- **WHEN** the test commit adds a helper function to `tests/support/lets.ts`, and the code round wants to change its arguments
- **THEN** the skill forbids the change, because the helper is one of the test writer's

#### Scenario: No test record
- **WHEN** `lets go records lets-go-chore` prints a `null` `test` record, because a task was ticked before the test step could run
- **THEN** the skill tells the agent to write the failing tests in Phase 2 as the apply instruction says

#### Scenario: lets-build run by hand after the test step
- **WHEN** a person asks an agent to build the change on the current branch outside `lets-go`, and `lets go records <name>` prints a `test` record that is not `null`
- **THEN** `lets-build` writes no test for a requirement that the test commit's `Tested:` paragraph names, and changes none of the test writer's tests
