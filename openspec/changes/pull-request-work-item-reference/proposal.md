## Why

Every draft pull request that a lets-go run opens says `Closes #<n>`, written as fixed text in the schemas (D1). Only GitHub understands that line. A team whose backlog provider is not GitHub loses its item's key on the pull request, and a later job cannot find the key to complete the item there. The other providers (#138, #140, #142) need this before they can ship.

## What Changes

- `lets backlog item <i>` returns a new `reference` field: the work item reference, the whole line the pull request's description holds, as the backlog provider writes it (D5).
- The GitHub backlog provider writes `Closes ` and the item's label: `Closes #<n>`, or `Closes owner/repo#<n>` for an issue in another repository (D2). For GitHub users nothing visible changes.
- **BREAKING** for backlog provider plugins: under `apiVersion` 1, a plugin's `readItem` must return the item's `reference`. A plugin written before this change fails with `backend-failed` until its author adds it (D7): `lets backlog item`, and every other command that reads an item through `readItem`, which are `waves`, `edit`, `add`, `comment`, and `create` when it finds an issue with the same title. The declaration file and the README's plugin section say so.
- The brainstorm instruction of `schemas/lets-standard` and `schemas/lets-minimal` runs `lets backlog item` first, before anything is written or committed, and stops there when it fails. It copies the `reference` field unchanged into the draft pull request's description, in place of `Closes #<n>` (D6, D9).
- `lets go step-prompt` prints the item's key on a line of its own, ``Key: `<i>` ``, so the step runs `lets backlog item` with the key and not with the label (D10).
- The fix by hand for `brainstorm-without-pull-request` in `skills/lets-go/references/records.md` says to open the draft pull request with the `reference` field of `lets backlog item <i>`, and with the Stack section's base when there is one (D9).
- `lets-review-build`, `lets-review-plan` and `overlays/AGENTS.md` keep and name the work item reference instead of `Closes #<n>`.
- The `## Stack` section that `lets go step-prompt` writes puts its `Stacked on` line after the work item reference, not after `Closes #<i>`. Step-prompt still reads no backlog (D3).
- The shared glossary holds the term Work item reference (D8). It was committed with the brainstorm.

Not changed: the documentation pull request that `lets-shape` opens keeps `Closes #<chore>`, until #137 moves shaping behind `lets backlog` (D4). Calling `lets backlog complete` after the merge, and any second provider's reference, are out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `lets-backlog`: `item` returns the `reference` field, and the GitHub backlog provider's reference is `Closes ` and the item's label.
- `backlog-provider-plugins`: a plugin's `readItem` must return the item's `reference` under `apiVersion` 1, and lets checks it as it checks every other field.
- `go-step-prompt`: a walk step's prompt prints the item's key on its third line, and the `## Stack` section puts its `Stacked on` line after the work item reference.
- `lets-go`: the schemas read the work item reference from `lets backlog item` before they write anything, and write it into the draft pull request; the review skills and the AGENTS.md overlay keep it; and the fix for a committed brainstorm with no pull request names where the reference comes from.

## Impact

- Code: `lets/types/backlog-provider.d.ts` (the `Item` type and its comment), `lets/src/backlog/github.ts` (`readItem`), `lets/src/backlog/plugin.ts` (the `ITEM` shape check), `lets/src/backlog/commands.ts` (the `item` help line), `lets/src/go/step-prompt.ts` (the `Key:` line and the `## Stack` text).
- Texts: `schemas/lets-standard/schema.yaml`, `schemas/lets-minimal/schema.yaml`, `skills/lets-review-build/SKILL.md`, `skills/lets-review-plan/SKILL.md`, `skills/lets-go/references/records.md`, `overlays/AGENTS.md`, `README.md` (*Write a backlog provider plugin*).
- Tests: `tests/lets/backlog/` and `tests/backlog/` (the item and plugin tests, and the fake provider and fake plugin), `tests/go/step-prompt.test.ts`, and the contract tests that read the texts, such as `tests/contracts/fields.test.ts`.
- Plugins: every existing backlog provider plugin must add `reference` to what `readItem` returns.
