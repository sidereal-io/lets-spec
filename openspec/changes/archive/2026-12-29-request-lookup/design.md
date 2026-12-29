<!-- Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- `lets go` already has four read commands in `lets/src/go/`:
  `questions`, `records`, `shape-name` and `step-prompt`.
  `lets go records` is the model for this one: it reads `git` and `gh`
  through `read.ts`, prints one JSON line with kebab-case keys, and
  exits 4 with one `lets go: ` line on stderr when a read fails.
- `lets backlog` is in `lets/src/backlog/commands.ts`. Its `run`
  selects the backlog provider (`selectProvider`), resolves the
  provider's settings, builds the adapter with `provider.create`, and
  turns a `BacklogError` into `{ error, message, ... }` on stdout with
  exit 1, with each secret redacted. All of this sits inside `run`, so
  no other command can reuse it today. `policy.ts` already exports
  `ready()` and `itemView()`.
- In `skills/lets-go/SKILL.md`, the moved text is: the three checks of
  *Read the settings* (lines 230–280); the `lets backlog key` text and
  the six-cell entry table of *Read the request* (lines 310–382); steps
  1 and 2 and the open-blocker stop of step 3 of *Check the issue*
  (lines 404–477); and the `lets backlog ready` text of the `next` case
  of *Find the source of demand* (lines 1029–1047). *Enter the branch*
  reads the branch lookup; the epic run's *Run the epic* runs its own
  `git ls-remote` "with the commands *Check the issue* uses".
- A shape step can leave `openspec/discovery.md` edited. The checkout
  checks then fail if they run again, and `origin/<default>` can move
  between two fetches. So the run must decide the checkout once.
- Text that names a `lets` command or flag is checked by
  `tests/contracts/commands.test.ts`. A `lets backlog` field that a text
  reads is checked by `tests/contracts/fields.test.ts`.

## Goals / Non-Goals

**Goals:**

- One command reads every fact the start of a run needs before the
  packet check, and names each stop with today's message.
- The skill keeps only the actions on the command's result, and the
  work that needs judgment (D3, D4).
- The output reuses the `lets backlog item` object as it is, so
  *Confirm the packet* and the epic run read the same fields as today.

**Non-Goals:**

- The packet check, the pick among the candidates and *Route* (#443).
- The claim, the branch and the worktree (#435).
- The epic run's own reads: *Start the epic run*'s `gh pr list`, its
  `lets backlog ready --only` and *Stack the story*.
- Renaming a change when its story is shaped again (#429).

## Test Seams

- **Primary test seam:** `lets/bin/lets go request`, run as a program
  by a new `tests/go/request.test.ts`, in a temporary Git repository
  with a bare repository as `origin`, and a stand-in `gh` on `PATH`.
- **Existing seams reused:** `tests/support/lets.ts` (`runLets`,
  `standIn`, `git`, `tempDir`) and the backlog fixtures in
  `tests/backlog/github.ts` (`LOOKUP_ONE`, `itemRead`, `issueList`,
  `thread`, `threadPages`) for the backlog's `gh` rows. The skill text
  is checked by the contract tests that exist:
  `tests/contracts/lets-go-text.test.ts`, `lets-go-loop.test.ts`,
  `commands.test.ts`, `placeholders.test.ts` and `links.test.ts`.

## Scrutiny Tier & Blast Radius

- **Tier:** high
- **Blast radius:** a new command contract that the start of every
  `lets-go` run depends on; a refactor inside `lets backlog`, which
  every skill uses; and the start of `skills/lets-go/SKILL.md`, with the
  links into it from `references/epic-run.md`, `story-run.md`,
  and `shape.md`.

## Decisions

1. **The command is `lets go request`.** It reads what the request
   names and where the run stands. Other names: `lets go start`, which
   reads as if it starts something, and `lets go issue`, which is wrong
   for an idea and for `next`.

2. **It takes the whole rest of the request as one argument after
   `--`, not only one word.** D9 asks for the key check of one word.
   Passing the rest, words included, also lets the command stop an idea
   outside the default branch, so the skill keeps no branch rule. The
   skill quotes the argument as it quotes an idea today. Several words
   need no backlog provider on the default branch, as today.

3. **The backlog is read in process, through one helper that
   `lets backlog` also uses.** Extract from `run` in
   `lets/src/backlog/commands.ts` a function that selects the provider,
   resolves its settings, builds the adapter, and turns an error into
   the object `lets backlog` prints, with secrets redacted. `run` and
   `lets go request` both call it. The other choice is to spawn
   `lets backlog` once for each read. That costs a provider selection
   and a Project lookup for each read, and the error object must be
   parsed back from stdout. One adapter serves every read of a call.
   The helper selects the provider first, and builds the adapter only
   when a read needs it: one word that is not a key needs only the
   provider's key parser, as `lets backlog key` does, so it resolves no
   setting and runs no backend command.

4. **The output has twelve kebab-case keys, and `issue` is the
   `lets backlog item` object unchanged.** Kebab-case, as
   `lets go records` prints. Because `issue` is the item object, the
   skill reads its `kind` field, `body` field and the others as it
   does today, and `tests/contracts/fields.test.ts` keeps checking
   those names. The skill reads the command's own keys in plain code
   font, as the repository's `AGENTS.md` says for other programs.

5. **A later call of the same run carries `--start <commit>`.** The
   first call decides the checkout. A call after a pick, after a lost
   claim, after a shape step, for an issue the user confirms as an
   idea's match, or for an epic run's story passes the
   `start` it printed, when that is not `null`, and the command runs
   none of the three checks. Other choices: run the checks again, which
   fails after a shape step edits the discovery map, or after
   `origin/<default>` moves; or a `--no-fetch` flag, which still runs
   the `git status` check. On the default branch itself, `start` is
   `null` and no flag is needed: the current branch decides.

6. **A stop is a result, not an error.** The command exits 0 with a
   `stop` of `{ reason, message }`. The message is the text the user
   sees, so the skill shows it and holds no copy. A backlog error keeps
   the `lets backlog` object and exit 1, so *Backlog errors* applies
   unchanged. A failed `git` or `gh` read exits 4, as in
   `lets go records`.

7. **The stops come in a fixed order:** the checkout and the request
   first (`idea-needs-default-branch`, `no-change-issue`,
   `several-change-issues`, `issue-branch-mismatch`), then the pull
   request (`merged`, `reshaped`, `rejected`), then `blocked`. A merged
   change says so, even when an issue still blocks it.

8. **The pull request is read by the change's name, with
   `gh pr view <name> --json number,url,state,closedAt`, whether the
   branch exists or not (D7).** It is the read that `lets go records`
   makes, so the two commands agree on which pull request is the
   change's. A rejected change's branch is deleted by the workflow, so
   a read that waits for the branch would miss it.

9. **A re-shape is told by date (D8).** On `CLOSED`, the command reads
   `adapter.readThread` and takes the issue's `lastEditedAt`, else its
   `createdAt`. Later than the pull request's `closedAt` means
   `reshaped`. Only a closed pull request causes the thread read. A
   provider with no `readThread` gives `rejected`. The other choice is
   a new field on the item. That changes the plugin contract of
   `backlog-provider-plugins` for one read.

10. **An epic and a title with no change's name get no branch and no
    pull request read.** An epic has no change's branch, so an open
    blocker stops it with `blocked`, as it stops a story with no branch. The name is
    the part of the title before ` — `, kept only when it matches the
    `KEBAB` pattern that `lets/src/go/records.ts` exports. On a change's
    branch, the name is the branch.

11. **`next` returns the candidates, not a pick (D6).** The skill still
    runs *Check the prerequisite* and *Confirm the packet* on each
    candidate, then runs `lets go request -- '<key>'` for the one it
    picks. `--exclude` passes through to the ready filter.

12. **A detached HEAD is "another branch" with `branch: null`.** It
    passes check 1, since no title starts with an empty name, and
    checks 2 and 3 decide. When it is not at the default branch, the
    stops name `HEAD` as the branch. When it is at the default branch,
   `<start-branch>` is `HEAD`, so the shape step's prompt names a branch.

13. **What changes in the skill.** *Read the settings* keeps
    `lets go questions` and the story run's check; a story run's child
    reads `git branch --show-current` itself and runs no
    `lets go request`. *Read the request* keeps the question-mode word
    and its question, runs the command once, and holds a table of its
    results. *Check the issue* takes the blocker read, the name and the
    branch lookup from the command, and keeps the epic-run branches of
    step 3 (*Take up a started story*, *Stack the story* on
    `blocked`). *Find the source of demand* reads `candidates` in its
    `next` case. An epic run's pick shares that case, and keeps its own
    `lets backlog ready --only ... --exclude ... --met-blockers ...
    --started ...` read, as *Run the epic* writes it: the command's
    `--exclude` serves only a run outside an epic run.
    *Enter the branch* reads `change-branch`.
    `references/epic-run.md` writes out the two branch commands that it
    now runs on its own. `references/terms.md` does not change: it
    copies the glossary word for word, and its entry stays true. The
    `<word>` placeholder becomes `<request>`.

## Risks / Trade-offs

- [A stop message in the command and a message in the skill drift
  apart] → The skill shows the `message` and writes no stop text of its
  own, outside the epic run's `blocked` case.
- [The skill grows instead of shrinking] → The tasks measure the line
  count of `skills/lets-go/SKILL.md` before and after, and the pull
  request states both numbers.
- [The refactor of `lets backlog` changes an error object or a
  redaction] → The existing `tests/backlog/` suite runs unchanged, and
  the new tests check one backlog error and one redacted setting
  through `lets go request`.
- [An issue body edited for another reason after a rejection reads as a
  re-shape] → Both cases stop. Only the message differs, as D8 accepts.
- [A run on the pinned release has no `lets go request`] → The skill
  and `lets` ship together in each release, and this repository's own
  copies change only at the next release, as `CLAUDE.md` says.
- [One more `gh` call before every claim] → It replaces the read that
  `lets go records` makes after the claim for a rejected change, and it
  stops that change before any write.

## Migration & Rollback

N/A. No data changes shape. A revert of the change's commits restores
the skill text and removes the command.
