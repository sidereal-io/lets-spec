## MODIFIED Requirements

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

## ADDED Requirements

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
