## MODIFIED Requirements

### Requirement: lets-go acts on a dispute round's outcome
Before it acts on a dispute round's report, `lets-go` SHALL run `lets go records <name>` and apply the walk's three stops. The `test` record SHALL be the same after the round as before it. When its `commit` differs, or the record is now `null` where it named a commit before, the round failed, with the reason `the dispute round moved the test record`. For that reason, the stop SHALL also say that the round's commit must be taken off the branch before `lets-go` runs again. When the `test` record names a commit, the stop SHALL name it: a new run would read it as the test step's commit. When the `test` record is `null`, the stop SHALL say that a commit of the round changed a path under `openspec/changes/<name>/` or `docs/decisions/`, and SHALL name no commit as the `test` record's. The stop SHALL NOT say that the round's commit carries a `Lets-Step: test` trailer unless the `test` record names that commit.

When the round's report is `done` and its first evidence line starts with one of these, `lets-go` SHALL act as follows, where `<question>` is the build agent's question and the build's answers file is `.workspace/lets-go/<name>-build-answers.yaml`:

- **`test changed: commit <sha>`:** print `Dispute round: the test writer changed <test> in commit <sha>.` Append to the build's answers file the pair of `<question>` and `The test writer changed the test in commit <sha>. (the test writer settled this in a dispute round; the user did not decide)`.
- **`test kept: <reason>`:** print `Dispute round: the test writer kept <test>: <reason>` Append to the build's answers file the pair of `<question>` and `The test writer kept the test: <reason> (the test writer settled this in a dispute round; the user did not decide)`.
- **`gap in the specs: <note>`:** print `Dispute round: the specs leave a gap for <test>; the question goes to the user.` In `.workspace/lets-go/<name>-build-report.json`, replace that question with one whose text is `<question>`, a blank line, and `The test writer found a gap in the specs: <note>`, with no `recommendation` and no `dispute`. That question SHALL go to the user, at either question mode, and the user's answer SHALL be written with no marker.

When every question of the report is settled, `lets-go` SHALL run the build step again with `--answers-file` the build's answers file, as *Relay the questions* does after it relays. Otherwise it SHALL relay the questions that remain first.

When the round's report is `failed` or `needs-input`, or is `done` with a first evidence line that starts with none of the three, the round failed. `lets-go` SHALL print `Failed dispute round: <reason>`, with the report's reason, or with a reason that says the dispute round named no outcome. It SHALL then stop as for a `failed` report from the build step: it names the build step and the branch, says that running `lets-go` again on the branch carries on from the first unfinished step, and prints the pull request's URL when there is one.

#### Scenario: The test writer changes the test
- **WHEN** the dispute round for `records print the plan key` ends with a `done` report whose first evidence line is `test changed: commit 4d5e6f7`, and `lets go records lets-go-story` names the same `test` commit as before the round
- **THEN** `lets-go` prints `Dispute round: the test writer changed records print the plan key in commit 4d5e6f7.`, appends to `.workspace/lets-go/lets-go-story-build-answers.yaml` the build agent's question with the answer `The test writer changed the test in commit 4d5e6f7. (the test writer settled this in a dispute round; the user did not decide)`, and runs the build step again with `--answers-file` that file

#### Scenario: The test writer keeps the test
- **WHEN** the dispute round ends with a `done` report whose first evidence line is `test kept: the scenario A plan commit names the planned key.`
- **THEN** `lets-go` prints `Dispute round: the test writer kept records print the plan key: the scenario A plan commit names the planned key.`, and the answer it appends ends with `(the test writer settled this in a dispute round; the user did not decide)`

#### Scenario: A gap at auto
- **WHEN** the question mode is `auto`, and the dispute round ends with a `done` report whose first evidence line is `gap in the specs: the requirement Records name each step names no key for a plan commit.`
- **THEN** `lets-go` prints `Dispute round: the specs leave a gap for records print the plan key; the question goes to the user.`, asks the user the build agent's question followed by `The test writer found a gap in the specs: the requirement Records name each step names no key for a plan commit.`, with no suggested answer, and writes the user's answer with no marker

#### Scenario: The round moves the test record
- **WHEN** the dispute round's commit carries a `Lets-Step: test` trailer, so that `lets go records lets-go-story` names it as the `test` record
- **THEN** `lets-go` prints `Failed dispute round: the dispute round moved the test record`, names the round's commit, says to take that commit off the branch before running `lets-go` again, and runs no build step

#### Scenario: A round with no outcome
- **WHEN** the dispute round ends with a `done` report whose first evidence line is `commit 4d5e6f7`
- **THEN** `lets-go` prints a `Failed dispute round:` line that says the dispute round named no outcome, names the build step and the branch, and stops

#### Scenario: The round makes the test record null
- **WHEN** a commit of the dispute round changes `openspec/changes/lets-go-story/specs/go-records/spec.md`, so that `lets go records lets-go-story` prints `"test":null` after the round, where it named commit `9c0ffee` before
- **THEN** `lets-go` prints `Failed dispute round: the dispute round moved the test record`, says that a commit of the round changed a path under `openspec/changes/lets-go-story/` or `docs/decisions/`, says to take the round's commit off the branch before running `lets-go` again, names no commit as the `test` record's, does not say that the round's commit carries a `Lets-Step: test` trailer, and runs no build step

### Requirement: The epic run settles a story from its child's report
When `lets delegate step wait` names a story's child, and the child's report is not `needs-input` and its exit is not 3, the epic run SHALL run `lets go epic settle <parent> <story> --child <exit> --worktree <path>`, with the exit code that the wait gave, and print the lines the call gives. The command reads the child's report and meta file, as the `go-epic` capability says: a child's reason that starts `failed at dispute round: ` follows the story's name as it is, as a failed step's reason does. After a walk in this session ends with the story's pull request marked ready, the epic run SHALL run `lets go epic settle <parent> <story> --done --worktree <path>`. On exit 3, nothing is settled from the child: the epic run SHALL go on as *With no child session, the epic run walks the story itself* says. The epic run SHALL NOT start the child again for a story that is settled.

#### Scenario: A built story
- **WHEN** the child for #284 ends with exit 0 and a `done` report, and its pull request is open and not a draft
- **THEN** the epic run runs `lets go epic settle 278 284 --child 0 --worktree .workspace/lets-go/worktrees/story-run-child-sessions`, and prints `#284 story-run-child-sessions: <pr-url>`

#### Scenario: Done, but the pull request is a draft
- **WHEN** the child ends with a `done` report, and the pull request is a draft
- **THEN** the story's line is `#<story> <story-name>: stopped: the story run reported done, but the pull request is a draft; its worktree is at <path>`

#### Scenario: A failed step in the child
- **WHEN** the child ends with a `failed` report whose reason is `failed at review build: the review found two blockers`
- **THEN** the epic run prints `#<story> <story-name>: failed at review build: the review found two blockers; its worktree is at <path>`, and the lines of the stories that depend on it, as `lets go epic settle` gives them

#### Scenario: A failed dispute round in the child
- **WHEN** the child ends with a `failed` report whose reason is `failed at dispute round: the dispute round named no outcome`
- **THEN** the story's line is `#<story> <story-name>: failed at dispute round: the dispute round named no outcome; its worktree is at <path>`, with no `stopped: ` before `failed at`

#### Scenario: A report lets could not read
- **WHEN** the child's report is a `failed` report whose reason is `the final message has no step-report block`
- **THEN** the story's line is `#<story> <story-name>: stopped: the final message has no step-report block; its worktree is at <path>`

#### Scenario: The child times out
- **WHEN** `lets delegate step wait` names the story's child with exit 6
- **THEN** the epic run runs `lets go epic settle` with `--child 6`, prints a line that starts `#<story> <story-name>: stopped: `, and goes on with the other children of the wave

#### Scenario: A walk in this session
- **WHEN** the epic run walked #279's steps itself, and review build marked the pull request ready
- **THEN** the epic run runs `lets go epic settle 278 279 --done --worktree .workspace/lets-go/worktrees/epic-run-skeleton`

### Requirement: A failure or a stop skips only the stories that depend on it
While an epic run is on a story, from its pick to its line, a stop SHALL end that story's run, and not the epic run. This holds the same way for every stop of the parts and procedures the story runs through: a failed step, records that disagree, a pull request that is merged or closed, a stop of *Check the prerequisite*, a failed claim write, a `lets backlog` error, a worktree that cannot be created or that has changes that are not committed, and every other stop. The lost claim of *A lost claim drops the issue, and three lost claims stop the run* is unchanged: it settles the story with `not built, taken by <login>` and picks again. A stop between stories, such as a `lets go epic next` error, SHALL still end the epic run, as *A backlog error stops the run* says. When children of the wave still run at that stop, the epic run SHALL first wait for each of them and settle its story, as *An epic run waits for the children of a wave* says, and start no other story.

On a stop in a story run, `lets-go` SHALL act in this order:

1. Do what the stop says, such as print the `Failed` line and the pull request's URL.
2. Run `lets go epic settle <parent> <story>` with `--failed <step name> --reason <reason>` for a failed step or a failed dispute round, or `--stopped <reason>` for any other stop. For a failed dispute round, `<step name>` is `dispute round`, so the story's line is the same as when the story's child fails the round. Pass `--worktree <path>` too when the story's worktree exists. `<path>` is the `path` key that `lets go enter` printed, on a stop too. Print the lines the call gives: the story's line, then the line of each story that depends on it, which the command settles in the same call. The story's worktree SHALL stay as it is, with any changes that are not committed: they stop no other story.
3. Go back to where the epic run was: the next pick of the current wave, or the wait for its children. `lets go epic next` gives none of the stories settled in step 2. The epic run SHALL run no `git switch`.

`lets-go` SHALL not retry a failed step in the same run. Running `lets-go` again on the failed story's branch carries on, as for any run. The end of an epic run SHALL print no count of built, failed or skipped stories: the per-story lines are its summary.

The rule's text SHALL appear once, under the heading *A stop in an epic run* in `references/epic-run.md`. Each stop keeps its own text. Each section that holds a stop a story can reach SHALL link the rule, next to its stops, as each `lets backlog` call links *Backlog errors*: *Backlog errors*, *Check the issue*, *Enter the branch*, *Give out the work*, *Run a step*, *Read the report* and *Relay the questions* in `SKILL.md`, and *Records that disagree* in `references/records.md`. The sentence after the overview that says any part stops on a `lets backlog` error SHALL link the rule too, and SHALL say that a stop in a story run ends only that story.

#### Scenario: A failed build
- **WHEN** an epic run on #278 has built #279, the build step of #391 reports `failed` with the reason `tests fail on main`, #392 is blocked by #391, #393 is blocked by #392, and #394 has no open blocker
- **THEN** `lets-go` runs `lets go epic settle 278 391 --failed build --reason 'tests fail on main' --worktree .workspace/lets-go/worktrees/<story-name>`, prints the lines of #391, #392 and #393 that it gives, in that order, runs no `git switch`, and the next `lets go epic next 278` can give #394

#### Scenario: A failed dispute round in a walk
- **WHEN** the epic run walks #391 itself, and a dispute round of its code round fails with the reason `the dispute round named no outcome`
- **THEN** `lets-go` runs `lets go epic settle 278 391 --failed 'dispute round' --reason 'the dispute round named no outcome' --worktree .workspace/lets-go/worktrees/<story-name>`, and #391's line holds `failed at dispute round: the dispute round named no outcome`, with no `stopped: ` and no `failed at build: `

#### Scenario: Records that disagree
- **WHEN** the walk of #391 finds that the records disagree, and no story of the epic is blocked by #391
- **THEN** `lets-go` runs `lets go epic settle 278 391 --stopped` with the disagreement and `--worktree`, no story gets a `depends on` line, and the epic run goes on

#### Scenario: A failed claim write
- **WHEN** `lets go enter` for #391 stops with `claim-failed`, and its `path` key is `null`
- **THEN** `lets-go` shows the stop's message, runs `lets go epic settle 278 391 --stopped` with that message and no `--worktree`, and picks again

#### Scenario: Uncommitted changes after a failure
- **WHEN** the build step of #391 reports `failed`, #394 has no open blocker, and `git status` in #391's worktree shows a modified file `skills/lets-go/SKILL.md` that is not committed
- **THEN** #391's line ends with `; its worktree is at .workspace/lets-go/worktrees/<story-name>`, the modified file is still there, and the epic run can still pick #394

#### Scenario: Changes only in .workspace
- **WHEN** the build step of #391 reports `failed`, and the only uncommitted files in #391's worktree are under `.workspace/`
- **THEN** the epic run settles #391 with its worktree ending, its dependents get their lines from the same `lets go epic settle` call, and the epic run goes on, as it does when the worktree has other changes

#### Scenario: A link through an issue outside the epic
- **WHEN** the build step of #391 fails, and #395, a story of the epic, is blocked only by #263, which is not a story of the epic and is blocked by #391
- **THEN** #395 gets no `depends on` line when #391 settles, and gets its own line later, such as `#395 <story-name>: not built, blocked by #263`

#### Scenario: A stop between stories
- **WHEN** the epic run has settled #391 after a failure, no child runs, and the next `lets go epic next` exits 1 with a backlog error
- **THEN** `lets-go` stops as *Backlog errors* says, and picks no other story

#### Scenario: A stop between stories while children run
- **WHEN** the child of #280 runs, and the `lets go epic next` after it exits 1
- **THEN** `lets-go` starts no other story, waits for #280's child and settles #280, then stops as *Backlog errors* says

#### Scenario: The rule is written once
- **WHEN** a reader reads `skills/lets-go/references/epic-run.md`
- **THEN** the reader finds `lets go epic settle <parent> <story> --failed` once across the files of `lets-go`, under the heading *A stop in an epic run*, and finds `the epic run stopped at` in no file of `lets-go`

#### Scenario: Each section with a stop links the rule
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and `skills/lets-go/references/records.md`
- **THEN** the reader finds a link to `epic-run.md#a-stop-in-an-epic-run` in the overview's sentence on `lets backlog` errors, in each of *Backlog errors*, *Check the issue*, *Enter the branch*, *Give out the work*, *Run a step*, *Read the report* and *Relay the questions*, and in *Records that disagree*

#### Scenario: A section with a stop that does not link the rule
- **WHEN** an edit takes the link to `epic-run.md#a-stop-in-an-epic-run` out of *Run a step*
- **THEN** the edit breaks this requirement

### Requirement: lets-go gives a whole printed line in a text block
`skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/` SHALL give each whole line the run prints in a fenced `text` block. A part of a line, such as the `Records disagree:` prefix, a line named in passing, and a line in a table cell SHALL be an inline code span.

#### Scenario: The Picked line of next
- **WHEN** a reader reads *Read the request* in `skills/lets-go/SKILL.md`
- **THEN** `Picked #<i>: <title>, the next ready issue.` is a line of a `text` block

#### Scenario: The Failed examples
- **WHEN** a reader reads *The step lines*
- **THEN** `Failed review build: <reason>` and `Failed shape: <reason>` are lines of a `text` block

#### Scenario: The dispute round's lines
- **WHEN** a reader reads *Run a dispute round* in `skills/lets-go/SKILL.md`
- **THEN** each of `Dispute round: the build step disputes <test> in <file>; sending it to the test writer.`, `Dispute round: the test writer changed <test> in commit <sha>.`, `Dispute round: the test writer kept <test>: <reason>`, `Dispute round: the specs leave a gap for <test>; the question goes to the user.` and `Failed dispute round: <reason>` is a line of a `text` block

### Requirement: The README names the test step and lets-test
The README's `lets-go` section SHALL say that, for a change whose delta specs add, change or remove a requirement, `lets-go` runs the test step between the contracts round and the code round: a test writer, in a fresh session, commits failing tests from the specs and contracts, and the code round makes them pass. It SHALL say that the code round never changes them on its own judgment, only as the user's answer to its question says, and SHALL NOT say that the code round never changes them with no exception. It SHALL say that the test step runs only while no task is ticked, and that a change gets a test step exactly when it gets a contracts round, or when its issue's Kind is Bug. The README's table of step skills SHALL have a `lets-test` row that says it writes a change's failing tests from its specs and contracts, before the code. The README's *What is this thing?* section SHALL say that five step skills do one step each, where it now says four. In the README's table of flows, the *Skills it adds* cell of both columns SHALL name `lets-test`, and the *Building* cell of both columns SHALL say that a test writer writes the failing tests between the contracts and the code. In the `standard` flow's table of stages, the apply row SHALL say the same.

#### Scenario: The README's lets-go section
- **WHEN** a reader reads the `lets-go` section of `README.md`
- **THEN** it names the test step between the contracts round and the code round, says it runs for a change whose delta specs add, change or remove a requirement, as the contracts round does, says it runs only while no task is ticked, and says that the code round changes the test writer's tests only as the user's answer to its question says

#### Scenario: The README names five step skills
- **WHEN** a reader reads the README
- **THEN** its *What is this thing?* section says five step skills do one step each, its table of step skills has a `lets-test` row, and both columns of its table of flows name `lets-test`
