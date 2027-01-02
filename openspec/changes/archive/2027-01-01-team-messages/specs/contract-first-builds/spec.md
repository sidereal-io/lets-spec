## ADDED Requirements

### Requirement: The code round sends a message about a test it thinks is wrong
When the `test` record is not `null`, and the build agent thinks that a test, helper or fixture of the test writer is wrong, `skills/lets-build/SKILL.md` SHALL tell it to change nothing in it, and, in a `lets-go` step, to stop with a `needs-input` report that holds a message `to: test`. The message SHALL name the test and its file, the requirement and the spec scenario that the agent reads the test against, and quote the line of the spec. Its evidence SHALL say how the test differs from that line. The message SHALL hold no code and no text of the plan except the specs: the test writer decides from the specs alone. A `dispute` key SHALL be in no report.

Before it stops, the agent SHALL leave no uncommitted change outside `.workspace/`, as for a question. When the reply comes:

- The test writer changed the test: the agent builds the code until the test, as it stands at `HEAD`, passes.
- The test writer kept the test, and the agent agrees: it changes the code until the test passes.
- The test writer kept the test, and the agent does not agree: it says so in one more message, with new evidence when it has any. The coordinator then decides or raises a flag.
- The coordinator or the user decided: the agent follows the decision, and changes no test of the test writer.

When someone runs `lets-build` alone, there is no coordinator. The agent SHALL then tell the user the same facts in its session, and wait. It SHALL NOT change the test, also when the user says that the test is wrong: it says to run `lets-test` in a session of its own with these facts, or to change the test by hand.

#### Scenario: A test that does not match its scenario
- **WHEN** the code round thinks that the test `records print the plan key` in `tests/go/records.test.ts` is wrong, because the scenario *A plan commit* expects `plan` and the test expects `planned`
- **THEN** the agent changes no test, leaves `git status` with no path outside `.workspace/`, and stops with a `needs-input` report with no question and one message `to: test` that names the test, its file, the requirement and the scenario, and quotes the line that expects `plan`

#### Scenario: The test writer keeps the test
- **WHEN** the reply says that the scenario *A plan commit* names the planned key, and the agent agrees
- **THEN** the agent changes the code until the test passes, and sends no message about it

#### Scenario: The user decided that the test is wrong
- **WHEN** a message of the coordinator says that the user decided that the test must expect `plan`, and that the test writer changed it in commit `4d5e6f7`
- **THEN** the agent makes no commit that changes `tests/go/records.test.ts`, and builds the code until the test passes

#### Scenario: lets-build run alone
- **WHEN** a person runs `lets-build` outside `lets-go`, the agent thinks that a test of the test writer is wrong, and the person agrees
- **THEN** the agent changes no test, and says to run `lets-test` in a session of its own or to change the test by hand

### Requirement: The build session answers a message about its work
`skills/lets-build/SKILL.md` SHALL tell the build session what to do with a `## Messages` section, in the session that did the work and in a new one. It SHALL read this rule before the table of branch states, because that table stops when every task is ticked. In each case the session SHALL judge the message from the specs, the contracts, the code and the evidence in the message. When it does not agree, it SHALL change nothing for that message and say why. It SHALL reply when the `## Messages` section asks for it. What it does when it agrees depends on the state:

- **The contracts round:** the prompt says `in its contracts round`, and the `build-contracts` record is not `null`. The message is about a contract. The session SHALL change only the contract, and write no test and no code, in one commit whose trailer block holds `Lets-Step: build-contracts`, so that the test writer reads the changed contract. The message of the commit SHALL repeat the lines of the `Deviations Ledger:` paragraph of the contracts commit before it, because the code round copies the notes of the newest one only. The reply SHALL name the commit and each file that holds a contract of the change. When the record is `null`, the round has not run: the session SHALL run it, with the message in mind.
- **The code round, with an unticked task:** the session SHALL act on the message and build the unticked tasks as *The code round keeps the test writer's tests* says.
- **Every task is ticked:** the session SHALL make the change that the message asks for, and SHALL NOT stop because no task is open. It SHALL write a failing test of its own first when no test shows the problem, unless the change is about wording that no test can check. It SHALL run the project's checks, commit the change with no `Lets-Step` trailer, and tick and add no task. When the change needs a different requirement, it SHALL send a message `to: plan` and change no spec.

In no case SHALL it change a test, helper or fixture of the test writer.

#### Scenario: A rework after the code review
- **WHEN** every task is ticked, a new session gets the prompt of the build step with a message from the code review that the command must read a second record, and the session agrees
- **THEN** it does not stop because every task is ticked, commits a failing test of its own and the fix, and its reply names the commits

#### Scenario: A message while a task is open
- **WHEN** the change state is `ready`, task 2.4 is not ticked, and the message from the plan review says what task 2.4 asks for
- **THEN** the session builds task 2.4 with the facts of the message, and ticks it

#### Scenario: A wrong contract
- **WHEN** the test writer sends `3f2a9c1d` because a type of the contracts commit `5e1f0aa` has no key that the scenario *A plan commit* names, and the session `<name>-build-contracts` agrees
- **THEN** it commits only the changed type, with the trailer `Lets-Step: build-contracts` and the notes of `5e1f0aa`, and its reply names the commit and the contract files

#### Scenario: The session does not agree
- **WHEN** the message asks for a change that contradicts a requirement
- **THEN** the session commits nothing for it, and its reply names the requirement

### Requirement: The code round asks the user about an unnamed requirement
An unnamed requirement is a requirement with new, changed or removed behavior that the pending tasks build, that the test commit names in neither its `Tested:` paragraph nor its `No test:` paragraph, and that no commit after the test commit added or changed in the delta specs. When the `test` record is not `null`, `skills/lets-build/SKILL.md` SHALL tell the build agent to write no test for it, and to ask the user. The question SHALL name the requirement and its spec scenarios, ask whether the build agent should write a test for it, and carry no recommendation, so that `lets-go` asks the user at either question mode. In a `lets-go` step, the agent asks by stopping with a `needs-input` report, and it SHALL first leave no uncommitted change outside `.workspace/`. When someone runs `lets-build` alone, it asks in its own session. A requirement that the `No test:` paragraph names is not an unnamed requirement: the agent writes its own failing test for it in Phase 2, unless it is a wording requirement, and asks nothing.

#### Scenario: An unnamed requirement
- **WHEN** the delta specs add the requirement *Records print as JSON*, a pending task builds it, the test commit's message names it in neither paragraph, and no later commit changed the delta specs
- **THEN** the agent stops with a `needs-input` report whose question names *Records print as JSON* and asks whether to write a test for it, with no `recommendation`

#### Scenario: A requirement that came after the test commit
- **WHEN** a commit after the test commit added the requirement *Records print as JSON* to the delta specs
- **THEN** the agent writes a failing test for it as its own test, and asks nothing

### Requirement: The code round acts on the answer about an unnamed requirement
When the user answers the question that *The code round asks the user about an unnamed requirement* describes, in the build agent's own session or in a resumed build's `## Answers` section, `skills/lets-build/SKILL.md` SHALL tell the build agent to act on the answer as follows:

- **The answer, in a resumed build's `## Answers` section, ends with `(lets-go accepted the step's recommendation; the user did not decide)`:** write no test for it, and stop with a `failed` report whose reason names the requirement, says that the user did not decide the question, and tells the user to remove that question's pair from the build step's answers file in `.workspace/lets-go/` before running `lets-go` again. It SHALL not ask the question again.
- **Yes:** write a failing test for it in Phase 2, as the build agent's own test.
- **No:** write no test for it, and record a Deviations Ledger note that the user chose to leave it untested.

The agent SHALL record each no in a commit of its own, whose message starts `test:`, with the note placed as *A test change's Deviations Ledger note waits for the first tick* says. The commit SHALL carry no `Lets-Step: test` trailer, so that the `test` record still names the test writer's commit. When the note goes in the commit's message, the commit changes no file and is made with `git commit --allow-empty`. A resumed build's `## Answers` section keeps the answers of earlier rounds, so the agent SHALL act on each answer only once: it skips an answer that a commit after the test commit, whose message starts `test:`, already records. No answer SHALL let the build agent change a test of the test writer.

#### Scenario: An answer lets-go accepted for the user
- **WHEN** a resumed build's answer to the question about *Records print as JSON* ends with `(lets-go accepted the step's recommendation; the user did not decide)`
- **THEN** the build agent writes no test, makes no commit, and stops with a `failed` report whose reason names *Records print as JSON*, says that the user did not decide, and tells the user to remove that question's pair from the build step's answers file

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

## MODIFIED Requirements

### Requirement: The code round keeps the test writer's tests
In this requirement, the test commit is the commit that the `test` record of `lets go records <name>` names, as its `commit`. *Test's record is the newest test commit of the change*, in *go-records*, says which commit that is. It is the same commit after a change to the plan. The test writer's tests are each test that the test commit's `Tested:` paragraph names, the reproduction of a bug among them, and every test, helper and fixture that the test commit adds or changes. A wording requirement is one that a `- ` line of the test commit's `No test:` paragraph names with a reason that starts `about wording that no test can check`, as *The test writer names each requirement about wording that no test can check*, in *test-step*, says.

When `lets-build` runs without the words `contracts round` in its prompt, it reads `lets go records <name>` before it builds, as *The code round picks up after the contracts round* says. It SHALL read the `test` record whether or not the `build-contracts` record is `null`. When the `test` record is not `null`, `skills/lets-build/SKILL.md` SHALL tell the build agent to read the test commit's message and its full diff, which shows each test, helper and fixture it adds or changes, and then:

- in Phase 2, to write no test for a requirement that the `Tested:` paragraph names or for a wording requirement, and no reproduction of a bug that a `- bug` line of that paragraph names, and to write failing tests, as the apply instruction says, for every other requirement that the pending tasks build. It may add these tests to the same files as the test writer's tests. A requirement with new, changed or removed behavior that the test commit names in neither its `Tested:` nor its `No test:` paragraph is the exception: when a commit after the test commit added or changed it in the delta specs, the build agent writes the failing test itself; otherwise it asks the user about it first, as *The code round asks the user about an unnamed requirement* says;
- never to change, delete, skip or weaken a test writer's test, helper or fixture, also when the coordinator or the user decided that it must change: only the test writer changes it. The apply instruction's rule that lets the build agent fix a mistake in a Phase 2 test SHALL apply only to its own tests;
- when it thinks a test writer's test is wrong, to change nothing in that test, and to dispute it as *The code round sends a message about a test it thinks is wrong* says;
- to tick a behavior task that builds a requirement the `Tested:` paragraph names only when, after the task's code, the test writer's tests for the requirements that the task builds pass, and its own tests for the task's other requirements pass too;
- to tick a task that builds no requirement the `Tested:` paragraph names when, after the task's code, its planned verify command passes, and its own tests for the task's requirements, if it wrote any, pass too;
- in the requirement-coverage check at the end of each task and in the integration task's check that every requirement has a test, to skip each wording requirement, to count the test writer's tests, and to count as covered a requirement for which a Deviations Ledger note records that the user chose to leave it untested: a note under `## Deviations Ledger` in `tasks.md`, or a line of the `Deviations Ledger:` paragraph of a commit after the test commit whose message starts `test:`;
- to tick the task that fixes a bug only when the reproduction that the `- bug` line names passes, and to tick the integration task only when every such reproduction passes.

When the `test` record is `null`, the build agent SHALL build as the apply instruction says, with no override from this requirement. This holds inside `lets-go` and when someone runs `lets-build` alone.

#### Scenario: Phase 2 after the test step
- **WHEN** the code round builds a change whose test commit's `Tested:` paragraph names two of its three requirements, and its `No test:` paragraph names the third, whose contract was missing
- **THEN** the skill tells the agent to write a failing test for the third requirement only, in Phase 2, and to ask the user nothing about it

#### Scenario: A test writer's test the code does not pass
- **WHEN** the code round's code for task 2.1 returns 41, and a test writer's test, taken from a scenario, expects 42
- **THEN** the skill forbids changing the test, and tells the agent to change the code until the test passes

#### Scenario: A test writer's test the code round thinks is wrong
- **WHEN** the code round finds that a test writer's test in `tests/go/records.test.ts` expects a key that no scenario names
- **THEN** the skill tells the agent to leave the test as it is, and to dispute it as *The code round sends a message about a test it thinks is wrong* says, not to stop with a `failed` report

#### Scenario: A behavior task's tick
- **WHEN** the code round finishes the code of task 2.1, which builds one requirement that the `Tested:` paragraph names with two tests, and both tests pass
- **THEN** the skill tells the agent to tick task 2.1

#### Scenario: A requirement the user chose to leave untested
- **WHEN** the integration task checks that every requirement has a test, and the Deviations Ledger holds a note that the user chose to leave the requirement *Records print as JSON* untested
- **THEN** the check counts *Records print as JSON* as covered

#### Scenario: A requirement left untested in a change with no Deviations Ledger
- **WHEN** the change's `tasks.md` has no `## Deviations Ledger` heading, task 2.1 builds the requirement *Records print as JSON*, and a commit after the test commit whose message starts `test:` holds a `Deviations Ledger:` paragraph that says the user chose to leave *Records print as JSON* untested
- **THEN** the coverage check of task 2.1 and the integration task's check both count *Records print as JSON* as covered

#### Scenario: A bug's fix
- **WHEN** the test commit's `Tested:` paragraph has the line `- bug #412: tests/go/records.test.ts "records: a bug with no delta spec"`, and the code round finishes the code of the task that fixes #412
- **THEN** the skill tells the agent to write no other reproduction of #412, and to tick the task only when that test passes

#### Scenario: A helper the test writer added
- **WHEN** the test commit adds a helper function to `tests/support/lets.ts`, and the code round wants to change its arguments
- **THEN** the skill forbids the change, because the helper is one of the test writer's, and tells the agent to send the test writer a message

#### Scenario: The plan changed after the test commit
- **WHEN** a dispute changed `design.md` and added the requirement *Records print as JSON* after the test commit `9c0ffee`, and the `test` record still names `9c0ffee`
- **THEN** the skill keeps the tests of `9c0ffee` protected, and tells the agent to write its own failing test for *Records print as JSON*, and to ask the user nothing about it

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

### Requirement: A test change's Deviations Ledger note waits for the first tick
`skills/lets-build/SKILL.md` SHALL tell the build agent where the Deviations Ledger note of a `test:` commit from *The code round acts on the answer about an unnamed requirement* goes, so that no edit to `tasks.md` comes before the first tick:

- **No task is ticked yet:** the `test:` commit SHALL change no line of `tasks.md`. Its message SHALL hold the note in a paragraph whose first line is `Deviations Ledger:` and whose other lines each start `- `, before the trailer block. The build agent's first commit that ticks a task SHALL copy each such line of every commit after the test commit whose message starts `test:` under the `## Deviations Ledger` heading of `tasks.md`, as it copies the contracts commit's notes.
- **A task is already ticked:** the `test:` commit SHALL add the note under `## Deviations Ledger` in `tasks.md` itself.
- **`tasks.md` has no `## Deviations Ledger` heading:** the note SHALL stay in the `test:` commit's message, and no commit SHALL add the heading or copy the note.

No rule in this requirement SHALL name a schema.

#### Scenario: A test change before any task is ticked
- **WHEN** the user answers `no` about an unnamed requirement, and no task is ticked yet
- **THEN** the `test:` commit changes no line of `tasks.md`, its message holds a `Deviations Ledger:` paragraph with the note, and the build agent's first commit that ticks a task adds that note under `## Deviations Ledger`

#### Scenario: A test change after a task is ticked
- **WHEN** the user answers `no` about an unnamed requirement, and task 2.1 is already ticked
- **THEN** the `test:` commit adds the note under `## Deviations Ledger` in `tasks.md`

#### Scenario: A change with no Deviations Ledger
- **WHEN** the user answers `no` about an unnamed requirement, and the change's `tasks.md` has no `## Deviations Ledger` heading
- **THEN** the note stays in the `test:` commit's message, and no commit adds it to `tasks.md`

### Requirement: The accepted-answer marker is the same in lets-build and lets-go
The marker `(lets-go accepted the step's recommendation; the user did not decide)` that `skills/lets-go/SKILL.md` appends to an answer it accepted for the user SHALL appear, word for word, in `skills/lets-build/SKILL.md`. A Node test SHALL read the marker from `skills/lets-go/SKILL.md`, never from text typed into the test, and SHALL fail, naming the marker and `skills/lets-build/SKILL.md`, when lets-build does not hold it. Line breaks inside the marker SHALL count as spaces. `skills/lets-go/SKILL.md` SHALL name the build agent's question about an unnamed requirement in *Relay the questions* as one that carries no recommendation.

#### Scenario: lets-go changes the marker
- **WHEN** an edit changes the marker in `skills/lets-go/SKILL.md` to `(lets-go took the recommendation; the user did not decide)`, and `skills/lets-build/SKILL.md` keeps the old marker
- **THEN** `pnpm test` fails, and the failure names `(lets-go took the recommendation; the user did not decide)` and `skills/lets-build/SKILL.md`

#### Scenario: lets-build drops the marker
- **WHEN** an edit removes the marker from `skills/lets-build/SKILL.md`
- **THEN** `pnpm test` fails, and the failure names the marker and `skills/lets-build/SKILL.md`

#### Scenario: lets-go names the builder's question
- **WHEN** a reader reads *Relay the questions* in `skills/lets-go/SKILL.md`
- **THEN** it names the build agent's question about an unnamed requirement as a question with no recommendation

## REMOVED Requirements

### Requirement: The code round asks the user about a test writer's test
**Reason**: The dispute round is gone. The build agent sends the test writer a message, and only the test writer changes its tests.
**Migration**: *The code round sends a message about a test it thinks is wrong*, for a test, and *The code round asks the user about an unnamed requirement*, for a requirement with no test.

### Requirement: The code round acts only on the user's own answer
**Reason**: The user no longer approves a change that the build agent makes to a test of the test writer. Only an answer about an unnamed requirement is left.
**Migration**: *The code round acts on the answer about an unnamed requirement*, and for a test *The code round sends a message about a test it thinks is wrong*.

### Requirement: The code round acts on a dispute round's outcome
**Reason**: The dispute round is gone. The build agent sends the test writer a message, and only the test writer changes its tests.
**Migration**: The outcome comes as a reply, as *The code round sends a message about a test it thinks is wrong* says.

### Requirement: The dispute round's marker and gap line are the same in lets-build and lets-go
**Reason**: The dispute round is gone. The build agent sends the test writer a message, and only the test writer changes its tests.
**Migration**: No marker and no fixed line replaces them: a reply is a message with its own text.
