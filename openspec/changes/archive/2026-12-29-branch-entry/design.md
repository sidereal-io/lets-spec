<!-- Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- `lets go request` (`lets/src/go/request.ts`) is the model. It opens
  the backlog in process with `openBacklog` from
  `lets/src/backlog/commands.ts`, reads `git` and `gh` through
  `lets/src/go/read.ts`, prints one JSON line with a `stop` of
  `{reason, message}`, exits 1 with the backlog's error object and
  exits 4 with one `lets go: ` line on stderr. ADR-058 records the
  pattern.
- `claim()` and `release()` in `lets/src/backlog/policy.ts` take an
  adapter. `claim()` returns `claimed`, `taken` or `failed` with its
  `write`. A `BacklogError` after its first write comes back with the
  `claim` token in its extra fields. The new command calls both
  functions as they are.
- `lets sync` is `run({ check }, deps)` in `lets/src/sync/main.ts`. It
  takes `deps.cwd`, so it can run in process with the worktree as its
  folder and with its stdout and stderr captured.
- In `skills/lets-go/SKILL.md`, the moved text is *Claim* (about 125
  lines), *The story's worktree* (about 75 lines), and steps 1, 2, 4
  and 5 of *Enter the branch*. The glossary preflight stays in
  `references/glossary-handoff.md`, and runs before the claim. The
  import runs after it, with the claim token and, in an epic run, the
  worktree's path.
- `tests/backlog/github.ts` has a stand-in `gh` issue (`issue()`,
  `issueState()`, `claimComment()`) that keeps assignees, Status and
  claim comments across calls. `tests/go/request.test.ts` has a
  temporary repository with a bare `origin` and a `git` wrapper that
  can fail one command.

## Goals / Non-Goals

**Goals:**

- One call claims the issue and enters the branch or the worktree, and
  one JSON line says how. Each stop carries the message the user sees
  today.
- After a failure, nothing that this call made remains, unless its
  undo failed, and then the line says what remains and how to clean it
  up (D8).
- *Enter the branch* keeps only the preflight, the call, the actions on
  its result, the import and the map commit.

**Non-Goals:**

- *Route* (#443) and the choice of a stacked story's base (#444): the
  caller passes `--schema` and `--base`.
- The glossary preflight and the import (D2), and the map commit (D12).
- The routing after a lost claim (D11).
- A story run's child (D3).

## Test Seams

- **Primary test seam:** `lets/bin/lets go enter`, run as a program by
  a new `tests/go/enter.test.ts`, in a temporary Git repository with a
  bare repository as `origin`, and the stand-in `gh` issue of
  `tests/backlog/github.ts` on `PATH`. The test reads the result from
  stdout, the branches and worktrees from `git`, and the assignees,
  Status and claim comments from the stand-in's state.
- **Existing seams reused:** `tests/support/lets.ts` (`runLets`,
  `standIn`, `git`, `tempDir`), the `gh` rows of
  `tests/backlog/github.ts`, and the `git` wrapper of
  `tests/go/request.test.ts`, moved to a shared helper so both files
  use it. The skill text is checked by the contract tests that exist:
  `tests/contracts/lets-go-text.test.ts`, `lets-go-loop.test.ts`,
  `commands.test.ts`, `fields.test.ts`, `links.test.ts`,
  `placeholders.test.ts` and `terms.test.ts`.

## Scrutiny Tier & Blast Radius

- **Tier:** high
- **Blast radius:** a new command that writes to the backlog, to Git
  branches and to worktrees, and that every `lets-go` run depends on
  before its first step; the claim and the release of `lets backlog`,
  called from a second place; and *Enter the branch* in
  `skills/lets-go/SKILL.md`, with the links into *Claim* and *The
  story's worktree* from five reference files.

## Decisions

1. **The command is `lets go enter <i>`.** It enters the run's branch.
   `lets go claim` names only the first of its four actions, and the
   command often claims nothing. `lets go branch` reads like a query.

2. **The output copies the shape of `lets go request`:** fixed keys,
   and a `stop` of `{reason, message}` that is `null` when the run goes
   on (D4). The skill acts on `stop.reason` for `taken` and `diverged`,
   and shows the message for the other six. A `result` key with one
   value for success and eight for failures was the other choice. It
   would give a second pattern for the same thing, and ADR-058 already
   chose a stop that carries its message.

3. **The command takes the change's name as `--name`.** The skill has
   `<name>` from `lets go request`. Reading the issue again to derive it
   would repeat the checkout decision, which only the first
   `lets go request` makes.

4. **The base:** `--base`, else `--start`, else the default branch as
   `gh repo view` names it. This is the order the skill follows today.
   The rule moves into code, and the skill passes the facts it has.
   Every new branch is created with `--no-track`, also from the local
   default branch, which gets no upstream either way, so one form of
   each command is enough.

5. **The lookup comes first, then the worktree check, then the claim**
   (D7). The worktree check with `git status` is a read, so a
   `worktree-changed` stop happens before any write. The claim is the
   first write, so a lost claim creates nothing (D11). When no branch
   exists and neither `--base` nor `--start` is given, `gh repo view`
   reads the default branch before the claim too, so its failure is an
   exit 4 with nothing written, and no claim is left without a branch.

6. **The undo is a stack.** Each write pushes its undo: the claim
   pushes a release, a new branch pushes a switch back and a
   `git branch -D`, a new worktree pushes `git worktree remove --force`.
   A failure pops and runs them in reverse order. An undo that fails
   adds an entry to `remains` and the stack goes on, so a failed
   worktree removal still releases the claim. A reused worktree, and a
   branch that existed before the call or exists on `origin`, push
   nothing (D8). `--force` is safe on a worktree that this call added,
   because it holds only what `git worktree add` and `lets sync` wrote.
   Before its first write, the command records where the checkout
   started: the branch, or the commit on a detached HEAD. The undo of a
   new branch switches back with `git switch <branch>`, or with
   `git switch --detach <commit>`, before `git branch -D`. A release
   that throws, such as `BacklogError` from a failed read of the claim
   comments, counts as a failed undo: the claim goes in `remains`, the
   message holds the error, and the stack goes on.

7. **The fast-forward tests ancestry before it merges.** With
   `git merge-base --is-ancestor HEAD origin/<name>`, then the reverse,
   the command tells behind, ahead, equal and diverged apart, and runs
   `git merge --ff-only` only when the branch is behind. A failed
   `git merge --ff-only` then is `git-failed`, not `diverged`. Parsing
   Git's message for "Not possible to fast-forward" was the other
   choice, and depends on Git's wording and locale.

8. **`lets sync` runs in process.** The command calls the sync `run`
   with the worktree as `cwd` and captures what it writes, so its
   output never mixes with the JSON line. The message takes the first
   line of what it wrote on stderr. The call is in a `try`: an error
   that the sync `run` throws, which it does for any error but its own
   usage errors, is `sync-failed` with the error's first line, so the
   undo still runs. The sync `run` takes `packageRoot` from the same
   `deps` that `lets/src/main.ts` gives every command. A spawned `lets sync` would need the
   path of the running `lets`, which a test and a release install
   find differently.

9. **The claim's error object passes through.** When `claim()` throws
   a `BacklogError`, the command prints the object that
   `lets backlog claim` prints, with its `claim` field when one exists,
   and exits 1. It creates no branch. *Backlog errors* then stops the
   run, as for `lets backlog claim` today. Every message the command
   prints on exit 0 is redacted with the secrets that `openBacklog`
   returns, as `lets backlog` redacts a failed result's message, so a
   failed claim or release write never prints a secret setting.

10. **The schema read is last, from the files in the checkout or the
    worktree.** The files are on disk once the branch is entered, so no
    `git show` of a ref is needed. A file with no `schema:` line stops
    with `schema-unreadable`, because silently taking the route's
    schema would build an archived change with a schema it was not
    planned with.

11. **The messages and the `write` text move into
    `lets/src/go/enter.ts`.** The list of what a failed claim write
    leaves, by its `write` field, leaves the skill, so the skill holds
    no `lets backlog` field for it and `fields.test.ts` checks nothing
    there.

ADR: decisions 5 and 6 together, that `lets go enter` undoes only what
the call made, in reverse order, and reports what it could not undo,
are costly to reverse: later commands that write (#443, #444) follow
the same rule. The ADR step records it.

## Risks / Trade-offs

- [A worktree that this call added holds work after a crash between
  `git worktree add` and the undo] → The undo runs only inside the same
  process. A crash leaves the worktree, and the next run's lookup finds
  it, checks it with `git status`, and stops on changes or reuses it.
- [`git worktree remove --force` deletes files a user put there] → It
  runs only on a worktree that this call added a moment before. A
  reused worktree is never removed.
- [Two sessions create the same local branch] → The second
  `git switch -c` or `git worktree add -b` fails, the command releases
  its claim, and stops with `branch-failed`. The claim arbitration
  normally stops the second session at the claim first.
- [The schema of a broken `.openspec.yaml` stops the run] → The stop
  names the file, and the user fixes it. This is rarer than a wrong
  schema, and a wrong schema is harder to see.
- [The skill and the command disagree on a stop reason after a rename]
  → `tests/contracts/commands.test.ts` checks the options the skill
  names against `lets go enter --help`, and a new contract test checks
  that *Enter the branch* names each stop reason that the help lists.

## Migration & Rollback

The command is new, and the skill text that it replaces leaves in the
same pull request. A release carries both. To roll back, revert the
pull request: the skill then runs *Claim* and *The story's worktree*
again, and `lets go enter` is gone. No data changes shape: claim
comments, branches and worktrees keep their form.
