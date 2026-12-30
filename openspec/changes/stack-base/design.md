## Context

`lets go epic` (`lets/src/go/epic.ts`) keeps the record of an epic run
in `.workspace/lets-go/epic-<parent>.json`, as ADR-060 says. Each call
prints one JSON line with seven keys. Today the call is read-only on
GitHub. When `start` finds a ready pull request whose base branch has
merged into the default branch, it lists the story in `base-moves` and
returns `then: move-bases`; the skill then runs `gh pr edit` and
`settle --done` or `settle --stopped` for each entry, and `next` exits
2 until it has.

The stack decision of a picked story is prose in
`skills/lets-go/references/epic-run.md`: *Stack the story* (open pull
request read, met rule, `git fetch`, `git merge-base --is-ancestor`,
two settle calls), *Take up a started story* (the story's pull request
read) and *Read a pull request's base* (the base rules and a second
`gh pr edit`). *Check the issue* in `skills/lets-go/SKILL.md` chooses
between the procedures and maps six results. The code already holds
most parts: `openPullRequests`, `metStories`, `unmet`, the pull request
choice in `settleFinished`, `openOutcome` and `blockedText`.

The tests run `lets` as a program against a real Git repository with a
bare `origin`, and a stand-in `gh` (`tests/go/epic-gh.ts`) that answers
from one shared world. The stand-in answers no `pr edit` today.

## Goals / Non-Goals

**Goals:**

- One call, `lets go epic stack <parent> <story>`, gives the picked
  story's stack in every case that *Stack the story* and *Take up a
  started story* cover today, and settles the story when it cannot
  stack.
- `lets go epic` makes the only pull request edit of the stack, in
  `start` and in `stack`, through one function.
- The skill keeps one call and a three-way branch where it had three
  procedures.

**Non-Goals:**

- Any change to when a story is met, which blocker is the base, or the
  words of an existing line.
- Restacking a story whose lower pull request changed in review.
- A stack decision for stories other than the one just picked.

## Test Seams

- **Primary test seam:** `tests/go/epic.test.ts`, which runs
  `lets go epic` as a program. It checks the JSON line, the record, the
  `gh` calls the stand-in logged and the real `git` repository.
  `tests/go/epic-gh.ts` gains an answer for
  `gh pr edit <n> --base <branch>` that changes the pull request's base
  in the world, and a way to make it fail.
- **Existing seams reused:** `tests/go/epic-help.test.ts` for the help;
  `tests/contracts/lets-go-text.test.ts` and
  `tests/contracts/work-item-reference.test.ts` for the skill text.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** `lets go epic` and its one caller, the epic run of
  `lets-go`. The command gains a write to GitHub, a pull request's
  base, which the agent made before. No other `lets` command changes.
  The record's shape changes, and its version goes from 1 to 2.

## Decisions

### D-a: A new call, `stack`, and not a part of `picked`

`picked` runs before *Check the issue* acts on the `stop` of
`lets go request`. A `merged`, `reshaped` or `rejected` stop must win
over the stack, and a `picked` that settled a story `blocked` could
hide it. The spec also keeps `picked` free of reads. The skill runs
`stack` where it ran the procedures: after the stop check, for the
story the epic run picked, with no condition of its own. Alternative:
fold the decision into `picked`, one call fewer; rejected for the stop
order above.

### D-b: The `stack` key takes the place of `base-moves`

The line keeps seven keys. `stack` is `null` for every call but
`stack`, which gives `{"result","blocker","blocker-branch","blocker-pr"}`.
The three last keys have the names of the `lets go step-prompt` flags,
so the skill copies each value to its flag. `then` stays `null` for
`stack`: the skill acts on `result`. Alternative: put the result in
`then`; rejected, because `then` names the epic run's next move, and
the blocker's three values need a place anyway.

### D-c: The call reads the branch when it runs

`stack` reads the change's branch with `git branch --list <name>` and
`git ls-remote --heads origin`, as `start` does, and does not use the
record's `branched`. *Check the issue* decides today from the
`change-branch` of `lets go request`, a read made just before. The two
`git` reads keep that behaviour.

### D-d: The order of the rules in `stack`

1. Branch and open pull request: the base rules of `openOutcome`
   (default branch, merged base, met story's branch, any other).
   A draft counts here: a resumed story's pull request is usually a
   draft.
2. Branch and a merged or closed pull request: `not-stacked`, nothing
   settled. The skill only reaches the call after
   `lets go request` gave no such stop, so this is a race, and the
   request's stop is the one to act on at the next run.
3. Open blocker, no open pull request: the stack rule.
4. Otherwise `not-stacked`.

The item read, through the backlog, runs only when the story has no
pull request, because rules 3 and 4 need its open blockers. A backlog
error exits 1, as in every other call.

### D-e: A failed command settles the story, and exits 0

The branch read (`git branch --list` or `git ls-remote`), `git fetch`,
`git merge-base` with an exit other than 0 or 1, each of the three
`gh pr list` reads (the story's pull requests, the open pull requests
and the pull requests merged from a base), and `gh pr edit` each
settle the story with a `stopped: ` line, and the call gives
`settled` (D6). An exit 4 would end the whole epic run, where today
such a failure stops only the story. A new function
runs the command with `exec` and turns a failure into the text of
`failed()` without the command prefix. The lines are in the
`go-epic` delta. The `gh pr edit` line keeps today's words,
`stopped: <gh error>` (D3, D5). Right before it, `print` holds
`The base of pull request #<story-pr> could not be moved from <base> to <default>.`,
which says what today's skill text said in its own words: which pull
request's base could not be moved. A `stopped: ` line from `stack` settles
the dependents, as a stop in the skill did. A failed move in `start`
does not: the pull request stays ready, so a dependent can still stack
on it, as today.

### D-f: One function moves a base

`moveBase(ctx, story, pr, merged)` runs
`gh pr edit <n> --base <default>` and gives the move line or the
error. `start` calls it for each story where `openOutcome` gave `base-move`,
only after every read of `settleFinished` (the item reads, the
`reshaped` read and the signed-in login), and then gives the built
line, because the base is now the default branch. So a failed read
exits before any edit, and no move goes unreported. A failed record
write after a move stays a gap: the rerun finds the base on the
default branch and prints no move line. `stack` calls it in rule 1. `openOutcome` keeps the
merged pull request's number, which the move line names. The
`BaseMove` type, `record.baseMoves`, `then: move-bases`, the exit 2 of
`next` and the exception in `settle` go away.

### D-g: A resumed story on a met story's branch prints no `Stacks on` line

*Take up a started story* prints no `Stacks on` line for its
`on-story` case, and D3 keeps every line as it is. `stack` follows it:
`print` is empty for that case.

### D-h: The record's version goes to 2

The record drops `baseMoves`. A record that a `lets` before this change
wrote could hold a base move that no call would settle, so a new
`lets` reads it as a record of another version, and the skill starts
again. A run always starts with `start`, which writes the record
afresh.

### D-i: The skill text

- `epic-run.md` loses *Read a pull request's base*, *Take up a started
  story* and *Stack the story*, the `base-moves` loop of *Run the
  epic*, and the three results in *A stop in an epic run*.
- *Check the issue*, step 2, runs `lets go epic stack <parent> <i>` for
  the story the epic run picked, prints its `print`, and acts on
  `stacked`, `not-stacked` or `settled`. Step 1 says the `blocked`
  stop goes to that call. The text for a branch the user stacked by
  hand stays.
- *Enter the branch*, *Run a step*, the overview table, the `Next:`
  line of *Check the issue* and *Glossary preflight* name the call in
  place of the procedures.
- *Start the story run* in `epic-run.md`, which lists the lines that the
  epic run prints while children run, adds the lines of a base move
  that `stack` gives.
- The `<reason>` placeholder row no longer names *Run the epic* as a
  source, because the `base-moves` loop goes.
- The help of `lets go epic` in `lets/src/main.ts`, and the contract
  comment of `run` in `epic.ts`, say that the command changes a pull
  request's base, and only as the `go-epic` spec says. The placeholder rows of `<blocker>`,
  `<blocker-branch>` and `<blocker-pr>` name the `stack` key as their
  source; the rows of `<pr-base>` and `<story-pr>` go when no two
  sections use them.
- `records.md`: the `brainstorm-without-pull-request` fix names the
  `Stacks on` line, the `## Stack` section of the story prompt, and the
  branch the user stacked by hand outside an epic run (D7).

### D-j: ADR

The move of the one pull request write from the skill into
`lets go epic` is a fork that a later reader could reverse without the
reasons. It gets a record that builds on ADR-060.

## Risks / Trade-offs

- [The command now writes to GitHub, and a test could miss an extra
  write] → The test of the line's keys checks that `start` and `next`
  make no `pr edit` when no base moves, and the move test checks that
  the only edit is the one `pr edit`.
- [A race: a blocker's pull request changes between `next` and
  `stack`] → `stack` reads the open pull requests itself, as the skill
  did, and settles `blocked` when a blocker is no longer met.
- [`git fetch` takes longer than the 60-second read limit on a large
  repository] → The story settles with a `stopped: ` line that names
  the time-out, and the epic run goes on. A rerun picks it again.
- [The `on-story` case gives `stacked` with no `Stacks on` line, which
  a user may miss] → D3 keeps the lines as they are; the story's line
  still ends `, stacked on #<blocker>`.

## Migration & Rollback

The record's version goes to 2 (D-h). A run that a `lets` before this
change started must start again, which every epic run does at its first
call. `lets-go` and `lets` ship in the same release, so the skill and
the command agree. Rollback is a revert of the pull request: the skill
text and the command go back together.
