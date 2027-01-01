## ADDED Requirements

### Requirement: lets-go starts the assignment record before its first assignment
Outside a story run's child, *Read the request* SHALL start the run's assignment record once it has the goal, before *Check the issue* or *Start from an idea*: `<goal>` is `<i>` when the table of *Read the request* found an issue, the epic's key included, or `<shape-name>` for an idea. It SHALL run `lets go assignments '<goal>' --start`. When its `running` list is not empty, a delegate of an earlier run on the goal still works: `lets-go` SHALL run `lets go assignments '<goal>' --wait --timeout-minutes 5`, and run it again while it exits 6, and SHALL give out no work before it exits 0. When either command exits with any other non-zero code, `lets-go` SHALL show its stderr and stop, claiming nothing and running no step. A story run's child SHALL run neither command: its sessions go into its coordinator's record. An epic run's pick of a story SHALL NOT start the record again.

#### Scenario: A named issue
- **WHEN** the user runs `lets-go #442`, and `lets go request` gives `request: issue` with the key `442`
- **THEN** `lets-go` runs `lets go assignments '442' --start` before *Check the issue*

#### Scenario: An idea
- **WHEN** the request is an idea whose `<shape-name>` is `idea-add-a-quiet-flag-1a2b3c4d`
- **THEN** `lets-go` runs `lets go assignments 'idea-add-a-quiet-flag-1a2b3c4d' --start` before *Start from an idea*

#### Scenario: A child of an earlier run still works
- **WHEN** `lets go assignments '432' --start` lists `assignment-record-story` in `running`, and the first `--wait` exits 6
- **THEN** `lets-go` runs `lets go assignments '432' --wait --timeout-minutes 5` again, and gives out no work until it exits 0

#### Scenario: A story run's child
- **WHEN** the request starts with `You run a story run of a lets-go epic run:`
- **THEN** the session runs no `lets go assignments`

### Requirement: lets-go closes the assignment record at the end of the run
*End of the run* SHALL run `lets go assignments '<goal>' --end` once, after it prints the pull request's URL or the epic run's lines, so that a later run on the goal settles no step from this one. A run that stops before *End of the run* SHALL NOT close the record: the run is unfinished, and a new run goes on from it. A story run's child SHALL NOT close it.

#### Scenario: A finished run
- **WHEN** review build reports `done` for #442, and the loop is over
- **THEN** `lets-go` prints the pull request's URL, then runs `lets go assignments '442' --end`

#### Scenario: A stop
- **WHEN** the build step of #442 reports `failed`
- **THEN** `lets-go` prints `Failed build:` and runs no `lets go assignments '442' --end`

### Requirement: An epic run reads its children from the assignment record
*Wait for the wave* SHALL read the children it waits for from `lets go assignments '<goal>'`: a child to wait for is an object of `assignments` whose `role` is `story`, that is the last object with its `session`, whose `state` is `running`, `ended` or `lost`, and whose story has a `line` of `null` in the `stories` of the last epic call. Each object of `handed-back` whose `role` is `story` is a story whose child could not start, which the epic run walks, in the order of that list. It SHALL pass one `--name` for each child to wait for to `lets delegate step wait`, in the order of `assignments`. A child that ends while the epic run acts on another child SHALL stay a child to wait for until an epic call settles its story. No file of `lets-go` SHALL write or read `.workspace/lets-go/epic-<parent>-children.txt`, and no file SHALL hold a `grep`, `echo` or `: >` command for a list of children.

#### Scenario: Two children run
- **WHEN** `lets go assignments '278'` lists `epic-run-stacks-story` and `epic-run-failures-story` in `running`, each with `"role":"story"`, and `epic-run-stacks-plan` with `"role":"plan"`
- **THEN** the epic run runs `lets delegate step wait --timeout-minutes 5 --name epic-run-stacks-story --name epic-run-failures-story`

#### Scenario: A child that ends while the epic run acts on another
- **WHEN** `lets delegate step wait` names `epic-run-stacks-story`, and `epic-run-failures-story` ends with exit 0 while the epic run settles the story of `epic-run-stacks-story`
- **THEN** the next wait passes `--name epic-run-failures-story`, which `lets delegate step wait` names at once, and the epic run settles the story of `epic-run-failures-story` from its report

#### Scenario: A child that could not start
- **WHEN** `lets delegate step wait` names `epic-run-skeleton-story` with exit 3, and no other child runs
- **THEN** `lets go assignments '278'` lists `epic-run-skeleton-story` in `handed-back`, and the epic run walks #279's steps in its own session

#### Scenario: No children file
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds no `epic-<parent>-children.txt`

## MODIFIED Requirements

### Requirement: lets-go gives out the work that is due
After *Set the question mode*, on the change's branch, `lets-go` SHALL run `lets go records <name>` from the repo root, once, before the first assignment. It SHALL act on what the command prints, in this order:

1. When the command exits non-zero, `lets-go` SHALL show the user its stderr, stop, and run no step.
2. When the `pull-request` key is `MERGED` or `CLOSED`, `lets-go` SHALL stop as *A closed pull request ends the run* says.
3. When the `disagreements` key is not empty, `lets-go` SHALL stop as *Records that disagree stop the run* says.

Then `lets-go` SHALL go through the entries of the `steps` key of the latest output, in their order, and pass over each entry whose step already has a line in this run, a `Skipped` line or a `Done` line, and each entry whose `settled` is `true`, printing no line for it: an earlier run on the same goal settled that step, as *go-records* says. For an entry whose `done` is `true`, it SHALL print the entry's `line`, as *lets-go prints a done step's line as lets go records gives it* says. At the first entry whose `done` is `false`, it SHALL give the step to a delegate, as *Each step runs through lets delegate step* says, with the entry's `step` as `<step>`, its `for` as `<for>` and its `session` as `<session>`. It SHALL read the step's report as *A run ends on done, failed, or a repeated question* says. After a `done` report, it SHALL run `lets go records <name>` again and check the report, as *A done report is checked against its record* says. When that check passes, it SHALL print the step's `Done` line and go through the entries of that newer output from the first entry again, because the step changed the records. After a `needs-input` report, it SHALL run the command again and check the report, as *A needs-input report is checked against the records* says. When that check passes, that newer output becomes the latest output, and `lets-go` SHALL act on the questions as that requirement says: relay them, or in a story run's child, pass them up. It SHALL not go through the entries again until the step's next round reports. The loop SHALL end when every entry has a line in this run or is settled.

The latest output is the one from before the first assignment, or the one from after the last `done` or `needs-input` report. `lets-go` SHALL make no other read to decide which step is due or what a line says. It SHALL not run `git status`, `gh pr view` or `openspec instructions apply` to decide whether a step is done, and SHALL not restate a done test: *go-records* says each one. `lets-go` SHALL hold no table of the steps and no list of their order: the order of the entries is the order of the steps. An entry whose step already has a line in this run, or whose `settled` is `true`, SHALL never run again while the run on the goal is unfinished, even when a later output says that it is not done. So a run gives out the same steps, in the same order, as the walk of the step table did. The loop SHALL be the part *Give out the work* of `skills/lets-go/SKILL.md`. For review plan, `lets go records` applies *Check an earlier review* in the `lets-review-plan` skill, so the loop SHALL not apply that rule itself.

#### Scenario: A branch with no change
- **WHEN** `lets go records lets-go-chore` exits 0 with `"disagreements":[]`, `"pull-request":null` and every entry of `steps` with `"done":false`
- **THEN** the first step `lets-go` gives out is plan, with `--for plan` and `--name lets-go-chore-plan`, and `lets-go` prints only the shape skip line before it

#### Scenario: A ready plan
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and the entries of `steps` say `"done":true` for plan and `"done":false` for the other steps
- **THEN** `lets-go` prints the shape line and plan's `line`, gives out review plan, runs `lets go records lets-go-chore` again after review plan reports `done`, and gives out build contracts when that output's entry for build contracts says `"done":false`

#### Scenario: Every task ticked
- **WHEN** the entries of `steps` say `"done":true` for plan, review plan, build contracts, test and build, and `"done":false` for review build
- **THEN** `lets-go` prints the shape line and five `line` values, then gives out review build

#### Scenario: An archived change
- **WHEN** every entry of `steps` says `"done":true`, and `disagreements` is `[]`
- **THEN** `lets-go` prints the shape line and the `line` of each of the six entries, in their order, and gives out no step

#### Scenario: A built change whose review is missing
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and the entries of `steps` say `"done":true` for plan, build contracts, test and build, and `"done":false` for review plan and review build
- **THEN** `lets-go` prints the shape line and plan's `line`, gives out review plan, then prints the `line` of build contracts, test and build from the output after review plan's `done` report, and gives out review build

#### Scenario: A lets-minimal change keeps the order of its lines
- **WHEN** the change's `.openspec.yaml` says `schema: lets-minimal`, and before the first assignment the entries of `steps` say `"done":false` for plan and `"done":true` for review plan
- **THEN** `lets-go` gives out plan first, prints `Done plan:` after its checked `done` report, and only then prints review plan's `line`, `Skipped review plan: not in the lets-minimal route.`

#### Scenario: A review round adds a task
- **WHEN** the output before the first assignment said `"done":true` for build, the review plan step ran in this run, and its `REVISE` round added an unticked task to `tasks.md`, so the output after its `done` report says `"done":true` for build contracts and test and `"done":false` for build
- **THEN** `lets-go` gives out build, and prints no `line` for build

#### Scenario: A step that a later step undoes
- **WHEN** `lets-go` printed `Done review plan:` in this run, the build step then reports `done`, and the output after it says `"done":false` for review plan and for review build, and `"done":true` for build
- **THEN** `lets-go` prints `Done build:`, passes over review plan because it has a line in this run, and gives out review build

#### Scenario: An unknown change state
- **WHEN** `lets go records lets-go-chore` exits 4, and its stderr names the state `no_tasks` and holds the CLI's `instruction`
- **THEN** `lets-go` shows that stderr, stops, and gives out no step

#### Scenario: The loop runs no done test itself
- **WHEN** a reader reads *Give out the work*
- **THEN** the reader finds `lets go records <name>` and the `steps` key, and does not find `gh pr view <name> --json number,url,state,isDraft,body` or `openspec instructions apply`

#### Scenario: The loop names the needs-input check
- **WHEN** a test reads the *Give out the work* section of `skills/lets-go/SKILL.md`, with each line break read as a space
- **THEN** the section names the `needs-input` report where it says that the loop runs `lets go records <name>` again after a step's report

#### Scenario: The loop names the latest output
- **WHEN** a test reads the *Give out the work* section of `skills/lets-go/SKILL.md`, with each line break read as a space
- **THEN** it says that the latest output of `lets go records <name>` is the one from before the first assignment, or the one from after the last `done` or `needs-input` report

#### Scenario: A new run passes over a step an earlier run settled
- **WHEN** an earlier run on #442 printed `Done review plan:` and stopped during build, and in the new run the output before the first assignment says `"done":false` and `"settled":true` for review plan, `"done":true` for plan, build contracts and test, and `"done":false` for build
- **THEN** `lets-go` prints the `line` of plan, build contracts and test, prints no line for review plan, and gives out build
