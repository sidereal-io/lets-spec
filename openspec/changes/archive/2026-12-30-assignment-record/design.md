## Context

- `lets delegate step run` starts one session and waits for it. It knows
  the session's `--name`, `--for`, `--model` values and repository root
  before the session starts, and the resolver, model, handle, report and
  exit code after it ends (`lets/src/delegate/step.ts`).
- `lets delegate step start` runs `step run` in the background, with a
  hidden `--exit-file`, and keeps a run file per name in
  `.workspace/lets-delegate/` (`lets/src/delegate/background.ts`). It
  already refuses a name whose process is alive. `step wait` polls the
  exit files and `io.isAlive(pid)`.
- `lets delegate step read` reads a subagent's final message. It takes
  only `--message-file`, so it does not know the session label
  (`lets/src/delegate/read.ts`).
- `lets go epic` keeps the epic run's record in
  `.workspace/lets-go/epic-<parent>.json` under the epic run's checkout,
  written through a file that moves into place (ADR-060). Only one
  process writes it at a time.
- The assignment record has many writers at once: the coordinator, each
  background story run's child, the steps of each child in its own
  worktree, and each reviewer that a step starts. A read, change and
  rename of one JSON file would lose a write.
- A resolver session does not get the environment of `lets`: a T3
  thread runs in the T3 server. So the record cannot reach a nested
  `lets delegate` call through an environment variable.
- Delegates call `lets go records` too (`lets-build`, `lets-test`), so a
  rule that the coordinator alone may trigger cannot live there.
- `Io` has no append, no way to read the current process id, and no way
  to read when a process started (`lets/src/io.ts`). `io.isAlive(pid)`
  sends signal 0 only, so it cannot tell a process from a later one that
  the operating system gave the same id.
- An open record can stay for days, until the next run on the goal ends
  it. In that time the operating system can give a recorded process id
  to an unrelated process.

## Goals / Non-Goals

**Goals:**

- One place in `lets` code that reads, folds and appends the record,
  used by every command that writes to it.
- Every `lets delegate` call inside a run writes to the record with no
  new option in any skill: the pointer file carries the goal.
- The rule that refuses a running assignment, the rule for a lost
  assignment and the rule for a settled step are each in `lets` code,
  where a test checks them.
- `lets-go` loses the hand-written children file, and gains only the
  start, wait and end calls.

**Non-Goals:**

- A live view of the team (a Could of #432).
- Any change to the step records in Git, the `Lets-Step` trailer, or
  `lets go test-ownership` (#426).
- Asking a resolver whether a session still runs (D7).
- A record that one machine shares with another (D4).
- Two `lets-go` runs in one checkout at the same time, on one goal or
  on two. As for the epic record (ADR-060), this is not supported. The
  checkout has one pointer (D-2), so a `--start` on goal B replaces the
  pointer to goal A, and a later session of A in that checkout goes into
  the record of B. `lets` does not refuse that `--start`: two story runs
  in one checkout already conflict, because `lets go enter` moves the
  checkout's branch, and `lets` cannot check whether a coordinator
  session is still alive, so a refusal would block each run that comes
  after a stopped one.

## Test Seams

- **Primary test seam:** the `lets` program, run by
  `tests/support/lets.ts` in a temporary Git repository with stand-in
  resolvers, as `tests/delegate/background.test.ts` and
  `tests/go/records.test.ts` run it. A test runs `lets go assignments`,
  `lets delegate step run|start|read`, `lets go records` and
  `lets go epic settle`, and reads the JSON that
  `lets go assignments` prints.
- **Existing seams reused:** `tests/delegate/steps.ts` and
  `tests/delegate/repo.ts` for stand-in steps, `tests/go/git-repo.ts`
  and `tests/go/epic-gh.ts` for records and epic calls, and
  `tests/contracts/lets-go-text.test.ts` and
  `tests/contracts/placeholders.test.ts` for the skill text.

## Scrutiny Tier & Blast Radius

- **Tier:** high. The change adds a new file format with several
  concurrent writers, a new command, and a cross-process rule that
  refuses work, and it changes the loop of `lets-go`.
- **Blast radius:** `lets delegate step run|start|read`,
  `lets go records`, `lets go epic settle`, the new
  `lets go assignments`, `Io`, and the *Read the request*,
  *Give out the work*, *End of the run* and *Wait for the wave* parts of
  `lets-go`. Outside a run, with no pointer, every command acts as
  before.

## Decisions

### D-1. The record is an append-only JSON Lines file

The record is `.workspace/lets-go/assignments-<goal>.jsonl`. Each line
is one event, and a writer only appends. `Io` gains
`appendFile(path, text)`, which opens the file with `O_APPEND` and
writes the line in one call. On a local file system, one such write of
less than 4 KiB is not interleaved with another, so the record needs no
lock. A reader folds the lines in order, and skips a line that does not
parse, such as one that a writer has not finished.

Events, each with `at`, an ISO 8601 time in UTC:

| `event` | Written by | Other fields |
|---|---|---|
| `open` | `--start` on a missing or closed record (first line of a new file) | `goal` |
| `run` | `--start` on an open record | none |
| `start` | `step run`, or `step start` for its background run | `session`, `role`, `models`, `checkout`, `pid`, `processStart` |
| `end` | `step run`, `step read`, `epic settle` | `session`, `pid`, `exit`, `outcome`, `resolver`, `model`, `handle` |
| `handed-back` | `step run` at exit 3 | `session`, `pid`, `exit` |
| `lost` | `--start` | `session`, `pid` |
| `confirmed` | `lets go records` | `session`, `pid`, `done` |
| `close` | `--end` | none |

`processStart` is the start time of the process `pid`, as `Io` gives it
(D-4), or `null` when `Io` cannot read it. A `start` and its other
events name the same assignment by `session` and `pid`. The fold
matches each event to its `start` by these two keys, not by line order:
`step start` appends the `start` after the background run has begun,
so a background run that ends at once can append its `end` or
`handed-back` first. An event that comes before its `start` counts as
if it came after it. A later round of a step is a new `start`, with a new `pid`.
`--start` on a missing or closed record writes the file afresh through
a file that moves into place: no run is unfinished then, so no other
writer appends.

Alternatives: one JSON file rewritten through a rename, as ADR-060 does,
loses a write when two processes change it at once; a lock file can be
left behind by a killed process, and every writer then waits on it; one
file per assignment in a folder works too, but the glossary and the
user agreed on one file. ADR-062 records this decision.

### D-2. A pointer file carries the goal to every call in a checkout

`--start` writes `.workspace/lets-go/goal.json`,
`{"goal":"<goal>","record":"<absolute path>"}`, in the coordinator's
repository root. `step start --checkout <path>` copies it into
`<path>`, with the same values. Every other command finds the record
through the pointer of the repository root it runs in, as
`git rev-parse --show-toplevel` gives it, and writes nothing when there
is no pointer, the pointer cannot be read, or its record is not open.

Thus the coordinator's `lets delegate` commands, a reviewer that a step
starts, a story run's child and the child's steps all write to the
coordinator's record, and no skill passes a goal to `lets delegate`.

Alternatives: a `--goal` option on each `lets delegate` call needs every
skill that starts a reviewer to pass it, and a nested session does not
know the goal; an environment variable does not reach a T3 thread; the
Git common directory was rejected by the user (D4).

Trade-off: a session that someone starts by hand in a checkout whose
record is still open, such as `lets-review-pr` run alone after a run
stopped, goes into that record. It is one more `ended` assignment, and
changes no decision.

Trade-off: one pointer for each checkout supports one run in that
checkout at a time. A `--start` on another goal rewrites the pointer to
the new goal, and leaves the record of the earlier goal as it is. A
session of the earlier run that starts in that checkout after the
rewrite goes into the new goal's record. This is the limit that
Non-Goals states.

### D-3. The record module

A new module, `lets/src/delegate/assignment-record.ts`, holds the
event types, the pointer read and write, `fold(lines, isAlive)` and the
append. It has no process access: everything comes through `Deps`, as
in the other delegate modules. `lets/src/go/assignments.ts` holds the
command. `step.ts`, `background.ts`, `read.ts`, `go/records.ts` and
`go/epic.ts` call the module. `Io` gains `pid()`, the current process
id, for the `start` event of a foreground `step run`, and
`processStart(pid)`, which D-4 describes.

### D-4. States come from the fold and from the process's identity

`fold` gives each assignment `ended` when it has an `end`, `lost` when
it has a `lost`, `handed-back` when it has a `handed-back` and no
later event, and otherwise `running`. A reader then prints a `running`
assignment as `lost` when its process is gone, and writes nothing.
`--start` writes a `lost` event for each such assignment and for each
`handed-back` one, so the next run's reads agree.

A process id alone does not identify the process: the operating system
can give it to a new process after the first one ends. So
`Io.processStart(pid)` returns the start time of the live process
`pid` as a string that two calls give the same for one process, or
`null` when the process is gone or the start time cannot be read. On
Linux, it is the boot id from `/proc/sys/kernel/random/boot_id` and
field 22 of `/proc/<pid>/stat`, the start time in clock ticks after
boot. On other systems, it is what `ps -o lstart= -p <pid>` prints. On
Windows, it is `null`.

The process of an assignment is gone when either is true:

- `io.isAlive(pid)` is false;
- the `start` event's `processStart` field is not `null`,
  `io.processStart(pid)` is not `null`, and the two differ: the id now
  names another process.

When the field is `null`, or `io.processStart(pid)` gives `null` while
`isAlive` is true, the reader cannot tell the processes apart, and it
keeps the assignment `running`, as the pid check alone does today.
`fold(lines, alive)` takes `alive(pid, processStart)` as a function, so
the module needs no process access; the reader reads each process
before the fold.

`step start` reads `io.processStart` of the background process at once
after it starts it. When that process has already ended, the call gives
`null`, and the `start` event holds `null`.

Alternatives: a limit on `--wait` in `lets-go` stops the endless wait,
but still refuses the same `--name` while the other process lives; a
lock or heartbeat file that a live process renews needs a writer that
runs for as long as the session does, which a resolver session that
`lets` does not own cannot give.

### D-5. The refusal is in `step run` and `step start`

Before `pick` asks a resolver, `step run` reads the record. When the
pointer names an open record that holds the same `--name` as `running`
or `handed-back`, it throws a `UsageError`, so it exits 2 and nothing
starts. `step start` makes the same check beside its run-file check.
The background `step run` that `step start` starts carries
`--exit-file`, so it makes no check and writes no `start`: `step start`
wrote it, with the background process's id. At exit 3, `step run`
writes `handed-back` instead of `end`.

### D-6. `step read` and `epic settle` end a hand-off by checkout and name

`step read` ends the one `handed-back` assignment whose `checkout` is
its own repository root and whose `role` is not `story`. A coordinator
works in one checkout at a time, so at most one hand-off of a step is
open per checkout. A walked story's own hand-off shares the checkout
with its steps, so `step read` leaves it out. `epic settle`
ends the `handed-back` assignment whose `session` is
`<story-name>-story`. Neither adds an option, so no skill text changes
for them (D6).

### D-7. `lets go records` confirms an end and reports `settled`

`records.ts` reads the record before it prints. For each entry, it finds
the last assignment whose `session` is the entry's `session`. `settled`
is `true` when that assignment ended with outcome `done` and has a
`confirmed` event with `done: true`. When the assignment ended `done`
and has no `confirmed` event yet, the call appends one with the entry's
`done` from its own output. The first call after a done report is the
coordinator's check in *Read the report*, so the confirmation follows
the same answer as that check. A delegate's call cannot come between
them: the next step does not start before the check.

A step that was `Skipped` in an earlier run is settled through the
`Done` of the run before it, which the same open record holds. A step
that was done before the record began has no assignment, so it is not
settled: the run acts on `done` as today.

### D-8. The goal is the run's issue key, or the idea's shape name

The goal is `<i>` from *Read the request*, the epic's key for an epic
run, or `<shape-name>` for an idea. A run that starts from an idea keeps
the shape name as its goal after the shape step creates the issue. A
later run on that issue uses the issue's key, so it does not see the
idea run's record. The refusal still holds within a checkout only when
both runs name the same goal; this is an accepted limit. The command
checks only that a goal is safe as part of a file name: no white space,
no `/`, no leading `.`.

### D-9. `lets-go` changes

- *Read the request*: before its `Next:` line, outside a story run's
  child, run `lets go assignments '<goal>' --start`, and the `--wait`
  loop when `running` is not empty. A new `<goal>` row goes under
  `## Placeholders`.
- *Give out the work*: the first bullet passes over an entry whose
  `settled` is `true` too; the loop's end names settled entries.
- *End of the run*: run `lets go assignments '<goal>' --end` last.
- `references/epic-run.md`: *Run the epic* loses the `: >` line and
  its paragraph, *Settle a story* loses its `grep` and `mv` block,
  *Wait for the wave* reads `running` and `handed-back` with
  `"role":"story"` from `lets go assignments '<goal>'` and loses its
  `grep`, `echo` and `mv` block, and *Start the story run* and *Relay a
  story run's questions* lose their sentences about the file.
- `references/terms.md` gains an *Assignment record* entry that links
  the glossary.

## Risks / Trade-offs

- [A network or other file system where an append is not atomic] →
  `.workspace/` is in the checkout, which is a local disk for every
  supported agent host. The reader skips a line that does not parse, so
  a torn line loses one event, not the record.
- [A system where `Io` cannot read a process's start time, such as
  Windows] → The reader falls back to the pid check alone (D-4), so a
  reused pid can keep an assignment `running` there. `--wait` then
  exits 6 until that process ends, and stderr names the session.
- [A resolver session outlives its `lets` process, so a new run gives
  out its work again] → Known risk, accepted in D7. The step's records
  in Git still decide what is done, so the second session finds the
  first one's commits.
- [A stale pointer in a checkout points at a record that stays open
  after a crash] → `--start` of the next run on the goal repairs it,
  and `--end` closes it. A session started by hand there is recorded,
  but changes no decision (D-2).
- [A settled step whose work a later change undoes, such as a reopened
  pull request] → `--end` closes the record at *End of the run*, and the
  next `--start` writes it afresh (D8). Change requests reopen the
  change in a new run.
- [The skill text grows] → The start, wait and end calls add about
  fifteen lines. The children file's commands and prose remove about
  thirty from `epic-run.md`.

## Migration & Rollback

N/A for data: the record and the pointer are new scratch files under
`.workspace/`, which Git ignores. A checkout with no pointer acts as
before. To roll back, revert the change; old files under `.workspace/`
are then ignored.

The release that ships this change must ship the skill and `lets`
together, as `lets sync` does: a skill that calls
`lets go assignments` needs a `lets` that has it.
