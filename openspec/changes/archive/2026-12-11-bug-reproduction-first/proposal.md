<!-- Plain language: Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

When a bug is fixed today, the model that writes the fix also writes the
test that shows the bug, after the fix. That test can share the fixer's
misreading of the bug, so it passes while the bug stays. #374 added a
test step, where a test writer in a session of its own writes failing
tests before the code. This change uses that step to reproduce a bug
from its report, before anyone fixes it.

## What Changes

- Every change whose issue's Kind is Bug gets a test step, whatever its
  schema (D1). The test writer writes a failing test that reproduces the
  bug, in the step's one `test:` commit (D2).
- The test step runs for a bug even when its delta specs add or change
  no requirement, and so with no contracts round before it. The
  reproduction then runs against today's code (D3).
- For a bug, the test writer also reads the issue body that
  `lets backlog item` prints: *Expected*, *Actual*, *How to reproduce*
  and *Relevant code*. It takes the expected value from *Expected* or a
  spec, and never reads the issue's comments (D4). Delta specs, when the
  change has them, are tested as today, in the same commit (D5).
- When the bug does not reproduce, the test writer commits nothing and
  stops with `failed` (D7). When no automated test can reproduce it, the
  test commit names the bug under `No test:` (D8).
- The code round fixes the bug until the reproduction passes, and never
  edits it (D9). It now reads the test commit even when no contracts
  round ran.
- The plan step records the issue's Kind in the change's
  `.openspec.yaml`, so `lets go records` and `lets-test` read the branch
  to see that a change is a bug, never the backlog (D12).
- Chores get no reproduction; nothing else changes for them (D6).
- The README says that a bug gets a reproduction before its fix.

No change is **BREAKING**. A change planned before this ships has no
recorded Kind, so it gets no reproduction.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `go-records`: a change recorded as a Bug needs a test step, whatever
  its delta specs say. The `test` record of a change that needs no
  contracts round is the newest test commit since the plan last changed.
  The help says both.
- `test-step`: `lets-test` runs without a contracts record when the
  change needs no contracts round. For a bug it reads the issue body,
  writes the reproduction, and names the bug in its commit's `Tested:`
  or `No test:` paragraph. It stops when the bug does not reproduce.
- `contract-first-builds`: the code round reads the `test` record even
  when the `build-contracts` record is `null`, keeps the reproduction
  as one of the test writer's tests, and makes it pass.
- `lets-go`: the plan step records the issue's Kind in `.openspec.yaml`;
  the test row's record says where a bug's test commit can sit; the
  README names the reproduction.

## Impact

- `lets/src/go/records.ts`: reads the recorded Kind from `HEAD`, and
  finds the `test` record without a contracts commit. `lets go records
  --help` text. Tests in `tests/go/records.test.ts`.
- `skills/lets-test/SKILL.md`: its checks, what it may read, the
  reproduction and its commit lines.
- `skills/lets-build/SKILL.md`: *Apply*, steps 2 and 4.
- `skills/lets-plan/SKILL.md`, and the brainstorm instruction of
  `schemas/lets-standard/schema.yaml` and `schemas/lets-minimal/schema.yaml`:
  keep the `kind` field and write it to `.openspec.yaml`.
- `skills/lets-go/SKILL.md`: the intro and the test row of the step
  table. `README.md`: the `lets-go` section.
- No new dependency. Changes in flight keep working: with no recorded
  Kind, every rule reads as it does today.
