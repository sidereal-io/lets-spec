## MODIFIED Requirements

### Requirement: The code round keeps the test writer's tests
In this requirement, the test commit is the commit that the `test` record of `lets go records <name>` names, as its `commit`. *Test's record is the newest test commit after the contracts commit*, in *go-records*, says which commit that is. The test writer's tests are each test that the test commit's `Tested:` paragraph names, and every test, helper and fixture that the test commit adds or changes.

When `lets-build` runs without the words `contracts round` in its prompt, it reads `lets go records <name>` before it builds, as *The code round picks up after the contracts round* says. When the `test` record is not `null`, `skills/lets-build/SKILL.md` SHALL tell the build agent to read the test commit's message and its full diff, which shows each test, helper and fixture it adds or changes, and then:

- in Phase 2, to write no test for a requirement that the `Tested:` paragraph names, and to write failing tests, as the apply instruction says, for every other requirement that the pending tasks build. It may add these tests to the same files as the test writer's tests. A requirement with new or changed behavior that the test commit names in neither its `Tested:` nor its `No test:` paragraph is the exception: the build agent asks the user about it first, as *The code round asks the user about a test writer's test* says;
- never to change, delete, skip or weaken a test writer's test, helper or fixture on its own judgment. The apply instruction's rule that lets the build agent fix a mistake in a Phase 2 test SHALL apply only to its own tests. It changes one of the test writer's only as *The code round acts only on the user's own answer* says;
- when it thinks a test writer's test is wrong, to change nothing in that test, and to raise it as *The code round asks the user about a test writer's test* says. In a `lets-go` step, the first dispute of a test goes to the test writer in a dispute round before the user is asked;
- to tick a behavior task only when, after the task's code, the test writer's tests for the requirements that the task builds pass, and its own tests for the task's other requirements pass too. The integration task's check that every requirement has a test SHALL count the test writer's tests. That check, and a behavior task's check of its own requirements' coverage, SHALL count as covered a requirement for which a Deviations Ledger note records that the user chose to leave it untested: a note under `## Deviations Ledger` in `tasks.md`, or a line of the `Deviations Ledger:` paragraph of a commit after the test commit whose message starts `test:`.

When the `test` record is `null`, the build agent SHALL build as the apply instruction says, with no override from this requirement. This holds inside `lets-go` and when someone runs `lets-build` alone.

#### Scenario: Phase 2 after the test step
- **WHEN** the code round builds a change whose test commit's `Tested:` paragraph names two of its three requirements, and its `No test:` paragraph names the third, whose contract was missing
- **THEN** the skill tells the agent to write a failing test for the third requirement only, in Phase 2, and to ask the user nothing about it

#### Scenario: A test writer's test the code does not pass
- **WHEN** the code round's code for task 2.1 returns 41, and a test writer's test, taken from a scenario, expects 42
- **THEN** the skill forbids changing the test, and tells the agent to change the code until the test passes

#### Scenario: A test writer's test the code round thinks is wrong
- **WHEN** the code round finds that a test writer's test in `tests/go/records.test.ts` expects a key that no scenario names
- **THEN** the skill tells the agent to leave the test as it is, and to raise it as *The code round asks the user about a test writer's test* says, not to stop with a `failed` report

#### Scenario: A behavior task's tick
- **WHEN** the code round finishes the code of task 2.1, which builds one requirement that the `Tested:` paragraph names with two tests, and both tests pass
- **THEN** the skill tells the agent to tick task 2.1

#### Scenario: A requirement the user chose to leave untested
- **WHEN** the integration task checks that every requirement has a test, and the Deviations Ledger holds a note that the user chose to leave the requirement *Records print as JSON* untested
- **THEN** the check counts *Records print as JSON* as covered

#### Scenario: A requirement left untested in a change with no Deviations Ledger
- **WHEN** the change's `tasks.md` has no `## Deviations Ledger` heading, task 2.1 builds the requirement *Records print as JSON*, and a commit after the test commit whose message starts `test:` holds a `Deviations Ledger:` paragraph that says the user chose to leave *Records print as JSON* untested
- **THEN** the coverage check of task 2.1 and the integration task's check both count *Records print as JSON* as covered

#### Scenario: A helper the test writer added
- **WHEN** the test commit adds a helper function to `tests/support/lets.ts`, and the code round wants to change its arguments
- **THEN** the skill forbids the change unless the user's answer approves it, because the helper is one of the test writer's

#### Scenario: No test record
- **WHEN** `lets go records lets-go-chore` prints a `null` `test` record, because a task was ticked before the test step could run
- **THEN** the skill tells the agent to write the failing tests in Phase 2 as the apply instruction says

#### Scenario: lets-build run by hand after the test step
- **WHEN** a person asks an agent to build the change on the current branch outside `lets-go`, and `lets go records <name>` prints a `test` record that is not `null`
- **THEN** `lets-build` writes no test for a requirement that the test commit's `Tested:` paragraph names, and changes none of the test writer's tests on its own judgment

### Requirement: The code round asks the user about a test writer's test
When the `test` record is not `null`, `skills/lets-build/SKILL.md` SHALL tell the build agent to ask a question, and to change nothing until it has the answer, in two cases:

- **A disputed test:** the build agent thinks a test, helper or fixture of the test writer's is wrong. The question SHALL name the test and its file, the requirement, and the spec scenario the test is read against. It SHALL quote the line of the spec that the build agent reads, give the build agent's evidence that the test does not match that line, and name the exact change the build agent would make to the test.
- **An unnamed requirement:** a requirement with new or changed behavior that the pending tasks build, and that the test commit names in neither its `Tested:` paragraph nor its `No test:` paragraph. The question SHALL name the requirement and its spec scenarios, and ask whether the build agent should write a test for it. A requirement that the `No test:` paragraph names is not an unnamed requirement: the build agent writes its own failing test for it in Phase 2, and asks nothing.

The question SHALL carry no recommendation, so that `lets-go` asks the user at either question mode whenever the question reaches the user. In a `lets-go` step, the build agent asks it by stopping with a `needs-input` report, as the step prompt's *Questions* section says. When someone runs `lets-build` alone, the build agent asks the user the same question in its own session, and no dispute round runs.

In a `lets-go` step, the question about a disputed test that has had no dispute round SHALL carry a `dispute` field: a mapping whose `test` is the test's name and whose `file` is the test's file. `lets-go` then sends the test back to the test writer before the user is asked, as *lets-go runs a dispute round for a disputed test*, in *lets-go*, says. A test has had its dispute round when the build's `## Answers` section holds a pair about the same test in the same file whose answer ends with `(the test writer settled this in a dispute round; the user did not decide)`, or whose question holds `The test writer found a gap in the specs:`. A question about a test that has had its dispute round SHALL carry no `dispute` field. It SHALL name the round's outcome: the commit that changed the test, the test writer's reason for keeping it, or the test writer's note on the gap. No question about an unnamed requirement SHALL carry a `dispute` field, and neither SHALL a question asked outside `lets-go`.

Before it stops with the `needs-input` report, the build agent SHALL leave no uncommitted change outside `.workspace/`: it discards its uncommitted edits for the task it has not finished, so that `git status` lists no path outside `.workspace/`, and the resumed build writes that task's code again.

#### Scenario: A disputed test in a lets-go step
- **WHEN** the code round thinks the test writer's test `records print the plan key` in `tests/go/records.test.ts` is wrong, because the scenario *A plan commit* expects `plan` and the test expects `planned`, and the build's prompt has no `## Answers` section
- **THEN** the build agent changes no test, leaves `git status` with no path outside `.workspace/`, and stops with a `needs-input` report whose one question names `records print the plan key`, `tests/go/records.test.ts`, the requirement, the scenario *A plan commit*, quotes the scenario's line that expects `plan`, and names the change from `planned` to `plan`; the question has no `recommendation`, and its `dispute` field holds `test: records print the plan key` and `file: tests/go/records.test.ts`

#### Scenario: A second dispute of the same test
- **WHEN** the resumed build's `## Answers` section answers the question about `records print the plan key` in `tests/go/records.test.ts` with `The test writer kept the test: the scenario A plan commit names the planned key. (the test writer settled this in a dispute round; the user did not decide)`, and the build agent still thinks the test is wrong
- **THEN** the build agent stops with a `needs-input` report whose question about that test has no `dispute` field and no `recommendation`, and holds the test writer's reason, `the scenario A plan commit names the planned key`

#### Scenario: A dispute after a gap
- **WHEN** the resumed build's `## Answers` section holds a question about `records print the plan key` that holds `The test writer found a gap in the specs:`, the user's answer `no`, and the build agent later thinks the test is wrong for another reason
- **THEN** its question about that test has no `dispute` field, and holds the test writer's note on the gap

#### Scenario: An unnamed requirement
- **WHEN** the change's delta specs add the requirement *Records print as JSON*, a pending task builds it, and the test commit's message names it in neither its `Tested:` nor its `No test:` paragraph
- **THEN** the build agent stops with a `needs-input` report whose question names *Records print as JSON* and asks whether to write a test for it, with no `recommendation` and no `dispute` field

#### Scenario: lets-build run by hand
- **WHEN** a person runs `lets-build` outside `lets-go`, and the build agent thinks a test writer's test is wrong
- **THEN** the build agent asks the person the same question in its own session, with no `dispute` field, and changes nothing in the test before the answer

## ADDED Requirements

### Requirement: The code round acts on a dispute round's outcome
When an answer in a resumed build's `## Answers` section ends with `(the test writer settled this in a dispute round; the user did not decide)`, `skills/lets-build/SKILL.md` SHALL tell the build agent that the test writer, not the user, settled the question, and that:

- it changes no test, helper or fixture of the test writer's for that answer, and makes no commit for it;
- it builds the code until the test, as it stands at `HEAD`, passes: the test writer either changed it in the commit the answer names, or kept it;
- when it still thinks the test is wrong, it asks again, as *The code round asks the user about a test writer's test* says, with no `dispute` field, and that question goes to the user.

The rule for an answer that ends with `(lets-go accepted the step's recommendation; the user did not decide)` SHALL not apply to such an answer. An answer to a question that holds `The test writer found a gap in the specs:` is the user's own answer: the build agent SHALL act on it as *The code round acts only on the user's own answer* says.

#### Scenario: The test writer changed the test
- **WHEN** the resumed build's answer to the question about `records print the plan key` is `The test writer changed the test in commit 4d5e6f7. (the test writer settled this in a dispute round; the user did not decide)`
- **THEN** the build agent makes no commit that changes `tests/go/records.test.ts`, and changes the code until `records print the plan key`, as commit `4d5e6f7` left it, passes

#### Scenario: The test writer kept the test
- **WHEN** the resumed build's answer to the question about `records print the plan key` is `The test writer kept the test: the scenario A plan commit names the planned key. (the test writer settled this in a dispute round; the user did not decide)`, and the build agent now agrees with the reason
- **THEN** the build agent changes no test, asks nothing more about it, and changes the code until the test passes

#### Scenario: The user answers after a gap
- **WHEN** the resumed build's `## Answers` section holds the question about `records print the plan key`, followed by `The test writer found a gap in the specs: the requirement Records name each step names no key for a plan commit.`, and the user's answer `yes`
- **THEN** the build agent changes `planned` to `plan` in that test and nothing else, in one commit whose message starts `test:`, as for any yes from the user

### Requirement: The dispute round's marker and gap line are the same in lets-build and lets-go
The marker `(the test writer settled this in a dispute round; the user did not decide)` and the line start `The test writer found a gap in the specs:`, both of which `skills/lets-go/SKILL.md` writes, SHALL each appear, word for word, in `skills/lets-build/SKILL.md`. A Node test SHALL read both strings from `skills/lets-go/SKILL.md`, never from text typed into the test, and SHALL fail, naming the string and `skills/lets-build/SKILL.md`, when lets-build does not hold it. Line breaks inside a string SHALL count as spaces.

#### Scenario: lets-go changes the marker
- **WHEN** an edit changes the marker in `skills/lets-go/SKILL.md` to `(the test writer decided this; the user did not decide)`, and `skills/lets-build/SKILL.md` keeps the old marker
- **THEN** `pnpm test` fails, and the failure names `(the test writer decided this; the user did not decide)` and `skills/lets-build/SKILL.md`

#### Scenario: lets-build drops the gap line
- **WHEN** an edit removes `The test writer found a gap in the specs:` from `skills/lets-build/SKILL.md`
- **THEN** `pnpm test` fails, and the failure names `The test writer found a gap in the specs:` and `skills/lets-build/SKILL.md`
