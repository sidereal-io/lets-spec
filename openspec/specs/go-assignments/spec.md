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
`lets go assignments <goal>` SHALL print the record of `<goal>`, and `lets go assignments` with no goal SHALL print the record that the pointer of the repository root names, so that a story run's child can read the record of its run. Each SHALL print one JSON object on one line, with these keys in this order:

- `goal`: `<goal>`, or the goal that the pointer names.
- `record`: the absolute path of the record.
- `state`: `none` when the record does not exist, `open` while a run on the goal is unfinished, or `closed` after `--end`.
- `assignments`: one object for each session that the record holds, in the order the sessions started. A later round of a step is a new session, with an object of its own.
- `running`: the objects of `assignments` whose `state` is `running`, in the same order.
- `handed-back`: the objects of `assignments` whose `state` is `handed-back`, in the order they were handed back.
- `messages`: one object for each message that the record holds, in the order they were recorded.

Each assignment object SHALL hold these keys, in this order: `session`, the session label that `--name` gave; `role`, the `--for` value; `models`, the `--model` values, best first; `resolver`, `model` and `handle`, from the session's record line, each `null` until the session ends or when the session gave none; `checkout`, the absolute repository root the session runs in; `pid`, the process of the `lets` command that runs the session; `processStart`, the start time of that process as `lets` read it when the session started, a string to compare and not a time, or `null` when it could not read it; `state`; `outcome`, the outcome of the session's step report, or `null`; `exit`, the exit code of `lets delegate step run`, or `null`; `startedAt` and `endedAt`, as ISO 8601 times in UTC, `endedAt` `null` until the session ends; `messages`, the ids of the messages that the session was given at its start, `[]` for none; `continued`, `true` when the session of an earlier assignment went on with those messages, `false` when a new session got them, and `null` with no message, until the session ends, and when a subagent has the assignment; `waits`, `true` when the assignment ended with a `needs-input` report, its role is neither `shape` nor `story`, and the record holds no later assignment with its `session` and its `role`, and `false` in every other case. A session with `waits` `true` needs a reply or an answer before its work can continue.

Each message object SHALL hold these keys, in this order: `id`; `from`, the role of the session that sent it, or `coordinator`; `session`, the label of the session that sent it, or `null` for the coordinator, where a message that replaces one keeps the `from` and the `session` of that one; `to`, the role that it is for; `answers`, the id of the message that it replies to, or `null`; `replyTo`, the label of the session that sent the message that `answers` names, or `null` when there is no such message or no session sent it; `file`, the absolute path of its text; `checkout`, the absolute repository root where it was recorded; `at`, an ISO 8601 time in UTC; `result`; `reason`; `sentTo`, the label of the session that got it, or `null`; and `open`. `result` and `reason` SHALL be `null` until the message has a result.

With no option, the command SHALL write nothing.

#### Scenario: A plan step that runs
- **WHEN** the record of 442 holds the session `assignment-record-plan`, started with `--for plan --model claude/claude-opus-5-5` by process 4242, which is alive
- **THEN** `lets go assignments 442` prints an object whose `state` is `open`, whose `running` holds one object with `"session":"assignment-record-plan"`, `"role":"plan"`, `"models":["claude/claude-opus-5-5"]`, `"pid":4242`, `"state":"running"`, `"outcome":null` and `"endedAt":null`

#### Scenario: A message and its reply
- **WHEN** the session `team-messages-build` with the role `build` sent `3f2a9c1d` to `test`, the coordinator passed it on to `team-messages-test` with the reason `The test is the test writer's.`, and that session replied with `77b0c1e2`
- **THEN** `lets go assignments 486` prints two objects in `messages`: the first with `"id":"3f2a9c1d"`, `"from":"build"`, `"to":"test"`, `"answers":null`, `"result":"passed-on"`, `"sentTo":"team-messages-test"` and `"open":false`, the second with `"from":"test"`, `"to":"build"`, `"answers":"3f2a9c1d"`, `"replyTo":"team-messages-build"`, `"result":null` and `"open":true`

#### Scenario: A session that waits
- **WHEN** the last assignment of `team-messages-plan` got `3f2a9c1d` and ended with a `needs-input` report, and the run then stopped
- **THEN** `lets go assignments 486 --start` prints that assignment with `"waits":true`

#### Scenario: A session that waited and ran again
- **WHEN** a later assignment with the same `session` and `role` ended `done`
- **THEN** both assignments are printed with `"waits":false`

#### Scenario: A story run's child reads the record of its run
- **WHEN** an epic run on 432 started its record in `/work/lets-spec`, its child works in a worktree whose pointer names that record, and `lets go assignments` runs in that worktree
- **THEN** it prints `"goal":"432"` and the record in `/work/lets-spec`

#### Scenario: No record
- **WHEN** no run has started on the goal 442 in this checkout
- **THEN** `lets go assignments 442` exits 0 and prints `"state":"none"`, `"assignments":[]`, `"running":[]`, `"handed-back":[]` and `"messages":[]`, and creates no file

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
The command SHALL take at most one `<goal>`, and at most one of `--start`, `--wait` and `--end`. Each of these three options SHALL need a `<goal>`. `--timeout-minutes` SHALL be given only with `--wait`, as a positive number. `<goal>` SHALL be one or more characters, none of them white space or `/`, and SHALL NOT start with `.`. The exit codes SHALL be:

- `0`: the record is on stdout.
- `2`: usage error: no goal with one of the three options, no goal in a checkout that has no pointer, two goals, a goal that breaks the rule above, two of the three options, or a `--timeout-minutes` that is not allowed. stderr names it, and nothing is written.
- `4`: the working directory is not in a Git repository, or a file cannot be read or written. stderr names it.
- `6`: `--wait` passed its limit.

`lets go assignments --help` SHALL say what each key, state, option and exit code means.

#### Scenario: Two options
- **WHEN** `lets go assignments 442 --start --end` runs
- **THEN** it exits 2, and writes nothing

#### Scenario: No goal and no run
- **WHEN** the checkout holds no `.workspace/lets-go/goal.json`, and `lets go assignments` runs
- **THEN** it exits 2, and stderr says to name a goal

#### Scenario: An option with no goal
- **WHEN** `lets go assignments --end` runs in a checkout whose pointer names 486
- **THEN** it exits 2, and the record of 486 stays `open`

#### Scenario: A goal with a slash
- **WHEN** `lets go assignments ../442 --start` runs
- **THEN** it exits 2, and its stderr says that a goal holds no `/`

### Requirement: The record holds each message and its result
The open record SHALL hold each message of the run: one that a delegate sent in its report, one that `lets go message write` wrote, and the answer of a reviewer to a message. It SHALL hold each result of a message, with its reason. Each event SHALL be one line of the record, as every other event is. The text of a message SHALL NOT be in the record: it SHALL be in a file of its own, `messages/<id>.md` beside the record, which the record names. The file SHALL hold the text and, when the message has one, the evidence after the line `Evidence:`.

The record SHALL keep its messages as it keeps its assignments: after `--end`, until a new run starts on the goal with a new record. Also beside the record, in `reports/<session>.json`, `lets` SHALL keep the last report of each session, as it printed it.

#### Scenario: The user reads the exchange after the run
- **WHEN** the build of `team-messages` sent a message to `test` in the run on 486, the test writer replied, and the run ended
- **THEN** `lets go assignments 486` prints both messages, in the order they were sent, and the file that each one names holds its text and its evidence

#### Scenario: A long message
- **WHEN** a report holds a message whose text has 6,000 characters
- **THEN** every line of the record is shorter than 4,096 bytes, and the message's file holds the whole text

### Requirement: A message is open until it has a result
A message SHALL be open while it has no result. When a session gets a message, the result SHALL be `passed-on`, or `rerouted` when the role of the session is not the role that the message was for. Such a message SHALL be closed only while the last assignment that got it is `running` or `handed-back`, ended with a `done` or a `needs-input` report, or is of a reviewer and ended with exit 3. In every other case no session acted on it, and it SHALL be open again: when that assignment is `lost`, ended with a `failed` report, or ended with no report at exit 2, 4 or 6. After a `needs-input` report the session waits, so `waits` of its assignment, and not the message, tells a later coordinator that work is left. Every other result SHALL close the message: `answered`, `no-work`, `decided`, `raised` and `replaced`, which *go-message* gives.

#### Scenario: A message with no result
- **WHEN** the report of the build holds one message, and the run stops before the coordinator acts on it
- **THEN** `lets go assignments 486 --start` prints that message with `"result":null` and `"open":true`

#### Scenario: The session that got the message was killed
- **WHEN** `3f2a9c1d` was passed on to `team-messages-test`, and the process of that assignment is gone with no end recorded
- **THEN** the message is printed with `"result":"passed-on"` and `"open":true`

#### Scenario: The session that got the message asks the user
- **WHEN** `3f2a9c1d` was passed on to `team-messages-plan`, and that session ended with a `needs-input` report with one question
- **THEN** the message is printed with `"result":"passed-on"` and `"open":false`, and the assignment of `team-messages-plan` with `"waits":true`

#### Scenario: No resolver took the session
- **WHEN** the record holds the start of an assignment of `team-messages-plan` with the message `3f2a9c1d`, every resolver declined, and the assignment ended with exit 2 and no outcome
- **THEN** the message is printed with `"result":"passed-on"` and `"open":true`

#### Scenario: A message that a subagent gets
- **WHEN** `3f2a9c1d` was passed on to `team-messages-test`, and that assignment is `handed-back`, or ended with exit 3 because it is a reviewer
- **THEN** the message is printed with `"open":false`
