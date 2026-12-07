<!-- Plain language: Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

Discovery still runs `gh` itself: `lets-shape` and `lets-go` list the open discovery parents, search for one in progress, read the input issue, read the whole backlog and close a superseded story with `gh` (D1). While they do, discovery works only on GitHub, and a backlog provider plugin cannot serve it. #137 moved the shaping writes and #382 the comment thread behind `lets backlog`; these are the last backlog calls the two skills make themselves. The reads also stop at 500 issues, or at 30 for the in-progress search, and this repository's issue numbers already pass 390 (D5).

A parent is also recognised by free text today: any open issue whose body has a line starting `Input:`. An ordinary issue can hold such a line, such as a bug report's reproduction, and *Add a second product* would then write a `Map:` line into it (D8).

## What Changes

- A discovery parent is an item that carries the discovery-parent mark, which its backlog provider stores in its own way; on GitHub, a `lets-shape-discovery` label that lets creates when the repository lacks it, and never changes once it exists. `lets backlog create --discovery-parent` and `lets backlog edit <i> --discovery-parent` set it, with the failed-write name `discovery-parent`; an issue that carries it already gets no write. A `create` that finds an existing issue with the same title does not mark it: `lets-shape` marks it with `edit` only when the issue is open, its `Input:` line names the run's input and its status line says `next phase: personas`, so an older discovery of the same input is never taken over (D8, D10, D15, D17).
- New `lets backlog parents`: lists every open item that carries the mark, with its key, label, title, URL and body. On GitHub it reads only the labeled open issues, through GraphQL's label filter. It replaces the three `"Input:" in:body` searches and the in-progress search. The skills still match the `Input:` line, the status line and the `Map:` line themselves, among the marked parents only (D1, D8, D13).
- New `lets backlog unmarked`: lists, read-only, the open issues without the label whose opening quote block has a `> Input:` line, as the old parent template wrote. Only `lets-setup-backlog`'s check runs it. A plugin's `unmarked` is always empty (D14).
- New `lets backlog list`: lists every issue of the repository, open and closed, with its state, how it was closed, its assignees and its parent, but no body. It prints at most 100 issues a page, in the order the backlog provider gives its keys, and `--after <key>` starts the next page after the last key read, so an issue deleted between two pages skips no other issue; `--match <term>` keeps each issue whose body holds a term, paged the same way. It serves the read before stories are cut, Revision mode's read and the closed-issue read (D1, D16, D18, D20).
- New `lets backlog supersede <i> --by <m> --reason <text>`: closes an open story as not planned and records `Superseded by <m>: <reason>`. The backlog provider decides where the reason goes; on GitHub it is the close's own comment. A story that is already closed gets no second write (D4).
- The three list commands read every page. When lets cannot show it read every matching issue, the command fails with `error: backend-failed`. The 500-issue limit goes, and no display limit takes its place (D5).
- Ingest reads an input issue with `lets backlog item <i>`, which needs no new command (D2).
- The backlog provider plugin contract, `lets/types/backlog-provider.d.ts`, gains four adapter methods: list the marked parents, list the issues, mark an item as a discovery parent, and close an issue as not planned. They are required, and `apiVersion` stays 1: every backend can list, label and close issues, and the plugin contract is not released yet (D3, D8). lets checks what each returns, as it checks every other result. The plugin's default export also gains a required `compareKeys(a, b)`, beside `parseKey`, which orders its keys for `list`'s pages without backend work, so lets never takes a key apart (D20).
- `skills/lets-shape/SKILL.md` and `skills/lets-go/references/shape.md` run the new commands and hold no `gh issue` call. `lets-shape` sets the mark on every parent it writes. It reads every page of `lets backlog list` and of `lets backlog list --match <term>`, following the `next` key until it is null, and stops on any failed read, so no part of a large backlog is cut from view (D16, D18). It compares a map's links with the `url` field of each closed issue, with no prefix filter. `skills/lets-go/SKILL.md`'s *Backlog errors* no longer says that the parent query stays as `gh`.
- `lets-shape`'s Resume mode and Finalize read the parent with `lets backlog item` first, and set Kind Epic when it lacks it, which also puts the issue on the Project; a parent whose setup stopped after the mark is finished this way (D11).
- `lets-setup-backlog`'s check runs `lets backlog unmarked`, lists those issues and asks the user whether to mark them. Nothing is marked without a yes. `lets-shape` and `lets-go` never ask it (D14).
- This repository's open parents #52, #65, #263, #352 and #370 get the mark (D8).
- A live discovery-to-build run in a clone of mstelz/test-repo-pls-ignore checks the marked parent, the lookup and the resume end to end (D7).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `lets-backlog`: adds the `parents`, `unmarked`, `list` and `supersede` commands, the `--discovery-parent` option of `create` and `edit` with its place in the write order, and the rule that the list reads are complete or fail.
- `backlog-provider-plugins`: adds the four required adapter methods, the required `compareKeys` on the default export, and the checks of what they return.
- `shape-backlog-writes`: `lets-shape` makes the discovery reads and the close through `lets backlog`, marks every parent it writes, marks a found parent only when it is its own, finishes a resumed parent's setup, reads `list` page by page, after a key, and by match, reads the input issue at Ingest with `lets backlog item`, and holds no `gh issue` call. `lets-setup-backlog`'s check offers to mark older parents.
- `discovery-maps`: *Add a second product* reads the parents to retarget with `lets backlog parents` before it asks, and lists them in the move question.
- `lets-go`: *Find the input's discovery* lists the parents with `lets backlog parents`; the `gh` parent query leaves the fixed lines and the reads that stay as `gh`.

## Impact

- Code: `lets/src/backlog/commands.ts` (four commands, the `--discovery-parent` option, `list`'s `--after` and `--match`, and the help text), `lets/src/backlog/providers.ts` (the GitHub provider's `compareKeys`), `lets/src/backlog/policy.ts` (the mark write in `shapeIssue` and the close), `lets/src/backlog/github.ts` (three paged GraphQL reads, the label and the close), `lets/src/backlog/plugin.ts` (the required methods, `compareKeys`, and their result checks), `lets/types/backlog-provider.d.ts` (the contract).
- Skills: `skills/lets-shape/SKILL.md`, `skills/lets-go/references/shape.md`, `skills/lets-go/SKILL.md`, `skills/lets-setup-backlog/SKILL.md`.
- Docs: the README's *Write a backlog provider plugin* section; `openspec/glossary.md`'s *Discovery parent*.
- Backlog: the `lets-shape-discovery` label on this repository's five open parents.
- Tests: `tests/backlog/` with the stand-in `gh`, `tests/lets/backlog/` with the fake backlog provider, and `tests/contracts/fields.test.ts` for the new fields. The whole-backlog read and the close are tested with the stand-in `gh` only. The live run covers the marked parent, the lookup, the resume and the claim (D7).
- Out of scope: creating and editing issues beyond the new option (#137), comment threads (#382) and providers other than GitHub (#139, #141, #144). No command removes the mark.
