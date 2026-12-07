<!-- Plain language: Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

Discovery still runs `gh` itself: `lets-shape` and `lets-go` list the open discovery parents, search for one in progress, read the input issue, read the whole backlog and close a superseded story with `gh` (D1). While they do, discovery works only on GitHub, and a backlog provider plugin cannot serve it. #137 moved the shaping writes and #382 the comment thread behind `lets backlog`; these are the last backlog calls the two skills make themselves. The reads also stop at 500 issues, or at 30 for the in-progress search, and this repository's issue numbers already pass 390 (D5).

## What Changes

- New `lets backlog parents`: lists every open discovery parent, an open issue whose body has an `Input:` line, with its key, label, title, URL and body. It replaces the three `"Input:" in:body` searches and the in-progress search. The skills still match the `Input:` line, the status line and the `Map:` line themselves, as they do now (D1).
- New `lets backlog list`: lists every issue of the repository, open and closed, with its state, how it was closed, its body, its assignees and its parent. It serves the read before stories are cut, Revision mode's read and the closed-issue read (D1).
- New `lets backlog supersede <i> --by <m> --reason <text>`: closes a story as not planned and records `Superseded by <m>: <reason>`. The backlog provider decides where the reason goes; on GitHub it is the close's own comment. A story that is already closed gets no second write (D4).
- Both list commands read every page. When lets cannot show it read every matching issue, the command fails with `error: backend-failed`. The 500-issue limit goes, and no display limit takes its place (D5).
- Ingest reads an input issue with `lets backlog item <i>`, which needs no new command (D2).
- The backlog provider plugin contract, `lets/types/backlog-provider.d.ts`, gains three adapter methods: list the discovery parents, list the issues and close an issue as not planned. They are required, and `apiVersion` stays 1: every backend can list and close issues, and the plugin contract is not released yet (D3). lets checks what each returns, as it checks every other result.
- `skills/lets-shape/SKILL.md` and `skills/lets-go/references/shape.md` run the new commands and hold no `gh issue` call. `skills/lets-go/SKILL.md`'s *Backlog errors* no longer says that the parent query stays as `gh`.
- A live discovery-to-build run in a clone of mstelz/test-repo-pls-ignore checks the parent lookup end to end (D7).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `lets-backlog`: adds the `parents`, `list` and `supersede` commands, and the rule that the two list reads are complete or fail.
- `backlog-provider-plugins`: adds the three required adapter methods and the checks of what they return.
- `shape-backlog-writes`: `lets-shape` makes the discovery reads and the close through `lets backlog`, reads the input issue at Ingest with `lets backlog item`, and holds no `gh issue` call.
- `discovery-maps`: *Add a second product* finds the parents to retarget with `lets backlog parents`.
- `lets-go`: *Find the input's discovery* lists the parents with `lets backlog parents`; the `gh` parent query leaves the fixed lines and the reads that stay as `gh`.

## Impact

- Code: `lets/src/backlog/commands.ts` (three commands and the help text), `lets/src/backlog/policy.ts` (the `Input:` line filter and the close), `lets/src/backlog/github.ts` (two paged GraphQL reads and the close), `lets/src/backlog/plugin.ts` (the required methods and their result checks), `lets/types/backlog-provider.d.ts` (the contract).
- Skills: `skills/lets-shape/SKILL.md`, `skills/lets-go/references/shape.md`, `skills/lets-go/SKILL.md`.
- Docs: the README's *Write a backlog provider plugin* section.
- Tests: `tests/backlog/` with the stand-in `gh`, `tests/lets/backlog/` with the fake backlog provider, and `tests/contracts/fields.test.ts` for the new fields. The whole-backlog read and the close are tested with the stand-in `gh` only. The live run covers the parent lookup, the resume and the claim (D7).
- Out of scope: creating and editing issues (#137), comment threads (#382) and providers other than GitHub (#139, #141, #144).
