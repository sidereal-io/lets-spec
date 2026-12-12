<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## MODIFIED Requirements

### Requirement: The test writer writes a failing test for each added requirement and each new or changed scenario
The skill SHALL tell the test writer to write black-box and invariant tests at the change's public boundaries for:

- each requirement under `## ADDED Requirements` in the change's delta specs;
- each scenario of a requirement under `## MODIFIED Requirements` that the same requirement of the main spec does not hold, or holds with other text;
- each requirement under `## REMOVED Requirements`, with a test that checks its behavior is gone, as *The test writer checks that each removed requirement's behavior is gone* says.

A scenario that a MODIFIED requirement carries unchanged SHALL need no new test. A requirement under `## RENAMED Requirements` SHALL get no test from the test writer. A requirement about wording that no test can check SHALL get no test, as *The test writer names each requirement about wording that no test can check* says. A MODIFIED requirement with no new or changed scenario SHALL get no test, and the test writer SHALL name it as a requirement with no test, with that reason. The test writer SHALL run its tests, and each SHALL fail because the behavior it checks is missing.

#### Scenario: Three added requirements
- **WHEN** the change's delta specs hold three ADDED requirements
- **THEN** the test writer commits at least one test for each, and each fails when it runs

#### Scenario: A modified requirement with unchanged scenarios
- **WHEN** a MODIFIED requirement in the change's delta specs holds three scenarios, two of them the same as in the main spec and one new
- **THEN** the test writer commits a failing test for the new scenario, and no new test for the two unchanged scenarios

#### Scenario: A removed requirement
- **WHEN** the change's delta specs hold one ADDED requirement and one REMOVED requirement, and the project still has the removed requirement's behavior
- **THEN** the test writer commits a failing test for each

#### Scenario: A renamed requirement
- **WHEN** the change's delta specs hold one ADDED requirement and a `## RENAMED Requirements` section that renames another
- **THEN** the test writer commits a failing test for the ADDED requirement, and no test for the renamed one

### Requirement: The test writer commits its tests in one test commit
The test writer SHALL commit all its tests in exactly one commit, whose message starts `test:`, while they fail. The commit's trailer block, the message's last paragraph, SHALL hold `Lets-Step: test`, beside the `Co-Authored-By` line from the prompt's `## Author` section when the prompt has one. Before the trailer block, the message SHALL hold:

- a paragraph whose first line is `Tested:`, with one `- ` line for each requirement it gave a test: the capability, the requirement's name, and the names of its tests with their files, the existing tests it rewrote included;
- a paragraph whose first line is `No test:`, with one `- ` line for each requirement under `## ADDED Requirements`, `## MODIFIED Requirements` or `## REMOVED Requirements` that it gave no test: the capability, the requirement's name, and the reason. For a requirement about wording that no test can check, the reason SHALL start `about wording that no test can check`.

A paragraph with no line SHALL be left out. When the test writer gives no requirement a test, it SHALL make the commit empty, with `git commit --allow-empty`, so the step still has a record. When a commit hook refuses the commit, for example because it runs the tests, the test writer SHALL stop with a `failed` report that names the hook, and SHALL never bypass the hook, for example with `--no-verify`. It SHALL not push. It SHALL end with a `done` report whose evidence names the commit.

#### Scenario: The tests are committed
- **WHEN** the test writer has written failing tests for a change, under a prompt whose `## Author` section names `gpt/gpt-6-luna`
- **THEN** the branch gains exactly one commit from the step, its message starts `test:`, and its trailer block holds `Lets-Step: test` and `Co-Authored-By: gpt/gpt-6-luna`

#### Scenario: The requirement lists
- **WHEN** the test writer gives the go-records requirement *Test's record is the newest test commit after the contracts commit* two tests in `tests/go/records.test.ts`, and gives a MODIFIED requirement with no new scenario no test
- **THEN** its commit's message has a `Tested:` paragraph whose line names `go-records`, that requirement and both tests, and a `No test:` paragraph whose line names the MODIFIED requirement and says it has no new or changed scenario

#### Scenario: Nothing to test
- **WHEN** the test writer gives no requirement a test, because each is a MODIFIED requirement with no new or changed scenario or a requirement about wording that no test can check
- **THEN** it makes one empty commit whose message starts `test:`, has a `No test:` paragraph that names each requirement, and whose trailer block holds `Lets-Step: test`

#### Scenario: A hook runs the tests
- **WHEN** the project's pre-commit hook runs the test suite and refuses the commit of failing tests
- **THEN** the test writer reports `failed` with a reason that names the hook, and does not commit with `--no-verify`

## ADDED Requirements

### Requirement: The test writer checks that each removed requirement's behavior is gone
The skill SHALL tell the test writer, for each requirement under `## REMOVED Requirements` in the change's delta specs, to read the requirement of the same name in the main spec, and to write a test at the change's public boundaries that checks the behavior it describes is gone. The test SHALL take its expected values from that main spec requirement and its scenarios, and from the delta's **Reason** and **Migration**, never from code. The test SHALL fail while the project still has the behavior. When the test passes before any code changes, because the behavior is already gone, the test writer SHALL commit nothing and stop with a `failed` report whose reason names the requirement and the test, as it does when an ADDED requirement's behavior already exists.

#### Scenario: A removed requirement whose behavior is still there
- **WHEN** the change's delta specs remove the requirement that `lets go --help` names `questions`, and `lets go --help` still names `questions`
- **THEN** the test writer commits a test that checks `lets go --help` does not name `questions`, and the test fails when it runs

#### Scenario: The removed behavior is already gone
- **WHEN** the change's delta specs remove the requirement that `lets go --help` names `questions`, and `lets go --help` already does not name it before any code changes
- **THEN** the test writer commits nothing, and reports `failed` with a reason that names the requirement and the test

### Requirement: The test writer rewrites existing tests of old behavior
The skill SHALL tell the test writer to find each existing test in the project that asserts behavior that a MODIFIED requirement changes or a REMOVED requirement takes away. In its one `test:` commit, it SHALL rewrite each such test to check the new behavior, or that the old behavior is gone, so that the test fails until the code changes. It SHALL never delete or skip such a test. A rewritten test SHALL count as one of the test writer's tests, and the test writer SHALL name it on the `Tested:` line of the requirement it checks.

#### Scenario: An existing test of a modified requirement
- **WHEN** a MODIFIED requirement changes the output of `lets go records` from seven keys to nine, and an existing test in `tests/go/records.test.ts` expects seven keys
- **THEN** the test writer's `test:` commit changes that test to expect the nine keys, the test fails when it runs, and the commit's `Tested:` line for that requirement names it

#### Scenario: An existing test of a removed requirement
- **WHEN** a REMOVED requirement said `lets go --help` names `questions`, and an existing test in `tests/go/questions.test.ts` checks that it does
- **THEN** the test writer's `test:` commit rewrites that test to check that `lets go --help` does not name `questions`, does not delete it, and the test fails when it runs

### Requirement: The test writer names each requirement about wording that no test can check
A requirement SHALL count as about wording that no test can check only when its scenarios describe how a document or a skill reads to a person, and name no output and no exact text that a test can observe. A requirement with a scenario that names exact text a file must hold, or must not hold, SHALL not count: the test writer SHALL write a test that reads the file. The test writer SHALL give a requirement about wording no test, whether it is ADDED, MODIFIED or REMOVED, and SHALL name it on its own `- ` line under `No test:`, with a reason that starts `about wording that no test can check`. `skills/lets-test/SKILL.md` and `skills/lets-build/SKILL.md` SHALL both hold the text `about wording that no test can check`, so the test writer writes the reason the builder looks for.

#### Scenario: A requirement about how the README reads
- **WHEN** an ADDED requirement's only scenario says that the README's `lets-go` section names the test step between the contracts round and the code round, and names no exact text
- **THEN** the test writer gives it no test, and its `test:` commit's `No test:` paragraph has a line that names the requirement, with a reason that starts `about wording that no test can check`

#### Scenario: A requirement that names exact text
- **WHEN** an ADDED requirement's scenario says that `skills/lets-go/SKILL.md` holds `Skipped test: failing tests committed <date> (<sha>).`, and the file does not hold it yet
- **THEN** the test writer commits a test that reads `skills/lets-go/SKILL.md` and checks that it holds that text, and the test fails when it runs

#### Scenario: Both skills hold the reason
- **WHEN** a reader reads `skills/lets-test/SKILL.md` and `skills/lets-build/SKILL.md`
- **THEN** each holds `about wording that no test can check`
