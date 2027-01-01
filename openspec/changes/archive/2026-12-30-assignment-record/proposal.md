## Why

A `lets-go` run keeps its work in progress only in the session's context
and in scratch files that the skill writes by hand, such as
`.workspace/lets-go/epic-<parent>-children.txt`. So a run that stops
does not know which delegates still work, nothing stops a run from
giving the same work two times, and a new run gives out a step again
when a later step makes its record in Git say not done. Epic #432 makes
`lets-go` a coordinator, and a coordinator cannot check work that it
cannot see (D1).

## What Changes

- **New: the assignment record.** `lets` keeps one record for each goal,
  in `.workspace/lets-go/` of the coordinator's checkout (D4, D11). It
  holds each assignment that a `lets delegate` call starts during a run:
  the session label, the role, the models, the delegate's resolver and
  handle, and the state. Only `lets` writes it.
- **New: `lets go assignments <goal>`.** One command that prints the
  record (D1). With `--start`, it begins or continues the run on the
  goal; with `--wait`, it waits for the delegates of an earlier run that
  still work; with `--end`, it closes the record at the end of the run
  (D8).
- **`lets delegate step run` and `step start` record each assignment,**
  when the session starts and when it ends, at any depth: a session that
  `lets` starts gets the path of its coordinator's record, so a reviewer
  and a story run's steps go into the same record (D5).
- **`lets` refuses an assignment that a running delegate has** (D3). A
  delegate runs while the `lets` process that started it is alive: the
  record keeps the process's id and start time, so a later process that
  gets the same id does not count (D7).
- **Exit 3 hands the assignment back to the coordinator.**
  `lets delegate step run` records the hand-off, and
  `lets delegate step read` records its end (D6). `lets go epic settle`
  ends the hand-off of a story that the epic run walked itself.
- **`lets go records` says which steps the run has settled** (D8): each
  step entry gets a `settled` field, so that a new run passes over a
  step that an earlier run of the same goal finished.
- **`lets-go` reads the record.** A run starts the record before its
  first assignment, waits for any delegate that still works, passes over
  settled steps, and closes the record at *End of the run*.
- **The epic run's children file goes** (D9). *Wait for the wave* reads
  the running and handed-back children from `lets go assignments`, and
  the `grep`, `echo` and `: >` commands leave `epic-run.md`.
- One `lets-go` run in a checkout at a time is supported (D12): the
  checkout has one pointer to the record, and a start on another goal
  rewrites it.
- The records in Git and GitHub still decide which work is done (D1).
  The `Lets-Step` trailer stays, and #426 stays separate (D10). The
  record is not in the backlog or on GitHub (D4).

## Capabilities

### New Capabilities

- `go-assignments`: the assignment record of a goal and the
  `lets go assignments` command that starts, prints, waits on and ends
  it.

### Modified Capabilities

- `delegate-step`: `step run` and `step start` record each assignment
  and refuse one that a running delegate has; exit 3 records a hand-off;
  `step read` ends it; `step start --checkout` passes the record on.
- `go-records`: each step entry says whether the run has settled it.
- `go-epic`: `lets go epic settle` ends a walked story's hand-off.
- `lets-go`: the run starts, waits on and ends the record; *Give out the
  work* passes over settled steps; *Wait for the wave* reads the
  children from the record instead of the children file.

## Impact

- Code: `lets/src/delegate/step.ts`, `lets/src/delegate/background.ts`,
  `lets/src/delegate/read.ts`, `lets/src/go/records.ts`,
  `lets/src/go/epic.ts`, `lets/src/main.ts` (help and the new command),
  `lets/src/io.ts` (an append), and a new module for the record.
- Skills: `skills/lets-go/SKILL.md`,
  `skills/lets-go/references/epic-run.md` and
  `skills/lets-go/references/terms.md`.
- Files: `.workspace/lets-go/assignments-<goal>.jsonl` and the pointer
  `.workspace/lets-go/goal.json`, both scratch and ignored by Git.
- No new dependency. No change to the backlog, to GitHub, or to the step
  records in Git.
