## Context

- `lets backlog item <i>` prints `itemView(await adapter.readItem(key))` (`lets/src/backlog/commands.ts:289`). `itemView` in `policy.ts` passes every `Item` field through, so a new field on `Item` reaches the output with no change there.
- The `Item` type lives in `lets/types/backlog-provider.d.ts`, the one contract the GitHub adapter and every plugin are written against. `plugin.ts` checks each plugin result against a shape (`ITEM`, line 248) and drops every field the shape does not name.
- The GitHub adapter already computes an item's label with `labelOf` (`github.ts:282`): `#<n>`, or `<owner>/<repo>#<n>` when the issue's URL names another repository.
- `readItem` is called by `item`, `waves`, `edit`, `add`, `comment`, and `create` when it finds an issue with the same title. Every one of them runs the `ITEM` check on a plugin's answer.
- The texts that write `Closes #<n>` today are listed in brainstorm D1. `tests/contracts/fields.test.ts` already reads the schemas, the skills and `overlays/AGENTS.md`, and checks each "`x` field" they name against `lets backlog --help`.
- ADR-021 says skills reach the backlog only through `lets backlog`, and adapters hold only the primitives another backend would do differently.
- `lets go step-prompt` writes the item only with a `#` in front: `Issue: #${issue}` and `for issue #${issue}` (`lets/src/go/step-prompt.ts:153`, `:161`). The value of `--issue` is the item's key, as the main `lets-go` spec's requirement *lets-go shows an item by its label and runs commands with its key* says. Before this change no step ran a `lets backlog` command with that key.
- A rerun of `lets-go` stops before any step when `brainstorm.md` is committed and the branch has no pull request (`brainstorm-without-pull-request`, `lets/src/go/walk.ts:74`). The fix by hand that `skills/lets-go/references/records.md` gives for that row is the only way on. The run stops before it writes any step prompt, so the person doing the fix has no `## Stack` section.
- `lets-plan` takes `<i>` from its caller, or finds it with `lets backlog find` (`skills/lets-plan/SKILL.md:24`), and then invokes `openspec-propose` in the same session. For a new change, `openspec-propose` runs `openspec new change`, which writes `openspec/changes/<name>/.openspec.yaml` before the brainstorm instruction is read (`.agents/skills/openspec-propose/SKILL.md:77`). An untracked file there makes the next `lets-go` run stop on `dirty-tree` (`lets/src/go/records.ts:124`).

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
- **Existing seams reused:** `tests/go/step-prompt.test.ts` for the `Key:` line and the `## Stack` text; `tests/contracts/texts.ts` (`readTexts`) for a new text check, `tests/contracts/work-item-reference.test.ts`, over the schemas, the skills, `skills/lets-go/references/records.md`, the overlay, `lets/types/backlog-provider.d.ts` and the README's plugin example; `tests/contracts/fields.test.ts`, unchanged, which fails until the help names `reference`.
- **What the seams cannot reach:** what an agent does when it follows a schema. The specs state that behavior as text the instructions must hold, and the text test checks it.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** the plugin contract (`apiVersion` 1 gains a required field, so existing plugins break), the `lets backlog item` output, the GitHub adapter's `readItem`, the `Key:` line and the `## Stack` text of `lets go step-prompt`, and the instructions of `lets-plan`, both schemas, two review skills, the records reference of `lets-go` and the AGENTS.md overlay. No data, no migration, no change to authorization.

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

### D-4: lets-plan reads the reference before it invokes propose

`lets-plan` gets a step after it finds `<i>`: run `lets backlog item <i>` and keep its `reference` field for the pull request. When it prints an `error` field, show the user its `message` field and stop. The step comes before `## Plan` invokes `openspec-propose`, so nothing is written yet and a rerun starts clean. `lets-plan` takes `<i>` from the prompt's `Key:` line (D-7); with no such line, from a key the caller gives; and otherwise finds it with `lets backlog find`, as it does today. So a direct run is covered too.

Where the brainstorm instruction of both schemas opens the draft pull request, it says to put the kept `reference` field, unchanged, on its own line in the description (D6). `lets-plan` invokes `openspec-propose` in the same session, so the value is still there. When the session kept none, because someone ran `openspec-propose` without `lets-plan`, the instruction says to run `lets backlog item <i>` just before it opens the pull request. The wording uses the two forms `tests/contracts/fields.test.ts` checks, so a rename of the field in lets fails a test.

Alternatives:

- Read at the start of the brainstorm instruction. `openspec new change` has already written `.openspec.yaml` by then, so a failed read leaves an untracked folder, and the next run stops on `dirty-tree`.
- Read just before the pull request opens. A failure then comes after the brainstorm commit is pushed, and a rerun of `lets-go` stops on `brainstorm-without-pull-request` before any step runs.

`lets go step-prompt` does not read the backlog. Its `## Stack` section says to put the `Stacked on` line "after the work item reference" (D3).

### D-5: The review skills and the overlay name the term, not the GitHub line

`lets-review-build` and `lets-review-plan` say to keep "the work item reference", where they list what to keep of the body. `overlays/AGENTS.md` says a piece of work's pull request holds the work item reference that `lets backlog item` gives. The overlay's first paragraph about the backlog still names GitHub; this change touches only the pull request line.

### D-6: One contract test guards the wording

A new test, `tests/contracts/work-item-reference.test.ts`, reads the texts with `readTexts`. Each check looks inside the one paragraph or list item that holds the instruction, the source lines between blank lines, so a word elsewhere in the file cannot make it pass:

- The declaration file: the `Item` type declares `reference: string`, and the comment right above it says `unchanged`.
- The README's plugin example: the line that defines `readItem` names `reference`.
- `lets-plan`: the item that names `lets backlog item` names the `reference` field, the `error` field, the `message` field, stop and that nothing is written, and it comes before `## Plan`. The item that says where `<i>` comes from names `Key:`, the caller and `lets backlog find`, with `Key:` first.
- Each schema: the paragraph that names the draft pull request names the `reference` field, `unchanged` and `lets backlog item`.
- Each review skill: the paragraph that holds `Keep the rest of the body` names the work item reference.
- The overlay: the item that names the work item reference names `lets backlog item`.
- The records row for `brainstorm-without-pull-request` names `lets backlog item`, the `reference` field, `Stacked on #<blocker-pr>; merge that first.` and the blocker's pull request.
- Only `skills/lets-shape/SKILL.md` holds `Closes #`, of the skills, the schemas and the overlay.

This keeps a later edit from bringing back the GitHub line or dropping an instruction to read or keep the reference.

### D-7: The step prompt prints the key on a line of its own

The walk step's prompt gets a third line, ``Key: `<i>` ``, with the value of `--issue` alone in a code span. `lets-plan` takes `<i>` from that line and runs `lets backlog item` with it. The `#` in `Issue: #<i>` stays as it is: for GitHub it is the label, and changing it is a wider change than this story.

Alternative: the schemas tell the agent to drop the leading `#` from `Issue: #<i>`. That breaks the day a provider's key starts with `#`, or a label differs from `#` and the key, and it asks the agent to parse a line made for people.

### D-8: The fix for a brainstorm with no pull request names the reference

The `brainstorm-without-pull-request` row of `skills/lets-go/references/records.md` says: push the branch, and open the draft pull request with the `reference` field of `lets backlog item <i>` on its own line. For a stacked story it also says to use the blocker's branch as the base and to put `Stacked on #<blocker-pr>; merge that first.` on its own line after the reference, and that the base and that line come from the blocker's pull request. It does not point to the `## Stack` section: the run stops before it writes any step prompt. The main `lets-go` spec's scenario *A committed brainstorm with no pull request* says `lets-go` prints this fix. D-4 makes the row rare, but a push that succeeds and a `gh pr create` that fails still reach it.

How the person finds the blocker's pull request on a rerun is not this change's. Today's fix names no base at all (`skills/lets-go/references/records.md:27`). #399 holds it.

## Risks / Trade-offs

- [Existing plugins stop working for `item`, `waves`, `edit`, `add`, `comment` and a `create` that finds its title] → The declaration file and the README's plugin section say the field is required and what it holds; the error message names `readItem` and `reference`, so the author sees the fix. D7 accepts this break.
- [An agent rewrites the line, such as adding `Closes` before a plugin's `Refs ACME-12`] → The schema says "unchanged", and the glossary defines the term as the line the provider writes.
- [`lets backlog item` fails] → `lets-plan` runs it before `openspec-propose` writes anything and stops there (D-4), so a rerun of `lets-go` runs the step again on a clean tree. If the pull request still fails to open after the brainstorm commit is pushed, a rerun stops on `brainstorm-without-pull-request`, and the fix by hand in `references/records.md` says where the reference comes from (D-8).
- [`openspec-propose` runs without `lets-plan`] → The schema's fallback reads the reference just before the pull request. A failure there comes after the brainstorm commit, and a `lets-go` rerun stops on `brainstorm-without-pull-request`, whose fix names the reference. This path is not a lets-go run.
- [A resumed plan step reads the reference again] → The read writes nothing, and costs one backend call per resume.
- [The reference is read before the brainstorm and written after it] → The item's reference does not depend on anything the brainstorm decides, and `lets-plan` and `openspec-propose` run in one session, so the value it keeps is still current.
- [A stacked step reads "after the work item reference" with no example] → `lets-plan` and the schema, which the same step follows, say where the reference comes from.

## Migration & Rollback

No data changes. A plugin author adds `reference` to each item `readItem` returns. Rollback is a revert of the change: the field disappears from `item`, and the schemas go back to the fixed `Closes #<n>`. Pull requests opened in between keep the line they hold, which on GitHub is the same text.
