## Why

`lets-shape` still writes the GitHub backlog by running `gh` from its own prose: it creates and edits issues, sets Kind, Priority, Size and Status, sets parents and blockers, and looks up the Project to do so. Beads, Linear and Jira Cloud (#52) cannot shape work until those writes sit behind `lets backlog`, as #136 did for the build path. The retry rule lives in prose too, so an agent that misreads it creates a duplicate issue.

## What Changes

- New `lets backlog create`: create one issue, put it on the backlog, then set its Kind, Priority, Size, parent, blockers, assignee and Status, in a fixed order with Status last. lets runs every write itself and reports the first write that fails, as `claim` does.
- A retried `create` makes no duplicate. Before it creates anything, lets looks for an issue in this repository with exactly the same title, open or closed. When it finds one, it reuses it, finishes the writes left and reports the issue as found, not created (D4).
- New `lets backlog edit <i>`: change an existing issue's title or body, and set the same fields, parent, blockers, assignee and Status as `create`. Setting a field puts the issue on the backlog first.
- New `lets backlog add <i>`: put an existing issue on the backlog, which `lets-shape` does when it starts shaping an issue that is not on the Project yet (D3).
- New `lets backlog where`: name the backlog in use, its URL, and the page that lists its issues. `lets-shape` runs it first, so a missing or doubled backlog stops the run before any question. It also gives the link to the issues page that a discovery map holds. It replaces the Project lookup query that `lets-shape` runs today.
- `lets-shape` makes every issue create, edit and Project-field write through these commands, on every path: Shape one issue, the parent created at Ingest, every parent body write, the stories created in Phase 5, priority and body changes in Revision mode, and the glossary handoff's Chore and blocker links (D5, D3). Shape one issue also reads through `lets backlog find` and `lets backlog item`.
- Still `gh` after this change: the discovery reads and closing a story as not planned, which move in #380 (D1, D5); the comment thread read, the reply and the `createdAt` read, which move in #382 (D2); and `lets-setup-backlog`, which moves in #381 (D1).

## Capabilities

### New Capabilities

- `shape-backlog-writes`: how `lets-shape` writes the backlog. Every create, edit and Project-field write goes through `lets backlog`. Which command each path runs, how a failed write is retried, and what it tells the user.

### Modified Capabilities

- `lets-backlog`: adds `create`, `edit`, `add` and `where`, with their results, the safe retry, and their GitHub behavior. The purpose now covers shaping writes as well as reading, claiming and completing.
- `discovery-checkpoints`: the skipped title search is `lets backlog find`, not `gh issue list`. An empty epic's body is written with `lets backlog edit`, not `gh issue edit`.
- `issue-comments`: a fold in Revision mode, and a body or parent change after the thread is fetched again, write the body with `lets backlog edit`, not `gh issue edit`.

## Impact

- **Code:** `lets/src/backlog/adapter.ts` gets the primitives these commands need. `policy.ts` gets the create-or-find sequence and the write order. `github.ts` implements them with `gh issue create`, `gh issue edit`, `gh issue list`, `gh project item-add` and `gh project item-edit`. `commands.ts` adds the four commands and their help.
- **Tests:** `tests/backlog/` (black-box, with a stand-in `gh`) and `tests/lets/backlog/` (in process, with the fake provider), and the contract checks in `tests/contracts/` that read the `lets backlog` help and the `gh` commands the skills name.
- **Skills:** `skills/lets-shape/SKILL.md`, and the link placeholders in `skills/lets-shape/templates/discovery-template.md`. `lets-go`, `lets-brainstorm` and `lets-setup-backlog` keep their text.
- **Docs:** README and glossary mentions of the `lets backlog` commands.
- **Acceptance:** a live shape-to-build run in a clone of `mstelz/test-repo-pls-ignore` and its Project (D6).
- **Backlog:** #380, #381 and #382 build on these commands.
