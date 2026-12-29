<!-- Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

An epic run is the part of `lets-go` that builds the stories of one
epic. Today `skills/lets-go/references/epic-run.md` holds its whole
sequence as prose: *Run the epic* (start, settle a run that ended, pick),
*Settle a story*, *Wait for the wave*, *Start the story run*, *Relay a
story run's questions*, the three stack procedures and *A stop in an
epic run*. The agent keeps two files by hand under `.workspace/lets-go/`:
`epic-<parent>-lines.txt`, the story lines, and
`epic-<parent>-children.txt`, the children it waits for. `lets backlog
waves` writes `epic-<parent>-waves.json`.

The parts that this change moves into code exist already as `lets`
functions:

- `placeWaves` and `wavePaths` in `lets/src/backlog/waves.ts` sort the
  stories into waves. `lets backlog waves` calls them.
- `ready` and `itemView` in `lets/src/backlog/policy.ts` rank the
  candidates and shape an item.
- `openBacklog` in `lets/src/backlog/commands.ts` opens the backlog
  provider, with the same errors and redaction as `lets backlog`.
  `lets go request` uses it.
- `reshaped` in `lets/src/go/request.ts` tells a story shaped again
  from a rejected one, by date (D5).
- `readReport` in `lets/src/delegate/report.ts` reads a step report.
- `Adapter.signedInLogin()` gives the signed-in user's login.

`lets go request`, `lets go enter` and `lets go records` set the
pattern for a `lets go` command: one JSON line on stdout, exit codes 0,
1, 2 and 4, a `guarded` wrapper that prints `lets go: ` errors, all
process access through `deps`, and help text in `lets/src/main.ts`.

The story is stacked on #435 (`branch-entry`), which added
`lets go enter`. That change is not merged yet.

## Goals / Non-Goals

**Goals:**

- One `lets go epic` command, with one call for each event of the run,
  that keeps the epic run's record and gives every story line as text.
- Remove from the skill: *Settle a story*, the start of *Run the epic*,
  the settle of a run that ended, the `lets backlog ready` call and its
  options, the nothing-ready reasons, the dependents of a stop, the
  worktree removal, the lines file and the waves file.
- Keep every line's words, except the new line of D11.

**Non-Goals:**

- The start of each story run, the wait, the relay of questions and
  the children file (D2). The children file stays in the skill.
- The stack: *Stack the story*, *Take up a started story* and *Read a
  pull request's base* stay for #444. So the skill still reads the open
  pull requests in *Stack the story*.
- The judgment of the pick: *Check the prerequisite* and *Confirm the
  packet* stay in the skill (D4).
- Two epic runs on one epic in one checkout at the same time.

## Test Seams

- **Primary test seam:** `lets go epic` run as a program, black-box, in
  a temporary Git repository with a bare `origin` and a stand-in `gh` on
  `PATH`, through `tests/support/lets.ts`, as `tests/go/request.test.ts`
  does (D7). A test runs a sequence of calls against one checkout, and
  checks each JSON line and the record that the next call reads.
- **Existing seams reused:** `tests/support/lets.ts` (`runLets`,
  `standIn`, `tempDir`), `tests/go/git-repo.ts` (`repoView`, `wrapGit`,
  `pushToOrigin`) and the GitHub stand-in rows of
  `tests/backlog/github.ts` (`itemRead`, `itemList`, `thread`). The
  contract tests in `tests/contracts/` read the skill's text, and the
  epic journey in `tests/journey/journeys.test.ts` runs the commands an
  epic run calls.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** one new command in `lets/src/go/`, on the patterns
  of `lets go request`. It reads the backlog, `git` and `gh`, and
  writes only its record under `.workspace/lets-go/` and, for a built
  story, removes a worktree that the epic run created. In the skill,
  only the epic run changes: `epic-run.md` and the epic-run sentences
  of `SKILL.md`. A run that is not an epic run reads none of it.

## Decisions

### One command with a call for each event

`lets go epic <call> <parent> [<story>] [options]`, with the calls
`start`, `next`, `picked`, `skipped`, `settle` and `lines`. Each call
prints the same seven keys: `parent`, `stories`, `wave`, `candidates`,
`base-moves`, `print` and `then`.

- *Alternative:* one call that takes every event of the run as options
  on each call, with no record (option (b) of D8). The agent then keeps
  the list in its context, which is what this story removes.
- *Alternative:* one call that reads an events file the skill writes.
  The skill would write a file by hand again.

A call per event keeps each skill sentence to one command, and each
call is one black-box test. The same output on every call means one
parser in the tests and one sentence in the skill: "print each line of
`print`".

`then` says what the epic run does next, for `start` and `next` only:

| `then` | From | The epic run |
|---|---|---|
| `move-bases` | `start` | moves each base that `base-moves` names, then runs `next` |
| `next` | `start` | runs `next` |
| `pick` | `next` | checks the candidates, in order |
| `wait` | `next` | waits for the wave's children, then runs `next` |
| `end` | `start`, `next` | goes to *End of the run* |

`next` never gives `next`: when the current wave has no candidate and
no story that runs, it settles the wave and goes on to the next wave
in the same call.

### The record

The record is `.workspace/lets-go/epic-<parent>.json`, under
`git rev-parse --show-toplevel` of the checkout the call runs in: the
epic run's own checkout, as for the other epic-run files. It is a JSON
object with a `version` key, so a later `lets` can refuse a record it
cannot read. It holds:

- `stories`: each story's key, label, title, change name, url, whether
  it is in this repository, and whether its change's branch existed at
  the start;
- `waves`: the keys of each wave, as `start` sorted them;
- `wavesPrinted`: whether a `next` has printed the waves;
- `lines`: `{key, line}` entries in the order they settled;
- `running`: the keys of the stories that `picked` recorded;
- `skipped`: the key and the `--why` of each skipped candidate;
- `baseMoves`: the stories that wait for the skill to move a base.

A call writes the record to `epic-<parent>.json.new` and renames it
into place, so an error leaves the old record whole. A call that fails
writes nothing. `start` overwrites the record without reading it (D8).

The record is scratch, as every file under `.workspace/lets-go/` is.
It lasts one epic run. A new run starts it again from Git and GitHub,
so *End of the run*'s sentence "without them, a new run reaches the
same step" stays true. ADR-060 records this decision.

### The start

`start` runs these reads, in this order:

1. `lets backlog item <parent>`, in process. An item whose Kind is not
   Epic, or with no open sub-issue, is a usage error: the skill only
   reaches *Run the epic* for an epic with open stories.
2. `gh repo view --json url,defaultBranchRef` once, for the default
   branch and to tell a story in another repository by its `url`.
3. For each story in this repository: `git branch --list <name>`,
   `git ls-remote --heads origin refs/heads/<name>`, and
   `gh pr list --head <name> --state all --limit 100 --json
   number,url,state,isDraft,baseRefName,headRefName,isCrossRepository,createdAt,closedAt`.
   These are today's commands, with `closedAt` added for D5.
4. For a closed pull request, the thread, through `reshaped`, which
   this change exports from `request.ts` with no change to its rule.
5. For an open, ready pull request whose base is not the default
   branch and is no open story's change name: `gh pr list --head <base>
   --state merged --limit 100 --json number,isCrossRepository,baseRefName`,
   as rule 2 of *Read a pull request's base* does today. A match puts
   the story in `base-moves` (D12).
6. `lets backlog item` for each story not settled, for the waves'
   paths and blockers, then `placeWaves` in process.

A story in `base-moves` gets its line from the `settle --done` that
the skill runs after `gh pr edit`. Its line then comes after the other
lines of the start, not in the epic's order. This is the one change in
the order of the lines. It is why the waves print from the first
`next`, not from `start`: the skill moves the bases between the two
calls, so every line of the start still prints before the waves, as
the spec asks.

### The pick

`next` reads `gh pr list --state open --limit 1000 --json
number,url,isDraft,headRefName,isCrossRepository` once, for the met
stories, and `listCandidates({ blocked: true, started: true })` once.
It passes the candidates to `ready` with `only`, `exclude`, `met` and
`started` built from the record, as the skill builds the options
today. The same candidate list gives each other story its state:
`ready` when `ready` lists it with `only` set to every story not
settled, `blocked` when a blocker key is not met, `not-ready`
otherwise. So a `next` call reads the backlog twice, whatever the
number of stories.

A story's reason for its `not built` line, when `next` settles a wave,
comes from `readItem` for that story only, and the signed-in user from
`signedInLogin()`. This is today's sequence, with
`gh auth status --active` replaced by the adapter's method.

A skipped candidate stays out of every later `next` of the run, and
gets its line when its wave settles. Today the skill checks it again
at each pick, and skips it again, because a packet does not change
during a run. The lines are the same.

### The settle

`settle` takes one of seven options. Each gives a line from fixed words
in `lets/src/go/epic.ts`, so the skill holds no line format (D13).

- `--done` reads `gh pr view <name> --json url,state,isDraft,baseRefName`.
  The stacked line is for a base that is another open story's change
  name. So after a walk or a child, a story that *Stack the story*
  stacked gets its stacked line from its pull request, with no option
  for the stack.
- `--child <exit>` reads `.workspace/lets-go/<name>-story-report.json`
  and `.workspace/lets-go/<name>-story-meta.txt` from the epic run's
  checkout, the paths that *Start the story run* gives
  `lets delegate step start`. The report file holds the line that
  `lets delegate step run` printed, so `JSON.parse` of its last line
  gives the outcome and the reason. The meta file's last line that is
  not empty is the error.
- `--failed`, `--stopped`, `--taken`, `--blocked` and
  `--on-different-branches` take what the skill knows. `--blocked` and
  `--on-different-branches` read the story's item for its open
  blockers, so the skill names no key.

After a line that is not built, stacked or `not built`, the command
settles the dependents (D9). It reads `readItem` for each story not
settled, keeps the open blockers whose `url` is the `url` of a story
of the epic, and marks dependents until none is new, as action 3 of *A
stop in an epic run* does today.

### The worktree

For a built or stacked line with `--worktree <path>`, the command
resolves `<path>` against the checkout's root. When it is under
`.workspace/lets-go/worktrees/`, it runs `git worktree remove <path>`.
Git refuses a worktree with changes that are not committed, so nothing
is lost; the command adds the ending with Git's error. This moves the
last `git` write of *Settle the story whose run ended* into code. The
command never passes `--force`.

### Where the code goes

- `lets/src/go/epic.ts`: `run(options, deps)`, the reads, the record,
  and the pure functions that give the states and the lines. It
  exports the call names, the output keys, the states and the `then`
  values as `const` lists, as `request.ts` exports `REQUEST_KEYS` and
  `STOP_REASONS`, so the tests and the help read one list.
- `lets/src/main.ts`: `go epic`, with one subcommand for each call,
  and its help.
- `lets/src/go/request.ts`: export `reshaped` and `changeName`.

### The skill

`epic-run.md` keeps its headings, so the links from `SKILL.md` and
`story-run.md` still resolve. In outline:

- *Run the epic*, action 1: run `lets go epic start`, print `print`,
  move each base in `base-moves` and run `settle --done` or
  `settle --stopped`. The branch, pull request and waves text goes.
- *Run the epic*, action 2: run `settle --child` or `settle --done`
  with `--worktree`, and print `print`. The report mapping, the
  `gh pr view` check and the worktree removal go.
- *Run the epic*, actions 3 and 4: run `next`; act on `then`; for each
  candidate, run `skipped` or `picked`. The `gh pr list` read, the
  `lets backlog ready` options, the examples and the nothing-ready
  reasons go.
- *Settle a story*: one paragraph that says a story is settled when
  `lets go epic` gives its line, and that the epic run prints `print`
  as it is. The line formats go.
- *A stop in an epic run*: action 2 runs `settle --failed` or
  `settle --stopped`; action 3, the dependents, goes.
- *Stack the story*: its two settles run `settle --blocked` and
  `settle --on-different-branches`.
- *Wait for the wave*: its failure path prints `lets go epic lines`.
- `SKILL.md`: *End of the run* prints `lets go epic lines`; *Enter the
  branch*'s lost claim runs `settle --taken`; *Placeholders* loses the
  rows that only the moved text used.

## Risks / Trade-offs

- [The skill forgets an event, such as `picked`, and a later `next`
  gives the story again.] → The skill runs `picked` as its first
  command for the candidate it takes, before *Check the issue* and the
  claim. A second claim of the same story stops in `lets go enter`,
  which sees the claim, so no story builds twice.
- [A record from an older `lets` meets a newer one in a long run.] →
  The record has `version`. A record of another version counts as a
  record that cannot be read: the call exits 4 and names the file. The skill and `lets` ship in
  one release.
- [`next` costs a candidate read and an open pull request read per
  pick.] → Two reads per pick, as today. Reasons and dependents read
  items only for the stories they settle.
- [The base-move story's line prints out of the epic's order.] → The
  spec says the lines are in settle order, and the skill moves the
  bases before the first `next`, so every line of the start still
  prints before the waves.
- [A skipped candidate is not checked again in the same run.] → Its
  packet does not change during a run without a shape step, and a
  shape step does not run inside an epic run's pick. The line is the
  same as today.
- [A path given to `--worktree` points outside the checkout.] → The
  command removes only a path that resolves under the checkout's
  `.workspace/lets-go/worktrees/`, so another path only gets its line.

## Migration & Rollback

N/A for data. An epic run that started under the old skill keeps its
lines file; the next `lets-go` on the epic runs `lets go epic start`,
which reads Git and GitHub, not the old files. To roll back, revert the
change: the old skill text and `lets backlog waves` come back, and the
record files under `.workspace/lets-go/` are ignored.
