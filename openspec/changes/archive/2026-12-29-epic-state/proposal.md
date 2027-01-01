<!-- Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

*Run the epic* in `skills/lets-go/references/epic-run.md` is the longest
fixed sequence left in `lets-go`. For each story, the agent reads the
branch and the pull requests, settles the stories that are built,
merged or closed, sorts the rest into waves, builds each `lets backlog
ready` call, works out each story's line, and keeps those lines in a
file that it writes by hand. None of this needs judgment, and no test
can check it. Epic #432 makes `lets-go` short, and this story moves the
sequence into one `lets go` command that a black-box test can check
(D1, D7).

## What Changes

- **New command `lets go epic`.** It takes the key of the epic, and
  prints one JSON line. The line holds each story of the epic with its
  state, its pull request and the reason (D1). The states are built,
  stacked, merged, closed, another-repository, started, ready, blocked
  and not-ready (D1, D10). The line also holds the stories that can
  start now: the ranked candidates of the current wave, from the waves
  of `lets backlog waves` (D3).
- **The command keeps the epic run's record** under
  `.workspace/lets-go/`. Only `lets` writes it. The first call of an
  epic run starts it afresh. The record holds the waves, each story's
  line in the order it settled, the stories whose run started, and each
  story's last state, pull request and reason (D8, D15). It replaces
  the lines file and the waves file that the agent writes today.
- **A story is started only while its run, started in this epic run,
  has no line** (D16). A settled story's state comes from its line
  (D14).
- **The skill tells the command what happened,** and the command gives
  the line: a story picked, the candidates that the skill skipped and
  why, a story whose run ended, a lost claim, and a stop (D8). For a
  story whose child ended, the command reads the child's report and
  meta file, and checks a `done` against the pull request.
- **The command prints ready-made text** that `lets-go` shows as it is:
  each story line, the wave lines, and the `Picked` or `Resumed` line
  (D13). Each line keeps the words it has today (D6). The new words are
  the reason below, two `stopped:` reasons for a child whose files give
  nothing to read, `not set` for a field the backlog does not set, and
  one way to join a list of issues or logins.
- **The command settles the dependents of a stopped story,** with
  `not built, it depends on #<failed>, which did not finish` (D9).
- **A story shaped again after its pull request closed** gets a new
  reason that says to give it a new change name. A rejected story keeps
  `not built, its pull request was closed: <pr-url>`. The command tells
  the two apart by date, as `lets go request` does (D5, D11).
- **The command removes a built story's worktree** when the epic run
  created it, as the skill does today.
- **`lets-go` reads the command's output** in place of the settle text,
  the pick text and the lines file (D1). *End of the run* prints the
  lines that the command gives.
- **What stays in the skill:** *Check the prerequisite* and *Confirm
  the packet* on each candidate (D4); the start of each story run, the
  wait, the relay of questions and the children file (D2); the stack
  text, *Stack the story*, *Take up a started story* and *Read a pull
  request's base*, for #444 (D2). At the start of the run, the skill
  still moves the base of a pull request whose blocker has merged: the
  command names that pull request (D12).

## Capabilities

### New Capabilities

- `go-epic`: the `lets go epic` command: its calls, the record, the
  states, the settle at the start, the waves, the candidates, the
  settle of each story's line and of its dependents, the worktree
  removal, the output, the errors and the exit codes.

### Modified Capabilities

- `lets-go`: an epic run calls `lets go epic` to start, to pick, to
  settle each story and to end. It prints the text that the command
  gives, and writes no lines file and no waves file. A story shaped
  again after its pull request closed gets a new line. A failed
  `lets go epic` call ends the epic run, as a stop between stories.
  The main spec's requirements on backlog errors, the stack's settles
  and the wait for a wave change to name the `lets go epic` calls.

## Impact

- **Code:** new `lets/src/go/epic.ts`; `lets/src/main.ts` adds the
  subcommand and its help. The command reuses `placeWaves` and
  `wavePaths` from `lets/src/backlog/waves.ts`, `ready` and `itemView`
  from `lets/src/backlog/policy.ts`, the backlog opening of
  `lets/src/backlog/commands.ts`, the provider's `parseKey` to tell a
  story in another repository, and `reshaped` and `changeName` of
  `lets/src/go/request.ts`. `lets/src/io.ts` gains `rename`, for the
  record's write, and `realpath`, for the worktree check;
  `tests/lets/delegate/fixtures/fake-io.ts` gains both.
- **Skill:** `skills/lets-go/references/epic-run.md` (*Run the epic*,
  *Settle a story*, *Wait for the wave* where it settles, *A stop in an
  epic run*), and `skills/lets-go/SKILL.md` (*End of the run*, *The run
  at a glance*, *Placeholders*, and the epic-run sentences of *Enter
  the branch* and *Find the source of demand* that name the moved
  text). The skill names the command only with a call, such as
  `lets go epic next`, because `tests/contracts/commands.test.ts`
  rejects a mention of a command family. The skill loses more lines
  than it gains.
- **Specs:** `openspec/specs/go-epic/spec.md` is new;
  `openspec/specs/lets-go/spec.md` changes.
- **Tests:** new `tests/go/epic.test.ts`, black-box, in a temporary Git
  repository with a bare `origin` and a stand-in `gh`. The contract
  tests in `tests/contracts/` and the epic journey in
  `tests/journey/journeys.test.ts` that read the moved prose change
  with it.
- **Later stories:** #444 can move the stack text into this command.
  #400 gets one more place where `lets-go` no longer calls
  `lets backlog` from prose.
