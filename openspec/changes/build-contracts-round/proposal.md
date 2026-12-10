<!-- Plain language: Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

The test step (#374) must write its tests after a change's contracts and
before its code. Today `lets-go` runs the whole build in one session, so
there is no point between the contracts and the code where another
session can run. The closed plan for #374 (pull request #410) tried to
add that point and the test step together, and took six plan reviews.
This change adds the point on its own: `lets-go` runs the build in two
build rounds.

## What Changes

- `lets-go`'s step table gets a `build-contracts` row before the `build`
  row. It runs on every schema (D1), for a change whose delta specs add,
  change or remove at least one requirement (D6, D8). Any other change
  builds in one round, as today.
- The contracts round runs `lets-build` with a prompt that names the
  round. It writes the shared contracts only, ticks no task, and makes
  one commit that carries a `Lets-Step: build-contracts` trailer (D2).
  With no contract to write, the commit is empty (D9). A Deviations
  Ledger note goes in the commit's message (D12).
- The code round is the `build` row. It goes on from the contracts
  commit as the build does today, ticks the shared-contracts tasks in
  its first commit that ticks a task, and copies the contracts commit's
  notes into the Deviations Ledger there (D2, D12). It takes the
  contracts commit from the `build-contracts` record, and hands off only
  once (D15).
- `lets go records` prints a `build-contracts` record and a
  `build-contracts` done answer. The record is the newest commit that
  carries the trailer and whose tree holds the change's `tasks.md`, so
  another change's contracts commit does not count (D14). It counts only
  while neither it nor a later commit has changed the plan (D3, D4). So a revised plan, or a partly built change
  from before this ships, gets a contracts round before the rest of the
  build (D11). A change with every task ticked counts as done.
- `lets go step-prompt` takes `--for build-contracts`. The schemas do
  not change and name neither `lets-go` nor its records (D5).
- `lets-build` run alone, outside `lets-go`, works as today (D10).
- `lets-go`'s step lines, Skip lines and `lets go records --help` name
  the new row. **BREAKING** for anything that parses
  `lets go records` output: the line gains a key, so it has eight keys,
  not seven. `lets-go` and `lets` ship together in one release.
- The glossary gains *Build round* (D13), committed with this plan.

The test step itself is not part of this change (D7).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `go-records`: a `build-contracts` record and done answer; when a change
  needs a contracts round; the output's keys, the `null-record` row and
  the help.
- `go-step-prompt`: the `build-contracts` value of `--for`, its prompt,
  its flags and the help.
- `lets-go`: the step table's new row, the order of the walk, the
  session label and `--for` value of the contracts round, its `Done` and
  `Skipped` lines, and the README's description of the run.
- `contract-first-builds`: what `lets-build` does in the contracts round
  and in the code round that follows it.

## Impact

- Code: `lets/src/go/walk.ts`, `lets/src/go/records.ts`,
  `lets/src/go/plan-review.ts` (the plan-change rule becomes shared),
  `lets/src/go/step-prompt.ts`, `lets/src/main.ts` (help).
- Skills: `skills/lets-go/SKILL.md`, `skills/lets-go/references/epic-run.md`,
  `skills/lets-go/references/story-run.md`, `skills/lets-build/SKILL.md`.
- Docs: `README.md`, `openspec/glossary.md`, and
  `skills/lets-go/references/terms.md`, which copies the glossary's
  *Build round* entry and the Step entry's new sentence, committed with
  this plan.
- Tests: `tests/go/records.test.ts`, `tests/go/step-prompt.test.ts`.
- Not changed: `schemas/lets-standard/schema.yaml`,
  `schemas/lets-minimal/schema.yaml`, `lets delegate` and its intents,
  and the backlog commands.
