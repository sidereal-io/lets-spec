## Purpose

Says what the test step does on `lets-standard`: a test writer, preferably
from another model family than the builder's, writes a change's failing
tests from its specs and contracts, before the code exists, and records
itself in the pull request.

## ADDED Requirements

### Requirement: The lets-test skill runs the test step
Let's Spec SHALL ship a skill named `lets-test`, in `skills/lets-test/SKILL.md`. It SHALL run the test step for the change named by the current branch. Before it writes anything, it SHALL check that the branch is not the default branch, that `openspec/changes/<branch>/` exists, that the change's `.openspec.yaml` says `schema: lets-standard`, that the branch's pull request has a **Tests** section with a `Contracts: ` line, as *The contracts round records its commit* in the `contract-first-builds` capability says, and that the commit that line names is an ancestor of `HEAD`, so that `git merge-base --is-ancestor <sha> HEAD` succeeds. When any check fails, it SHALL write nothing, and stop with a `failed` report whose reason names the check that failed.

#### Scenario: A change ready for its tests
- **WHEN** the test writer runs `lets-test` on the branch `lets-go-story`, whose change says `schema: lets-standard`, and pull request #167's body has a `## Tests` line followed by `Contracts: 4e1a2b3`
- **THEN** the skill goes on to read the specs and the contracts commit

#### Scenario: No contracts round yet
- **WHEN** the test writer runs `lets-test` on a `lets-standard` change whose pull request has no `## Tests` line
- **THEN** it commits nothing, leaves the pull request's body as it was, and reports `failed` with a reason that names the missing `Contracts: ` line

#### Scenario: A contracts commit the branch no longer holds
- **WHEN** the test writer runs `lets-test` on a `lets-standard` change whose **Tests** section says `Contracts: 4e1a2b3`, and a rebase left `4e1a2b3` out of the branch's history, though git can still find it
- **THEN** it commits nothing, leaves the pull request's body as it was, and reports `failed` with a reason that names `4e1a2b3` and says it is not an ancestor of `HEAD`

#### Scenario: A lets-minimal change
- **WHEN** the test writer runs `lets-test` on a change whose `.openspec.yaml` says `schema: lets-minimal`
- **THEN** it commits nothing, and reports `failed` with a reason that names `lets-minimal`

### Requirement: The test writer reads only the specs, the contracts, the tests and what it needs to run them
The skill SHALL tell the test writer to read only these:

- the change's delta specs in `openspec/changes/<name>/specs/`, and the main specs they change;
- the commit that the **Tests** section's `Contracts: ` line names, and the full current text of each file that commit changes;
- the project's existing tests and test helpers;
- the change's `.openspec.yaml`, the pull request body, the project's instructions (`AGENTS.md` and `CLAUDE.md`), the project's test-runner configuration, `openspec/config.yaml`, which names the shared glossary, and the glossaries that apply to the change.

It SHALL tell the test writer not to read the change's `design.md`, `tasks.md`, `brainstorm.md` or `proposal.md`, and not to read any other source code.

#### Scenario: The skill names what to read
- **WHEN** a reader reads `skills/lets-test/SKILL.md`
- **THEN** it names the change's specs, the commit the `Contracts: ` line names and the full text of each file it changes, the project's existing tests and test helpers, the change's `.openspec.yaml`, the pull request body, `AGENTS.md`, `CLAUDE.md`, the test-runner configuration, `openspec/config.yaml` and the glossaries as the only things to read, and says not to read `design.md`, `tasks.md`, `brainstorm.md` or `proposal.md`

#### Scenario: A contracts commit that changes part of a file
- **WHEN** the contracts commit adds one exported type to `lets/src/go/records.ts`, a file that already holds other code
- **THEN** the skill lets the test writer read the whole current text of `lets/src/go/records.ts`, and no source file that the contracts commit does not change

#### Scenario: An empty contracts commit
- **WHEN** the commit that the `Contracts: ` line names changes no file
- **THEN** the skill tells the test writer that the specs are the only contracts, and to write the tests from them

### Requirement: The test writer writes a failing test for every requirement
The skill SHALL tell the test writer to write black-box and invariant tests at the change's public boundaries, with at least one test for every requirement in the change's delta specs. Each expected value SHALL come from a spec scenario or a worked example, never from code. The test writer SHALL run the tests, and each SHALL fail because the behavior it checks is missing. A test that passes SHALL be rewritten until it fails for that reason. When the test writer finds that the behavior already exists, it SHALL stop with a `needs-input` report, because the plan assumed the behavior was missing.

#### Scenario: Three requirements
- **WHEN** the change's delta specs hold three requirements
- **THEN** the test writer commits at least one test for each, and each fails when it runs

#### Scenario: A test that passes at once
- **WHEN** a test the test writer has just written passes before the code exists
- **THEN** the skill tells it to rewrite the test until it fails because the behavior is missing

#### Scenario: The behavior already exists
- **WHEN** the test writer finds that the project already has the behavior a requirement describes
- **THEN** it stops with a `needs-input` report that names the requirement, and commits no test

### Requirement: The test writer commits its tests in one test commit
The test writer SHALL commit all its tests in one commit whose message starts `test:`, while they fail. When the prompt has an `## Author` section, the commit's trailer block SHALL hold its `Co-Authored-By` line. When no requirement has behavior a test can check, as on a change whose `.openspec.yaml` sets `skip_specs: true` and which so has no delta specs, the test writer SHALL make one empty commit whose message starts `test:` and says so, so the step always ends with one commit. When a commit hook refuses the commit, for example because it runs the tests, the test writer SHALL stop with a `needs-input` report and SHALL never bypass the hook, for example with `--no-verify`.

#### Scenario: The tests are committed
- **WHEN** the test writer has written failing tests for a change, under a prompt whose `## Author` section names `gpt/gpt-6-luna`
- **THEN** the branch gains exactly one commit from the step, its message starts `test:`, and its trailer block holds `Co-Authored-By: gpt/gpt-6-luna`

#### Scenario: Nothing to test
- **WHEN** every requirement in the change's delta specs is about wording that no test can check
- **THEN** the test writer makes one empty commit whose message starts `test:` and says that no requirement has behavior to test

#### Scenario: A change with no delta specs
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard` and `skip_specs: true`, and `openspec/changes/<name>/specs/` holds no spec
- **THEN** the test writer makes one empty commit whose message starts `test:` and says that no requirement has behavior to test, and writes the **Tests** section's four lines

#### Scenario: A hook runs the tests
- **WHEN** the project's pre-commit hook runs the test suite and refuses the commit of failing tests
- **THEN** the test writer stops with a `needs-input` report, and does not commit with `--no-verify`

### Requirement: The test writer never writes code
The skill SHALL tell the test writer to change only test files and test helpers. It SHALL never change source code, the contracts, the specs, the plan or `tasks.md`.

#### Scenario: A test needs a missing function
- **WHEN** a test the test writer writes calls an entry point that the contracts commit declares but does not implement
- **THEN** the test writer leaves the entry point as it is, and the test fails on it

### Requirement: The test writer records itself in the Tests section
After its commit, the test writer SHALL push the branch, so that the commit it names is on the remote. Then it SHALL add these four lines to the pull request's **Tests** section, after the `Contracts: ` line, in this order:

- `Tests: <sha>`, the short hash of its commit;
- `- **Test writer:** <model>`, the model the prompt's `## Author` section names, or `unknown` when the prompt has no `## Author` section;
- `- **Builder's family:** <family>`, the families of the model values among the `Co-Authored-By` values on the commit the `Contracts: ` line names, each once, joined with `, `, or `unknown` when that commit has no model value;
- `- **Fallback:** <value>`, which is `yes` when the test writer's family is one of the builder's families, `no` when it is not, and `unknown` when the builder's family or the test writer is `unknown`.

A model value SHALL be a `Co-Authored-By` value in the form `lets` writes, `<family>` or `<family>/<model>`: it holds no space or other whitespace, and does not start with `/`. A value in any other form, such as a harness's `Claude Opus 5.5 <noreply@anthropic.com>`, SHALL name no family. A model's family SHALL be the part of its name before the first `/`, or the whole name when it holds no `/`. When those lines are already there, the test writer SHALL replace them. It SHALL leave every other line of the body as it was.

#### Scenario: A test writer from another family
- **WHEN** the contracts commit's trailer is `Co-Authored-By: claude/claude-opus-5-5`, and the test writer's `## Author` section names `gpt/gpt-6-luna`
- **THEN** the **Tests** section holds `Tests: <sha>`, `- **Test writer:** gpt/gpt-6-luna`, `- **Builder's family:** claude` and `- **Fallback:** no`, after the `Contracts: ` line

#### Scenario: The fallback
- **WHEN** the contracts commit's trailer is `Co-Authored-By: claude/claude-opus-5-5`, and the test writer's `## Author` section names `claude/claude-sonnet-5-5`
- **THEN** the section holds `- **Builder's family:** claude` and `- **Fallback:** yes`

#### Scenario: A contracts commit with no author
- **WHEN** the contracts commit has no `Co-Authored-By` line
- **THEN** the section holds `- **Builder's family:** unknown` and `- **Fallback:** unknown`

#### Scenario: A harness trailer beside the lets trailer
- **WHEN** the contracts commit's trailers are `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and `Co-Authored-By: claude/claude-opus-5-5`, and the test writer's `## Author` section names `claude/claude-sonnet-5-5`
- **THEN** the section holds `- **Builder's family:** claude` and `- **Fallback:** yes`

#### Scenario: Only a harness trailer
- **WHEN** the contracts commit's only trailer is `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- **THEN** the section holds `- **Builder's family:** unknown` and `- **Fallback:** unknown`

#### Scenario: A prompt with no Author section
- **WHEN** the contracts commit's trailer is `Co-Authored-By: claude/claude-opus-5-5`, and the test writer's prompt has no `## Author` section
- **THEN** the section holds `- **Test writer:** unknown`, `- **Builder's family:** claude` and `- **Fallback:** unknown`

#### Scenario: A model name with no slash
- **WHEN** the contracts commit's trailer is `Co-Authored-By: claude/claude-opus-5-5`, and the test writer's `## Author` section names `gemini`
- **THEN** the section holds `- **Test writer:** gemini` and `- **Fallback:** no`

#### Scenario: The commit is pushed first
- **WHEN** the test writer has committed `9c0ffee`
- **THEN** it pushes the branch before it writes `Tests: 9c0ffee` in the pull request body

#### Scenario: Other sections stay
- **WHEN** the body holds a **Plan review** section before the **Tests** section
- **THEN** after the step, the **Plan review** section is unchanged

### Requirement: The test step's report names its commit and the fallback
The test step's `done` report SHALL have, as its first evidence line, `Tests: <sha> by <model>, fallback: <value>`, with the same values as the **Tests** section's lines. Its other evidence lines SHALL list the commit and the pull request, as for any step.

#### Scenario: A done report
- **WHEN** the test writer `gpt/gpt-6-luna` committed `9c0ffee` and wrote `- **Fallback:** no`
- **THEN** its report's first evidence line is `Tests: 9c0ffee by gpt/gpt-6-luna, fallback: no`

### Requirement: lets-test ships in the standard flow only
`flows.json` SHALL list `lets-test` in the standard flow's skills and not in the minimal flow's. The README's table of step skills SHALL have a `lets-test` row that says it writes a change's failing tests from its specs and contracts, before the code, on `lets-standard`. The README's *What is this thing?* section SHALL say that five step skills do one step each, where it now says four. In the README's table of flows, the `standard` column's *Skills it adds* cell SHALL name `lets-test`, and its *Building* cell SHALL say that a test writer writes the failing tests between the contracts and the code. In the `standard` flow's table of stages, the apply row SHALL say the same.

#### Scenario: The standard release
- **WHEN** the release for the standard flow is built
- **THEN** its skills include `lets-test`

#### Scenario: The README names five step skills
- **WHEN** a reader reads the README
- **THEN** its *What is this thing?* section says five step skills do one step each, its table of step skills has a `lets-test` row, and the `standard` column of its table of flows names `lets-test`

#### Scenario: The minimal release
- **WHEN** the release for the minimal flow is built
- **THEN** its skills do not include `lets-test`
