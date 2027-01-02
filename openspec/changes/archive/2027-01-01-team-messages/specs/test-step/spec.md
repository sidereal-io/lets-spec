## ADDED Requirements

### Requirement: The test writer answers a message about its tests
`skills/lets-test/SKILL.md` SHALL tell the test writer what to do with a message about one of its tests. This SHALL hold in the session that wrote the tests and in a new one. The message says what is wrong, such as a test that does not match a scenario, or a test that an edit of the specs made old.

The test writer SHALL decide only from the requirements and scenarios of the change's delta specs and of the main specs that they change, and from the contracts. It MAY read what *The test writer reads only the specs, the contracts, and the tests and what runs them* allows, the message, and its own tests as they stand at `HEAD`. It SHALL read a file that the contracts commit changes only as it stands at that commit, with `git show <contracts>:<file>`: by now the file holds the code of the builder. It SHALL give no weight to evidence that comes from that code or from the plan. Then it SHALL do one of these, and reply when the `## Messages` section of its prompt asks for it. When no reply is asked for, the evidence of its report says what a reply would say:

- **The specs show that the test is wrong:** it changes only the test, helper or fixture that the message is about, in one commit. The message of the commit SHALL start `test:`, name the test, its file and the spec line that it now matches, hold the `Co-Authored-By` line of the prompt when there is one, and carry no `Lets-Step: test` trailer, so that the `test` record still names the test step's commit. The changed test need not fail. The reply names the commit.
- **The specs show that the test is right:** it commits nothing. The reply quotes the requirement or the scenario that the test matches.
- **The specs leave a gap:** it commits nothing and changes no spec. The reply names the requirement and says what the specs leave open.

When a message of the coordinator says that the coordinator or the user decided, the test writer SHALL make the change that the decision says. It SHALL push nothing and bypass no hook: when a hook refuses the commit, it stops with a `failed` report that names the hook.

#### Scenario: The test misread the scenario
- **WHEN** a message from `build` says that the test `records print the plan key` expects `planned`, and the scenario *A plan commit* expects `plan`
- **THEN** the test writer changes `planned` to `plan` in that test only, in one commit whose message starts `test:` and has no `Lets-Step: test` trailer, and its report holds a message `to: build` that names the commit

#### Scenario: The test is right
- **WHEN** the message gives the output of the builder's code as its evidence, and the scenario *A plan commit* expects what the test expects
- **THEN** the test writer commits nothing, and its reply quotes the scenario, not the code

#### Scenario: The specs leave a gap
- **WHEN** the message is about a key that no requirement or scenario names
- **THEN** the test writer commits nothing, and its reply names the requirement and says that it does not name the key

#### Scenario: The user decided
- **WHEN** a message of the coordinator says that the user decided that the key is `plan`, and the specs now say so
- **THEN** the test writer changes its test to expect `plan`, in one commit whose message starts `test:`

## MODIFIED Requirements

### Requirement: The test writer commits its tests in one test commit
The test writer SHALL commit all its tests in exactly one commit, whose message starts `test:`, while they fail. The commit's trailer block, the message's last paragraph, SHALL hold `Lets-Step: test`, beside the `Co-Authored-By` line from the prompt's `## Author` section when the prompt has one. Before the trailer block, the message SHALL hold:

- a paragraph whose first line is `Tested:`, with one `- ` line for each requirement it gave a test: the capability, the requirement's name, and the names of its tests with their files, the existing tests it rewrote included. For a bug it reproduced, the paragraph SHALL also hold one `- ` line that starts `bug`, then the issue's label, as the `label` field of `lets backlog item` gives it, and names the reproduction's tests with their files;
- a paragraph whose first line is `No test:`, with one `- ` line for each requirement under `## ADDED Requirements`, `## MODIFIED Requirements` or `## REMOVED Requirements` that it gave no test: the capability, the requirement's name, and the reason. For a requirement about wording that no test can check, the reason SHALL start `about wording that no test can check`. For a bug it could not reproduce with an automated test, the paragraph SHALL also hold one `- ` line that starts `bug`, then the issue's label, and gives the reason.

A paragraph with no line SHALL be left out. When the test writer gives no requirement and no bug a test, it SHALL make the commit empty, with `git commit --allow-empty`, so the step still has a record. When a commit hook refuses the commit, for example because it runs the tests, the test writer SHALL stop with a `failed` report that names the hook, and SHALL never bypass the hook, for example with `--no-verify`. It SHALL not push. It SHALL end with a `done` report whose evidence names the commit.

#### Scenario: The tests are committed
- **WHEN** the test writer has written failing tests for a change, under a prompt whose `## Author` section names `gpt/gpt-6-luna`
- **THEN** the branch gains exactly one commit from the step, its message starts `test:`, and its trailer block holds `Lets-Step: test` and `Co-Authored-By: gpt/gpt-6-luna`

#### Scenario: The requirement lists
- **WHEN** the test writer gives the go-records requirement *Test's record is the newest test commit of the change* two tests in `tests/go/records.test.ts`, and gives a MODIFIED requirement with no new scenario no test
- **THEN** its commit's message has a `Tested:` paragraph whose line names `go-records`, that requirement and both tests, and a `No test:` paragraph whose line names the MODIFIED requirement and says it has no new or changed scenario

#### Scenario: A reproduced bug
- **WHEN** the test writer reproduces bug #412 with the test "records: a bug with no delta spec" in `tests/go/records.test.ts`, on a change with no delta spec
- **THEN** its commit's message has a `Tested:` paragraph with one line that starts `- bug #412` and names that test and its file, and no `No test:` paragraph

#### Scenario: Nothing to test
- **WHEN** the test writer gives no requirement a test, because each is a MODIFIED requirement with no new or changed scenario or a requirement about wording that no test can check, and the change is not a bug
- **THEN** it makes one empty commit whose message starts `test:`, has a `No test:` paragraph that names each requirement, and whose trailer block holds `Lets-Step: test`

#### Scenario: A hook runs the tests
- **WHEN** the project's pre-commit hook runs the test suite and refuses the commit of failing tests
- **THEN** the test writer reports `failed` with a reason that names the hook, and does not commit with `--no-verify`

### Requirement: The lets-test skill runs the test step
Let's Spec SHALL ship a skill named `lets-test`, in `skills/lets-test/SKILL.md`. It SHALL run the test step for the change named by the current branch, `<name>`. Before it writes anything, it SHALL check, in this order:

1. The current branch is not the repository's default branch.
2. `openspec/changes/<name>/` exists.
3. `lets go records <name>` exits 0. When it exits non-zero, the skill SHALL show its stderr.
4. That output's `done` key maps `test` to `false`. When it maps `test` to `true`, the test step is not due: it already ran since the last contracts round, or since the plan last changed when no contracts round is on record; a task is already ticked; the change needs no test step; or every task is ticked.
5. That output's `build-contracts` record is not `null`, or its `done` key maps `build-contracts` to `true`. A `null` record with `build-contracts` mapped to `false` means the contracts round is due and has not run.

When a check fails, the skill SHALL write nothing, and stop with a `failed` report whose reason names the check that failed. When the `build-contracts` record is not `null`, it SHALL take the contracts commit from that record, as its `commit`. When the record is `null`, the change has no contracts commit, and the test writer SHALL read no contracts commit. The skill SHALL not apply a rule of its own to find the contracts commit or to decide whether the step is due: `lets go records` decides both, as *go-records* says.

When the prompt holds a `## Messages` section, and the output's `test` record is not `null`, the skill SHALL answer the messages instead of running the test step, as *The test writer answers a message about its tests* says. It SHALL make checks 1 to 3, and SHALL make neither check 4 nor check 5. When the record is `null`, the test step has not run: the skill SHALL make every check and run the step, with the messages in mind.

#### Scenario: A change ready for its tests
- **WHEN** the test writer runs `lets-test` on the branch `lets-go-story`, and `lets go records lets-go-story` exits 0, maps `test` to `false` and prints a `build-contracts` record whose `commit` is `5e1f0aa`
- **THEN** the skill goes on to read the specs and commit `5e1f0aa`

#### Scenario: A bug that needs no contracts round
- **WHEN** the test writer runs `lets-test` on the branch `lets-go-bug`, and `lets go records lets-go-bug` exits 0, maps `build-contracts` to `true` and `test` to `false`, and prints a `null` `build-contracts` record
- **THEN** the skill goes on to write the reproduction, and reads no contracts commit

#### Scenario: No contracts round on record
- **WHEN** the test writer runs `lets-test` on a change whose `lets go records` output maps `build-contracts` and `test` to `false` and prints a `null` `build-contracts` record
- **THEN** it commits nothing, and reports `failed` with a reason that says the `build-contracts` record is `null` and the contracts round has not run

#### Scenario: The step is not due
- **WHEN** the test writer runs `lets-test`, with no `## Messages` section in its prompt, on a change whose `lets go records` output maps `test` to `true`
- **THEN** it commits nothing, and reports `failed` with a reason that says `lets go records` maps `test` to `true`

#### Scenario: The records cannot be read
- **WHEN** `lets go records lets-go-story` exits 4
- **THEN** the skill shows the command's stderr, commits nothing, and reports `failed`

#### Scenario: The default branch
- **WHEN** the test writer runs `lets-test` on the repository's default branch
- **THEN** it commits nothing, and reports `failed` with a reason that names the default branch

#### Scenario: A dispute round after the test step
- **WHEN** the prompt holds a `## Messages` section, and `lets go records lets-go-story` exits 0, maps `test` to `true` and prints a `test` record whose `commit` is `7a1b2c3`
- **THEN** the skill does not stop on the `done` key, and answers the messages

#### Scenario: A dispute round with no test record
- **WHEN** the prompt holds a `## Messages` section, and `lets go records lets-go-story` prints a `null` `test` record and maps `test` to `false`
- **THEN** the skill runs the test step, with checks 4 and 5

## REMOVED Requirements

### Requirement: The test writer settles a disputed test from the specs
**Reason**: The dispute round is gone. The test writer answers a message, in its own session when that can go on.
**Migration**: *The test writer answers a message about its tests* keeps what the test writer may read, and that the specs decide.

### Requirement: A dispute round ends in one of three outcomes
**Reason**: The dispute round is gone. The test writer answers a message, in its own session when that can go on.
**Migration**: The three cases stay, in *The test writer answers a message about its tests*. The reply is a message, and not a fixed evidence line.

### Requirement: The dispute round's outcome lines match on both sides
**Reason**: The dispute round is gone. The test writer answers a message, in its own session when that can go on.
**Migration**: None: no fixed line is left to match.
