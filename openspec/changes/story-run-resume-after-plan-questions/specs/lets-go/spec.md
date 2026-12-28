## ADDED Requirements

### Requirement: A needs-input report is checked against the records
After a `needs-input` report from plan, review plan, build contracts, test, build or review build, `lets-go` SHALL check the report before it acts on the questions. It SHALL run `lets go records <name>` again, because the step may have changed any record, and act on its output in this order:

1. When the command exits non-zero, or its `pull-request` key is `MERGED` or `CLOSED`, `lets-go` SHALL stop as before the walk.
2. When the `disagreements` key is not empty, the step has failed. Its reason SHALL be `the step reported needs-input, but lets go records <name> finds records that disagree: ` followed by each entry as its `row`, a colon, a space and its `found`, with `; ` between two entries.
3. When the `done` key maps the step's *Step* key to `true`, the step has failed: a commit finished it before it asked. Its reason SHALL be `the step reported needs-input, but lets go records <name> says it is done`.
4. Otherwise, `lets-go` SHALL act on the questions as before: relay them, or in a story run's child, pass them up.

When the step has failed here, `lets-go` SHALL print the step's `Failed` line with that reason, and end the walk as for a `failed` report. It SHALL relay no question, write no answers file pair, pass no question up, add no line to a rounds file, run no dispute round, and not run the step again. Before it says that running `lets-go` again carries on from the first unfinished step, it SHALL say what that run finds:

- For records that disagree, it SHALL print the fix for each entry's `row`, as *Records that disagree stop the run* gives it, and say to make each fix by hand before running `lets-go` again. Otherwise the next run stops on the same records.
- For a step that is done, it SHALL say that the step's questions have no answers, and that the next run treats the step as done unless the user takes the commit that finished it off the branch.

A plain walk and a story run's child SHALL make this check alike. A story run's child that fails here SHALL end with a `failed` report whose reason is `failed at <step name>: ` followed by the reason above, so the epic run learns which step broke the rule. A shape step's `needs-input` report SHALL need no check: shape runs before the change has a branch.

`skills/lets-go/SKILL.md` SHALL hold the two reasons' fixed parts, `the step reported needs-input, but lets go records <name> finds records that disagree` and `the step reported needs-input, but lets go records <name> says it is done`, exactly as written, so a test can find them. Each may wrap across lines.

#### Scenario: The fixed parts of the reasons
- **WHEN** a test reads `skills/lets-go/SKILL.md`, with each line break read as a space
- **THEN** it holds `the step reported needs-input, but lets go records <name> finds records that disagree` and `the step reported needs-input, but lets go records <name> says it is done`

#### Scenario: Plan asks and leaves the change folder uncommitted
- **WHEN** the plan step reports `needs-input`, and `lets go records lets-go-chore` then prints the entry `{"row":"dirty-tree","found":"openspec/changes/lets-go-chore/"}`
- **THEN** `lets-go` prints `Failed plan: the step reported needs-input, but lets go records lets-go-chore finds records that disagree: dirty-tree: openspec/changes/lets-go-chore/`, prints the `dirty-tree` fix `Commit or discard the path.`, asks the user no question, and writes no pair to `.workspace/lets-go/lets-go-chore-plan-answers.yaml`

#### Scenario: Plan asks and leaves the brainstorm with no pull request
- **WHEN** the plan step reports `needs-input`, and `lets go records lets-go-chore` then prints the entry `{"row":"brainstorm-without-pull-request","found":"openspec/changes/lets-go-chore/brainstorm.md"}`
- **THEN** `lets-go` prints `Failed plan: the step reported needs-input, but lets go records lets-go-chore finds records that disagree: brainstorm-without-pull-request: openspec/changes/lets-go-chore/brainstorm.md`, and asks the user no question

#### Scenario: Two entries in one reason
- **WHEN** the build step reports `needs-input`, and `lets go records lets-go-chore` then prints the entries `{"row":"dirty-tree","found":"lets/src/go/walk.ts"}` and `{"row":"null-record","found":"build"}`
- **THEN** the reason of the `Failed build:` line ends with `dirty-tree: lets/src/go/walk.ts; null-record: build`

#### Scenario: Plan asks after a commit that finishes it
- **WHEN** the plan step reports `needs-input`, and `lets go records lets-go-chore` then prints `"disagreements":[]` and maps `plan` to `true` under `done`, because the step committed `tasks.md`
- **THEN** `lets-go` prints `Failed plan: the step reported needs-input, but lets go records lets-go-chore says it is done`, asks the user no question, and does not run review plan

#### Scenario: A story run's child passes up no question from a broken round
- **WHEN** in a story run's child, the plan step reports `needs-input`, and `lets go records lets-go-chore` then prints the entry `{"row":"dirty-tree","found":"openspec/changes/lets-go-chore/"}`
- **THEN** the child adds no line to `.workspace/lets-go/lets-go-chore-plan-rounds.txt`, and ends with a `failed` report whose reason is `failed at plan: the step reported needs-input, but lets go records lets-go-chore finds records that disagree: dirty-tree: openspec/changes/lets-go-chore/`

#### Scenario: A round that leaves the records in agreement
- **WHEN** the plan step reports `needs-input` with the question `Which schema?`, and `lets go records lets-go-chore` then prints `"disagreements":[]`, `"pull-request":"OPEN"` and maps `plan` to `false` under `done`
- **THEN** `lets-go` relays `Which schema?` as the question mode says; in a story run's child, the child ends with a `needs-input` report that holds `Which schema?`

#### Scenario: A resumed story run's child reaches the step that asked
- **WHEN** the plan step's last round reported `needs-input` and passed this check, and the epic run starts the child again with an `## Answers` section that answers its questions
- **THEN** the child's `lets go records lets-go-chore` before the walk prints `"disagreements":[]` and maps `plan` to `false` under `done`, and the child runs the plan step with `--answers-file .workspace/lets-go/lets-go-chore-plan-answers.yaml`

#### Scenario: The command fails after needs-input
- **WHEN** the plan step reports `needs-input`, and `lets go records lets-go-chore` then exits 4
- **THEN** `lets-go` shows the user the command's stderr, relays no question, and stops

#### Scenario: Shape asks before there is a branch
- **WHEN** the shape step reports `needs-input`
- **THEN** `lets-go` runs no `lets go records`, and relays the shape step's questions as the question mode says

## MODIFIED Requirements

### Requirement: Start finds, confirms, routes and claims the issue
`lets-go` SHALL hold *Find the source of demand*, *Confirm the packet*, *Route*, *Glossary preflight*, *Claim* and *Import the glossary checkpoint* as sections of its own. They SHALL sit under no `## Start` heading: the parts that *lets-go opens with an overview of its parts* lists call them. It SHALL name no section of `lets-build`. It SHALL run *Find the source of demand*, *Confirm the packet* and *Route* in its own session on every run. It SHALL run *Claim* only when no branch with the change's name exists, locally or on `origin`. *Check the issue* SHALL be the only part that looks for the branch: *Claim* SHALL not look again, and SHALL have no `branch-exists` result. When a local branch with the change's name appears after *Check the issue* looked, creating it fails, and *Claim* SHALL release the claim and return `branch-failed`. A branch that appears only on `origin` does not make it fail: the plan step's first push is rejected, and that step fails. *Claim* claims the issue with `lets backlog claim <i>`, and releases it with `lets backlog release <i>`. It runs no `gh` command on the backlog. When the change's branch exists and `lets-go` is on the default branch, it SHALL run `git switch <name>`, and go on as on a change's branch. In an epic run it SHALL instead check the branch out in the story's own worktree, and stay on the default branch, as *An epic run gives each story run a worktree of its own* says. On a change's branch that `origin` has, it SHALL run `git fetch origin <name>` before it reads any record. A local branch behind `origin/<name>` SHALL be fast-forwarded with `git merge --ff-only origin/<name>`. A local branch that has diverged from `origin/<name>` is a disagreement. `lets-go` SHALL read the issue's blockers, and decide on an open one, before it runs *Find the source of demand* for that issue. The skill SHALL state this rule before that call, so that an agent that follows it in reading order decides on an open blocker before it reaches the section. The blocker read SHALL be `lets backlog item <i>`, whose `title` and `blockedBy` it uses, so the change's name is known as *Claim* names it, before *Confirm the packet* reads the title. `lets-go` SHALL look for the change's branch as *lets-go looks for the change's branch before the packet check* says. When a blocker is open and the branch exists, locally or on `origin`, it SHALL name the open blockers and go on: the user has stacked the branch by hand. *Find the source of demand* SHALL still run *Check the prerequisite* for the issue. When it returns `unresolved`, `lets-go` SHALL report the unresolved owner or checkpoint, and stop, even on a stacked branch. When a blocker is open and no such branch exists, `lets-go` SHALL say which open issues block it, and stop. In an epic run, for the story the epic run picked, *An epic run stacks a story on its met blocker* decides instead. The first case of *Find the source of demand*, for an issue the run already has, SHALL make no blocker decision of its own, because the blocker read has decided. That case SHALL cover an issue the user named, and an issue the run picked or shaped. Its heading SHALL not say the user named it: whether the user named it matters only to the shape step. Each procedure returns a result, and the part that ran it decides what comes next, as *Each lets-go procedure returns a result* says. *Check the issue* holds the blocker read. For an idea, `lets-go` SHALL run that section's second case, described work with no issue: the search for an existing issue. It SHALL show the user the matches and ask, in either mode, whether one is the same work. A yes SHALL make that issue `<i>`. On a no, or when the case returns `no-match`, `lets-go` SHALL run the shape step for the idea. With no number and no idea, `lets-go` SHALL run that section's third case, `next`, as *lets-go takes one issue number or an idea* says. After a shape report that names a parent and stories, `lets-go` SHALL go on as an epic run on that parent, as *A shape step that files a parent goes on as an epic run* says. It SHALL not run that third case again for the report's stories. When *Claim* returns `taken`, `lets-go` SHALL go on as *A lost claim drops the issue, and three lost claims stop the run* says. When *Confirm the packet* returns `needs-shape`, `lets-go` SHALL go on as *Only an idea or a named issue goes to the shape step* says. When it returns `epic`, `lets-go` SHALL shape the epic when it is empty, as *An epic run shapes an empty epic first* says; stop when it is finished, as *A finished epic stops the run* says; shape it when its discovery stopped partway, as *An epic run finishes a stopped discovery before it builds* says; and otherwise start an epic run, as *An epic run starts on an epic with open stories* says. Beside the commands those sections hold, the parts before *Walk the step table* SHALL run only:

- `lets go questions`, run once when it reads the request, as *lets-go picks the question mode and says why* says;
- `gh repo view --json defaultBranchRef --jq .defaultBranchRef.name` and `git branch --show-current`, run once after it, to find the default branch and the current one;
- the blocker read above;
- the issue search of *lets-go takes one issue number or an idea*;
- `lets go shape-name`, run for each input whose shape step's name the run needs, as *The shape step shapes an idea or an unshaped issue* and *A stopped discovery resumes from its parent issue* say;
- `git branch --list <name>` and `git ls-remote --heads origin refs/heads/<name>`, to find the change's branch, and the fetch, switch and fast-forward above;
- `lets go records <name>`, run before the walk, after each `done` report, and after each `needs-input` report from any step but shape, as *lets-go walks the step table* and *A needs-input report is checked against the records* say. It makes the walk's reads of Git, GitHub and the change state, the reads of `lets-review-plan`'s *Check an earlier review* among them;
- the parent query of *A stopped discovery resumes from its parent issue*, and its read of the answers files, run for an idea; for an issue `#<i>` when the discovery maps have uncommitted edits before the shape step, as *lets-go commits the discovery map on the story's branch* says; for an epic with open sub-issues, as *An epic run finishes a stopped discovery before it builds* says; and for a `complete` issue whose `Input:` line names the issue itself, as *An epic run shapes an empty epic first* says;
- in an epic run only, the reads of *An epic run picks each story as next picks it*, the worktree commands and `lets sync` of *An epic run gives each story run a worktree of its own* and *An epic run reuses a story's clean worktree*, and the fetches and ancestry checks of *An epic run stacks a story on its met blocker*;
- the `git status --porcelain -uall -- openspec/discovery.md openspec/discovery` before the shape step and after *Claim*, and the commit of the discovery maps it lists, that *lets-go commits the discovery map on the story's branch* says. In an epic run, these include the copy into the story's worktree and the restore of the epic run's checkout that *An epic run commits the discovery map on the first story it claims* says.

No part SHALL be a step: the parts before the walk SHALL run no `lets delegate step` command of their own, beside *Run the shape step*, and SHALL produce no step report. The shape step that *Run the shape step* runs is a step, and has a report.

#### Scenario: The skill names the sections
- **WHEN** a reader reads `skills/lets-go/SKILL.md`
- **THEN** the reader finds *Find the source of demand*, *Confirm the packet*, *Route*, *Glossary preflight*, *Claim* and *Import the glossary checkpoint* as headings of `lets-go`. The reader also finds `gh repo view --json defaultBranchRef --jq .defaultBranchRef.name` and `lets backlog claim <i>`, no `gh issue view <i> --json createdAt`, no `gh project` and no `gh api graphql`, and no section named as `lets-build`'s

#### Scenario: A lost race on next
- **WHEN** `lets-go` ran alone, `next` picked #149, and *Claim* finds that #149 has an assignee
- **THEN** `lets-go` leaves #149 out, runs `lets backlog ready --exclude 149`, prints a new `Picked` line, and runs the blocker read, *Confirm the packet* and *Route* for the new issue

#### Scenario: The branch exists
- **WHEN** `lets-go` runs for #149 on the default branch, and `origin` has a branch `lets-go-chore`
- **THEN** `lets-go` does not run *Claim*, switches to `lets-go-chore`, fetches it, and walks the step table there

#### Scenario: A stale local branch
- **WHEN** the local branch `lets-go-chore` is two commits behind `origin/lets-go-chore`, and has no commit of its own
- **THEN** `lets-go` fast-forwards it before it reads the change state

#### Scenario: Claim fails
- **WHEN** the user named the issue, and *Claim* returns `taken` because someone else has it
- **THEN** `lets-go` says who has it and stops, and runs no step

#### Scenario: A blocked story on its own branch
- **WHEN** `lets-go` runs for #152, which #149 blocks and #149 is open, and the branch `lets-go-story` exists on `origin`
- **THEN** `lets-go` names #149 as an open blocker, switches to `lets-go-story`, and walks the step table there

#### Scenario: A blocked story with no branch
- **WHEN** `lets-go` runs for #152 on the default branch, #149 is open, and no branch `lets-go-story` exists locally or on `origin`
- **THEN** `lets-go` says #149 blocks it, and claims nothing

#### Scenario: A stacked story with an unresolved prerequisite
- **WHEN** `lets-go` runs for #152, which #149 blocks and #149 is open, the branch `lets-go-story` exists on `origin`, and #152's **Glossary handoff** names #150 as the owner of its definitions, and #150's pull request has not merged
- **THEN** `lets-go` names #149 as an open blocker, reports that #150 owns the definitions and has not merged, and stops, and runs no step

#### Scenario: The blocker rule comes before the call
- **WHEN** a reader reads *Check the issue* in `skills/lets-go/SKILL.md`
- **THEN** the reader finds `lets backlog item <i>` before the call to *Find the source of demand*, and that section's named-issue case no longer says `If an open issue blocks it, say so and stop`

#### Scenario: The search finds the same work
- **WHEN** the user runs `lets-go add a --quiet flag to lets sync`, the search finds `#181 lets-sync-quiet — lets sync takes a --quiet flag`, and the user says it is the same work
- **THEN** `lets-go` takes `#181` as `<i>`, runs no shape step for the idea, and goes on to the blocker read

#### Scenario: The search finds other work
- **WHEN** the search finds one issue and the user says it is not the same work
- **THEN** `lets-go` runs the shape step for the idea, and does not say to run `lets-shape`

#### Scenario: A packet with unread comments
- **WHEN** the user named #180, no branch for its change exists, and *Confirm the packet* returns `needs-shape` because it finds two comments after the watermark
- **THEN** `lets-go` runs the shape step for #180

#### Scenario: The pick names next
- **WHEN** the shape step reports an epic and three stories
- **THEN** `lets-go` goes on from the blocker read in *Check the issue* with the epic as `<i>`, and does not run its own `next` case for the three stories

#### Scenario: A branch made after the check
- **WHEN** *Check the issue* found no branch `lets-go-chore` for #149, and someone creates a local branch `lets-go-chore` before *Claim* creates it
- **THEN** *Claim* fails to create the branch, removes its assignment, sets #149's Status back to Todo and returns `branch-failed`, and `lets-go` shows the error and stops

#### Scenario: An epic run checks a started story out in a worktree
- **WHEN** an epic run on #278 picks #280, whose branch `epic-run-stacks` is on `origin` and is not checked out anywhere
- **THEN** `lets-go` does not run *Claim* or `git switch`, runs `git fetch origin epic-run-stacks`, then `git worktree add .workspace/lets-go/worktrees/epic-run-stacks epic-run-stacks`, and the epic run's checkout stays on the default branch

### Requirement: lets-go walks the step table
After *Set the question mode*, on the change's branch, `lets-go` SHALL run `lets go records <name>` from the repo root, once, before the walk. It SHALL act on what the command prints, in this order:

1. When the command exits non-zero, `lets-go` SHALL show the user its stderr, stop, and run no step.
2. When the `pull-request` key is `MERGED` or `CLOSED`, `lets-go` SHALL stop as *A closed pull request ends the run* says.
3. When the `disagreements` key is not empty, `lets-go` SHALL stop as *Records that disagree stop the run* says.

Then `lets-go` SHALL walk the step table from the top: plan, review plan, build contracts, test, build, review build. The step table SHALL have no row for shape: shape runs before the walk, in *Run the shape step*, and *Check the issue* prints its `Skipped shape` or `Done shape` line. At each row, the row's step SHALL be done when the `done` key of the command's latest output maps the row's *Step* key to `true`, and not done when it maps it to `false`. `lets-go` SHALL not run `git status`, `gh pr view` or `openspec instructions apply` to decide whether a step is done, and SHALL not restate a done test: *go-records* says each one. The step table SHALL not restate one either. A done step SHALL print its line, as *A skipped step's line carries its evidence and date* says, and run no command. An unfinished step SHALL run, as *Each step runs through lets delegate step* says. Its report SHALL be read as *A run ends on done, failed, or a repeated question* says. After a `done` report, the walk SHALL run `lets go records <name>` again and check the report, as *A done report is checked against its record* says, and go on to the next row only when the check passes. After a `needs-input` report, it SHALL run the command again and check the report, as *A needs-input report is checked against the records* says. The rows after it SHALL use that newer output, because the step changed the records they read. A row that is done reads the latest output and runs the command no more: no step has run since that output.

#### Scenario: A branch with no change
- **WHEN** `lets go records lets-go-chore` exits 0 with `"disagreements":[]`, `"pull-request":null` and `done` mapping every step to `false`
- **THEN** the first step the walk runs is plan, and `lets-go` prints only the shape skip line before it

#### Scenario: A plan in progress
- **WHEN** the change state is `blocked`, so `lets go records lets-go-chore` maps `plan` to `false`
- **THEN** the first step the walk runs is plan

#### Scenario: A name that ends another change's name
- **WHEN** the change is `go-chore`, the archive holds `2026-11-04-lets-go-chore` and no folder `<YYYY-MM-DD>-go-chore`, and `lets go records go-chore` maps `plan` to `false`
- **THEN** the first step the walk runs for `go-chore` is plan

#### Scenario: A ready plan
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `done` maps `plan` to `true` and the other steps to `false`
- **THEN** `lets-go` prints the shape and plan skip lines, runs review plan, runs `lets go records lets-go-chore` again after review plan reports `done`, and runs build contracts when that output maps `build-contracts` to `false`

#### Scenario: Every task ticked
- **WHEN** `done` maps `plan`, `review-plan`, `build-contracts`, `test` and `build` to `true`, and `review-build` to `false`
- **THEN** `lets-go` prints six skip lines, then runs review build

#### Scenario: An archived change
- **WHEN** `done` maps every step to `true`, and `disagreements` is `[]`
- **THEN** `lets-go` prints a skip line for each of the six rows, and runs no step

#### Scenario: A built change whose review is missing
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `done` maps `plan`, `build-contracts`, `test` and `build` to `true`, and `review-plan` and `review-build` to `false`
- **THEN** `lets-go` prints the shape and plan skip lines, runs review plan, prints a `Skipped build contracts:` line, a `Skipped test:` line and `Skipped build: every task is ticked, last task commit <date> (<sha>).` with the records of the output after review plan's `done` report, and runs review build

#### Scenario: A review round adds a task
- **WHEN** the output before the walk mapped `build` to `true`, the review plan step ran in this run, and its `REVISE` round added an unticked task to `tasks.md` before its `APPROVE`, so the output after its `done` report maps `build-contracts` and `test` to `true` and `build` to `false`
- **THEN** `lets-go` runs build instead of printing `Skipped build:`

#### Scenario: An unknown change state
- **WHEN** `lets go records lets-go-chore` exits 4, and its stderr names the state `no_tasks` and holds the CLI's `instruction`
- **THEN** `lets-go` shows that stderr, stops, and runs no step

#### Scenario: The walk runs no done test itself
- **WHEN** a reader reads *Walk the step table*
- **THEN** the reader finds `lets go records <name>`, and does not find `gh pr view <name> --json number,url,state,isDraft,body` or `openspec instructions apply`

#### Scenario: The step table has no done column
- **WHEN** a reader reads the step table of `lets-go`
- **THEN** its header has no *Done when* column

#### Scenario: A change that needs a contracts round
- **WHEN** `done` maps `plan` and `review-plan` to `true`, and `build-contracts`, `test`, `build` and `review-build` to `false`
- **THEN** `lets-go` prints the shape, plan and review plan skip lines, runs build contracts, runs `lets go records lets-go-chore` again after its `done` report, and runs test when that output maps `build-contracts` to `true` and `test` to `false`

#### Scenario: A change that needs a test step
- **WHEN** `done` maps `plan`, `review-plan` and `build-contracts` to `true`, and `test`, `build` and `review-build` to `false`
- **THEN** `lets-go` prints the shape, plan, review plan and build contracts skip lines, runs test, runs `lets go records lets-go-chore` again after its `done` report, and runs build when that output maps `test` to `true` and `build` to `false`

#### Scenario: The walk names the needs-input check
- **WHEN** a test reads the *Walk the step table* section of `skills/lets-go/SKILL.md`, with each line break read as a space
- **THEN** the section names the `needs-input` report where it says that the walk runs `lets go records <name>` again after a step's report

### Requirement: A skipped step's line carries its evidence and date
Each done step SHALL print one line when the walk reaches its row, in step order. When the walk settles a row as done before this run, `lets-go` SHALL fill the row's Skip line from the record under the row's *Step* key, in the latest output of `lets go records <name>`: `<date>` from the record's `date`, `<sha>` from its `commit`, `<pr>` from its `pr` and `<verdict>` from its `verdict`. The latest output is the one from before the walk, or from after the last `done` or `needs-input` report, so it holds the records as they are when the walk reaches the row. It SHALL not run `git log`, or cut a section out of the pull request's body, to fill a Skip line. The step table names each step's record. The lines and their records are:

- Plan: `Skipped plan: the plan is ready, tasks.md committed <date> (<sha>).`, from the `plan` record, the commit that added `openspec/changes/<name>/tasks.md`.
- Review plan: `Skipped review plan: the Plan review in pull request #<pr> says <verdict> for <sha>, committed <date>.`, from the `review-plan` record, as *Review plan runs as a step, or is not in the route* says. On `lets-minimal` the line is `Skipped review plan: not in the lets-minimal route.`, and `lets-go` reads no record for it.
- Build contracts: `Skipped build contracts: contracts committed <date> (<sha>).`, from the `build-contracts` record, the newest commit with a `Lets-Step: build-contracts` trailer since the plan last changed. When that record is `null`, the row is done without a contracts round on record, and `lets-go` prints a fixed line and fills nothing: `Skipped build contracts: every task is ticked, and no contracts round is on record since the plan last changed.` when the same output maps `build` to `true`, and `Skipped build contracts: the delta specs add, change or remove no requirement.` when it maps `build` to `false`.
- Test: `Skipped test: failing tests committed <date> (<sha>).`, from the `test` record, the newest commit with a `Lets-Step: test` trailer after the contracts commit, or, when the `build-contracts` record is `null`, since the plan last changed, as for a bug whose change needs no contracts round. When that record is `null`, the row is done without a test step on record, and `lets-go` prints a fixed line and fills nothing: `Skipped test: every task is ticked, and no test step is on record since the contracts round.` when the same output maps `build` to `true`, and `Skipped test: no test step is due: the delta specs add, change or remove no requirement, or a task is already ticked.` when it maps `build` to `false`.
- Build: `Skipped build: every task is ticked, last task commit <date> (<sha>).`, from the `build` record, the last commit that changed `openspec/changes/<name>/tasks.md`.
- Review build: `Skipped review build: archived <date> (<sha>); pull request #<pr> is ready for review.`, from the `review-build` record, the commit that added the archive folder's `tasks.md`, and the pull request. The line is the same on every flow.

The record of plan and of build SHALL be the same after archive as before, as *go-records* says. A `null` record for a row that is done, other than build contracts and test, is a disagreement that the command reports, as *Records that disagree stop the run* says, so the walk stops before it reaches the row. The shape line is set by its own requirement.

#### Scenario: A skipped propose
- **WHEN** commit `2bbc7d0` of 2026-11-03 added `openspec/changes/lets-go-chore/tasks.md`, so `lets go records lets-go-chore` prints the `plan` record `{"commit":"2bbc7d0","date":"2026-11-03"}`
- **THEN** `lets-go` prints `Skipped plan: the plan is ready, tasks.md committed 2026-11-03 (2bbc7d0).`

#### Scenario: A skipped apply
- **WHEN** the last commit that modified `openspec/changes/lets-go-chore/tasks.md` is `3222c70` of 2026-11-03, so the `build` record is `{"commit":"3222c70","date":"2026-11-03"}`
- **THEN** `lets-go` prints `Skipped build: every task is ticked, last task commit 2026-11-03 (3222c70).`

#### Scenario: A skipped apply review
- **WHEN** commit `1d253bd` of 2026-11-04 added `openspec/changes/archive/2026-11-04-lets-go-chore/tasks.md`, pull request #167 is open and not a draft, and the `review-build` record is `{"commit":"1d253bd","date":"2026-11-04","pr":167}`
- **THEN** `lets-go` prints `Skipped review build: archived 2026-11-04 (1d253bd); pull request #167 is ready for review.`

#### Scenario: A rebased branch
- **WHEN** the branch was rebased after the last task commit, so its committer date is today
- **THEN** the build skip line's date is the `build` record's `date`, the commit's author date, not today

#### Scenario: A skipped review build on the minimal flow
- **WHEN** `openspec/config.yaml` says `schema: lets-minimal`, `lets go records lets-go-chore` maps every step to `true` with `"disagreements":[]`, and the `review-build` record is `{"commit":"1d253bd","date":"2026-11-04","pr":167}`
- **THEN** `lets-go` prints the same `Skipped review build:` line, and no disagreement

#### Scenario: Each row reads the records again
- **WHEN** the walk settles plan as done, then runs the review plan step in this run, then settles build as done
- **THEN** `lets-go` runs `lets go records <name>` twice, before the walk and after review plan's `done` report, fills the build line from the second output, and runs no `git log` command for either line

#### Scenario: The command fails
- **WHEN** `lets go records lets-go-chore` exits 4 before the walk, with `lets go: gh pr view: HTTP 502` on stderr
- **THEN** `lets-go` shows that stderr, stops, and runs no step

#### Scenario: A skipped contracts round
- **WHEN** `lets go records lets-go-chore` maps `build-contracts` to `true` and prints the `build-contracts` record `{"commit":"5e1f0aa","date":"2026-12-11"}`
- **THEN** `lets-go` prints `Skipped build contracts: contracts committed 2026-12-11 (5e1f0aa).`

#### Scenario: A change with no requirement to build contracts for
- **WHEN** `lets go records lets-go-chore` maps `build-contracts` to `true` and `build` to `false`, and the `build-contracts` record is `null`
- **THEN** `lets-go` prints `Skipped build contracts: the delta specs add, change or remove no requirement.`

#### Scenario: A change built before contracts rounds existed
- **WHEN** `lets go records lets-go-chore` maps `build-contracts` and `build` to `true`, and the `build-contracts` record is `null`
- **THEN** `lets-go` prints `Skipped build contracts: every task is ticked, and no contracts round is on record since the plan last changed.`

#### Scenario: A test commit on record
- **WHEN** `lets go records lets-go-chore` maps `test` to `true` and prints the `test` record `{"commit":"9c0ffee","date":"2026-12-12"}`
- **THEN** `lets-go` prints `Skipped test: failing tests committed 2026-12-12 (9c0ffee).`

#### Scenario: No test step due
- **WHEN** `lets go records lets-go-chore` maps `test` to `true` and `build` to `false`, and the `test` record is `null`
- **THEN** `lets-go` prints `Skipped test: no test step is due: the delta specs add, change or remove no requirement, or a task is already ticked.`

#### Scenario: Every task ticked with no test commit
- **WHEN** `lets go records lets-go-chore` maps `test` and `build` to `true`, and the `test` record is `null`
- **THEN** `lets-go` prints `Skipped test: every task is ticked, and no test step is on record since the contracts round.`

#### Scenario: A bug's test commit with no contracts round
- **WHEN** `lets go records lets-go-bug` maps `build-contracts` and `test` to `true`, prints a `null` `build-contracts` record, and prints the `test` record `{"commit":"9c0ffee","date":"2026-12-12"}`
- **THEN** `lets-go` prints `Skipped build contracts: the delta specs add, change or remove no requirement.` and `Skipped test: failing tests committed 2026-12-12 (9c0ffee).`

### Requirement: A story run's child ends with one step report
A story run's child SHALL end its session with one step report, as the story prompt says, and SHALL print no pull request URL and no epic line in place of it:

- When the walk ends with every row done, it SHALL end with a `done` report whose first evidence line is `pull request #<pr>: <pr-url>`, the change's pull request.
- When a step fails, including a `done` report that its record does not bear out and a `needs-input` report that the records do not bear out, as *A needs-input report is checked against the records* says, it SHALL end with a `failed` report whose reason is `failed at <step name>: <reason>`, with the step's name in plain words, as its `Failed` line names it.
- At any other stop of the walk, such as records that disagree, a pull request that is merged or closed, a settled question asked again, or a `lets delegate step run` exit code that stops the walk, it SHALL end with a `failed` report whose reason is `stopped: <reason>`, where the reason is what the stop says.

#### Scenario: Every step done
- **WHEN** the child's review build step reports `done`, and its record shows the pull request #301 ready for review
- **THEN** the child ends with a `done` report whose first evidence line is `pull request #301: <pr-url>`

#### Scenario: Every step done before the child started
- **WHEN** every row of the walk is done when the child reads it
- **THEN** the child prints the five `Skipped` lines, and ends with a `done` report whose first evidence line names the pull request

#### Scenario: A failed build
- **WHEN** the build step reports `failed` with the reason `tests fail on main`
- **THEN** the child ends with a `failed` report whose reason is `failed at build: tests fail on main`

#### Scenario: Records that disagree
- **WHEN** the child finds an archive folder and `openspec/changes/<name>/` both present
- **THEN** the child ends with a `failed` report whose reason starts `stopped: `

#### Scenario: A needs-input report that the records do not bear out
- **WHEN** the plan step reports `needs-input`, and `lets go records lets-go-chore` then maps `plan` to `true` under `done`
- **THEN** the child ends with a `failed` report whose reason is `failed at plan: the step reported needs-input, but lets go records lets-go-chore says it is done`

#### Scenario: The story run reference names the needs-input report
- **WHEN** a test reads the *End the story run* section of `skills/lets-go/references/story-run.md`, with each line break read as a space
- **THEN** its bullet for a failed step names a `needs-input` report that the records do not bear out, beside the `done` report

### Requirement: A story run's child passes its steps' questions up
A story run's child SHALL answer no step's question, at either question mode. When a step reports `needs-input`, the child SHALL first check the report against the records, as *A needs-input report is checked against the records* says, and end as that requirement says when the check fails. Then it SHALL apply the settled-question stop of *Relay the questions*, and end with a `failed` report whose reason is `stopped: the <step name> session asked a settled question again` when it stops there. Otherwise it SHALL append one line to `.workspace/lets-go/<session>-rounds.txt`, and count the step's rounds in this story run as the lines in that file. It SHALL end with a `needs-input` report that holds the step's questions, in the step's order, each with the step's `recommendation` when it has one. From the step's sixth round, each question SHALL also hold `ask: true`.

When the story prompt ends with an `## Answers` section, the child SHALL give those answers to the step they answer: at the first row of the walk that is not done, when that step's `.workspace/lets-go/<session>-report.json` holds a `needs-input` report, it SHALL append each answer pair whose question is one of that report's questions to `.workspace/lets-go/<session>-answers.yaml`, as *Relay the questions* writes pairs, then run the step with `--answers-file` that file, in place of the row's *Not done* action, and read its report. Before it writes any pair, it SHALL check that report. When the report is not `needs-input`, or a pair matches no question of that report, the child SHALL write nothing, run no step, and end with a `failed` report whose reason is `stopped: the answers match no question the <step name> session asked`. A stop reason SHALL say "the <step name> session", never "the <step name> step": `<step name>` can be build contracts, which is a build round and not a step.

#### Scenario: A question with a recommendation at auto
- **WHEN** the story prompt says the question mode is `auto`, and the plan step reports `needs-input` with one question that has a recommendation
- **THEN** the child answers nothing, appends a line to `.workspace/lets-go/<name>-plan-rounds.txt`, and ends with a `needs-input` report holding that question and its recommendation, with no `ask`

#### Scenario: The sixth round
- **WHEN** `.workspace/lets-go/<name>-plan-rounds.txt` holds five lines, and the plan step reports `needs-input` again
- **THEN** the child ends with a `needs-input` report each of whose questions holds `ask: true`

#### Scenario: The answers reach the step
- **WHEN** the child starts with a story prompt whose `## Answers` section holds the answer to `Which schema?`, plan is the first row not done, and `.workspace/lets-go/<name>-plan-report.json` holds a `needs-input` report asking `Which schema?`
- **THEN** the child appends that pair to `.workspace/lets-go/<name>-plan-answers.yaml`, and runs the plan step with `--answers-file .workspace/lets-go/<name>-plan-answers.yaml`

#### Scenario: Answers to no open question
- **WHEN** the story prompt's `## Answers` section answers `Which schema?`, and the plan step's last report asked only `Do you confirm the ledger?`
- **THEN** the child runs no step, and ends with a `failed` report whose reason is `stopped: the answers match no question the plan session asked`

#### Scenario: A settled question asked again
- **WHEN** the plan step's `needs-input` report asks a question whose exact text is in `.workspace/lets-go/<name>-plan-answers.yaml`
- **THEN** the child ends with a `failed` report whose reason is `stopped: the plan session asked a settled question again`, and passes no question up

#### Scenario: A settled question asked again in the contracts round
- **WHEN** the contracts round's `needs-input` report asks a question whose exact text is in `.workspace/lets-go/<name>-build-contracts-answers.yaml`
- **THEN** the child ends with a `failed` report whose reason is `stopped: the build contracts session asked a settled question again`

### Requirement: lets-go runs a dispute round for a disputed test
When the code round reports `needs-input`, `lets-go` SHALL first check the report against the records, as *A needs-input report is checked against the records* says, and run no dispute round when the check fails. Then it SHALL apply the settled-question stop of *A run ends on done, failed, or a repeated question*. Then, before it relays any question, it SHALL take each question that holds a `dispute` field, in the report's order, and run a dispute round for it. It SHALL do this at either question mode. It SHALL never ask the user such a question before its round, and never answer it with a recommendation. *lets-go relays a needs-input report in auto mode* and *lets-go relays a needs-input report in ask mode* relay only the questions that remain after the rounds.

For each such question, `lets-go` SHALL:

1. Write the question's text to `.workspace/lets-go/<name>-test-dispute.md`.
2. Write the prompt with `lets go step-prompt --for test`, with the run's values for the test step and `--dispute-file .workspace/lets-go/<name>-test-dispute.md`, to `.workspace/lets-go/<name>-test-dispute-prompt.md`, as *Run a step* writes a prompt.
3. Print `Dispute round: the build step disputes <test> in <file>; sending it to the test writer.`, where `<test>` and `<file>` come from the question's `dispute` field.
4. Run the session as *Run a step* runs the test step, with `--for test`, `--name <name>-test-dispute` and that prompt file, and with no `--answers-file`. The exit 3 and other exit-code rules of *Run a step* SHALL apply.

From the code round's sixth `needs-input` report in a run, `lets-go` SHALL run no dispute round: a question that holds a `dispute` field SHALL go to the user, as every other question of that report does. A `dispute` field on a question from any step other than the code round SHALL be ignored.

#### Scenario: A disputed test at auto
- **WHEN** the question mode is `auto`, and the code round of `lets-go-story` reports `needs-input` with one question whose `dispute` holds `test: records print the plan key` and `file: tests/go/records.test.ts`
- **THEN** `lets-go` asks the user nothing, prints `Dispute round: the build step disputes records print the plan key in tests/go/records.test.ts; sending it to the test writer.`, and runs `lets delegate step run --for test --name lets-go-story-test-dispute` with the prompt file `.workspace/lets-go/lets-go-story-test-dispute-prompt.md`

#### Scenario: A disputed test at ask
- **WHEN** the question mode is `ask`, and the code round reports `needs-input` with one question that holds a `dispute` field
- **THEN** `lets-go` asks the user nothing before the round, and runs the dispute round as it does at `auto`

#### Scenario: A disputed test and another question
- **WHEN** the code round reports `needs-input` with a question about an unnamed requirement first, and a question that holds a `dispute` field second
- **THEN** `lets-go` runs the dispute round first, and asks the user the question about the unnamed requirement after the round ends

#### Scenario: The sixth report
- **WHEN** the code round reports `needs-input` for the sixth time in this run, with one question that holds a `dispute` field
- **THEN** `lets-go` runs no dispute round, and asks the user that question
