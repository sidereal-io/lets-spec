# test-step Specification

## Purpose
Says what the test step does: a test writer, in a session of its own,
writes a change's failing tests from its specs and contracts, after the
contracts round and before the code round, and records them in one
`test:` commit.

## Requirements

### Requirement: The lets-test skill runs the test step
Let's Spec SHALL ship a skill named `lets-test`, in `skills/lets-test/SKILL.md`. It SHALL run the test step for the change named by the current branch, `<name>`. Before it writes anything, it SHALL check, in this order:

1. The current branch is not the repository's default branch.
2. `openspec/changes/<name>/` exists.
3. `lets go records <name>` exits 0. When it exits non-zero, the skill SHALL show its stderr.
4. That output's `done` key maps `test` to `false`. When it maps `test` to `true`, the test step is not due: it already ran since the last contracts round, a task is already ticked, the change needs no test step, or every task is ticked.
5. That output's `build-contracts` record is not `null`.

When a check fails, the skill SHALL write nothing, and stop with a `failed` report whose reason names the check that failed. It SHALL take the contracts commit from the `build-contracts` record, as its `commit`. The skill SHALL not apply a rule of its own to find the contracts commit or to decide whether the step is due: `lets go records` decides both, as *go-records* says.

When the prompt holds a `## Dispute` section, the skill SHALL run a dispute round instead of the test step, as *The test writer settles a disputed test from the specs* says. It SHALL make checks 1 to 3, then check that the output's `test` record is not `null`, and SHALL make neither check 4 nor check 5. When that check fails, it SHALL write nothing, and stop with a `failed` report whose reason says the `test` record is `null`, so no test step is on record to dispute.

#### Scenario: A change ready for its tests
- **WHEN** the test writer runs `lets-test` on the branch `lets-go-story`, and `lets go records lets-go-story` exits 0, maps `test` to `false` and prints a `build-contracts` record whose `commit` is `5e1f0aa`
- **THEN** the skill goes on to read the specs and commit `5e1f0aa`

#### Scenario: No contracts round on record
- **WHEN** the test writer runs `lets-test` on a change whose `lets go records` output maps `test` to `false` and prints a `null` `build-contracts` record
- **THEN** it commits nothing, and reports `failed` with a reason that says the `build-contracts` record is `null`

#### Scenario: The step is not due
- **WHEN** the test writer runs `lets-test`, with no `## Dispute` section in its prompt, on a change whose `lets go records` output maps `test` to `true`
- **THEN** it commits nothing, and reports `failed` with a reason that says `lets go records` maps `test` to `true`

#### Scenario: The records cannot be read
- **WHEN** `lets go records lets-go-story` exits 4
- **THEN** the skill shows the command's stderr, commits nothing, and reports `failed`

#### Scenario: The default branch
- **WHEN** the test writer runs `lets-test` on the repository's default branch
- **THEN** it commits nothing, and reports `failed` with a reason that names the default branch

#### Scenario: A dispute round after the test step
- **WHEN** the prompt holds a `## Dispute` section, and `lets go records lets-go-story` exits 0, maps `test` to `true` and prints a `test` record whose `commit` is `7a1b2c3`
- **THEN** the skill does not stop on the `done` key, and goes on to read the dispute

#### Scenario: A dispute round with no test record
- **WHEN** the prompt holds a `## Dispute` section, and `lets go records lets-go-story` prints a `null` `test` record
- **THEN** it commits nothing, and reports `failed` with a reason that says the `test` record is `null`

### Requirement: The test writer reads only the specs, the contracts, and the tests and what runs them
The skill SHALL tell the test writer that it may read these:

- the change's delta specs, each `spec.md` under `openspec/changes/<name>/specs/`, and the main spec under `openspec/specs/` that each one changes;
- the contracts commit, with `git show`, and the current text of each file that commit changes;
- the project's tests, test helpers and fixtures;
- what it needs to run the tests and to call the boundaries the specs name: the test-runner configuration, package manifests, the project's instructions (`AGENTS.md` and `CLAUDE.md`), command usage and help text, and the source files that declare those boundaries;
- the change's `.openspec.yaml`, `openspec/config.yaml`, and the glossaries that apply to the change.

It SHALL tell the test writer never to read the change's `design.md`, `tasks.md`, `brainstorm.md` or `proposal.md`, any other file under `openspec/changes/<name>/` outside `specs/` and `.openspec.yaml`, or the pull request's body. It SHALL tell the test writer to take each expected value from a spec's requirement or scenario, never from code.

#### Scenario: The skill names what to read
- **WHEN** a reader reads `skills/lets-test/SKILL.md`
- **THEN** it names the delta specs, the main specs they change, the contracts commit, the project's tests, helpers and fixtures, and what the tests need to run as what the test writer may read, and names `design.md`, `tasks.md`, `brainstorm.md`, `proposal.md` and the pull request's body as what it never reads

#### Scenario: An expected value
- **WHEN** a scenario says `lets go records` prints `{"commit":"9c0ffee","date":"2026-12-12"}`, and the current code prints something else
- **THEN** the skill tells the test writer to expect `{"commit":"9c0ffee","date":"2026-12-12"}`, as the scenario says

### Requirement: The test writer writes a failing test for each added requirement and each new or changed scenario
The skill SHALL tell the test writer to write black-box and invariant tests at the change's public boundaries for:

- each requirement under `## ADDED Requirements` in the change's delta specs;
- each scenario of a requirement under `## MODIFIED Requirements` that the same requirement of the main spec does not hold, or holds with other text.

A scenario that a MODIFIED requirement carries unchanged SHALL need no new test. A requirement under `## REMOVED Requirements` or `## RENAMED Requirements` SHALL get no test from the test writer. A MODIFIED requirement with no new or changed scenario SHALL get no test, and the test writer SHALL name it as a requirement with no test, with that reason. The test writer SHALL run its tests, and each SHALL fail because the behavior it checks is missing.

#### Scenario: Three added requirements
- **WHEN** the change's delta specs hold three ADDED requirements
- **THEN** the test writer commits at least one test for each, and each fails when it runs

#### Scenario: A modified requirement with unchanged scenarios
- **WHEN** a MODIFIED requirement in the change's delta specs holds three scenarios, two of them the same as in the main spec and one new
- **THEN** the test writer commits a failing test for the new scenario, and no new test for the two unchanged scenarios

#### Scenario: A removed requirement
- **WHEN** the change's delta specs hold one ADDED requirement and one REMOVED requirement
- **THEN** the test writer commits a failing test for the ADDED requirement, and no test for the REMOVED one

### Requirement: The test writer rewrites a test that passes, and stops when the behavior exists
The skill SHALL tell the test writer that a test which passes before the code exists is wrong, and to rewrite it until it fails because the behavior is missing. When the behavior turns out to exist already, the test writer SHALL commit nothing and stop with a `failed` report whose reason names the requirement and the test, because the plan assumed the behavior was missing.

#### Scenario: A test that passes at once
- **WHEN** a test the test writer has just written passes before the code exists
- **THEN** the skill tells it to rewrite the test until it fails because the behavior is missing

#### Scenario: The behavior already exists
- **WHEN** the test writer finds that the project already has the behavior an ADDED requirement describes
- **THEN** it commits nothing, and reports `failed` with a reason that names the requirement and the test

### Requirement: The test writer changes only tests, helpers and fixtures
The skill SHALL tell the test writer to add or change only test files, test helpers and fixtures. It SHALL never change source code, the contracts, the specs, `tasks.md`, any other path under `openspec/changes/<name>/`, or any path under `docs/decisions/`. When the test writer cannot test a requirement because a contract it needs is missing, it SHALL give that requirement no test, leave the code as it is, and name the requirement and the missing contract as the reason.

#### Scenario: A test calls a declared stub
- **WHEN** a test the test writer writes calls an entry point that the contracts commit declares as a stub that throws "not implemented"
- **THEN** the test writer leaves the entry point as it is, and the test fails on it

#### Scenario: A missing contract
- **WHEN** a requirement says a command prints a new key, and neither the contracts commit nor the project declares how a test can run that command
- **THEN** the test writer gives the requirement no test, changes no source file, and names the requirement and the missing contract in its commit's message

### Requirement: The test writer commits its tests in one test commit
The test writer SHALL commit all its tests in exactly one commit, whose message starts `test:`, while they fail. The commit's trailer block, the message's last paragraph, SHALL hold `Lets-Step: test`, beside the `Co-Authored-By` line from the prompt's `## Author` section when the prompt has one. Before the trailer block, the message SHALL hold:

- a paragraph whose first line is `Tested:`, with one `- ` line for each requirement it gave a test: the capability, the requirement's name, and the names of its tests with their files;
- a paragraph whose first line is `No test:`, with one `- ` line for each requirement under `## ADDED Requirements` or `## MODIFIED Requirements` that it gave no test: the capability, the requirement's name, and the reason.

A paragraph with no line SHALL be left out. When the test writer gives no requirement a test, it SHALL make the commit empty, with `git commit --allow-empty`, so the step still has a record. When a commit hook refuses the commit, for example because it runs the tests, the test writer SHALL stop with a `failed` report that names the hook, and SHALL never bypass the hook, for example with `--no-verify`. It SHALL not push. It SHALL end with a `done` report whose evidence names the commit.

#### Scenario: The tests are committed
- **WHEN** the test writer has written failing tests for a change, under a prompt whose `## Author` section names `gpt/gpt-6-luna`
- **THEN** the branch gains exactly one commit from the step, its message starts `test:`, and its trailer block holds `Lets-Step: test` and `Co-Authored-By: gpt/gpt-6-luna`

#### Scenario: The requirement lists
- **WHEN** the test writer gives the go-records requirement *Test's record is the newest test commit after the contracts commit* two tests in `tests/go/records.test.ts`, and gives a MODIFIED requirement with no new scenario no test
- **THEN** its commit's message has a `Tested:` paragraph whose line names `go-records`, that requirement and both tests, and a `No test:` paragraph whose line names the MODIFIED requirement and says it has no new or changed scenario

#### Scenario: Nothing to test
- **WHEN** the test writer gives no requirement a test, because each is a MODIFIED requirement with no new or changed scenario
- **THEN** it makes one empty commit whose message starts `test:`, has a `No test:` paragraph that names each requirement, and whose trailer block holds `Lets-Step: test`

#### Scenario: A hook runs the tests
- **WHEN** the project's pre-commit hook runs the test suite and refuses the commit of failing tests
- **THEN** the test writer reports `failed` with a reason that names the hook, and does not commit with `--no-verify`

### Requirement: The test step's trailer matches on both sides
The trailer `Lets-Step: test` that `lets go records` reads SHALL appear in `skills/lets-test/SKILL.md`. `lets/src/go/records.ts` SHALL export the trailer's value for the test step, beside the key it already exports, and use them to read the `test` record. A Node test SHALL build the trailer from what `records.ts` exports, never from text typed into the test, and SHALL fail, naming the trailer and `skills/lets-test/SKILL.md`, when the skill does not hold it.

#### Scenario: The skill drops the trailer
- **WHEN** an edit removes `Lets-Step: test` from `skills/lets-test/SKILL.md`
- **THEN** `pnpm test` fails, and the failure names `Lets-Step: test` and `skills/lets-test/SKILL.md`

#### Scenario: The command's trailer changes
- **WHEN** an edit changes the test step's trailer value that `lets/src/go/records.ts` exports to `tests`, and `skills/lets-test/SKILL.md` keeps `Lets-Step: test`
- **THEN** `pnpm test` fails, and the failure names `Lets-Step: tests` and `skills/lets-test/SKILL.md`

### Requirement: lets-test ships in both flows
`flows.json` SHALL list `lets-test` in the skills of both the `standard` flow and the `minimal` flow, because the test step runs on every schema.

#### Scenario: The standard release
- **WHEN** the release for the standard flow is built
- **THEN** its skills include `lets-test`

#### Scenario: The minimal release
- **WHEN** the release for the minimal flow is built
- **THEN** its skills include `lets-test`

### Requirement: The test writer settles a disputed test from the specs
When the prompt holds a `## Dispute` section, `skills/lets-test/SKILL.md` SHALL tell the test writer that the build step disputes one of its tests, and that this session is the dispute round for it. The section holds the build agent's question: the test and its file, the requirement, the spec scenario, the line of the spec the build agent reads, its evidence and the change it would make.

The test writer MAY read what *The test writer reads only the specs, the contracts, and the tests and what runs them* allows, the `## Dispute` section, and the disputed test, helper or fixture as it stands at `HEAD`. Where that requirement allows the current text of each file that the contracts commit changes, a dispute round SHALL read those files only as they stand at the contracts commit, with `git show <contracts>:<file>`: by now they hold the build agent's code. It SHALL never read what that requirement forbids. It SHALL decide the dispute only from the requirements and scenarios of the change's delta specs and the main specs they change, and from the contracts. It SHALL give no weight to any part of the build agent's evidence that comes from the code written after the test commit, or from the plan. It SHALL change only tests, helpers and fixtures, as *The test writer changes only tests, helpers and fixtures* says.

#### Scenario: Evidence from the builder's code
- **WHEN** the `## Dispute` section says the test expects `planned`, the build agent's code prints `plan`, and the scenario *A plan commit* expects `planned`
- **THEN** the test writer keeps the test, and its reason quotes the scenario *A plan commit*, not the build agent's code

#### Scenario: The skill names what the dispute round reads
- **WHEN** a reader reads `skills/lets-test/SKILL.md`
- **THEN** it names the `## Dispute` section and the disputed test as what the dispute round reads beyond the test step's list, and says the decision comes only from the specs and the contracts

### Requirement: A dispute round ends in one of three outcomes
`skills/lets-test/SKILL.md` SHALL tell the test writer to end a dispute round with a `done` report whose first evidence line is one of these, and never with a `needs-input` report, whatever the prompt's `## Questions` section says about one:

- **`test changed: commit <sha>`:** the specs show that the test is wrong. The test writer SHALL change only the disputed test, helper or fixture, so that it matches the specs, in exactly one commit. Its message SHALL start `test:`, name the test, its file and the spec line it now matches, and hold the `Co-Authored-By` line from the prompt's `## Author` section in its trailer block when the prompt has one. It SHALL carry no `Lets-Step: test` trailer, so that the `test` record still names the test step's commit. The changed test need not fail. `<sha>` is that commit.
- **`test kept: <reason>`:** the specs show that the test is right. The test writer SHALL commit nothing. `<reason>` SHALL quote or name the requirement or scenario that the test matches.
- **`gap in the specs: <note>`:** the requirements and scenarios do not settle what the test should expect. The test writer SHALL commit nothing. `<note>` SHALL name the requirement and say what the specs leave open.

When a commit hook refuses the commit, the test writer SHALL stop with a `failed` report that names the hook, and SHALL never bypass the hook. It SHALL not push.

#### Scenario: The test misread the scenario
- **WHEN** the dispute says the test `records print the plan key` expects `planned`, and the scenario *A plan commit* expects `plan`
- **THEN** the test writer changes `planned` to `plan` in that test only, in one commit whose message starts `test:` and whose trailer block holds no `Lets-Step: test`, and ends with a `done` report whose first evidence line is `test changed: commit <sha>` for that commit

#### Scenario: The test is right
- **WHEN** the dispute says the test expects `planned`, and the scenario *A plan commit* expects `planned`
- **THEN** the test writer commits nothing, and ends with a `done` report whose first evidence line starts `test kept: ` and names the scenario *A plan commit*

#### Scenario: The specs leave a gap
- **WHEN** the dispute is about a key that no requirement or scenario of the change names
- **THEN** the test writer commits nothing, and ends with a `done` report whose first evidence line starts `gap in the specs: ` and names the requirement

### Requirement: The dispute round's outcome lines match on both sides
Each of the line starts `test changed: commit `, `test kept: ` and `gap in the specs: ` SHALL appear, word for word, in `skills/lets-go/SKILL.md` and in `skills/lets-test/SKILL.md`. A Node test SHALL read the three from `skills/lets-go/SKILL.md`, never from text typed into the test, and SHALL fail, naming the line start and `skills/lets-test/SKILL.md`, when lets-test does not hold it.

#### Scenario: lets-test drops an outcome line
- **WHEN** an edit removes `test kept: ` from `skills/lets-test/SKILL.md`
- **THEN** `pnpm test` fails, and the failure names `test kept: ` and `skills/lets-test/SKILL.md`
