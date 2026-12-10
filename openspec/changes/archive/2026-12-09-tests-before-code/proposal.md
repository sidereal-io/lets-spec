<!-- Plain language: Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

Today the build step works each task as contract, then code, then test, so
every test is written after the code it checks and can repeat the code's
mistakes. Epic #370 hands the tests to another model family. That needs a
point between a change's contracts and its code where the tests can be
written and committed failing. This change creates that point in one
session first; `test-step` (#374) then hands it to another session.

## What Changes

- **The build works the whole change in three phases** (D1, D4). Both
  apply instructions say: Phase 1 writes every task's contracts, Phase 2
  writes every task's black-box and invariant tests and commits them
  failing, and Phase 3 writes the code task by task. Today each task runs
  all three phases before the next task starts.
- **`lets-verify-contracts` orders its phases Constrain, Verify,
  Synthesize** (D5). Only the text the new order makes false changes: the
  description, the title and the opening of the Verify phase. The
  unit-test exception for a complex private function moves to
  Synthesize. The Hard Rules and the Exit Criteria stay. The skill is no
  longer #304's text word for word.
- **A task is ticked when its test passes after its code exists** (D2).
  The integration task still checks that every requirement in the
  change's specs has a test.
- **The build commits once per phase, then once per task** (D6): one
  commit for all Phase 1 contracts, one `test:` commit for all Phase 2
  failing tests, then one commit per task in Phase 3 with its code and its
  tick. Today it commits once per task.
- **New rules for the failing tests:**
  - A Phase 2 test that already passes is rewritten until it fails
    because the behavior is missing. If the behavior already exists, the
    builder stops and asks the user (D7).
  - In Phase 3, the builder changes its own Phase 2 test only to fix a
    mistake in the test, and records the fix. It never changes an
    expected value to match the code, and never deletes or weakens a test
    to make it pass (D8).
  - When a commit hook refuses the failing-tests commit, the builder
    stops and tells the user, and never bypasses the hook (D9).
- **The text that describes the old order changes with it** (D3):
  `lets-write-tasks`, the tasks templates of both schemas, `lets-build`
  and `README.md`.

Out of scope: another session writing the tests (#374, `test-step`), and a
handoff between builder and test writer for each task (Won't in #370).

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `contract-first-builds`: the skill's phases become Constrain, Verify,
  Synthesize, and the skill is no longer #304's text word for word; the
  apply instructions work the whole change phase by phase instead of each
  task through all three; new requirements say how the build commits and
  handles a test that passes too early, a mistaken test and a refusing
  commit hook; the no-static-checks rule names the Phase 2 test.
- `task-planning`: a task is still one behavior, now taken through its
  contract, its test and then its code, and it is ticked when its test
  passes after its code.

## Impact

- **Skills:** `skills/lets-verify-contracts/SKILL.md`,
  `skills/lets-write-tasks/SKILL.md`, `skills/lets-build/SKILL.md`.
- **Schemas:** the `apply` instruction in
  `schemas/lets-standard/schema.yaml` and
  `schemas/lets-minimal/schema.yaml`, and both
  `schemas/*/templates/tasks.md`.
- **Docs:** `README.md`, the *step skills* table and the *flows* tables.
- **Main spec:** the `## Purpose` of
  `openspec/specs/contract-first-builds/spec.md`, which a delta cannot
  change and which states the old order.
- **Every project at its next `lets sync`:** builds start writing failing
  tests before code, and the commit history of a build changes shape.
- **Unchanged:** `lets` code. `lets go records` takes the build's record
  from the last commit that changes `tasks.md`, and the last Phase 3
  commit still does. Review build reads commits by their author lines,
  not by their count.
