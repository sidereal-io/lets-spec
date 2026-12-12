<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## MODIFIED Requirements

### Requirement: The code round keeps the test writer's tests
In this requirement, the test commit is the commit that the `test` record of `lets go records <name>` names, as its `commit`. *Test's record is the newest test commit after the contracts commit*, in *go-records*, says which commit that is. The test writer's tests are each test that the test commit's `Tested:` paragraph names, and every test, helper and fixture that the test commit adds or changes. A wording requirement is one that a `- ` line of the test commit's `No test:` paragraph names with a reason that starts `about wording that no test can check`, as *The test writer names each requirement about wording that no test can check*, in *test-step*, says.

When `lets-build` runs without the words `contracts round` in its prompt, it reads `lets go records <name>` before it builds, as *The code round picks up after the contracts round* says. When the `test` record is not `null`, `skills/lets-build/SKILL.md` SHALL tell the build agent to read the test commit's message and its full diff, which shows each test, helper and fixture it adds or changes, and then:

- in Phase 2, to write no test for a requirement that the `Tested:` paragraph names or for a wording requirement, and to write failing tests, as the apply instruction says, for every other requirement that the pending tasks build. It may add these tests to the same files as the test writer's tests;
- never to change, delete, skip or weaken a test writer's test, helper or fixture. The apply instruction's rule that lets the build agent fix a mistake in a Phase 2 test SHALL apply only to its own tests;
- when it thinks a test writer's test is wrong, to change nothing in that test, and to stop with a `failed` report whose reason names the test and its file;
- to tick a behavior task that builds a requirement the `Tested:` paragraph names only when, after the task's code, the test writer's tests for the requirements that the task builds pass, and its own tests for the task's other requirements pass too;
- to tick a task that builds no requirement the `Tested:` paragraph names when, after the task's code, its planned verify command passes, and its own tests for the task's requirements, if it wrote any, pass too;
- in the requirement-coverage check at the end of each task and in the integration task's check that every requirement has a test, to skip each wording requirement, and to count the test writer's tests.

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

#### Scenario: A wording requirement in Phase 2
- **WHEN** the test commit's `No test:` paragraph has the line `- lets-go, The README names the test step and lets-test: about wording that no test can check, how README.md's lets-go section reads`, and a pending task builds that requirement
- **THEN** the skill tells the agent to write no test for that requirement

#### Scenario: A task's coverage check with a wording requirement
- **WHEN** the code round finishes a task that builds two requirements, the `Tested:` paragraph names one, and the `No test:` paragraph names the other with a reason that starts `about wording that no test can check`
- **THEN** the skill tells the agent that the task's coverage check needs a test for the first requirement only

#### Scenario: The integration task's coverage check
- **WHEN** the code round reaches the integration task of a change with five requirements, the `Tested:` paragraph names four, and the `No test:` paragraph names the fifth with a reason that starts `about wording that no test can check`
- **THEN** the skill tells the agent to check that the four have a test, and not to stop for the fifth

#### Scenario: A task with no test writer's test
- **WHEN** task 3.1 builds only a wording requirement, its planned verify command is `pnpm test`, and `pnpm test` passes after the task's edit
- **THEN** the skill tells the agent to tick task 3.1, with the command as its evidence
