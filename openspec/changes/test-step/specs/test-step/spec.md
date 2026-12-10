## Purpose

Says what the test step does on `lets-standard`: a test writer, preferably
from another model family than the builder's, writes a change's failing
tests from its specs and contracts, before the code exists, and records
itself in the pull request.

## ADDED Requirements

### Requirement: The lets-test skill runs the test step
Let's Spec SHALL ship a skill named `lets-test`, in `skills/lets-test/SKILL.md`. It SHALL run the test step for the change named by the current branch. Before it writes anything, it SHALL check that the branch is not the default branch, that `openspec/changes/<branch>/` exists, that the change's `.openspec.yaml` says `schema: lets-standard`, and that the `build-contracts` record that `lets go records <name>` prints is not `null`. That record is `null` when the pull request's **Tests** section has no `Contracts: ` line, as *The contracts round records its commit* in the `contract-first-builds` capability says, and when the commit that line names is not an ancestor of `HEAD`, as *Build contracts' record comes from the Tests section* in the `go-records` capability says. The skill SHALL take the contracts commit from that record's `commit` field, and SHALL not read the pull request body to find it. When any check fails, it SHALL write nothing, and stop with a `failed` report whose reason names the check that failed.

#### Scenario: A change ready for its tests
- **WHEN** the test writer runs `lets-test` on the branch `lets-go-story`, whose change says `schema: lets-standard`, and `lets go records lets-go-story` prints a `build-contracts` record whose `commit` is `4e1a2b3`
- **THEN** the skill goes on to read the specs and commit `4e1a2b3`

#### Scenario: No contracts round yet
- **WHEN** the test writer runs `lets-test` on a `lets-standard` change whose pull request has no `## Tests` line, so `lets go records` prints a `null` `build-contracts` record
- **THEN** it commits nothing, leaves the pull request's body as it was, and reports `failed` with a reason that says the `build-contracts` record is `null`

#### Scenario: A contracts commit the branch no longer holds
- **WHEN** the test writer runs `lets-test` on a `lets-standard` change whose **Tests** section says `Contracts: 4e1a2b3`, and a rebase left `4e1a2b3` out of the branch's history, though git can still find it
- **THEN** it commits nothing, leaves the pull request's body as it was, and reports `failed` with a reason that says the `build-contracts` record is `null`

#### Scenario: A lets-minimal change
- **WHEN** the test writer runs `lets-test` on a change whose `.openspec.yaml` says `schema: lets-minimal`
- **THEN** it commits nothing, and reports `failed` with a reason that names `lets-minimal`

### Requirement: The test writer reads only the specs, the contracts, the tests and what it needs to run them
The skill SHALL tell the test writer to read only these:

- the change's delta specs in `openspec/changes/<name>/specs/`, and the main specs they change;
- the contracts commit, which the `build-contracts` record's `commit` field names, and the full current text of each file that commit changes;
- the public declarations of the boundaries the specs name: exported signatures and types, command usage and help text, schemas and package manifests;
- the non-code files the specs describe, such as skills, schemas, `flows.json` and the README;
- the project's existing tests and test helpers;
- the change's `.openspec.yaml`, the project's instructions (`AGENTS.md` and `CLAUDE.md`), the project's test-runner configuration, `openspec/config.yaml`, which names the shared glossary, and the glossaries that apply to the change.

It SHALL tell the test writer not to read the pull request body, the change's `design.md`, `tasks.md`, `brainstorm.md` or `proposal.md`, or the function bodies of any source file that the contracts commit does not change. The pull request body holds the **Plan review** section, which quotes the plan, and may hold the builder's held deviation notes.

#### Scenario: The skill names what to read
- **WHEN** a reader reads `skills/lets-test/SKILL.md`
- **THEN** it names the change's specs, the contracts commit and the full text of each file it changes, the public declarations of the boundaries the specs name, the non-code files the specs describe, the project's existing tests and test helpers, the change's `.openspec.yaml`, `AGENTS.md`, `CLAUDE.md`, the test-runner configuration, `openspec/config.yaml` and the glossaries as the only things to read, and says not to read the pull request body, `design.md`, `tasks.md`, `brainstorm.md` or `proposal.md`

#### Scenario: A contracts commit that changes part of a file
- **WHEN** the contracts commit adds one exported type to `lets/src/go/records.ts`, a file that already holds other code, and the specs also name `lets/src/go/walk.ts`, which the commit does not change
- **THEN** the skill lets the test writer read the whole current text of `lets/src/go/records.ts`, and only the exported declarations of `lets/src/go/walk.ts`

#### Scenario: An empty contracts commit
- **WHEN** the contracts commit changes no file, and the specs name the command `lets go records`
- **THEN** the skill tells the test writer that the specs are the only contracts, to write the tests from them, and that it may read the command's usage and help text and the exported declarations of the module that defines it

#### Scenario: A spec that describes a skill
- **WHEN** a delta spec says what `skills/lets-go/SKILL.md` holds
- **THEN** the skill lets the test writer read `skills/lets-go/SKILL.md`

### Requirement: The test writer writes a failing test for each new or changed behavior
The skill SHALL tell the test writer to write black-box and invariant tests at the change's public boundaries for the change's new or changed behavior: each ADDED requirement in the change's delta specs, and each scenario of a MODIFIED requirement that is not in the same requirement of the main spec, or differs from it there. A scenario that a MODIFIED requirement carries unchanged SHALL need no new test. Each expected value SHALL come from a spec scenario or a worked example, never from code. The test writer SHALL run the tests, and each SHALL fail because the behavior it checks is missing. A test that passes SHALL be rewritten until it fails for that reason. When the test writer finds that a new or changed behavior already exists, it SHALL stop with a `needs-input` report, because the plan assumed the behavior was missing. A requirement whose new or changed text is about wording that no test can check SHALL get no test, and the test writer SHALL name each such requirement in the message of its `test:` commit.

#### Scenario: Three added requirements
- **WHEN** the change's delta specs hold three ADDED requirements, each with behavior a test can check
- **THEN** the test writer commits at least one test for each, and each fails when it runs

#### Scenario: A modified requirement with unchanged scenarios
- **WHEN** a MODIFIED requirement in the change's delta specs holds three scenarios, two of them the same as in the main spec and one new
- **THEN** the test writer commits a failing test for the new scenario, and the two unchanged scenarios, which already pass, neither need a new test nor stop the step

#### Scenario: A requirement about wording
- **WHEN** the change's delta specs hold two ADDED requirements with behavior a test can check, and one ADDED requirement about wording that no test can check
- **THEN** the test writer commits failing tests for the first two, and its `test:` commit's message names the third as a requirement with no test

#### Scenario: A test that passes at once
- **WHEN** a test the test writer has just written passes before the code exists
- **THEN** the skill tells it to rewrite the test until it fails because the behavior is missing

#### Scenario: The behavior already exists
- **WHEN** the test writer finds that the project already has the behavior an ADDED requirement describes
- **THEN** it stops with a `needs-input` report that names the requirement, and commits no test

### Requirement: The test writer commits its tests in one test commit
The test writer SHALL commit all its tests in one commit whose message starts `test:`, while they fail. When the prompt has an `## Author` section, the commit's trailer block SHALL hold its `Co-Authored-By` line. When no requirement has new or changed behavior a test can check, as on a change whose `.openspec.yaml` sets `skip_specs: true` and which so has no delta specs, the test writer SHALL make one empty commit whose message starts `test:`, says so and names each requirement it holds, so the step always ends with one commit. When a commit hook refuses the commit, for example because it runs the tests, the test writer SHALL stop with a `needs-input` report and SHALL never bypass the hook, for example with `--no-verify`.

#### Scenario: The tests are committed
- **WHEN** the test writer has written failing tests for a change, under a prompt whose `## Author` section names `gpt/gpt-6-luna`
- **THEN** the branch gains exactly one commit from the step, its message starts `test:`, and its trailer block holds `Co-Authored-By: gpt/gpt-6-luna`

#### Scenario: Nothing to test
- **WHEN** every requirement in the change's delta specs is about wording that no test can check
- **THEN** the test writer makes one empty commit whose message starts `test:`, says that no requirement has behavior to test, and names each requirement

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

A model value SHALL be a value in the form `lets` writes, the form that `parseModel` in `lets/src/resolvers/kit/families.ts` accepts: `gpt`, `claude` or `gemini`, alone or followed by `/` and a model id that is not empty and holds no whitespace. A value in any other form, such as a harness's `Claude Opus 5.5 <noreply@anthropic.com>`, `alice@example.com` or `claude/`, SHALL name no family. A model value's family SHALL be the part before its first `/`, or the whole value when it holds no `/`. The test writer's family SHALL be read the same way from the model the `## Author` section names. When that model is not a model value, the `- **Fallback:** ` line SHALL say `unknown`. When those lines are already there, the test writer SHALL replace them. It SHALL leave every other line of the body as it was.

The test writer SHALL never read the pull request body. To write its lines, it SHALL run a command that saves the body to a file in `.workspace/`, edits the lines in that file and runs `gh pr edit --body-file` with it, and that prints none of the body.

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

#### Scenario: Trailers that name no model family
- **WHEN** the contracts commit's trailers are `Co-Authored-By: alice@example.com` and `Co-Authored-By: claude/`
- **THEN** the section holds `- **Builder's family:** unknown` and `- **Fallback:** unknown`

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

#### Scenario: The body is never printed
- **WHEN** the test writer writes its four lines
- **THEN** the command it runs saves the body to a file in `.workspace/`, edits that file and runs `gh pr edit --body-file`, and prints none of the body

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
