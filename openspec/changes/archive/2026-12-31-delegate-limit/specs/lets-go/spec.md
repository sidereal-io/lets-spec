## MODIFIED Requirements

### Requirement: An epic run picks each story as next picks it
An epic run SHALL pick its stories one at a time with the `next` case of *Find the source of demand*, and SHALL start each picked story's run before it picks again, so the stories of one wave run at the same time, as many as `team.limit` in the lets config allows. Before each pick, `lets-go` SHALL run `lets go epic next <parent>`. Its `candidates` SHALL be the only candidates, in its order: the current wave's stories that `lets backlog ready` lists, no more than the limit has places for, as the `go-epic` capability says. A story of a later wave SHALL not be picked while the current wave has a story not settled, whatever its Priority. The rank, *Check the prerequisite*, the `lets go request` and *Confirm the packet* on each candidate SHALL be those of `next`. While it checks a candidate, `lets-go` SHALL read only the `packet` key of that candidate's `lets go request`, and SHALL not act on its `stop`. *Check the issue* acts on the `stop` once the candidate is picked. That `lets go request` SHALL be the blocker read of *Check the issue* for the story it picks: *Check the issue* SHALL run no second `lets go request` for it. For each candidate that `next` skips, `lets-go` SHALL run `lets go epic skipped <parent> <story> --why packet` or `--why glossary`. For the candidate it picks, it SHALL run `lets go epic picked <parent> <story>`, and print the line that the call gives. Every story of the current wave that is ready and passes those checks SHALL start: at once when the config sets no limit, else as soon as a place is free. `lets-go` SHALL count no place itself: `lets go epic next` does. A story is settled once `lets go epic` has given it its line.

When the pick has a story, `lets-go` SHALL go on from the blocker read in *Check the issue* with that story as `<i>`, as for an issue number: *Check the issue*, *Route*, *Enter the branch* and *Set the question mode*, in this session. It SHALL then start the story's run in a child session, in the story's worktree, as *An epic run runs each story in a child session* says, and pick again without waiting for it to end. It SHALL run `lets go epic next` again for every pick, because a story settled in this run can change what is ready. It SHALL run no `git switch <default>` between picks: its checkout stays on the default branch.

When every candidate is skipped, `lets-go` SHALL run `lets go epic next` again. When `then` is `wait`, no story can start now, and the epic run SHALL wait for the wave's children, as *An epic run waits for the children of a wave* says. A story of the wave that is not started then either has its line, or waits for a place. When `then` is `end`, the epic run SHALL end as *An epic run ends with one line per story* says.

#### Scenario: The first pick
- **WHEN** an epic run on #278 starts, nothing is settled, wave 1 holds only #279, `lets go epic next 278` gives #279 as its one candidate, and its prerequisite and packet pass
- **THEN** `lets-go` runs `lets go request -- '279'` once, runs `lets go epic picked 278 279`, prints `Picked #279: epic-run-skeleton — lets-go on an epic with open stories builds each ready story in turn, and ends with one line per story, the next ready story under #278.`, reads #279's blockers, and runs `lets go enter` for it

#### Scenario: Two stories of one wave start at once
- **WHEN** `lets go epic next 278` gives #280 and #281, and both pass their checks
- **THEN** `lets-go` runs `lets go epic picked 278 280`, starts #280's child session, runs `lets go epic next 278` again, which gives #281, and starts #281's child session, before either child ends

#### Scenario: The next pick leaves out the settled stories
- **WHEN** the waves are `Wave 1: #279` and `Wave 2: #280, #281`, and the epic run has built #279 and settled it with `lets go epic settle`
- **THEN** `lets-go` runs no `git switch`, then runs `lets go epic next 278`, which gives no #279

#### Scenario: A started story in the pick
- **WHEN** an epic run on #278 starts, nothing is settled at the start, wave 1 holds #281 and #282, and only #282's change's branch `epic-run-resume` exists, on `origin`
- **THEN** the first `lets go epic next 278` can give #282 as a candidate, though #282 is assigned to the signed-in user

#### Scenario: A story of a later wave waits, whatever its Priority
- **WHEN** wave 1 holds #283, whose Priority is Could, and wave 2 holds #287, whose Priority is Must
- **THEN** the first `lets go epic next 278` gives only #283, and `lets-go` can pick only #283

#### Scenario: A candidate whose packet is not complete
- **WHEN** `lets go epic next 278` gives #281 and #282, and the `packet` of `lets go request -- '281'` is `needs-shape`
- **THEN** `lets-go` runs `lets go epic skipped 278 281 --why packet`, picks #282, runs no shape step for #281, and #281 is not settled yet

#### Scenario: A blocked candidate with a complete packet
- **WHEN** `lets go epic next 278` gives #284 as its one candidate, its prerequisite passes, and `lets go request -- '284'` prints the `stop` `blocked` and a `packet` whose `result` is `complete`
- **THEN** `lets-go` runs `lets go epic picked 278 284`, and *Check the issue* runs `lets go epic stack 278 284`, and the epic run does not end

#### Scenario: A wave with nothing ready
- **WHEN** `lets go epic next 278` prints `then: wait` with the line `#283 <story-name>: not built, blocked by #263` in `print`
- **THEN** `lets-go` prints that line, and waits for the children of the wave

#### Scenario: The last wave with nothing ready
- **WHEN** `lets go epic next 278` prints `then: end`
- **THEN** `lets-go` prints the lines in `print`, and goes to *End of the run*

#### Scenario: A sub-issue in another repository
- **WHEN** the epic's open sub-issues are #279 and `other-org/tools#5`
- **THEN** `lets go epic start 278` gives the sub-issue in `other-org/tools` a line that ends `: not built, in another repository`, and no `lets go epic next 278` gives it

#### Scenario: The story runs in a child session
- **WHEN** the epic run has claimed #279 and created its worktree `.workspace/lets-go/worktrees/epic-run-skeleton`
- **THEN** `lets-go` runs `lets delegate step start --for story` for #279, with `--checkout .workspace/lets-go/worktrees/epic-run-skeleton`, and walks none of #279's steps in its own session

#### Scenario: No child session
- **WHEN** the epic run builds #279, and `lets delegate step wait` names #279's child with exit 3
- **THEN** the epic run gives out #279's work in its own session, in #279's worktree, once no other child of the wave runs, as *With no child session, the epic run walks the story itself* says

#### Scenario: A story that waits for a place
- **WHEN** the config holds `team.limit: 2`, wave 1 holds #280, #281 and #282, all ready, and the epic run has started the children of #280 and #281
- **THEN** `lets go epic next 278` gives `then: wait`, and `lets-go` prints no line about #282, starts no child for it, and waits for the two children

### Requirement: A failure or a stop skips only the stories that depend on it
While an epic run is on a story, from its pick to its line, a stop SHALL end that story's run, and not the epic run. This holds the same way for every stop of the parts and procedures the story runs through: a failed step, records that disagree, a pull request that is merged or closed, a stop of *Check the prerequisite*, a failed claim write, a `lets backlog` error, a worktree that cannot be created or that has changes that are not committed, and every other stop. The lost claim of *A lost claim drops the issue, and three lost claims stop the run* is unchanged: it settles the story with `not built, taken by <login>` and picks again. A stop between stories, such as a `lets go epic next` error, SHALL still end the epic run, as *A backlog error stops the run* says. When children of the wave still run at that stop, the epic run SHALL first wait for each of them and settle its story, as *An epic run waits for the children of a wave* says, and start no other story: it SHALL run no `lets go epic next` after those settles.

On a stop in a story run, `lets-go` SHALL act in this order:

1. Do what the stop says, such as print the `Failed` line and the pull request's URL.
2. Run `lets go epic settle <parent> <story>` with `--failed <step name> --reason <reason>` for a failed step or a failed dispute round, or `--stopped <reason>` for any other stop. For a failed dispute round, `<step name>` is `dispute round`, so the story's line is the same as when the story's child fails the round. Pass `--worktree <path>` too when the story's worktree exists. `<path>` is the `path` key that `lets go enter` printed, on a stop too. Print the lines the call gives: the story's line, then the line of each story that depends on it, which the command settles in the same call. The story's worktree SHALL stay as it is, with any changes that are not committed: they stop no other story.
3. Go back to the next pick: run `lets go epic next` again, wherever the stop came from. The settled story has given back its place under the limit. `lets go epic next` gives none of the stories settled in step 2, and says to wait when no story can start. The epic run SHALL run no `git switch`.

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

#### Scenario: A bad limit while children run
- **WHEN** the children of #280 and #281 run, #281 settles, and the `lets go epic next` after it exits 2 because the config now holds `team.limit: 0`
- **THEN** `lets-go` shows the command's stderr, starts no other story, waits for #280's child and settles #280, runs no `lets go epic next` after that, and stops

### Requirement: An epic run waits for the children of a wave
Once `lets go epic next <parent>` gives `then: wait`, the epic run SHALL wait for the children it started for that wave. While one or more children run, it SHALL run `lets delegate step wait`, with `--timeout-minutes 5` and one `--name <name>-story` for each child that runs, so that the wait returns before an agent host stops a long command, and act on the child it names, from the exit code it gives and the report in that story's report file:

- **`needs-input`:** relay the questions, as *The epic run relays a story run's questions* says, and start that child again.
- **Exit 3:** keep the story for later, as *With no child session, the epic run walks the story itself* says.
- **Any other:** settle the story, as *The epic run settles a story from its child's report* says, then run `lets go epic next <parent>` again.

When `lets delegate step wait` exits 6, the epic run SHALL run it again with the same names. When it exits with any other code, the epic run SHALL say its error, and end the epic run: it SHALL name each child still running and its worktree, and print every line, from `lets go epic lines <parent>`, as *End of the run* does.

Once no child of the wave runs, the epic run SHALL walk the first story kept for later, settle it, and run `lets go epic next <parent>` again. When that call, or the call after a child's story settles, starts another child, the stories kept for later SHALL wait for that child too, and SHALL keep their places.

So the epic run SHALL run `lets go epic next <parent>` after each story that it settles, whether the config sets a limit or not. That call gives a story of the same wave that waited for a place, gives `then: wait` while a story of the wave still runs or is kept for later, picks from the next wave that holds a story not settled yet, or gives `then: end`, as *An epic run ends with one line per story* says. The epic run SHALL start no story of a later wave while a story of the current wave is not settled. The one exception is a stop between stories, as *A failure or a stop skips only the stories that depend on it* says: after it, the epic run settles the running stories and runs no `lets go epic next`.

#### Scenario: Two children of a wave
- **WHEN** the epic run has started the children of #280 and #281, and `lets go epic next 278` gives `then: wait`
- **THEN** the epic run runs `lets delegate step wait --timeout-minutes 5 --name epic-run-stacks-story --name epic-run-failures-story`

#### Scenario: One child ends first
- **WHEN** `lets delegate step wait` names `epic-run-failures-story` with exit 0, and #281's report is `done` with its pull request ready for review
- **THEN** the epic run settles #281, runs `lets go epic next 278`, which gives `then: wait`, then runs `lets delegate step wait --timeout-minutes 5 --name epic-run-stacks-story`

#### Scenario: The next wave waits for the whole wave
- **WHEN** the waves are `Wave 1: #280, #281` and `Wave 2: #282`, and #281 has settled while #280's child still runs
- **THEN** the `lets go epic next 278` after #281's line gives `then: wait` and no candidate, and the one after #280 has settled gives #282

#### Scenario: A wait that passes its limit
- **WHEN** `lets delegate step wait --timeout-minutes 5 --name epic-run-stacks-story` exits 6
- **THEN** the epic run runs `lets delegate step wait --timeout-minutes 5 --name epic-run-stacks-story` again, and settles nothing

#### Scenario: The next story starts when a child ends
- **WHEN** the config holds `team.limit: 2`, the children of #280 and #281 run, #282 of the same wave waits for a place, and #281's child ends with a `done` report
- **THEN** the epic run settles #281, runs `lets go epic next 278`, which gives #282, starts #282's child while #280's child still runs, and then waits with `--name` for both

#### Scenario: A story whose child asks keeps its place
- **WHEN** the config holds `team.limit: 2`, the children of #280 and #281 run, #282 of the same wave waits for a place, and #281's child ends with a `needs-input` report
- **THEN** the epic run relays the questions and starts #281's child again, and starts no child for #282 before #280 or #281 has settled

#### Scenario: A story kept for later while other stories wait for a place
- **WHEN** the config holds `team.limit: 2`, #280's child exits 3, #281's child still runs, #282 of the same wave waits for a place, and #281's child then ends with a `done` report
- **THEN** the epic run settles #281, runs `lets go epic next 278`, which gives #282, starts #282's child, and walks #280's steps only after #282 has settled

#### Scenario: A story kept for later under a limit of 1
- **WHEN** the config holds `team.limit: 1`, #280's child exits 3, and #281 of the same wave is ready
- **THEN** the epic run walks #280's steps in its own session, settles #280, and then `lets go epic next 278` gives #281
