## Story

#435 branch-entry — one lets command claims an issue and enters its branch or worktree.
https://github.com/sidereal-io/lets-spec/issues/435

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What does the command do? | In one call, and with one result: it claims the issue, creates the change's branch from the given base or switches to the branch that exists, creates the story's worktree when the caller asks for it, and sets the schema. | Evidence: #435 packet, **Scope** in 1 |
| D2 | Which parts stay out? | The glossary preflight and the import of a glossary checkpoint keep their reference. The choice of a stacked story's base stays out (#444): the caller gives the base. | Evidence: #435 packet, **Scope** in 1 and out |
| D3 | Does a story run's child use the command? | No. The epic run claimed the story and entered its branch already. The child claims nothing, and stays on `<name>`. | Evidence: `skills/lets-go/references/story-run.md`, *Take up the story run* step 3 |
| D4 | How does a failure reach the user? | Each result that stops the run carries the message the user sees today, and the skill shows it and holds no copy, as `lets go request` does for a stop. | Evidence: #435 packet, **Scope** in 3; ADR-058 |
| D5 | How does a test run the command? | Black-box, in a temporary Git repository with a bare repository as `origin`, and a stand-in `gh` on `PATH`, as `tests/support/lets.ts` gives. | Evidence: #435 packet, **Scope** in 4; `tests/support/lets.ts` |
| D6 | When the branch exists, does the command also bring it up to date from `origin`? | Yes. It runs today's fetch and fast-forward. A diverged branch is a `diverged` result with today's message, and the skill stops as `references/records.md` says for records that disagree. | Assumption |
| D7 | Does the command look for the change's branch itself, or act on the `change-branch` that `lets go request` printed? | It looks again itself, here and on `origin`, just before it claims or switches. The skill passes no branch facts. The spec rule that only *Check the issue* looks changes to match. | Assumption |
| D8 | What does "the command undoes its own work" cover? | Only what this call made, in reverse order: a worktree it added, a branch it created, the claim it made. Never a branch that existed or a worktree it reused. A failed undo lists what remains and the command that cleans it up. A failed `lets sync` in a new worktree is undone too. | Assumption |
| D9 | In an epic run, does the command find, reuse and prepare the story's worktree? | Yes, all of it: it reuses a clean worktree, stops with today's message on one with changes, adds one under `.workspace/lets-go/worktrees/<name>`, runs the `lets sync` preparation, and prints the worktree's path. | Assumption |
| D10 | Where does the command take the schema from? | The change's `.openspec.yaml`, then the archived change's `.openspec.yaml`, then the route's schema, which the skill passes as an option. Route stays in the skill until #443. | Assumption |
| D11 | When the claim is lost, does the command or the skill decide what comes next? | The skill. The command returns `taken` with the assignees and creates nothing. | Assumption |
| D12 | Does the commit of the discovery map move into the command? | No. It stays in `references/shape.md` and runs after the command, because the packet leaves it out. | Assumption |

## Changes from the story

- Added: the command brings an existing branch up to date and returns a diverged branch as a result (D6). The packet says only "switches to the branch that exists".
- Changed: the command looks for the change's branch again before it acts, so `lets-go`'s spec no longer says that only *Check the issue* looks (D7).
- Changed: a failed `lets sync` in a new worktree now undoes the claim, the branch and the worktree. Today it keeps them (D8).
- Kept out: the commit of the discovery map stays in `references/shape.md` (D12). The packet does not name it, so this only records the boundary.

Confirmed by user: yes
