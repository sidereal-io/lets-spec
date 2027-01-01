## ADDED Requirements

### Requirement: An epic run keeps its record through lets go epic
An epic run SHALL keep its record only through `lets go epic`, as the `go-epic` capability says. `lets-go` SHALL run `lets go epic start <parent>` once, when the epic run starts. It SHALL tell the command each event of the run: `picked` for each story it picks, `skipped` for each candidate it skips, and `settle` for each story it settles. It SHALL show each line of the `print` key as it is, in order, when the call returns, and SHALL hold no copy of a story line, a wave line, the `Picked` line of an epic run or the `Resumed` line. It SHALL write no lines file and no waves file. The skill SHALL name the command only with one of its calls, such as `lets go epic next`, and never alone.

A `lets go epic` call that exits 1, 2 or 4 SHALL be a stop between stories, wherever the epic run is: it ends the epic run, and never only a story's run. On exit 1, `lets-go` SHALL act on the error object as *A backlog error stops the run* says. On exit 2 or 4, it SHALL show the command's stderr. Then:

- After a failed `lets go epic settle`, `lets-go` SHALL settle no other story and start none. It SHALL name each child that still runs, with its worktree, print the `print` of `lets go epic lines <parent>` when that call exits 0, and stop.
- After any other failed call, `lets-go` SHALL stop as *A failure or a stop skips only the stories that depend on it* says for a stop between stories.

#### Scenario: No lines file
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `lets go epic start`, `lets go epic next`, `lets go epic picked`, `lets go epic skipped`, `lets go epic settle` and `lets go epic lines`, and finds no `epic-<parent>-lines.txt`, no `epic-<parent>-waves.json` and no `lets backlog waves`

#### Scenario: The skill holds no line format
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds none of `Waves for #<parent>:`, `#<story> waits for #<other>: <reason>.`, `the next ready story under #<parent>.`, `started in an earlier run, under #<parent>.`, `#<story> <story-name>: merged, <pr-url>` and `it depends on #<failed>, which did not finish`

#### Scenario: A failed record write
- **WHEN** #280's child runs, and `lets go epic settle 278 391 --failed build --reason 'tests fail on main'` exits 4, because the record cannot be written
- **THEN** `lets-go` shows the command's stderr, runs no other `lets go epic settle`, names #280's child and its worktree, prints the `print` of `lets go epic lines 278`, starts no other story and stops

#### Scenario: A settle that fails in a story's run
- **WHEN** `lets go epic settle 278 391 --stopped 'records disagree'` exits 2
- **THEN** `lets-go` does not go back to *A stop in an epic run* for #391, and ends the epic run

## MODIFIED Requirements

### Requirement: An epic run picks each story as next picks it
An epic run SHALL pick its stories one at a time with the `next` case of *Find the source of demand*, and SHALL start each picked story's run before it picks again, so the stories of one wave run at the same time. Before each pick, `lets-go` SHALL run `lets go epic next <parent>`. Its `candidates` SHALL be the only candidates, in its order: the current wave's stories that `lets backlog ready` lists, as the `go-epic` capability says. A story of a later wave SHALL not be picked while the current wave has a story not settled, whatever its Priority. The rank, *Check the prerequisite* and *Confirm the packet* on each candidate SHALL be those of `next`. For each candidate that `next` skips, `lets-go` SHALL run `lets go epic skipped <parent> <story> --why packet` or `--why glossary`. For the candidate it picks, it SHALL run `lets go epic picked <parent> <story>`, and print the line that the call gives. Every story of the current wave that is ready and passes those checks SHALL start, with no limit on how many run at once. A story is settled once `lets go epic` has given it its line.

When the pick has a story, `lets-go` SHALL go on from the blocker read in *Check the issue* with that story as `<i>`, as for an issue number: *Check the issue*, *Route*, *Enter the branch* and *Set the question mode*, in this session. It SHALL then start the story's run in a child session, in the story's worktree, as *An epic run runs each story in a child session* says, and pick again without waiting for it to end. It SHALL run `lets go epic next` again for every pick, because a story settled in this run can change what is ready. It SHALL run no `git switch <default>` between picks: its checkout stays on the default branch.

When every candidate is skipped, `lets-go` SHALL run `lets go epic next` again. When `then` is `wait`, `lets go epic next` has settled every story of the current wave that is not started, and the epic run SHALL wait for the wave's children, as *An epic run waits for the children of a wave* says, then run `lets go epic next` again. When `then` is `end`, the epic run SHALL end as *An epic run ends with one line per story* says.

#### Scenario: The first pick
- **WHEN** an epic run on #278 starts, nothing is settled, wave 1 holds only #279, `lets go epic next 278` gives #279 as its one candidate, and its prerequisite and packet pass
- **THEN** `lets-go` runs `lets go epic picked 278 279`, prints `Picked #279: epic-run-skeleton — lets-go on an epic with open stories builds each ready story in turn, and ends with one line per story, the next ready story under #278.`, reads #279's blockers, and runs `lets go enter` for it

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
- **WHEN** `lets go epic next 278` gives #281 and #282, and *Confirm the packet* returns `needs-shape` for #281
- **THEN** `lets-go` runs `lets go epic skipped 278 281 --why packet`, picks #282, runs no shape step for #281, and #281 is not settled yet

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

### Requirement: An epic run ends with one line per story
An epic run SHALL end with one line for every story the epic had when the run started, in the order the run settled them. `lets-go` SHALL print each story's line when `lets go epic` gives it, and SHALL print every line again, in order, in *End of the run*, from `lets go epic lines <parent>`. `<story-name>` is the part of the story's title before ` — `, or the whole title when it has none. A line SHALL take one of these forms, as the `go-epic` capability says:

- A built story: `#<story> <story-name>: <pr-url>`, the URL of its pull request. A built story stacked on a blocker SHALL end its line with `, stacked on #<blocker>`, such as `#280 epic-run-stacks: <pr-url>, stacked on #279`. The lines then show the merge order: a stacked story's pull request merges after its blocker's.
- A merged story: `#<story> <story-name>: merged, <pr-url>`, the URL of its merged pull request.
- A story not built: `#<story> <story-name>: not built, <reason>`. The reason SHALL say why, such as `blocked by #279`, `blocked by #284 and #285, on different branches`, `assigned to octocat`, `taken by octocat`, `its packet is not complete`, `its glossary prerequisite is unresolved`, `in another repository`, `its pull request was closed: <pr-url>`, `shaped again after its pull request was closed: <pr-url>; give it a new change name with the lets-shape skill` or `it depends on #391, which did not finish`.
- A story whose step failed: `#<story> <story-name>: failed at <step name>: <reason>`, with the step's name in plain words, as its `Failed` line names it.
- A story whose walk stopped for another reason: `#<story> <story-name>: stopped: <reason>`.

A line SHALL end with what *An epic run removes a built story's worktree* says of the story's worktree.

#### Scenario: Two built, one blocked
- **WHEN** an epic run on #278 builds #279 and then a story #391, and #283 is blocked throughout by #263, which is not a story of #278
- **THEN** *End of the run* prints `#279 epic-run-skeleton: <pr-url>`, then `#391 <story-name>: <pr-url>`, then `#283 <story-name>: not built, blocked by #263`

#### Scenario: A stacked story's line
- **WHEN** an epic run on #278 builds #279, then builds #280 stacked on #279
- **THEN** *End of the run* prints `#279 epic-run-skeleton: <pr-url>`, then `#280 epic-run-stacks: <pr-url>, stacked on #279`

#### Scenario: An assigned story
- **WHEN** #282 is assigned to `octocat` when the epic run starts, and its change's branch exists nowhere
- **THEN** its line is `#282 epic-run-resume: not built, assigned to octocat`

#### Scenario: A started story left out for its Status
- **WHEN** #282 is assigned to the signed-in user `octocat`, its branch `epic-run-resume` exists, it has no open blocker, its Status is Done, and nothing is ready
- **THEN** its line is `#282 epic-run-resume: not built, its Status is Done`, not `assigned to octocat`

#### Scenario: Each line prints as the story settles
- **WHEN** the children of #280 and #281 run at once, and #281's child ends first with its pull request ready for review
- **THEN** `lets-go` prints #281's line when `lets go epic settle` gives it, before #280's line, and before any `Picked` line of the next wave

#### Scenario: Built, failed and skipped stories together
- **WHEN** an epic run on #278 builds #279, the build of #391 fails with `tests fail on main`, #392 is blocked by #391, and the run then builds #394
- **THEN** *End of the run* prints the `print` of `lets go epic lines 278`: `#279 epic-run-skeleton: <pr-url>`, `#391 <story-name>: failed at build: tests fail on main; its worktree is at .workspace/lets-go/worktrees/<story-name>`, `#392 <story-name>: not built, it depends on #391, which did not finish` and `#394 <story-name>: <pr-url>`, in that order, and no count line

#### Scenario: A second run after a stop
- **WHEN** an earlier epic run on #278 built #279 to a ready pull request, then stopped during #280's build, and the user runs `lets-go #278` again
- **THEN** the new run prints `#279 epic-run-skeleton: <pr-url>` first, then `Resumed #280: <title>, started in an earlier run, under #278.`, and #280's walk goes on from build

### Requirement: A failure or a stop skips only the stories that depend on it
While an epic run is on a story, from its pick to its line, a stop SHALL end that story's run, and not the epic run. This holds the same way for every stop of the parts and procedures the story runs through: a failed step, records that disagree, a pull request that is merged or closed, a stop of *Check the prerequisite*, a failed claim write, a `lets backlog` error, a `fetch-failed` from *Stack the story*, a worktree that cannot be created or that has changes that are not committed, and every other stop. The lost claim of *A lost claim drops the issue, and three lost claims stop the run* is unchanged: it settles the story with `not built, taken by <login>` and picks again. A stop between stories, such as a `lets go epic next` error, SHALL still end the epic run, as *A backlog error stops the run* says. When children of the wave still run at that stop, the epic run SHALL first wait for each of them and settle its story, as *An epic run waits for the children of a wave* says, and start no other story.

On a stop in a story run, `lets-go` SHALL act in this order:

1. Do what the stop says, such as print the `Failed` line and the pull request's URL.
2. Run `lets go epic settle <parent> <story>` with `--failed <step name> --reason <reason>` for a failed step, or `--stopped <reason>` for any other stop, and `--worktree <path>` when the story's worktree exists. `<path>` is the `path` key that `lets go enter` printed, on a stop too. Print the lines the call gives: the story's line, then the line of each story that depends on it, which the command settles in the same call. The story's worktree SHALL stay as it is, with any changes that are not committed: they stop no other story.
3. Go back to where the epic run was: the next pick of the current wave, or the wait for its children. `lets go epic next` gives none of the stories settled in step 2. The epic run SHALL run no `git switch`.

`lets-go` SHALL not retry a failed step in the same run. Running `lets-go` again on the failed story's branch carries on, as for any run. The end of an epic run SHALL print no count of built, failed or skipped stories: the per-story lines are its summary.

The rule's text SHALL appear once, under the heading *A stop in an epic run* in `references/epic-run.md`. Each stop keeps its own text. Each section that holds a stop a story can reach SHALL link the rule, next to its stops, as each `lets backlog` call links *Backlog errors*: *Backlog errors*, *Check the issue*, *Enter the branch*, *Give out the work*, *Run a step*, *Read the report* and *Relay the questions* in `SKILL.md`, and *Records that disagree* in `references/records.md`. The sentence after the overview that says any part stops on a `lets backlog` error SHALL link the rule too, and SHALL say that a stop in a story run ends only that story.

#### Scenario: A failed build
- **WHEN** an epic run on #278 has built #279, the build step of #391 reports `failed` with the reason `tests fail on main`, #392 is blocked by #391, #393 is blocked by #392, and #394 has no open blocker
- **THEN** `lets-go` runs `lets go epic settle 278 391 --failed build --reason 'tests fail on main' --worktree .workspace/lets-go/worktrees/<story-name>`, prints the lines of #391, #392 and #393 that it gives, in that order, runs no `git switch`, and the next `lets go epic next 278` can give #394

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

### Requirement: An epic run counts a blocker as met when its story's pull request is ready
In an epic run, an open blocker SHALL count as met only when all of these hold:

- it is one of the epic's stories, in this repository;
- its change's pull request is open and not a draft: it is ready for review;
- that pull request's head branch is in this repository, not a fork: its branch is on `origin`.

It SHALL not matter whether this epic run or an earlier one built the blocker. The blocker's change's name is the part of its title before ` — `, or the whole title when it has none. A blocker whose pull request is a draft, a blocker whose only pull request with that head branch comes from a fork, a blocker with no open pull request, and a blocker that is not one of the epic's stories SHALL not count as met. `lets go epic next` SHALL find the met stories for each pick, as the `go-epic` capability says. *Stack the story* and *Take up a started story* SHALL find them with the same rule, from `gh pr list --state open --limit 1000 --json number,url,isDraft,headRefName,isCrossRepository`, and SHALL take a met story's branch and pull request from that read.

#### Scenario: A blocker built in this run
- **WHEN** an epic run on #278 whose waves are `Wave 1: #279` and `Wave 2: #280, #281` has built #279, whose pull request #290 from the branch `epic-run-skeleton` is open and ready for review, and #280's only open blocker is #279
- **THEN** the next `lets go epic next 278` can give #280 as a candidate

#### Scenario: A blocker built in an earlier run
- **WHEN** an epic run on #278 starts, #279 is open and assigned, and its pull request from `epic-run-skeleton` is open and ready for review
- **THEN** the first `lets go epic next 278` counts #279 as met, though this run did not build #279

#### Scenario: A blocker whose pull request is a draft
- **WHEN** #279's pull request is a draft, and #280's only open blocker is #279
- **THEN** `lets go epic next 278` gives no #280, and #280's line is `#280 epic-run-stacks: not built, blocked by #279`

#### Scenario: A blocker whose pull request comes from a fork
- **WHEN** #280's only open blocker is #279, and the only open pull request whose head branch is `epic-run-skeleton` comes from a fork, so its `isCrossRepository` is true
- **THEN** `lets go epic next 278` gives no #280, and #280's line is `#280 epic-run-stacks: not built, blocked by #279`

#### Scenario: A blocker outside the epic
- **WHEN** #283's only open blocker is #263, which is not a story of #278, and #263 has an open pull request ready for review
- **THEN** `lets go epic next 278` gives no #283, and #283's line is `#283 <story-name>: not built, blocked by #263`

### Requirement: An epic run settles the stories already ready, merged or closed
When an epic run starts, before its first pick, `lets-go` SHALL run `lets go epic start <parent>`, which settles each story whose pull request is ready for review, merged or closed, as the `go-epic` capability says, and print the lines it gives. `lets-go` SHALL run none of the steps of a story settled there. A story whose pull request is an open draft, or that has no pull request, SHALL not be settled there. A story whose pull request merged or was closed SHALL not be resumed. A closed sub-issue is not one of the epic's stories, and SHALL get no line.

For each entry of `base-moves`, the story's pull request targets the branch of a blocker that has merged into the default branch. `lets-go` SHALL run `gh pr edit <story-pr> --base <default>`, with the pull request's number and the base that the entry names, and rebase nothing. When the edit succeeds, it SHALL run `lets go epic settle <parent> <story> --done`. When it fails, it SHALL say which pull request's base could not be moved, with gh's error, and run `lets go epic settle <parent> <story> --stopped` with gh's error. `lets-go` SHALL do this for each entry, in order, before its first `lets go epic next`.

#### Scenario: A story ready for review from an earlier run
- **WHEN** an epic run on #278 starts, and #279's pull request #290, from `epic-run-skeleton` into the default branch, is open and ready for review
- **THEN** `lets-go` prints `#279 epic-run-skeleton: <#290's url>` from `lets go epic start 278`, before the first pick, runs no step of #279, and no `lets go epic next 278` gives #279

#### Scenario: A ready story stacked on an open story
- **WHEN** an epic run starts, #280's pull request #291 is open and ready for review, its base is `epic-run-skeleton`, and #279 is open
- **THEN** #280's line is `#280 epic-run-stacks: <#291's url>, stacked on #279`

#### Scenario: A ready story whose blocker has merged
- **WHEN** `lets go epic start 278` gives the entry `{"key":"280","pull-request":291,"base":"main"}` in `base-moves`
- **THEN** `lets-go` runs `gh pr edit 291 --base main`, rebases nothing, then runs `lets go epic settle 278 280 --done`, and #280's line is `#280 epic-run-stacks: <#291's url>`, with no `, stacked on`

#### Scenario: A base that cannot move
- **WHEN** `gh pr edit 291 --base main` fails with `GraphQL: Resource not accessible`
- **THEN** `lets-go` says that #291's base could not be moved, and runs `lets go epic settle 278 280 --stopped 'GraphQL: Resource not accessible'`

#### Scenario: A merged story
- **WHEN** an epic run starts, #279 is open, and its pull request #290 has merged into the branch `epic-run-base`
- **THEN** #279's line is `#279 epic-run-skeleton: merged, <#290's url>`, and #279 is not resumed

#### Scenario: A story shaped again after its pull request closed
- **WHEN** an epic run starts, #281's only pull request #292 was closed, and #281's body was edited after #292 closed
- **THEN** #281's line is `#281 epic-run-failures: not built, shaped again after its pull request was closed: <#292's url>; give it a new change name with the lets-shape skill`, and #281 is not resumed

#### Scenario: A closed story
- **WHEN** an epic run starts, and #281's only pull request #292 was closed without merging, before #281's body was last edited
- **THEN** #281's line is `#281 epic-run-failures: not built, its pull request was closed: <#292's url>`, and #281 is not resumed

#### Scenario: A dependent of a merged story
- **WHEN** #279's pull request merged into another story's branch, so #279 is still open, and #280's only open blocker is #279
- **THEN** no `lets go epic next 278` gives #280, and #280's line is `#280 epic-run-stacks: not built, blocked by #279`

#### Scenario: A draft pull request
- **WHEN** an epic run starts, and #282's only pull request is an open draft
- **THEN** `lets go epic start 278` settles no line for #282

#### Scenario: A pull request from a fork
- **WHEN** an epic run starts, and the only pull request whose head branch is `epic-run-resume` comes from a fork and has merged
- **THEN** `lets go epic start 278` settles no line for #282

### Requirement: An epic run resumes the stories this user started
A started story SHALL be an open story of the epic, in this repository, that is assigned to the signed-in user, and whose change's branch exists here or on `origin` when the epic run starts. A story assigned to the signed-in user with no such branch is not started: its line stays `not built, assigned to <login>`. `lets go epic start` SHALL find each story's change's branch, and `lets go epic next` SHALL keep the started stories as candidates, as the `go-epic` capability says. A started story SHALL rank like any other candidate, and the met-blocker rule SHALL apply to it. Its branch counts only through `--started` and the `Resumed` line: in the `stories` of `lets go epic`, its state is `started` only once `lets go epic picked` has recorded it.

When the pick is a started story, `lets go epic picked` SHALL give `Resumed #<i>: <title>, started in an earlier run, under #<parent>.` in place of the `Picked` line, and `lets-go` SHALL print it. It SHALL then go on with the story from the blocker read in *Check the issue*, as for a picked story. The branch exists, so `lets-go` SHALL not claim the story again: `lets go enter` enters the branch in the story's worktree, and the walk goes on from the first unfinished step.

#### Scenario: A story claimed in an earlier run
- **WHEN** an epic run on #278 starts, #282 is assigned to the signed-in user and In Progress, `origin` has the branch `epic-run-resume`, #282 has no pull request, and it has no open blocker
- **THEN** `lets go epic next 278` can give #282, and when `lets-go` picks it, `lets go epic picked 278 282` gives `Resumed #282: epic-run-resume — running lets-go on the epic again goes on with its unfinished stories, started in an earlier run, under #278.`, and `lets go enter` claims nothing and enters `epic-run-resume` in its worktree

#### Scenario: A started story ranks like any other
- **WHEN** #283 is Must and nobody has started it, and #282 is Should and started
- **THEN** `lets go epic next 278` gives #283 before #282

#### Scenario: A started story waits for its blocker
- **WHEN** #282 is started, its only open blocker is #281, and #281's pull request is a draft
- **THEN** no `lets go epic next 278` gives #282, and #282's line is `#282 epic-run-resume: not built, blocked by #281`

#### Scenario: Assigned with no branch
- **WHEN** #284 is assigned to the signed-in user `octocat`, and no branch `epic-run-children` exists here or on `origin`
- **THEN** #284's line is `#284 epic-run-children: not built, assigned to octocat`

#### Scenario: Started by someone else
- **WHEN** #285 is assigned to `hubot`, who is not the signed-in user, and `origin` has its change's branch
- **THEN** no `lets go epic next 278` gives #285, and #285's line is `#285 <story-name>: not built, assigned to hubot`

### Requirement: The epic run settles a story from its child's report
When `lets delegate step wait` names a story's child, and the child's report is not `needs-input` and its exit is not 3, the epic run SHALL run `lets go epic settle <parent> <story> --child <exit> --worktree <path>`, with the exit code that the wait gave, and print the lines the call gives. The command reads the child's report and meta file, as the `go-epic` capability says. After a walk in this session ends with the story's pull request marked ready, the epic run SHALL run `lets go epic settle <parent> <story> --done --worktree <path>`. On exit 3, nothing is settled from the child: the epic run SHALL go on as *With no child session, the epic run walks the story itself* says. The epic run SHALL NOT start the child again for a story that is settled.

#### Scenario: A built story
- **WHEN** the child for #284 ends with exit 0 and a `done` report, and its pull request is open and not a draft
- **THEN** the epic run runs `lets go epic settle 278 284 --child 0 --worktree .workspace/lets-go/worktrees/story-run-child-sessions`, and prints `#284 story-run-child-sessions: <pr-url>`

#### Scenario: Done, but the pull request is a draft
- **WHEN** the child ends with a `done` report, and the pull request is a draft
- **THEN** the story's line is `#<story> <story-name>: stopped: the story run reported done, but the pull request is a draft; its worktree is at <path>`

#### Scenario: A failed step in the child
- **WHEN** the child ends with a `failed` report whose reason is `failed at review build: the review found two blockers`
- **THEN** the epic run prints `#<story> <story-name>: failed at review build: the review found two blockers; its worktree is at <path>`, and the lines of the stories that depend on it, as `lets go epic settle` gives them

#### Scenario: A report lets could not read
- **WHEN** the child's report is a `failed` report whose reason is `the final message has no step-report block`
- **THEN** the story's line is `#<story> <story-name>: stopped: the final message has no step-report block; its worktree is at <path>`

#### Scenario: The child times out
- **WHEN** `lets delegate step wait` names the story's child with exit 6
- **THEN** the epic run runs `lets go epic settle` with `--child 6`, prints a line that starts `#<story> <story-name>: stopped: `, and goes on with the other children of the wave

#### Scenario: A walk in this session
- **WHEN** the epic run walked #279's steps itself, and review build marked the pull request ready
- **THEN** the epic run runs `lets go epic settle 278 279 --done --worktree .workspace/lets-go/worktrees/epic-run-skeleton`

### Requirement: An epic run prints its waves before the first pick
The first `lets go epic next <parent>` of an epic run SHALL give the waves, sorted once from the stories that `lets go epic start` left not settled, as the `go-epic` capability says, and `lets-go` SHALL print them before its first `Picked` or `Resumed` line. The waves SHALL hold for the whole epic run. Running `lets-go` on the epic again SHALL sort them again, from the stories not settled at that run's start. The wave lines SHALL not be story lines: *End of the run* SHALL not print them again. When `lets go epic start` settles every story, its `then` is `end`, and `lets-go` SHALL run no `lets go epic next` and print no waves.

#### Scenario: The waves of an epic
- **WHEN** an epic run on #278 starts, and the first `lets go epic next 278` gives `Waves for #278:`, `Wave 1: #283, #285`, `Wave 2: #286, #287`, `#286 waits for #285: blocked by #285.` and `#287 waits for #283: both name skills/lets-go/references/shape.md.` in `print`
- **THEN** `lets-go` prints those five lines, in that order, before the first `Picked` line

#### Scenario: One wave
- **WHEN** an epic run on #300 starts, and the first `lets go epic next 300` gives `Waves for #300:` and `Wave 1: #301, #302` in `print`
- **THEN** `lets-go` prints those two lines, and no `waits for` line

#### Scenario: A story settled at the start is not in the waves
- **WHEN** an epic run on #278 starts, and `lets go epic start 278` settles #279
- **THEN** `lets-go` prints #279's line before the waves, and no wave line names #279

#### Scenario: Every story settled at the start
- **WHEN** `lets go epic start 278` gives `then: end`
- **THEN** `lets-go` runs no `lets go epic next`, prints no `Waves for` line, and goes to *End of the run*

#### Scenario: The waves command fails
- **WHEN** the first `lets go epic next 278` exits 1 with `"error": "backend-failed"`
- **THEN** `lets-go` stops as *Backlog errors* says, and picks no story

#### Scenario: The skill holds the waves step once
- **WHEN** a reader reads `skills/lets-go/references/epic-run.md`
- **THEN** the reader finds `lets go epic start` once across the files of `lets-go`, under *Run the epic*, before the first `lets go epic next`

### Requirement: An epic run removes a built story's worktree
When a story run ends with the story's pull request ready for review, `lets go epic settle` SHALL remove the story's worktree with `git worktree remove <path>`, and SHALL keep the branch, as the `go-epic` capability says. It SHALL remove only a worktree under `.workspace/lets-go/worktrees/`: a worktree reused from elsewhere stays as it is. When the removal fails, the worktree SHALL stay, and the story's line SHALL end with `; its worktree at <path> could not be removed: ` followed by Git's error. The skill SHALL run no `git worktree remove` itself.

When a story's run stops or fails, the worktree SHALL stay as it is, and the story's line SHALL end with `; its worktree is at <path>`. `<path>` is the `path` key that `lets go enter` printed, on a stop too. A story whose run stopped before its worktree existed, or whose new worktree `lets go enter` removed when it undid its work, has no such ending: `path` is `null`, and `lets-go` SHALL pass no `--worktree`. A story that `lets go enter` stopped with `worktree-changed` has no such ending either, because its reason names the worktree.

#### Scenario: A built story
- **WHEN** the child for #279 ends with a `done` report, and #279's pull request is open and ready for review
- **THEN** after `lets go epic settle 278 279 --child 0 --worktree .workspace/lets-go/worktrees/epic-run-skeleton`, the worktree is gone, `git branch --list epic-run-skeleton` still prints the branch, and the line is `#279 epic-run-skeleton: <pr-url>`

#### Scenario: A worktree that cannot be removed
- **WHEN** #279 is built, and `git worktree remove` fails because the worktree holds an untracked file
- **THEN** the worktree is kept, and #279's line is `#279 epic-run-skeleton: <pr-url>; its worktree at .workspace/lets-go/worktrees/epic-run-skeleton could not be removed: ` followed by Git's error

#### Scenario: A failed story keeps its worktree
- **WHEN** the child for #391 ends with a `failed` report whose reason is `failed at build: tests fail on main`
- **THEN** no worktree is removed, and #391's line is `#391 <story-name>: failed at build: tests fail on main; its worktree is at .workspace/lets-go/worktrees/<story-name>`

#### Scenario: A stop before the worktree exists
- **WHEN** `lets go enter` for #391 stops with `claim-failed`
- **THEN** #391's line is `#391 <story-name>: stopped: ` followed by the reason, with no worktree ending

#### Scenario: The skill removes no worktree
- **WHEN** a reader reads `skills/lets-go/references/epic-run.md`
- **THEN** the reader finds no `git worktree remove`

### Requirement: A lost claim drops the issue, and three lost claims stop the run
When `lets go enter` stops with `taken` for an issue the user named or confirmed as the same work, `lets-go` SHALL say who has it, and stop. In an epic run, the epic run picked each story, whether the user named the epic or the shape step filed it. When `lets go enter` stops with `taken` for such a story, `lets-go` SHALL run `lets go epic settle <parent> <story> --taken <logins>`, where `<logins>` is each login in the `assignees` key that `lets go enter` prints, joined by commas, and print the line it gives: `#<story> <story-name>: not built, taken by <login>`. It SHALL count no lost claim, and SHALL pick again as *An epic run picks each story as next picks it* says. The three-lost-claims stop SHALL not apply in an epic run: the epic's stories are a fixed set, so the run always ends. When `next` picked the issue, `lets-go` SHALL leave out every issue lost in this run. It SHALL run `lets go request` again with no request, with every lost issue in `--exclude`, and take the first ready candidate that is left. It SHALL print the `Picked` line in the same form as the first pick: `Picked #<i>: <title>, the next ready issue.` It SHALL keep the lines it printed already. It SHALL go on from the blocker read with the new issue. When no candidate is left, it SHALL stop as when nothing is ready. Outside an epic run, after the third lost claim in one run, `lets-go` SHALL say that other sessions keep taking the picked issues, say to run `lets-go` again, and stop, claiming nothing.

#### Scenario: The lost issue is not picked again
- **WHEN** `next` picked #149, `lets go enter` stops with `taken` for it, and the candidate list read before the claim still holds #149
- **THEN** `lets-go` leaves #149 out, runs `lets go request --exclude 149`, and picks another issue

#### Scenario: A lost story under a parent
- **WHEN** discovery filed #190 with the stories #191 and #192, the epic run on #190 picked #191, and `lets go enter` stops with `taken` for it with the assignee `octocat`
- **THEN** `lets-go` runs `lets go epic settle 190 191 --taken octocat`, prints `#191 plugin-contract: not built, taken by octocat`, picks #192 next, and picks no issue outside #190's stories

#### Scenario: Three lost claims
- **WHEN** `lets go enter` stops with `taken` for three picked issues in one run
- **THEN** `lets-go` says other sessions keep taking the picked issues, says to run `lets-go` again, claims nothing and stops

#### Scenario: A lost story in an epic run
- **WHEN** an epic run on #278 picked #279, and `lets go enter` stops with `taken` for it with the assignee `octocat`
- **THEN** `lets-go` prints `#279 epic-run-skeleton: not built, taken by octocat` from `lets go epic settle 278 279 --taken octocat`, runs `lets go epic next 278` again, which does not give #279, and does not stop

#### Scenario: Three lost stories in an epic run
- **WHEN** an epic run on #278 has five stories, and `lets go enter` stops with `taken` for three of them in turn
- **THEN** `lets-go` does not say that other sessions keep taking the picked issues, and goes on to pick from the two stories left

### Requirement: lets-go reads and claims the backlog only through lets backlog
`lets-go` SHALL read the run's issue, its blockers, the ready issues of `next` and the issues whose title starts with the branch's name through `lets go request`, which reads them as `lets backlog item <i>`, `lets backlog ready` and `lets backlog find` do. In an epic run it SHALL read the epic's stories, the ready issues and why a story is not ready through `lets go epic start` and `lets go epic next`, which read them as `lets backlog item`, `lets backlog waves` and `lets backlog ready` do. It SHALL read a candidate's packet with `lets backlog item <i>`, read an issue's comment thread with `lets backlog thread <i>`, through the *Issue comments* reference, search titles with `lets backlog find`, and claim the issue with `lets go enter <i>`, which claims and releases as `lets backlog claim <i>` and `lets backlog release <i>` do. It SHALL run `lets backlog release <i>` only where *Import the glossary checkpoint* releases the claim, and SHALL run no `lets backlog claim <i>`. It SHALL run no `gh project` command and no Project query. It SHALL run no `gh api graphql` thread query and no `gh issue view <i> --json createdAt`: the creation date comes from `lets backlog thread <i>`. It SHALL list the discovery parents with `lets backlog parents`, for *A stopped discovery resumes from its parent issue*, and SHALL run no `lets backlog unmarked`, no `gh issue` and no `gh label` command. Pull request reads and edits stay as `gh pr` commands.

#### Scenario: No backlog gh in the skill
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds no `gh project`, no `projectsV2`, no `--add-assignee`, no `--remove-assignee`, no `gh issue`, no `gh label`, no `lets backlog key` and no `lets backlog unmarked`, and finds `lets go request`, `lets go epic next`, `lets backlog item <i>`, `lets backlog find`, `lets go enter <i>`, `lets backlog release <i>` and `lets backlog parents`, and no `lets backlog claim <i>`

#### Scenario: Why no shaped story is ready
- **WHEN** a shape step files #190 with the stories #191 and #192 in one wave, and the epic run on #190 runs `lets go epic next 190`, which finds no candidate, and #191 is assigned to `octocat`
- **THEN** the call gives `#191 <story-name>: not built, assigned to octocat`, and `lets-go` prints it and runs no `lets backlog item 191`

#### Scenario: An epic's sub-issues
- **WHEN** the user runs `lets-go` for #52, and `lets backlog item 52` returns Kind Epic and `subIssues` #136 and #137
- **THEN** `lets-go` says that an epic is built through its stories, lists #136 and #137, and runs no other command to find them

#### Scenario: The parent's Shared decisions
- **WHEN** `lets-go` confirms the packet of a Story whose parent is #52
- **THEN** it reads the parent's **Shared decisions** from the `parent` that `lets backlog item <i>` returned, and runs no `gh issue view 52`

### Requirement: A backlog error stops the run
When a `lets backlog` command, `lets go request`, `lets go enter` or a `lets go epic` call returns an `error`, `lets-go` SHALL stop, claim nothing more and run no step. For `no-backlog` it SHALL say to run the `lets-setup-backlog` skill. For `several-backlogs` it SHALL list each Project's title and URL, ask the user to unlink the extras, and never pick one. For any other error it SHALL show the error's `message`. The one exception is `error: unsupported` from `lets backlog thread <i>`: the backlog keeps no comments, so `lets-go` SHALL read it as an issue with no comments and go on, as the `issue-comments` capability says. *Backlog errors* SHALL hold this rule and its exception, and every part that runs a `lets backlog` command, `lets go request`, `lets go enter` or a `lets go epic` call SHALL link to it. When `lets go request` or `lets go enter` exits 4, `lets-go` SHALL show its stderr, and stop, claiming nothing and running no step. A `lets go epic` call that exits 1, 2 or 4 SHALL stop the epic run as *An epic run keeps its record through lets go epic* says.

#### Scenario: No Project
- **WHEN** no Project is linked to the repository, and the user runs `lets-go` on the branch `fix-typo`
- **THEN** `lets go request` returns `no-backlog`, and `lets-go` says to run the `lets-setup-backlog` skill and stops

#### Scenario: Two Projects
- **WHEN** two open Projects are linked to the repository, and the user runs `lets-go` on the default branch
- **THEN** `lets-go` lists both titles and URLs from the `several-backlogs` error, asks the user to unlink the extras, claims nothing and stops

#### Scenario: gh fails
- **WHEN** `lets backlog item 149` returns `"error": "backend-failed"` with the message `gh auth login required`
- **THEN** `lets-go` shows `gh auth login required` and stops

#### Scenario: An unknown backlog provider
- **WHEN** the user's lets config sets `backlog.provider` to `jria`, and `lets backlog ready` returns `"error": "unknown-backlog-provider"`
- **THEN** `lets-go` shows the error's `message`, which names `jria`, and stops

#### Scenario: A backlog without comments
- **WHEN** `lets backlog thread ACME-12` returns `"error": "unsupported"`, and the packet of `ACME-12` is complete
- **THEN** `lets-go` does not stop: *Confirm the packet* returns `complete` and the run goes on to *Route*

#### Scenario: An epic call that fails
- **WHEN** `lets go epic next 278` exits 4, and no child runs
- **THEN** `lets-go` shows the command's stderr, picks no story and stops

#### Scenario: A thread read that fails
- **WHEN** `lets backlog thread 149` returns `"error": "backend-failed"` with the message `HTTP 502`
- **THEN** `lets-go` shows `HTTP 502`, claims nothing and stops

### Requirement: An epic run stacks a story on its met blocker
In an epic run, when *Check the issue* finds that the story the epic run picked has an open blocker, and either no change's branch here or on `origin`, or a change's branch and no pull request, `lets-go` SHALL decide as follows, in this order, before it runs *Find the source of demand* for the story:

1. When an open blocker is not met, as *An epic run counts a blocker as met when its story's pull request is ready* says, `lets-go` SHALL run `lets go epic settle <parent> <story> --blocked`, print the line it gives, and pick again. The command names each open blocker that is not met, as the `go-epic` capability says.
2. Otherwise `lets-go` SHALL fetch each open blocker's branch with `git fetch origin <blocker-branch>`. The base is the open blocker whose branch contains every other open blocker's branch: for each other open blocker, `git merge-base --is-ancestor origin/<other-branch> origin/<blocker-branch>` succeeds. With one open blocker, that blocker is the base. When two blockers' branches point at the same commit, the base is the first of them in the epic's order.
3. When no open blocker's branch contains all the others, `lets-go` SHALL run `lets go epic settle <parent> <story> --on-different-branches`, print the line it gives, and pick again. The line is `not built, blocked by #<a> and #<b>, on different branches`, naming every open blocker, three or more as `#<a>, #<b> and #<c>`.
4. With a base, `lets-go` SHALL print `Stacks on #<blocker>: <blocker-branch>, pull request #<blocker-pr>.`, before `lets go enter` runs, and go on with the story. The story is stacked on `#<blocker>` until it is settled.

A settle in steps 1 and 3 SHALL claim nothing, count no lost claim and not end the epic run. For a stacked story, `lets-go` SHALL pass `--base origin/<blocker-branch>` to `lets go enter`, so that a story with no branch gets its branch off `origin/<blocker-branch>`, with no upstream, instead of off the default branch. *Glossary preflight*'s proposed base SHALL be `origin/<blocker-branch>`. A stacked story whose branch exists is not claimed again: its step prompts hold the `## Stack` section, so the plan step opens its pull request on `<blocker-branch>`. A started story with a pull request takes its stack from that pull request, as *A resumed story's pull request sets its stack* says. A run that is not an epic run SHALL not stack: an open blocker with no change's branch still stops it.

#### Scenario: One met blocker
- **WHEN** an epic run picks #280, whose only open blocker is #279, and #279's pull request #290 from `epic-run-skeleton` is open and ready for review
- **THEN** `lets-go` prints `Stacks on #279: epic-run-skeleton, pull request #290.`, and `lets go enter` creates the branch `epic-run-stacks` off `origin/epic-run-skeleton`

#### Scenario: Two blockers on one stack
- **WHEN** an epic run picks #281, whose open blockers are #279 and #280, both met, and `origin/epic-run-stacks` contains `origin/epic-run-skeleton`
- **THEN** `lets-go` prints `Stacks on #280: epic-run-stacks, pull request #<pr>.`, and creates #281's branch off `origin/epic-run-stacks`

#### Scenario: Two blockers on the same commit
- **WHEN** an epic run picks #287, whose open blockers #284 and #285 are both met, the epic lists #284 before #285, and `origin/<#284's branch>` and `origin/<#285's branch>` point at the same commit
- **THEN** `lets-go` stacks #287 on #284, and prints `Stacks on #284: <#284's branch>, pull request #<pr>.`

#### Scenario: Two blockers on different branches
- **WHEN** an epic run picks #286, whose open blockers #284 and #285 are both met, and neither one's branch contains the other's
- **THEN** `lets-go` runs `lets go epic settle 278 286 --on-different-branches`, prints `#286 <story-name>: not built, blocked by #284 and #285, on different branches`, claims nothing, and picks again

#### Scenario: A blocker that stopped being met
- **WHEN** `lets go epic next 278` gave #280 while #279 was met, and #279's pull request was marked as a draft before *Check the issue* read #280
- **THEN** `lets-go` runs `lets go epic settle 278 280 --blocked`, prints `#280 epic-run-stacks: not built, blocked by #279`, claims nothing, and picks again

#### Scenario: A resumed story with a branch and no pull request
- **WHEN** the epic run resumes #282, whose branch `epic-run-resume` exists and has no pull request, and whose only open blocker #281 has the pull request #292 from `epic-run-failures`, open and ready for review
- **THEN** `lets-go` prints `Stacks on #281: epic-run-failures, pull request #292.`, `lets go enter` claims nothing, and the plan step's prompt holds a `## Stack` section with `--base epic-run-failures`

#### Scenario: Outside an epic run
- **WHEN** the user runs `lets-go 280` on the default branch, #279 is open and its pull request is ready for review, and no branch `epic-run-stacks` exists
- **THEN** `lets-go` says #279 blocks #280, creates no branch, and claims nothing

### Requirement: An epic run waits for the children of a wave
Once `lets go epic next <parent>` gives `then: wait`, and so has settled the stories of the current wave that did not start, the epic run SHALL wait for the children it started for that wave. While one or more children run, it SHALL run `lets delegate step wait`, with `--timeout-minutes 5` and one `--name <name>-story` for each child that runs, so that the wait returns before an agent host stops a long command, and act on the child it names, from the exit code it gives and the report in that story's report file:

- **`needs-input`:** relay the questions, as *The epic run relays a story run's questions* says, and start that child again.
- **Exit 3:** keep the story for later, as *With no child session, the epic run walks the story itself* says.
- **Any other:** settle the story, as *The epic run settles a story from its child's report* says.

When `lets delegate step wait` exits 6, the epic run SHALL run it again with the same names. When it exits with any other code, the epic run SHALL say its error, and end the epic run: it SHALL name each child still running and its worktree, and print every line, from `lets go epic lines <parent>`, as *End of the run* does.

Once no child of the wave runs, the epic run SHALL walk each story kept for later, one at a time. Then it SHALL run `lets go epic next <parent>` again, which picks from the next wave that holds a story not settled yet, or gives `then: end`, as *An epic run ends with one line per story* says. It SHALL start no story of a later wave while a story of the current wave is not settled.

#### Scenario: Two children of a wave
- **WHEN** the epic run has started the children of #280 and #281, and `lets go epic next 278` gives `then: wait`
- **THEN** the epic run runs `lets delegate step wait --timeout-minutes 5 --name epic-run-stacks-story --name epic-run-failures-story`

#### Scenario: One child ends first
- **WHEN** `lets delegate step wait` names `epic-run-failures-story` with exit 0, and #281's report is `done` with its pull request ready for review
- **THEN** the epic run settles #281, then runs `lets delegate step wait --timeout-minutes 5 --name epic-run-stacks-story`

#### Scenario: The next wave waits for the whole wave
- **WHEN** the waves are `Wave 1: #280, #281` and `Wave 2: #282`, and #281 has settled while #280's child still runs
- **THEN** the epic run runs no `lets go epic next 278` until #280 has settled, and the `lets go epic next 278` after that gives #282

#### Scenario: A wait that passes its limit
- **WHEN** `lets delegate step wait --timeout-minutes 5 --name epic-run-stacks-story` exits 6
- **THEN** the epic run runs `lets delegate step wait --timeout-minutes 5 --name epic-run-stacks-story` again, and settles nothing
