# go-assignments Specification

## Purpose
The assignment record of a goal: the file in which `lets` keeps every assignment of one `lets-go` run, and the `lets go assignments` command that starts, prints, waits on and ends it.

## Requirements

### Requirement: Only lets writes the assignment record, in the coordinator's checkout
`lets` SHALL keep the assignment record of a goal in `.workspace/lets-go/assignments-<goal>.jsonl` under the repository root of the working directory where `lets go assignments <goal> --start` runs, as `git rev-parse --show-toplevel` gives it. `<goal>` is the goal's key: the key of the run's issue or epic, as `lets backlog` prints it, or the shape name of an idea, as `lets go shape-name` prints it. Only `lets` SHALL write the record. The record SHALL NOT be in the backlog or on GitHub. It SHALL NOT decide which work is done: the records in Git and GitHub decide that, as *go-records* says.

`--start` SHALL also write the pointer `.workspace/lets-go/goal.json` under the same root: one JSON object with `goal` and `record`, the absolute path of the record. A `lets` command that writes to the record SHALL find it through the pointer of the repository root it runs in. A checkout has one pointer, so one run in a checkout at a time is supported: when the pointer names another goal, `--start` SHALL rewrite it to name its own goal and record, and SHALL leave the record of the other goal unchanged.

#### Scenario: A story run's record
- **WHEN** `lets go assignments 442 --start` runs in the checkout `/work/lets-spec`
- **THEN** the record is `/work/lets-spec/.workspace/lets-go/assignments-442.jsonl`, and `/work/lets-spec/.workspace/lets-go/goal.json` holds `{"goal":"442","record":"/work/lets-spec/.workspace/lets-go/assignments-442.jsonl"}`

#### Scenario: A start on another goal in the same checkout
- **WHEN** `/work/lets-spec/.workspace/lets-go/goal.json` names the goal `442`, the record of 442 is `open`, and `lets go assignments 443 --start` runs in `/work/lets-spec`
- **THEN** `goal.json` holds `{"goal":"443","record":"/work/lets-spec/.workspace/lets-go/assignments-443.jsonl"}`, and `lets go assignments 442` prints `"state":"open"` with the same assignments as before

#### Scenario: An idea's record
- **WHEN** `lets go assignments idea-add-a-quiet-flag-1a2b3c4d --start` runs
- **THEN** the record is `.workspace/lets-go/assignments-idea-add-a-quiet-flag-1a2b3c4d.jsonl` under the repository root

### Requirement: lets go assignments prints the record as one JSON line
`lets go assignments <goal>` SHALL print one JSON object on one line, with these keys in this order:

- `goal`: `<goal>`.
- `record`: the absolute path of the record.
- `state`: `none` when the record does not exist, `open` while a run on the goal is unfinished, or `closed` after `--end`.
- `assignments`: one object for each session that the record holds, in the order the sessions started. A later round of a step is a new session, with an object of its own.
- `running`: the objects of `assignments` whose `state` is `running`, in the same order.
- `handed-back`: the objects of `assignments` whose `state` is `handed-back`, in the order they were handed back.

Each assignment object SHALL hold these keys, in this order: `session`, the session label that `--name` gave; `role`, the `--for` value; `models`, the `--model` values, best first; `resolver`, `model` and `handle`, from the session's record line, each `null` until the session ends or when the session gave none; `checkout`, the absolute repository root the session runs in; `pid`, the process of the `lets` command that runs the session; `processStart`, the start time of that process as `lets` read it when the session started, a string to compare and not a time, or `null` when it could not read it; `state`; `outcome`, the outcome of the session's step report, or `null`; `exit`, the exit code of `lets delegate step run`, or `null`; `startedAt` and `endedAt`, as ISO 8601 times in UTC, `endedAt` `null` until the session ends.

With no option, the command SHALL write nothing.

#### Scenario: A plan step that runs
- **WHEN** the record of 442 holds the session `assignment-record-plan`, started with `--for plan --model claude/claude-opus-5-5` by process 4242, which is alive
- **THEN** `lets go assignments 442` prints an object whose `state` is `open`, whose `running` holds one object with `"session":"assignment-record-plan"`, `"role":"plan"`, `"models":["claude/claude-opus-5-5"]`, `"pid":4242`, `"state":"running"`, `"outcome":null` and `"endedAt":null`

#### Scenario: No record
- **WHEN** no run has started on the goal 442 in this checkout
- **THEN** `lets go assignments 442` exits 0 and prints `"state":"none"`, `"assignments":[]`, `"running":[]` and `"handed-back":[]`, and creates no file

### Requirement: Each assignment has one state
Each assignment SHALL have one of these states:

- `running`: the session has started, no end is recorded, and its process is alive: its `pid` is alive, and that process is the one that started the session.
- `handed-back`: `lets delegate step run` exited 3, so the coordinator has the assignment, in a subagent or in its own session, and no end is recorded.
- `ended`: an end is recorded.
- `lost`: no end is recorded, and its process is gone; or it was `handed-back` when a later `--start` ran.

The process of a session is gone when its `pid` is not alive, or when `processStart` is not `null` and the live process with that `pid` has another start time: the operating system gave the id to another process. When `processStart` is `null`, or `lets` cannot read the start time of the live process, the `pid` check alone SHALL decide. The command SHALL print a session whose process is gone, with no end recorded, as `lost`. A session in a resolver that outlives its `lets` process is `lost` all the same.

#### Scenario: A killed step
- **WHEN** the record holds `assignment-record-build` as started by process 4243, with no end, and process 4243 is gone
- **THEN** `lets go assignments 442` prints that session with `"state":"lost"`, and not in `running`

#### Scenario: An end that the record holds before its start
- **WHEN** the record holds an `end` of `assignment-record-story` by process 5100, and after it the `start` of `assignment-record-story` by process 5100
- **THEN** `lets go assignments 432` prints that session with `"state":"ended"`, and not in `running`

#### Scenario: A process id that another process now has
- **WHEN** the record holds `assignment-record-build` as started by process 4243 with a start time, with no end, and process 4243 is alive but has another start time
- **THEN** `lets go assignments 442` prints that session with `"state":"lost"`, and not in `running`, and `lets go assignments 442 --wait --timeout-minutes 5` exits 0 at once

### Requirement: --start begins or continues the run on the goal
`lets go assignments <goal> --start` SHALL begin a run on the goal, write the pointer, and print the record as the command with no option does.

- When the record does not exist, or is `closed`, it SHALL write a new, empty, `open` record in its place.
- When the record is `open`, an earlier run on the goal is unfinished. It SHALL keep each assignment, and record as `lost` each assignment that is `handed-back`, because the coordinator that had it has ended, and each `running` assignment whose `pid` is gone.

#### Scenario: A new run after a finished one
- **WHEN** the record of 442 is `closed`, and `lets go assignments 442 --start` runs
- **THEN** it prints `"state":"open"` and `"assignments":[]`

#### Scenario: A run that stopped while a subagent had a step
- **WHEN** the record of 442 is `open`, and holds `assignment-record-plan` as `handed-back`
- **THEN** `lets go assignments 442 --start` prints that session with `"state":"lost"`, and `"handed-back":[]`

#### Scenario: A child that still runs
- **WHEN** the record of 432 is `open`, and holds `assignment-record-story` as started by process 5100, which is alive, with no end
- **THEN** `lets go assignments 432 --start` keeps it, and prints it in `running`

### Requirement: --wait waits until no assignment of the goal runs
`lets go assignments <goal> --wait` SHALL wait until `running` is empty, then print the record as the command with no option does, and exit 0. `--timeout-minutes <n>` SHALL limit the wait to `<n>` minutes. When the limit passes and an assignment still runs, the command SHALL name each running session on stderr and exit 6. With no `--timeout-minutes`, it SHALL wait as long as it takes. It SHALL write nothing.

#### Scenario: Nothing runs
- **WHEN** no assignment of 442 runs
- **THEN** `lets go assignments 442 --wait --timeout-minutes 5` prints the record at once and exits 0

#### Scenario: A child runs past the limit
- **WHEN** `assignment-record-story` still runs after 5 minutes
- **THEN** `lets go assignments 432 --wait --timeout-minutes 5` exits 6, and its stderr names `assignment-record-story`

### Requirement: --end closes the record
`lets go assignments <goal> --end` SHALL record that the run on the goal has finished, so the record's `state` is `closed`, and print the record. A `closed` record SHALL keep its assignments for reading until the next `--start`. When the record is `none` or `closed`, the command SHALL write nothing, and exit 0.

#### Scenario: The run ends
- **WHEN** the record of 442 is `open`, and `lets go assignments 442 --end` runs
- **THEN** it prints `"state":"closed"`, and a later `lets go assignments 442` prints `"state":"closed"` with the same assignments

### Requirement: lets go assignments' usage and exit codes
The command SHALL take exactly one `<goal>`, and at most one of `--start`, `--wait` and `--end`. `--timeout-minutes` SHALL be given only with `--wait`, as a positive number. `<goal>` SHALL be one or more characters, none of them white space or `/`, and SHALL NOT start with `.`. The exit codes SHALL be:

- `0`: the record is on stdout.
- `2`: usage error: no goal, a goal that breaks the rule above, two of the three options, or a `--timeout-minutes` that is not allowed. stderr names it, and nothing is written.
- `4`: the working directory is not in a Git repository, or a file cannot be read or written. stderr names it.
- `6`: `--wait` passed its limit.

`lets go assignments --help` SHALL say what each key, state, option and exit code means.

#### Scenario: Two options
- **WHEN** `lets go assignments 442 --start --end` runs
- **THEN** it exits 2, and writes nothing

#### Scenario: A goal with a slash
- **WHEN** `lets go assignments ../442 --start` runs
- **THEN** it exits 2, and its stderr says that a goal holds no `/`
