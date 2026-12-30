## Why

In an epic run, a story with an open blocker stacks on the blocker's
branch. Today `lets-go` decides this in prose: *Stack the story*, *Take
up a started story* and *Read a pull request's base* in
`skills/lets-go/references/epic-run.md` tell the agent to read the open
pull requests, find the met blockers, fetch their branches, compare
them with `git merge-base`, and edit a pull request's base after its
blocker merges. The `base-moves` loop of *Run the epic* holds the same
edit a second time. No test checks this sequence, and an agent can lose
its place in it. Epic #432 moves each fixed sequence of `lets-go` into
a `lets` command; #436 made `lets go epic` hold the epic run's record,
so this story can move the stack into it.

## What Changes

- A new call, `lets go epic stack <parent> <story>`, decides the stack
  of the story the epic run just picked (D1, D4). It covers a story
  with no branch, a story with a branch and no pull request, and a
  resumed story with an open pull request, even when all its blockers
  have closed. It returns one of three results: `stacked`, with the
  blocker, its branch and its pull request; `not-stacked`; or `settled`
  (D6).
- The call settles a story that cannot stack, with the same line as
  today: a blocker that is not met, blockers on different branches, a
  failed `git fetch`, a failed pull request read or a failed base move
  (D3, D6). The skill no longer runs `settle --blocked` or
  `settle --on-different-branches` for this.
- `lets go epic` moves a stacked pull request's base to the default
  branch once the pull request of its base branch merged into the
  default branch: `start` for a ready pull request, and `stack` for a
  resumed story's pull request. It prints one new line for each move
  (D3, D5). A failed edit settles the story with `stopped: <gh error>`.
- **BREAKING** for a caller of `lets go epic`: the `base-moves` key,
  the `then` value `move-bases` and the exit 2 of `next` while a base
  move waits are removed. The line keeps seven keys: `stack` takes the
  place of `base-moves`. The record's version goes up, so a record from
  an earlier `lets` is not read. Only `lets-go` calls the command.
- `lets go epic` changes one thing on GitHub: a pull request's base,
  only to the default branch, and only after the pull request of its
  base branch merged into the default branch (D5). It still changes
  nothing on the backlog.
- `lets-go` loses *Stack the story*, *Take up a started story*, *Read a
  pull request's base* and the `base-moves` loop. *Check the issue* runs
  the new call and acts on its result (D1).
- The fix for `brainstorm-without-pull-request` in
  `skills/lets-go/references/records.md` says where a stacked story's
  base comes from: the `Stacks on` line of the epic run, the `## Stack`
  section of the story prompt in a child, or, outside an epic run, the
  blocker of a branch the user stacked by hand (D7). This closes #399.
- Out of scope: the start of the story runs, the conditions in which a
  story stacks, and restacking after a lower pull request changes in
  review (D2).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `go-epic`: adds the `stack` call and the `stack` key; `start` and
  `stack` move a merged blocker's pull request base; removes
  `base-moves`, `then: move-bases` and the exit 2 of `next`; the
  command may change a pull request's base.
- `lets-go`: *Check the issue* takes a picked story's stack from
  `lets go epic stack`; the epic run no longer moves bases itself; the
  procedure table loses the three stack procedures; the fix for
  `brainstorm-without-pull-request` names where a stacked story's base
  comes from.

## Impact

- Code: `lets/src/go/epic.ts` (the `stack` call, the base move in
  `start`, the record), `lets/src/main.ts` (the `stack` subcommand and
  the help of `lets go epic`).
- Skills: `skills/lets-go/references/epic-run.md`,
  `skills/lets-go/SKILL.md` (*Check the issue*, *Enter the branch*, the
  placeholders table, *Run a step*), `skills/lets-go/references/records.md`,
  `skills/lets-go/references/glossary-handoff.md`.
- Tests: `tests/go/epic.test.ts`, `tests/go/epic-gh.ts` (the stand-in
  `gh` answers `pr edit`), `tests/go/epic-help.test.ts`,
  `tests/contracts/lets-go-text.test.ts`,
  `tests/contracts/work-item-reference.test.ts`.
- Specs: `openspec/specs/go-epic/spec.md`, `openspec/specs/lets-go/spec.md`.
- Issues: closes #444 and #399.
