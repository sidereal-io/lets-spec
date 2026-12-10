## Why

On `lets-standard`, the model that writes a change's code also writes the
tests that check it, so the tests can repeat the code's own mistakes.
The pieces a test step needs are now in place: the build step records its
model family (#371), it writes contracts before tests (#372), and
`lets delegate` can start a test writer with `--for test` (#373). This
change runs that step, as epic #370 asks.

## What Changes

- **`lets-go` runs a test step on `lets-standard`.** The step table gains
  two rows, `build-contracts` and `test`, before `build` (D1, D2). The
  build step now runs twice: once for the contracts only, and once for
  the code. The test step runs between the two. The contracts round
  ticks no task, so every task is ticked only after the code round
  (D16). On `lets-minimal` neither new row runs, and the build runs
  once, as today (D3).
- **A new skill, `lets-test`, runs the test step** (D6). The test writer
  reads the change's specs, the contracts commit and the files it
  changes, the public declarations of the boundaries the specs name,
  the non-code files the specs describe, the project's existing tests
  and test helpers, and what it needs to run them: the change's
  `.openspec.yaml`, the project's instructions and test-runner
  configuration, the glossaries and `openspec/config.yaml`. It never
  reads the pull request body, `design.md`, `tasks.md`, `brainstorm.md`,
  `proposal.md` or the function bodies of other source code (D4). It
  commits failing black-box and invariant tests for the change's new or
  changed behavior, and for the absence of removed behavior, in one
  `test:` commit that credits its model. In that commit it updates each
  existing test that asserts the old behavior, and it
  names in its message each requirement about wording that no test can
  check (D5, D19). On a change with
  `skip_specs: true`, which has no delta specs, that commit is empty
  (D17).
- **`lets-go` ranks the test step's models like any other step's,** by
  the guidance in `delegate.test.guidance`, then the order the options
  came in. No skill adds a family rule: a user who wants the tests
  written by another family says so in the guidance (D7).
- **The pull request records the round and the step.** A new
  **Tests** section names the contracts commit, the tests commit and the
  test writer's model. Each session
  pushes its commit before it names it there (D16).
  `lets go records` reads that section, and prints a record and a done
  answer for each new row. A record whose commit is no longer on the
  branch is `null`, so the row runs again, unless every task is
  already ticked (D13).
- **The builder never edits the test writer's tests on its own
  judgment.** A builder that thinks one is wrong stops with
  `needs-input`, with no recommendation, so `lets-go` puts the question
  to the user even at `auto` (D8, D12). When the user agrees, the
  resumed build makes only the change the user's answer states, in its
  own `test:` commit, and records it under the Deviations Ledger (D9).
  An answer that `lets-go` accepted for the user changes no test, and
  the build stops with `failed` (D12).
- **The builder's rules for a test writer's tests turn on only when
  `lets go records` prints a `test` record,** not on a `Tests:` line
  alone (D13). Its requirement-coverage checks skip the requirements
  the test writer named as wording (D19).
- **The code round ticks a task on the test writer's tests** (D18). It
  writes the command it ran as the evidence, and never counts a run
  that executes no test as a pass.
- **`lets-build` run alone is unchanged** (D10). Only a `lets-go` run
  splits the build into its two rounds.
- The glossary's *Step* entry already names the test step and
  `--for test` (D11). That edit is committed on this branch.

## Capabilities

### New Capabilities

- `test-step`: what the test step does on `lets-standard`. It covers what
  the test writer reads, what it commits, how it records itself in the
  pull request, and what it reports.

### Modified Capabilities

- `lets-go`: the step table gains the `build-contracts` and `test` rows,
  with their step lines and Skip lines. The test step's models are
  ranked like any other step's. The requirements
  that count or list the rows, their lines and their sessions name the
  new rows too, and review plan now leads to build contracts.
- `go-records`: `lets go records` prints a record and a done answer for
  `build-contracts` and `test`, read from the pull request's **Tests**
  section. Its help names them. A contract test keeps the lines the
  skills write in step with what the command reads, and checks
  `lets-go`'s new lines.
- `go-step-prompt`: `lets go step-prompt` prints the contracts round's
  prompt, and the test step's prompt names the `lets-test` skill it
  already names.
- `contract-first-builds`: the build's contracts round stops after its
  contracts, ticks no task, and commits even when it has none. The code
  round ticks the shared-contracts tasks in its first commit that ticks
  a task, and until then holds each deviation note in the **Tests**
  section, not in tasks.md. The README describes the `standard` build
  with the test writer between the contracts and the code. When a test writer
  wrote the change's tests, the builder skips writing its own and never
  changes them on its own judgment.

## Impact

- **Code:** `lets/src/go/records.ts`, `lets/src/go/walk.ts`,
  `lets/src/go/step-prompt.ts`, and the help text in `lets/src/main.ts`.
- **Skills:** a new `skills/lets-test/`; `skills/lets-go/SKILL.md`
  (*The step table*, *The step lines*, *The change's name*,
  *Run a step*, *Placeholders*) and its references, `epic-run.md`
  included; `skills/lets-build/SKILL.md`.
- **Schema:** the `apply` instruction of
  `schemas/lets-standard/schema.yaml`. `lets-minimal` is unchanged.
- **Release:** `flows.json` ships `lets-test` in the standard flow only.
- **Docs:** the README's step-skill count in *What is this thing?*, its
  step-skills table, its flow tables and its `lets-go` section; the Risks of design.md and the Consequences of
  ADR-045 and ADR-046.
- **Tests:** `tests/go/records.test.ts`, `tests/go/step-prompt.test.ts`,
  a new `tests/contracts/test-step-lines.test.ts`, which also checks
  `lets-go`'s new lines, and `tests/contracts/skills.test.ts`.
- **Compatibility:** `lets go records` prints two more keys. A change
  built or archived before this ships counts both new rows as done, so
  its run goes on as before.
- **Review build:** the test writer's `Co-Authored-By` trailer makes its
  family an author family. When that family differs from the builder's
  and only two families are set up, the code review cannot be
  independent. The user accepts this (D14).
