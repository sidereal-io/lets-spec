## Why

Every draft pull request that a lets-go run opens says `Closes #<n>`, written as fixed text in the schemas (D1). Only GitHub understands that line. A team whose backlog provider is not GitHub loses its item's key on the pull request, and a later job cannot find the key to complete the item there. The other providers (#138, #140, #142) need this before they can ship.

## What Changes

- `lets backlog item <i>` returns a new `reference` field: the work item reference, the whole line the pull request's description holds, as the backlog provider writes it (D5).
- The GitHub backlog provider writes `Closes ` and the item's label: `Closes #<n>`, or `Closes owner/repo#<n>` for an issue in another repository (D2). For GitHub users nothing visible changes.
- **BREAKING** for backlog provider plugins: under `apiVersion` 1, a plugin's `readItem` must return the item's `reference`. A plugin written before this change fails with `backend-failed` until its author adds it (D7): `lets backlog item`, and every other command that reads an item through `readItem`, which are `waves`, `edit`, `add`, `comment`, and `create` when it finds an issue with the same title. The declaration file and the README's plugin section say so, and the README's example plugin returns a `reference` from `readItem`.
- `lets-plan` runs `lets backlog item <i>` before it invokes `openspec-propose`, and keeps its `reference` field for the pull request. When the command fails, it stops with nothing written, so a rerun starts clean (D9, D11). It takes `<i>` from the step prompt's `Key:` line; with no such line, it takes the key the caller gives or finds it, as it does today.
- The brainstorm instruction of `schemas/lets-standard` and `schemas/lets-minimal` copies the kept `reference` field unchanged into the draft pull request's description, in place of `Closes #<n>` (D6). When the session kept none, because `lets-plan` did not run, it runs `lets backlog item <i>` just before it opens the pull request.
- `lets go step-prompt` prints the item's key on a line of its own, ``Key: `<i>` ``, so the step runs `lets backlog item` with the key and not with the label (D10).
- The fix by hand for `brainstorm-without-pull-request` in `skills/lets-go/references/records.md` says to open the draft pull request with the `reference` field of `lets backlog item <i>`. For a stacked story it adds the line `Stacked on #<blocker-pr>; merge that first.` after the reference, and says that the base and that line come from the blocker's pull request (D9, D12).
- `lets-review-build`, `lets-review-plan` and `overlays/AGENTS.md` keep and name the work item reference instead of `Closes #<n>`.
- The `## Stack` section that `lets go step-prompt` writes puts its `Stacked on` line after the work item reference, not after `Closes #<i>`. Step-prompt still reads no backlog (D3).
- The shared glossary holds the term Work item reference (D8). It was committed with the brainstorm.

Not changed: the documentation pull request that `lets-shape` opens keeps `Closes #<chore>`, until #137 moves shaping behind `lets backlog` (D4). How a person finds a stacked story's base when a rerun stops before any step prompt is older than this change, and is #399 (D12). Calling `lets backlog complete` after the merge, and any second provider's reference, are out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `lets-backlog`: `item` returns the `reference` field, and the GitHub backlog provider's reference is `Closes ` and the item's label.
- `backlog-provider-plugins`: a plugin's `readItem` must return the item's `reference` under `apiVersion` 1, and lets checks it as it checks every other field.
- `go-step-prompt`: a walk step's prompt prints the item's key on its third line, and the `## Stack` section puts its `Stacked on` line after the work item reference.
- `lets-go`: `lets-plan` reads the work item reference from `lets backlog item` before anything is written, and the schemas write it into the draft pull request; the review skills and the AGENTS.md overlay keep it; and the fix for a committed brainstorm with no pull request names where the reference, and a stacked story's base and `Stacked on` line, come from.

## Impact

- Code: `lets/types/backlog-provider.d.ts` (the `Item` type and its comment), `lets/src/backlog/github.ts` (`readItem`), `lets/src/backlog/plugin.ts` (the `ITEM` shape check), `lets/src/backlog/commands.ts` (the `item` help line), `lets/src/go/step-prompt.ts` (the `Key:` line and the `## Stack` text).
- Texts: `skills/lets-plan/SKILL.md`, `schemas/lets-standard/schema.yaml`, `schemas/lets-minimal/schema.yaml`, `skills/lets-review-build/SKILL.md`, `skills/lets-review-plan/SKILL.md`, `skills/lets-go/references/records.md`, `overlays/AGENTS.md`, `README.md` (*Write a backlog provider plugin*, its prose and its example).
- Tests: `tests/lets/backlog/` and `tests/backlog/` (the item and plugin tests, and the fake provider and fake plugin), `tests/go/step-prompt.test.ts`, and the contract tests that read the texts, such as `tests/contracts/fields.test.ts`, and a new `tests/contracts/work-item-reference.test.ts`.
- Plugins: every existing backlog provider plugin must add `reference` to what `readItem` returns.
