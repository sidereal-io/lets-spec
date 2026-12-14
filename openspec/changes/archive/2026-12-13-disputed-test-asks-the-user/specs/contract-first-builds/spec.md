## MODIFIED Requirements

### Requirement: The code round keeps the test writer's tests
In this requirement, the test commit is the commit that the `test` record of `lets go records <name>` names, as its `commit`. *Test's record is the newest test commit after the contracts commit*, in *go-records*, says which commit that is. The test writer's tests are each test that the test commit's `Tested:` paragraph names, and every test, helper and fixture that the test commit adds or changes.

When `lets-build` runs without the words `contracts round` in its prompt, it reads `lets go records <name>` before it builds, as *The code round picks up after the contracts round* says. When the `test` record is not `null`, `skills/lets-build/SKILL.md` SHALL tell the build agent to read the test commit's message and its full diff, which shows each test, helper and fixture it adds or changes, and then:

- in Phase 2, to write no test for a requirement that the `Tested:` paragraph names, and to write failing tests, as the apply instruction says, for every other requirement that the pending tasks build. It may add these tests to the same files as the test writer's tests. A requirement with new or changed behavior that the test commit names in neither its `Tested:` nor its `No test:` paragraph is the exception: the build agent asks the user about it first, as *The code round asks the user about a test writer's test* says;
- never to change, delete, skip or weaken a test writer's test, helper or fixture on its own judgment. The apply instruction's rule that lets the build agent fix a mistake in a Phase 2 test SHALL apply only to its own tests. It changes one of the test writer's only as *The code round acts only on the user's own answer* says;
- when it thinks a test writer's test is wrong, to change nothing in that test, and to ask the user, as *The code round asks the user about a test writer's test* says;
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
- **THEN** the skill tells the agent to leave the test as it is, and to ask the user about it, not to stop with a `failed` report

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

## ADDED Requirements

### Requirement: The code round asks the user about a test writer's test
When the `test` record is not `null`, `skills/lets-build/SKILL.md` SHALL tell the build agent to ask the user a question, and to change nothing until it has the answer, in two cases:

- **A disputed test:** the build agent thinks a test, helper or fixture of the test writer's is wrong. The question SHALL name the test and its file, the requirement, the spec scenario the test is read against, and the exact change the build agent would make to the test.
- **An unnamed requirement:** a requirement with new or changed behavior that the pending tasks build, and that the test commit names in neither its `Tested:` paragraph nor its `No test:` paragraph. The question SHALL name the requirement and its spec scenarios, and ask whether the build agent should write a test for it. A requirement that the `No test:` paragraph names is not an unnamed requirement: the build agent writes its own failing test for it in Phase 2, and asks nothing.

The question SHALL carry no recommendation, so that `lets-go` asks the user at either question mode. In a `lets-go` step, the build agent asks it by stopping with a `needs-input` report, as the step prompt's *Questions* section says. When someone runs `lets-build` alone, the build agent asks the user the same question in its own session.

Before it stops with the `needs-input` report, the build agent SHALL leave no uncommitted change outside `.workspace/`: it discards its uncommitted edits for the task it has not finished, so that `git status` lists no path outside `.workspace/`, and the resumed build writes that task's code again.

#### Scenario: A disputed test in a lets-go step
- **WHEN** the code round thinks the test writer's test `records print the plan key` in `tests/go/records.test.ts` is wrong, because the scenario *A plan commit* expects `plan` and the test expects `planned`
- **THEN** the build agent changes no test, leaves `git status` with no path outside `.workspace/`, and stops with a `needs-input` report whose one question names `records print the plan key`, `tests/go/records.test.ts`, the requirement, the scenario *A plan commit*, and the change from `planned` to `plan`, and has no `recommendation`

#### Scenario: An unnamed requirement
- **WHEN** the change's delta specs add the requirement *Records print as JSON*, a pending task builds it, and the test commit's message names it in neither its `Tested:` nor its `No test:` paragraph
- **THEN** the build agent stops with a `needs-input` report whose question names *Records print as JSON* and asks whether to write a test for it, with no `recommendation`

#### Scenario: lets-build run by hand
- **WHEN** a person runs `lets-build` outside `lets-go`, and the build agent thinks a test writer's test is wrong
- **THEN** the build agent asks the person the same question in its own session, and changes nothing in the test before the answer

### Requirement: The code round acts only on the user's own answer
When the user answers a question that *The code round asks the user about a test writer's test* describes, in the build agent's own session or in a resumed build's `## Answers` section, `skills/lets-build/SKILL.md` SHALL tell the build agent to act on the answer as follows:

- **The answer, in a resumed build's `## Answers` section, ends with `(lets-go accepted the step's recommendation; the user did not decide)`:** change no test and write no test for it, and stop with a `failed` report whose reason names the test or the requirement, says that the user did not decide the question, and tells the user to remove that question's pair from the build step's answers file in `.workspace/lets-go/` before running `lets-go` again. It SHALL not ask the question again.
- **Yes, about a disputed test:** make exactly the change the question named, and no other.
- **An answer that names another change to a disputed test:** make that change instead, and no other.
- **No, about a disputed test:** keep the test as it is, and change the code until the test passes.
- **Yes, about an unnamed requirement:** write a failing test for it in Phase 2, as the build agent's own test.
- **No, about an unnamed requirement:** write no test for it, and record a Deviations Ledger note that the user chose to leave it untested.

The build agent SHALL make each approved change to a test writer's test in a commit of its own, whose message starts `test:`, that changes only that test, helper or fixture, and `tasks.md` when the note goes there, and that records the change as a Deviations Ledger note, placed as *A test change's Deviations Ledger note waits for the first tick* says. The commit SHALL carry no `Lets-Step: test` trailer, so that the `test` record still names the test writer's commit. A no about an unnamed requirement SHALL be recorded the same way, in a commit whose message starts `test:`; when its note goes in the commit's message, the commit changes no file and is made with `git commit --allow-empty`.

A resumed build's `## Answers` section keeps the answers of earlier rounds. The build agent SHALL act on each answer only once: it skips an answer that a commit after the test commit, whose message starts `test:`, already records.

#### Scenario: The user approves the named change
- **WHEN** a resumed build's answer to the question about `records print the plan key` is `yes`, with no marker
- **THEN** the build agent changes `planned` to `plan` in that test and nothing else, in one commit whose message starts `test:`, has no `Lets-Step: test` trailer and records the change as a Deviations Ledger note

#### Scenario: The user names another change
- **WHEN** a resumed build's answer to the question about `records print the plan key` says to delete the assertion instead
- **THEN** the build agent deletes that assertion and makes no other change to the test, in one commit whose message starts `test:`

#### Scenario: The user keeps the test
- **WHEN** a resumed build's answer to the question about `records print the plan key` is `no`
- **THEN** the build agent makes no commit that changes that test, and changes the code until it passes

#### Scenario: An answer lets-go accepted for the user
- **WHEN** a resumed build's answer to the question about `records print the plan key` ends with `(lets-go accepted the step's recommendation; the user did not decide)`
- **THEN** the build agent changes no test, makes no commit, and stops with a `failed` report whose reason names `records print the plan key` says that the user did not decide, and tells the user to remove that question's pair from the build step's answers file, not with a `needs-input` report

#### Scenario: The user wants a test for an unnamed requirement
- **WHEN** a resumed build's answer to the question about *Records print as JSON* is `yes`
- **THEN** the build agent writes a failing test for *Records print as JSON* in Phase 2, as its own test

#### Scenario: The user leaves an unnamed requirement untested
- **WHEN** a resumed build's answer to the question about *Records print as JSON* is `no`, and no task is ticked yet
- **THEN** the build agent writes no test for it, and makes an empty commit whose message starts `test:` and holds a `Deviations Ledger:` paragraph that says the user chose to leave *Records print as JSON* untested

#### Scenario: The user leaves an unnamed requirement untested after a tick
- **WHEN** a resumed build's answer to the question about *Records print as JSON* is `no`, the change's `tasks.md` has a `## Deviations Ledger` heading, and task 2.1 is already ticked
- **THEN** the build agent writes no test for it, and makes a commit whose message starts `test:` and that changes only `tasks.md`, adding under `## Deviations Ledger` a note that the user chose to leave *Records print as JSON* untested

#### Scenario: An answer an earlier round already acted on
- **WHEN** a resumed build's `## Answers` section holds an earlier round's `no` about *Records print as JSON*, and a commit after the test commit whose message starts `test:` already records that note
- **THEN** the build agent makes no second commit for that answer

### Requirement: A test change's Deviations Ledger note waits for the first tick
`skills/lets-build/SKILL.md` SHALL tell the build agent where the Deviations Ledger note of a `test:` commit from *The code round acts only on the user's own answer* goes, so that no edit to `tasks.md` comes before the first tick:

- **No task is ticked yet:** the `test:` commit SHALL change no line of `tasks.md`. Its message SHALL hold the note in a paragraph whose first line is `Deviations Ledger:` and whose other lines each start `- `, before the trailer block. The build agent's first commit that ticks a task SHALL copy each such line of every commit after the test commit whose message starts `test:` under the `## Deviations Ledger` heading of `tasks.md`, as it copies the contracts commit's notes.
- **A task is already ticked:** the `test:` commit SHALL add the note under `## Deviations Ledger` in `tasks.md` itself.
- **`tasks.md` has no `## Deviations Ledger` heading:** the note SHALL stay in the `test:` commit's message, and no commit SHALL add the heading or copy the note.

No rule in this requirement SHALL name a schema.

#### Scenario: A test change before any task is ticked
- **WHEN** a resumed build changes a test writer's test as the user approved, and no task is ticked yet
- **THEN** the `test:` commit changes no line of `tasks.md`, its message holds a `Deviations Ledger:` paragraph with the note, and the build agent's first commit that ticks a task adds that note under `## Deviations Ledger`

#### Scenario: A test change after a task is ticked
- **WHEN** a resumed build changes a test writer's test as the user approved, and task 2.1 is already ticked
- **THEN** the `test:` commit adds the note under `## Deviations Ledger` in `tasks.md`

#### Scenario: A change with no Deviations Ledger
- **WHEN** a resumed build changes a test writer's test as the user approved, and the change's `tasks.md` has no `## Deviations Ledger` heading
- **THEN** the note stays in the `test:` commit's message, and no commit adds it to `tasks.md`

### Requirement: The accepted-answer marker is the same in lets-build and lets-go
The marker `(lets-go accepted the step's recommendation; the user did not decide)` that `skills/lets-go/SKILL.md` appends to an answer it accepted for the user SHALL appear, word for word, in `skills/lets-build/SKILL.md`. A Node test SHALL read the marker from `skills/lets-go/SKILL.md`, never from text typed into the test, and SHALL fail, naming the marker and `skills/lets-build/SKILL.md`, when lets-build does not hold it. Line breaks inside the marker SHALL count as spaces. `skills/lets-go/SKILL.md` SHALL name the build agent's question about a test writer's test in *Relay the questions* as one that carries no recommendation.

#### Scenario: lets-go changes the marker
- **WHEN** an edit changes the marker in `skills/lets-go/SKILL.md` to `(lets-go took the recommendation; the user did not decide)`, and `skills/lets-build/SKILL.md` keeps the old marker
- **THEN** `pnpm test` fails, and the failure names `(lets-go took the recommendation; the user did not decide)` and `skills/lets-build/SKILL.md`

#### Scenario: lets-build drops the marker
- **WHEN** an edit removes the marker from `skills/lets-build/SKILL.md`
- **THEN** `pnpm test` fails, and the failure names the marker and `skills/lets-build/SKILL.md`

#### Scenario: lets-go names the builder's question
- **WHEN** a reader reads *Relay the questions* in `skills/lets-go/SKILL.md`
- **THEN** it names the build agent's question about a test writer's test as a question with no recommendation
