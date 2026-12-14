<!-- Plain language: Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

The test step from #374 leaves three gaps to the builder, so some of a
change's tests are still written by the model that writes the code. The
test writer gives no test to a removed requirement, leaves existing tests
of old behavior for the builder to fix, and has no agreed way to say that
a requirement is about wording no test can check. A change that only
removes requirements gets no test step at all. This story closes those
gaps, so that every testable requirement a change adds, changes or
removes gets its test from the test writer.

## What Changes

- The test writer gives each REMOVED requirement a failing test that
  checks its behavior is gone (D1). When that test passes before any
  code changes, it commits nothing and stops with a `failed` report
  (D6).
- A change whose delta specs only remove requirements now needs a test
  step. A change needs a test step exactly when it needs a contracts
  round (D2, D3). `lets go records` changes its `test` done answer to
  match, and its help, the `Skipped test:` line for no due test step,
  the summary at the top of `lets-go` and the README say so.
- In its one `test:` commit, the test writer rewrites each existing test
  that asserts the old behavior of a MODIFIED or REMOVED requirement, so
  that it fails until the code changes (D4). It never deletes such a
  test (D5). The rewritten test counts as one of its tests.
- The test writer names each requirement about wording that no test can
  check under `No test:`, with a fixed reason that the builder can
  recognize (D7, D8). Only a requirement whose scenarios name no output
  and no exact text counts as wording.
- The builder writes no test for a wording requirement, and its
  requirement-coverage checks, per task and in the integration task,
  skip it (D8). It ticks a task whose requirements have no test from
  the test writer by the task's planned verify command (D9).
- Out: tests for behavior the builder adds during the build (D10).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `test-step`: the test writer also tests REMOVED requirements, rewrites
  existing tests of old behavior, and names wording requirements with a
  fixed reason under `No test:`.
- `go-records`: a change needs a test step when its delta specs add,
  change or remove a requirement, so the `test` done answer changes for
  a removal-only change.
- `contract-first-builds`: the code round writes no test for a wording
  requirement, its coverage checks skip it, and a task with no test
  writer's test is ticked by its planned verify command.
- `lets-go`: the `Skipped test:` line for no due test step, and the
  README's description of when the test step runs, name removed
  requirements.

## Impact

- **Skills:** `skills/lets-test/SKILL.md`, `skills/lets-build/SKILL.md`,
  `skills/lets-go/SKILL.md`.
- **Command:** `lets go records` in `lets/src/go/records.ts` and
  `lets/src/go/walk.ts`, and its help in `lets/src/main.ts`. Its output
  keeps its shape; only the `test` done answer of a removal-only change
  changes, from `true` to `false` while no test commit is on record.
- **Tests:** `tests/go/records.test.ts`, and a check that both skills
  hold the wording reason.
- **Docs:** `README.md`'s `lets-go` section.
- **Runs in progress:** a removal-only change whose contracts round ran
  before this release, with no task ticked, now gets a test step before
  its code round. No migration is needed.
