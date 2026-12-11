<!-- Plain language: Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

The model that writes a change's code also writes the tests that check
it, so the tests can repeat the code's own mistakes. Since #411,
`lets-go` builds in a contracts round and then a code round, each in its
own session. This change uses the gap between them: a test writer, in a
session of its own, writes the failing tests from the specs and
contracts before any code exists, and the code round makes them pass
without editing them. It is the outcome #370 asks for.

## What Changes

- `lets-go`'s step table gets a `test` row between `build-contracts`
  and `build` (D2). It runs on every schema, for a change whose delta
  specs add or change at least one requirement (D1), and only while no
  task in `tasks.md` is ticked (D13). Any other change gets no test
  step, and the row is done without a session.
- `lets-go` starts the test step with `--for test`, so it ranks the
  models by `delegate.test.guidance`, like any other step, with no rule
  about the builder's family (D3).
- A new skill, `lets-test`, runs the test step (D4). It reads only the
  delta specs, the main specs they change, the contracts commit, and the
  project's tests and what it needs to run them; never `design.md`,
  `tasks.md`, `brainstorm.md`, `proposal.md` or the pull request body
  (D5). It writes a failing test for each ADDED requirement and each new
  or changed scenario of a MODIFIED requirement (D6), changes only test
  files, helpers and fixtures (D8), and commits them in one `test:`
  commit with a `Lets-Step: test` trailer and its model's
  `Co-Authored-By` line (D7). The message lists each requirement it
  tested, with its tests, and each it gave no test, with the reason
  (D9, D12). With no test to write, the commit is empty (D11). When a
  behavior already exists, it commits nothing and fails (D10).
- `lets go records` prints a `test` record and a `test` done answer. The
  record is the newest `Lets-Step: test` commit that comes after the
  `build-contracts` record's commit, so a new contracts round after a
  plan change voids it and the test step runs again (D14).
  **BREAKING** for anything that parses `lets go records` output: the
  line gains a key, so it has nine keys, not eight. `lets-go` and `lets`
  ship together in one release.
- `lets-build`'s code round, and `lets-build` run by hand on a branch
  with a test record, write none of the test writer's tests, tick a task
  when its tests pass, and never edit a test the test writer's commit
  added or changed. When the code round thinks one is wrong, it stops
  with `failed` and names the test (D15, D16, D19). A requirement the
  test writer gave no test keeps today's rules (D17).
- The schemas do not change and name neither `lets-go`, its records nor
  `lets-test` (D18). `lets go step-prompt --for test` already names
  `lets-test`.
- `lets-test` ships in both flows. The README names the test step and
  the new skill.
- The glossary's *Step* and *Test writer* entries are already updated on
  this branch (D20, D21).

Out of scope (D22): asking the user about a disputed test (#412),
removed behavior and wording-only requirements (#413), and a bug's
reproduction (#375).

## Capabilities

### New Capabilities

- `test-step`: what the `lets-test` skill does: its checks, what it
  reads and never reads, which tests it writes, what it may change, and
  its one `test:` commit with the trailer and the requirement lists.

### Modified Capabilities

- `go-records`: a `test` record and done answer; when a change needs a
  test step; the output's keys, the `null-record` row and the help.
- `lets-go`: the step table's `test` row, the walk's order, the test
  step's session and `--for` value, its `Done` and `Skipped` lines, the
  README's description of the run and of `lets-test`, and `lets-test`
  in both flows.
- `contract-first-builds`: what `lets-build`'s code round, and
  `lets-build` run alone, do with the test writer's tests.

## Impact

- Code: `lets/src/go/walk.ts`, `lets/src/go/records.ts`,
  `lets/src/main.ts` (the help of `lets go records`).
- Skills: `skills/lets-test/SKILL.md` (new), `skills/lets-go/SKILL.md`,
  `skills/lets-go/references/epic-run.md`, `skills/lets-build/SKILL.md`.
- Release: `flows.json`.
- Docs: `README.md`. `openspec/glossary.md` and
  `skills/lets-go/references/terms.md` are already done (D20, D21).
- Tests: `tests/go/records.test.ts`; the contract tests in
  `tests/contracts/` check the new skill's links, fields and name.
- Not changed: `lets/src/go/step-prompt.ts`, which already prints the
  test prompt; `schemas/`; `lets delegate` and its intents, which
  already know `test`; and the backlog commands.
