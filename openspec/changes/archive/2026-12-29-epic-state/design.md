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
  from a rejected one, by date (D5). `changeName` in the same file
  gives a title's change name, or `null` when the title has no
  lower-case kebab-case part before ` — `.
- The provider's `parseKey` gives the label of a key in this
  repository. A story whose label differs is in another repository, as
  `lets/types/backlog-provider.d.ts` says at its top.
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
- Keep every line's words, except the new lines named in
  [New words](#new-words).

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
  command reads `gh repo view --json defaultBranchRef`, the form that
  `repoView` answers. The contract tests in `tests/contracts/` read the
  skill's text, and the epic journey in `tests/journey/journeys.test.ts`
  runs the commands an epic run calls.
- **Unit seam for `Io`:** `rename` and `realpath` are new `Io` methods.
  `tests/lets/delegate/fixtures/fake-io.ts` gets both, so the tests that
  use the fake still type-check.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** one new command in `lets/src/go/`, on the patterns
  of `lets go request`. It reads the backlog, `git` and `gh`, and
  writes only its record under `.workspace/lets-go/` and, for a built
  story, removes a worktree that the epic run created. `Io` gains two
  methods that no other command calls. In the skill, only the epic run
  changes: `epic-run.md` and the epic-run sentences of `SKILL.md`. A
  run that is not an epic run reads none of it.

## Decisions

### One command with a call for each event

`lets go epic <call> <parent> [<story>] [options]`, with the calls
`start`, `next`, `picked`, `skipped`, `settle` and `lines`. Each call
is a Commander subcommand of `go epic`. Each call prints the same seven
keys: `parent`, `stories`, `wave`, `candidates`, `base-moves`, `print`
and `then`.

- *Alternative:* one call that takes every event of the run as options
  on each call, with no record (option (b) of D8). The agent then keeps
  the list in its context, which is what this story removes.
- *Alternative:* one call that reads an events file the skill writes.
  The skill would write a file by hand again.

A call per event keeps each skill sentence to one command, and each
call is one black-box test. The same output on every call means one
parser in the tests and one sentence in the skill: "print each line of
`print`".

Because `go epic` has subcommands, `tests/contracts/commands.test.ts`
rejects a mention of `lets go epic` with no call, as it rejects
`lets delegate step`. So the skill and every file the contract tests
read name the command only with a call, such as `lets go epic next`.
The test stays as it is.

`then` says what the epic run does next, for `start` and `next` only:

| `then` | From | The epic run |
|---|---|---|
| `move-bases` | `start` | moves each base that `base-moves` names, settles each such story, then runs `next` |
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
cannot read. The `EpicRecord` type in `lets/src/go/epic.ts` names each
key. It holds:

- `parent`: the epic's key, so a call for another epic exits 2, and
  `parentLabel`, its label;
- `defaultBranch`: from `start`'s `gh repo view`;
- `stories`: for each story, its key, label, title, change name or
  `null`, url, whether it is in this repository, and whether its
  change's branch existed at the start (`here` and `branched`). Each
  also holds its last `state`, `pullRequest` and `reason`, and `item`: the fields of its
  last item read that the reason rule uses (the open blockers with key,
  label and url, the assignees, and the Kind, Priority and Status), or
  `null` before any item read;
- `waves`: the stories of each wave, as `start` sorted them, each with
  its key and label, and its `waitsFor` and `reason` for the wave lines;
- `wavesPrinted`: whether a `next` has printed the waves;
- `lines`: `{label, line}` entries in the order they settled;
- `started`: the labels that `picked` recorded;
- `skipped`: the label and the `--why` of each skipped candidate;
- `baseMoves`: the stories that wait for the skill to move a base.

These three name a story by its label, because a sub-issue of another
repository can have the key of a story of this one. A story is running
while it is in `started` and has no entry in `lines`. So a `settle` ends a story's run with no second list to clear.

A call writes the record to `epic-<parent>.json.new` and renames it
into place with the new `Io.rename`, so an error leaves the old record
whole. A call that fails writes nothing. `start` overwrites the record
without reading it (D8).

The record is scratch, as every file under `.workspace/lets-go/` is.
It lasts one epic run. A new run starts it again from Git and GitHub,
so *End of the run*'s sentence "without them, a new run reaches the
same step" stays true. ADR-060 records this decision.

### The states

Each story's state comes from the record, so `picked`, `skipped` and
`lines` read nothing, and `lines` works when GitHub cannot answer (D15).

- A settled story's state comes from its line, by the table in the
  `go-epic` spec (D14). Its reason is the part of a `not built` line
  after `not built, `.
- A story not settled is `built` while it is in `baseMoves`, and
  `started` while it is running (D16). A change's branch from an
  earlier run does not make it `started`: the branch counts only in
  `--started` and in the `Resumed` line.
- Every other story is `ready`, `blocked` or `not-ready`. `start` and
  `settle` take the state from the reason rule on a fresh item read.
  `next` takes `ready` from its candidate read, and else `blocked` or
  `not-ready` from the reason rule on the record's last item read, with
  this call's met stories (D15).

The reason rule is one pure function in `epic.ts`. It takes an item's
fields, the met stories, whether the story's branch existed at the
start, its `--why` when it was skipped, and the signed-in user. Its
order is the one that *Pick the next story* gives today: skipped, then
`blocked by`, then `assigned to`, then the Status, the Kind and the
Priority. Today's text names those last three without an order; the
rule fixes the order of `ready`'s filters, and shows a field that the
backlog does not set as `not set`.

A `Candidate` has no assignees, and its `blockers` is `null` for a
blocker in another repository. So `next` uses the candidate read only
to tell `ready` from the rest, and the item fields for the reason.

### The start

`start` runs these reads, in this order:

1. `lets backlog item <parent>`, in process. An item whose Kind is not
   Epic, or with no open sub-issue, is a usage error: the skill only
   reaches *Run the epic* for an epic with open stories.
2. `parseKey` for each story's key. A label that differs from the
   story's label puts the story in another repository. This works for
   any backlog provider, and reads nothing.
3. `gh repo view --json defaultBranchRef` once, for the default branch.
4. For each story in this repository with a change name:
   `git branch --list <name>`,
   `git ls-remote --heads origin refs/heads/<name>`, and
   `gh pr list --head <name> --state all --limit 100 --json
   number,url,state,isDraft,baseRefName,headRefName,isCrossRepository,createdAt,closedAt`.
   These are today's commands, with `closedAt` added for D5. A story
   with no change name gets none of these reads, so no title reaches a
   `git` or `gh` argument.
5. For a closed pull request, the thread, through `reshaped`, which
   this change exports from `request.ts` with no change to its rule.
6. For each open, ready pull request whose base is not the default
   branch: `gh pr list --head <base> --state merged --limit 100 --json
   number,isCrossRepository,baseRefName`, as rule 2 of *Read a pull
   request's base* does today. A match with `isCrossRepository` false
   and `baseRefName` the default branch puts the story in `base-moves`
   (D12). This read comes before the stacked rule, whatever the base
   names, so a blocker that merged into the default branch moves the
   base even while its story is one of the epic's stories.
7. `lets backlog item` for each story not settled and not in
   `base-moves`, for the waves' paths and blockers, and for the reason
   rule. Then `signedInLogin()`, once, only when a story whose branch
   existed has an assignee. Then `placeWaves` in process, over the
   stories not settled and not in `base-moves`.

A story in `base-moves` gets its line from the `settle --done` that
the skill runs after `gh pr edit`. Its line then comes after the other
lines of the start, not in the epic's order. This is the one change in
the order of the lines. It is why the waves print from the first
`next`, not from `start`: the skill moves the bases between the two
calls, so every line of the start still prints before the waves, as
the spec asks. `next` exits 2 while a story of `base-moves` has no
line, so the skill cannot skip that step.

### The pick

`next` reads `gh pr list --state open --limit 1000 --json
number,url,isDraft,headRefName,isCrossRepository` once, for the met
stories, and `listCandidates({ blocked: true, started: true })` once.

The current wave is the first wave that holds a story not settled. A
running story is not settled, so its wave stays current until its line
comes. This keeps today's rule: *Pick the next story* passes a started
story in `--exclude`, but its wave stays current. The candidates are
`ready` with `only` the current wave, `exclude` every story settled,
started or skipped, `met` the met stories, and `started` every story
whose branch existed at the start, as the skill builds the options
today. A second `ready` over every story not settled, started or
skipped gives each one `ready` or not. So a `next` call reads the
backlog once and `gh` once, whatever the number of stories.

When `next` settles a wave, it reads `readItem` for each story it
settles, and the signed-in user when the rule needs it. This is today's
sequence, with `gh auth status --active` replaced by the adapter's
method. When the rule gives no reason, because a story became ready
between the two reads, the line names its Status, as today's last
fallback does.

A skipped candidate stays out of every later `next` of the run, and
gets its line when its wave settles. Today the skill checks it again
at each pick, and skips it again, because a packet does not change
during a run. The lines are the same.

### The settle

`settle` takes one of seven options. Each gives a line from fixed words
in `lets/src/go/epic.ts`, so the skill holds no line format (D13).

- `--done` reads `gh pr view <name> --json
  number,url,state,isDraft,baseRefName`, and keeps it as the story's
  `pull-request`. The stacked line is for a base that is another
  story's change name. So after a walk or a child, a story that *Stack
  the story* stacked gets its stacked line from its pull request, with
  no option for the stack.
- `--child <exit>` reads `.workspace/lets-go/<name>-story-report.json`
  and `.workspace/lets-go/<name>-story-meta.txt` from the epic run's
  checkout, the paths that *Start the story run* gives
  `lets delegate step start`. The report file holds the JSON line that
  `lets delegate step run` printed on stdout, so the command runs
  `JSON.parse` on its last line that is not empty, and reads `outcome`
  and `reason`. It does not use `readReport` of
  `lets/src/delegate/report.ts`, which reads a step-report block in a
  final message. The meta file holds the run's stderr: its last line
  that is not empty is the error. A report file that is missing, empty
  or not such an object, and a meta file with no error, each give a
  `stopped:` line, not an error of the call. One child's lost file then
  stops only that story, and the wave goes on.
- `--failed`, `--stopped` and `--taken` take what the skill knows.
  `--taken` takes the logins joined by commas: a login holds no comma.
- `--blocked` reads the story's item and the open pull requests, the
  same two reads that *Stack the story* made a moment before.
  `--on-different-branches` reads the item only: it names every open
  blocker. The skill names no key, so no key can name an issue of
  another repository. When a blocker became met between the two reads,
  `--blocked` still has a list to name: each open blocker. An item with
  no open blocker left exits 4. *Stack the story* runs only for a story
  with an open blocker, so that needs a blocker to close in the seconds
  between the reads.

After a line that is not built, stacked or `not built`, the command
settles the dependents (D9). The last item read of each story not
settled finds the stories that would be marked. It reads `readItem`
again for each of those only, keeps the open blockers that match a story of the epic by key
and label, and marks dependents until none is new, as action 3 of *A
stop in an epic run* does today. Key and label, not `url`, is the
provider contract's rule for the same issue, and works for a provider
whose urls are not GitHub's. Each read also refreshes that story's
`item` in the record.

### The worktree

For a built or stacked line with `--worktree <path>`, the command
resolves `<path>` against the checkout's root. It takes the real path
of `<path>` and of `<root>/.workspace/lets-go/worktrees` with the new
`Io.realpath`, which follows every symbolic link. The path counts when
`path.relative(folder, path)` is not empty, does not start with `..`,
and is not absolute. So the folder itself, a sibling such as
`worktrees-old/x`, and a link that leads out of the folder do not
count. An absolute path from `lets go enter` counts the same as a
relative one, also where `/var` is a link to `/private/var`. A path
that does not exist has no real path, and does not count.

For a path that counts, the command runs `git worktree remove <path>`.
Git refuses a worktree with changes that are not committed, so nothing
is lost; the command adds the ending with Git's error. This moves the
last `git` write of *Settle the story whose run ended* into code. The
command never passes `--force`.

### The skill's errors

Every `lets go epic` call that exits 1, 2 or 4 ends the epic run, as a
stop between stories. A failed `settle` in a story's run does not go
back to *A stop in an epic run*: that section's next action is another
`settle`, so the run would loop. After a failed `settle`, the skill
settles nothing more. It names each child that runs, with its
worktree, prints `lets go epic lines`, and stops, as *Wait for the
wave*'s error path does today. After any other failed call, such as
`next`, it stops as a backlog error between stories does: it waits for
each child that runs and settles it first.

### New words

The lines keep their words (D6), with these additions:

- the line of a story shaped again after its pull request closed (D11);
- `stopped: the story run's report cannot be read: <path>` and
  `stopped: the story run ended with exit <exit>, and its meta file
  holds no error`, for a child whose files give nothing to read;
- `not set` for a field that the backlog does not set;
- one way to join a list, `<a> and <b>` and `<a>, <b> and <c>`, which
  today's text gives only for `on different branches`.

### Where the code goes

- `lets/src/go/epic.ts`: `run(options, deps)`, the reads, the record,
  and the pure functions that give the states, the reasons and the
  lines. It exports the call names, the output keys, the states and the
  `then` values as `const` lists, as `request.ts` exports
  `REQUEST_KEYS` and `STOP_REASONS`, so the tests and the help read one
  list.
- `lets/src/main.ts`: `go epic`, with one subcommand for each call,
  and its help.
- `lets/src/go/request.ts`: export `reshaped` and `changeName`.
- `lets/src/io.ts`: `rename(from, to)` and `realpath(path)`, which
  returns `null` for a path that does not exist.
  `tests/lets/delegate/fixtures/fake-io.ts` gets both.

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
  a `lets go epic` call gives its line, and that the epic run prints
  `print` as it is. The line formats go.
- *A stop in an epic run*: action 2 runs `settle --failed` or
  `settle --stopped`; action 3, the dependents, goes.
- *Stack the story*: its two settles run `settle --blocked` and
  `settle --on-different-branches`.
- *Wait for the wave*: its failure path prints `lets go epic lines`.
- `SKILL.md`: *End of the run* prints `lets go epic lines`; *Enter the
  branch*'s lost claim runs `settle --taken`; *Backlog errors* says
  what a failed `lets go epic` call does, as
  [The skill's errors](#the-skills-errors) says; *Placeholders* loses
  the rows that only the moved text used.

Each mention in the skill names a call, such as `lets go epic next`.

## Risks / Trade-offs

- [The skill forgets an event, such as `picked`, and a later `next`
  gives the story again.] → The skill runs `picked` as its first
  command for the candidate it takes, before *Check the issue* and the
  claim. A second claim of the same story stops in `lets go enter`,
  which sees the claim, so no story builds twice.
- [A record from an older `lets` meets a newer one in a long run.] →
  The record has `version`. A record of another version counts as a
  record that cannot be read: the call exits 4 and names the file. The
  skill and `lets` ship in one release.
- [`next` costs a candidate read and an open pull request read per
  pick.] → Two reads per pick, as today. Reasons and dependents read
  items only for the stories they settle.
- [A `blocked` or `not-ready` reason in `stories` can lag behind the
  backlog between two item reads.] → Only the reason in `stories`
  lags; a `not built` line always comes from a fresh item read.
  `lets-go` prints the lines, not the `stories` entries.
- [The base-move story's line prints out of the epic's order.] → The
  spec says the lines are in settle order, and the skill moves the
  bases before the first `next`, so every line of the start still
  prints before the waves.
- [A skipped candidate is not checked again in the same run.] → Its
  packet does not change during a run without a shape step, and a
  shape step does not run inside an epic run's pick. The line is the
  same as today.
- [A failed `settle` ends the whole epic run, though only one story's
  record write failed.] → A failed write leaves the record as it was,
  so going on would print lines the record does not hold. The children
  keep running and their reports stay in their files, as for a failed
  wait today. Running `lets-go` on the epic again starts afresh.
- [A path given to `--worktree` points outside the checkout.] → The
  command removes only a path whose real path is strictly inside the
  real `.workspace/lets-go/worktrees/`, so another path only gets its
  line.

## Migration & Rollback

N/A for data. An epic run that started under the old skill keeps its
lines file; the next `lets-go` on the epic runs `lets go epic start`,
which reads Git and GitHub, not the old files. To roll back, revert the
change: the old skill text and `lets backlog waves` come back, and the
record files under `.workspace/lets-go/` are ignored.
