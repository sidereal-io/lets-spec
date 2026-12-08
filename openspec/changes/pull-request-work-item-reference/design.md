## Context

- `lets backlog item <i>` prints `itemView(await adapter.readItem(key))` (`lets/src/backlog/commands.ts:289`). `itemView` in `policy.ts` passes every `Item` field through, so a new field on `Item` reaches the output with no change there.
- The `Item` type lives in `lets/types/backlog-provider.d.ts`, the one contract the GitHub adapter and every plugin are written against. `plugin.ts` checks each plugin result against a shape (`ITEM`, line 248) and drops every field the shape does not name.
- The GitHub adapter already computes an item's label with `labelOf` (`github.ts:282`): `#<n>`, or `<owner>/<repo>#<n>` when the issue's URL names another repository.
- `readItem` is called by `item`, `waves`, `edit`, `add`, `comment`, and `create` when it finds an issue with the same title. Every one of them runs the `ITEM` check on a plugin's answer.
- The texts that write `Closes #<n>` today are listed in brainstorm D1. `tests/contracts/fields.test.ts` already reads the schemas, the skills and `overlays/AGENTS.md`, and checks each "`x` field" they name against `lets backlog --help`.
- ADR-021 says skills reach the backlog only through `lets backlog`, and adapters hold only the primitives another backend would do differently.

## Goals / Non-Goals

**Goals:**

- The backlog provider, not lets and not the schema, decides the whole line a pull request holds to name its item.
- One source for that line: the `reference` field of `lets backlog item`.
- GitHub users see the same pull request description as today.

**Non-Goals:**

- Completing the item after the merge (`lets backlog complete`).
- A second provider's reference, or any default for a provider that gives none.
- The `lets-shape` documentation pull request, which keeps `Closes #<chore>` until #137 (D4).

## Test Seams

- **Primary test seam:** the `lets backlog` command, black-box, as the existing tests in `tests/backlog/` drive it: `item.test.ts` with the fake `gh`, and `plugin.test.ts` with `fixtures/fake-plugin.ts`.
- **Existing seams reused:** `tests/go/step-prompt.test.ts` for the `## Stack` text; `tests/contracts/texts.ts` (`readTexts`) for a new text check over the schemas, the skills and the overlay; `tests/contracts/fields.test.ts`, unchanged, which fails until the help names `reference`.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** the plugin contract (`apiVersion` 1 gains a required field, so existing plugins break), the `lets backlog item` output, the GitHub adapter's `readItem`, the `## Stack` text of `lets go step-prompt`, and the instructions of both schemas, two review skills and the AGENTS.md overlay. No data, no migration, no change to authorization.

## Decisions

### D-1: The reference is a field of `Item`, returned by `readItem`

The adapter's `readItem` returns `reference: string` with the other item fields. `lets backlog item` prints it through `itemView`, unchanged.

Alternatives:

- A new required adapter method, such as `pullRequestReference(key)`. It adds a backend call for a value the item read already has, and a missing method fails every command that builds the adapter, not only the ones that read an item.
- A pure function on the `Provider`, like `parseKey`, that maps a key and label to a line. It suits GitHub, but a provider whose line depends on backend data, such as a project prefix or a configured closing word, could not compute it. A missing function also fails every command, as `unknown-backlog-provider`.

The field on `Item` is the shape the issue suggests, keeps `readItem` the one read of an item, and needs no change to `itemView` or the command. This is the "required under `apiVersion` 1" decision of D7.

### D-2: GitHub writes `Closes ` and the label

`github.ts` sets `reference` to `` `Closes ${label}` ``, from the same `named(...)` label it already returns. An issue whose URL names another repository gets `Closes <owner>/<repo>#<n>` with no extra code (D2).

### D-3: lets checks the reference as one clean line

The `ITEM` shape in `plugin.ts` gets `reference` with a new check: a string that is not empty, has no white space at either end, and holds no line break (`\n` or `\r`). The fault names `reference`, so the existing message names the module, `readItem` and `reference`. A multi-line or empty value would break the description the schemas write, so lets refuses it before an agent copies it. The check runs on every `readItem` answer, so every command that reads an item fails the same way for an old plugin. The proposal names those commands.

### D-4: The schemas read the reference through `lets backlog item`

The brainstorm instruction of both schemas says: before opening the draft pull request, run `lets backlog item <i>`, and put its `reference` field, unchanged, on its own line in the description. When it prints an `error` field, show the user its `message` field and stop without opening the pull request (D6). The wording uses the two forms `tests/contracts/fields.test.ts` checks, so a rename of the field in lets fails a test.

`lets go step-prompt` does not read the backlog. Its `## Stack` section says to put the `Stacked on` line "after the work item reference" (D3).

### D-5: The review skills and the overlay name the term, not the GitHub line

`lets-review-build` and `lets-review-plan` say to keep "the work item reference", where they list what to keep of the body. `overlays/AGENTS.md` says a piece of work's pull request holds the work item reference that `lets backlog item` gives. The overlay's first paragraph about the backlog still names GitHub; this change touches only the pull request line.

### D-6: One contract test guards the wording

A new test in `tests/contracts/` reads the schemas, the skills and `overlays/AGENTS.md` with `readTexts`. It checks that `Closes #` appears only in `skills/lets-shape/SKILL.md`, and that each schema's brainstorm instruction names `lets backlog item` and the `reference` field. This keeps a later edit from bringing back the GitHub line.

## Risks / Trade-offs

- [Existing plugins stop working for `item`, `waves`, `edit`, `add`, `comment` and a `create` that finds its title] → The declaration file and the README's plugin section say the field is required and what it holds; the error message names `readItem` and `reference`, so the author sees the fix. D7 accepts this break.
- [An agent rewrites the line, such as adding `Closes` before a plugin's `Refs ACME-12`] → The schema says "unchanged", and the glossary defines the term as the line the provider writes.
- [`lets backlog item` fails at the moment the draft pull request should open] → The step stops and shows the message; the brainstorm commit is already pushed, so a rerun of the step opens the pull request.
- [A stacked step reads "after the work item reference" with no example] → The schema, which the same step follows, says where the reference comes from.

## Migration & Rollback

No data changes. A plugin author adds `reference` to each item `readItem` returns. Rollback is a revert of the change: the field disappears from `item`, and the schemas go back to the fixed `Closes #<n>`. Pull requests opened in between keep the line they hold, which on GitHub is the same text.
