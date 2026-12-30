## ADDED Requirements

### Requirement: A step records its assignment in the assignment record
When the repository root that `lets delegate step run` or `lets delegate step start` runs in holds the pointer `.workspace/lets-go/goal.json`, and the record it names is `open`, the command SHALL record the session in that record, as the `go-assignments` capability says: once when the session starts, with its `--name`, `--for`, `--model` values, repository root, process and the process's start time, and once when it ends, with its exit code, the outcome of its report, and the `resolver`, `model` and `handle` of its record line. `step start` SHALL record the start, with the process of the background `lets delegate step run` and its start time, and that background run SHALL record only the end. When there is no pointer, or its record is `none` or `closed`, the command SHALL record nothing and act as before.

A session that a delegate starts SHALL go into the record too: a reviewer that a review step starts with `lets delegate step run --for review-plan` in the same checkout finds the same pointer.

#### Scenario: The plan step
- **WHEN** the run on 442 has started its record, and `lets delegate step run --for plan --name assignment-record-plan --model claude/claude-opus-5-5` runs in the same checkout and reports `done`
- **THEN** `lets go assignments 442` lists `assignment-record-plan` with `"role":"plan"`, `"state":"ended"`, `"outcome":"done"` and `"exit":0`

#### Scenario: A reviewer that a step starts
- **WHEN** the review plan step's own session runs `lets delegate step run --for review-plan --name assignment-record-plan-review` in the checkout of that run
- **THEN** `lets go assignments 442` lists `assignment-record-plan-review` with `"role":"review-plan"`

#### Scenario: Outside a run
- **WHEN** the checkout holds no `.workspace/lets-go/goal.json`, and `lets delegate step run --for review-plan` runs
- **THEN** the command writes no assignment record, and prints the same report and record line as before

### Requirement: A step refuses an assignment that a running delegate has
Before a session starts, `lets delegate step run` and `lets delegate step start` SHALL read the record that the pointer names. When the record is `open` and holds an assignment with the same `--name` whose `state` is `running` or `handed-back`, the command SHALL start no session, record nothing, name the session and its state on stderr, and exit 2. The background run that `step start` starts makes no such check: `step start` made it.

#### Scenario: A second start of the same child
- **WHEN** `assignment-record-story` is `running` in the record of 432, and `lets delegate step start --for story --name assignment-record-story` runs again
- **THEN** it exits 2, its stderr names `assignment-record-story` as running, and no second child starts

#### Scenario: A step that a subagent has
- **WHEN** `assignment-record-plan` is `handed-back` in the record of 442, and `lets delegate step run --for plan --name assignment-record-plan` runs
- **THEN** it exits 2, and starts no session

#### Scenario: A lost step runs again
- **WHEN** `assignment-record-build` is `lost` in the record of 442, and `lets delegate step run --for build --name assignment-record-build` runs
- **THEN** a session starts, and the record holds a second `assignment-record-build` session

#### Scenario: A name whose process id another process now has
- **WHEN** the record of 442 holds `assignment-record-build` with no end, started by process 4243, and process 4243 is alive but has another start time than the record holds
- **THEN** `lets delegate step run --for build --name assignment-record-build` starts a session, and the record holds a second `assignment-record-build` session

### Requirement: Exit 3 hands the assignment back to the coordinator
When `lets delegate step run` exits 3, and the record holds its session, it SHALL record the session as `handed-back`, not as `ended`. This holds for a run that `step start` started in the background too. A reviewer, `--for review-plan` or `--for review-build`, is the exception: at exit 3 it SHALL record an end with exit 3 and no outcome. A review skill runs its subagent without `lets delegate step read`, so nothing would end a reviewer's hand-off, and the next round of the review would be refused.

#### Scenario: No resolver starts a session
- **WHEN** the config lists only `subagent`, and `lets delegate step run --for plan --name assignment-record-plan` exits 3 in a run on 442
- **THEN** `lets go assignments 442` lists `assignment-record-plan` in `handed-back`, with `"exit":3`

#### Scenario: No resolver starts a reviewer
- **WHEN** the config lists only `subagent`, and `lets delegate step run --for review-plan --name assignment-record-plan-review` exits 3 in a run on 442
- **THEN** `lets go assignments 442` lists `assignment-record-plan-review` with `"state":"ended"`, `"exit":3` and `"outcome":null`, and the next `lets delegate step run --for review-plan --name assignment-record-plan-review` is not refused

### Requirement: step read ends the hand-off of its checkout
When `lets delegate step read` prints a report, and the pointer of its repository root names an `open` record, it SHALL record the end of the one `handed-back` assignment whose `checkout` is that repository root and whose `role` is not `story`, with the report's outcome. A story's hand-off does not count: the epic run walks that story's steps in the same checkout, and `lets go epic settle` ends it. When the record holds no such assignment, or more than one, it SHALL record nothing. It SHALL print the same report in each case.

#### Scenario: A subagent's report
- **WHEN** `assignment-record-plan` is `handed-back` with this checkout, and `lets delegate step read --message-file .workspace/lets-go/assignment-record-plan-message.md` prints a `needs-input` report
- **THEN** `lets go assignments 442` lists `assignment-record-plan` with `"state":"ended"` and `"outcome":"needs-input"`

#### Scenario: A walked story's step
- **WHEN** `assignment-record-story`, with `"role":"story"`, and `assignment-record-plan` are both `handed-back` with this checkout, and `lets delegate step read` prints a `done` report
- **THEN** `lets go assignments 432` lists `assignment-record-plan` as `ended` with `"outcome":"done"`, and `assignment-record-story` as `handed-back`

### Requirement: step start passes the record on to the checkout it runs in
When `lets delegate step start` records the session, and `--checkout` names a repository root other than its own, it SHALL write the pointer `.workspace/lets-go/goal.json` into that root, naming the same goal and record. So a story run's child, and every session that the child starts in its worktree, write to the record of the coordinator.

#### Scenario: A story run's worktree
- **WHEN** the run on 432 starts `lets delegate step start --for story --name assignment-record-story --checkout .workspace/lets-go/worktrees/assignment-record`
- **THEN** `.workspace/lets-go/worktrees/assignment-record/.workspace/lets-go/goal.json` names the goal `432` and the record in the coordinator's checkout, and the child's `lets delegate step run --for plan --name assignment-record-plan` goes into that record
