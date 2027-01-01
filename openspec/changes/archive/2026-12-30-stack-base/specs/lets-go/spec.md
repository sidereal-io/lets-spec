## MODIFIED Requirements

### Requirement: Records that disagree stop the run
When the records disagree, `lets-go` SHALL print `Records disagree:` and what it found, say what to fix by hand, and stop before any step. It SHALL repair nothing. `lets-go` SHALL find a disagreement in one of two ways:

- the local branch and `origin/<name>` have diverged, which `lets go enter` finds and stops on with `diverged`;
- `lets go records <name>` prints an entry under its `disagreements` key, for one of the rows `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review` and `null-record`, as *go-records* says.

For each entry, `lets-go` SHALL print the entry's `found`, and the fix by hand that `references/records.md` gives for the entry's `row`. `references/records.md` SHALL give one fix for each of the six rows, under the row's name, and one for the diverged branch. `lets-go` SHALL not restate when a row matches. The fix for `brainstorm-without-pull-request` SHALL say to push the branch and open the draft pull request with the `reference` field of `lets backlog item <i>` on its own line in the description. For a stacked story it SHALL also say to open the pull request on the blocker's branch as its base, and to put the line `Stacked on #<blocker-pr>; merge that first.` on its own line after the reference, and that the base and that line come from the blocker's pull request. It SHALL say where to find that blocker's branch and pull request: in an epic run, the `Stacks on #<blocker>: <blocker-branch>, pull request #<blocker-pr>.` line that the epic run printed for the story; in a story run's child, the `## Stack` section of the story prompt. It SHALL say that outside an epic run the base is the default branch, unless the user stacked the branch by hand on a blocker's branch; then the base is that branch, and the `Stacked on` line names the open pull request of that branch. It SHALL name no `Closes #`.

#### Scenario: A dirty tree
- **WHEN** `lets go records lets-go-chore` prints the entry `{"row":"dirty-tree","found":"skills/lets-go/SKILL.md"}`
- **THEN** `lets-go` prints `Records disagree:`, names `skills/lets-go/SKILL.md`, says to commit or discard it, and runs no step

#### Scenario: A diverged branch
- **WHEN** the local branch `lets-go-chore` and `origin/lets-go-chore` each have a commit the other lacks
- **THEN** `lets go enter` stops with `diverged`, and `lets-go` prints `Records disagree:`, says the branch and `origin` have diverged, and runs no step

#### Scenario: Archived, but the pull request is a draft
- **WHEN** `lets go records lets-go-chore` prints the entry `{"row":"archive-not-ready","found":"isDraft: true"}`
- **THEN** `lets-go` prints `Records disagree:`, names `isDraft: true`, says to mark the pull request ready as `lets-review-build` does or revert the archive commit, and runs no step

#### Scenario: A committed brainstorm with no pull request
- **WHEN** `lets go records lets-go-chore` prints the entry `{"row":"brainstorm-without-pull-request","found":"openspec/changes/lets-go-chore/brainstorm.md"}`
- **THEN** `lets-go` prints `Records disagree:`, names the path, prints the fix that `references/records.md` gives for `brainstorm-without-pull-request`, and runs no step

#### Scenario: A read that finds no commit
- **WHEN** `lets go records lets-go-chore` prints the entry `{"row":"null-record","found":"plan"}`
- **THEN** `lets-go` prints `Records disagree:`, names the `plan` record of `lets go records lets-go-chore`, and runs no step

#### Scenario: Two disagreements
- **WHEN** `lets go records lets-go-chore` prints a `dirty-tree` entry and a `change-and-archive` entry
- **THEN** `lets-go` prints `Records disagree:`, names what each entry found with its fix, and runs no step

#### Scenario: No review plan record on the minimal flow
- **WHEN** the change's `.openspec.yaml` says `schema: lets-minimal`, and `lets go records lets-go-chore` prints `"review-plan":null`, maps `review-plan` to `true` under `done`, and prints `"disagreements":[]`
- **THEN** `lets-go` prints `Skipped review plan: not in the lets-minimal route.`, and no `Records disagree:` line

#### Scenario: A new branch with no pull request
- **WHEN** `lets go records lets-go-chore` prints `"disagreements":[]` and `"pull-request":null`, and maps every step to `false`
- **THEN** `lets-go` prints no disagreement, and the first step the walk runs is plan

#### Scenario: A built change with no plan review
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `lets go records lets-go-chore` prints `"disagreements":[]` and maps `plan` and `build` to `true` and `review-plan` to `false`
- **THEN** `lets-go` prints no `Records disagree:` line, and runs review plan as *lets-go gives out the work that is due* says

#### Scenario: An archived change on the minimal flow
- **WHEN** `openspec/config.yaml` says `schema: lets-minimal`, the archive folder exists, the pull request is ready for review with no `Code review` section, and `lets go records lets-go-chore` prints `"disagreements":[]`
- **THEN** `lets-go` prints no disagreement, and runs no step

#### Scenario: An archived change with no plan review
- **WHEN** `lets go records lets-go-chore` prints the entry `{"row":"archive-without-plan-review","found":"no Plan review section"}`
- **THEN** `lets-go` prints `Records disagree:`, says the pull request has no Plan review section, and runs no step

#### Scenario: An archived change on the standard flow with no code review
- **WHEN** `lets go records lets-go-chore` prints the entry `{"row":"archive-not-ready","found":"no Code review section"}`
- **THEN** `lets-go` prints `Records disagree:`, says the pull request has no Code review section, and runs no step

#### Scenario: Each row has a fix
- **WHEN** a reader reads `references/records.md`
- **THEN** the reader finds `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review` and `null-record`, each with what to fix by hand, and a fix for a diverged branch

#### Scenario: The fix for a brainstorm with no pull request
- **WHEN** a reader reads the `brainstorm-without-pull-request` row of `references/records.md`
- **THEN** its fix names `lets backlog item` and the `reference` field, holds `Stacked on #<blocker-pr>; merge that first.` and names the blocker's pull request, and it names no `Closes #`

#### Scenario: Where a stacked story's base comes from
- **WHEN** a reader reads the `brainstorm-without-pull-request` row of `references/records.md`
- **THEN** its fix names the `Stacks on` line, the `## Stack` section of the story prompt, the default branch outside an epic run, and a branch the user stacked by hand

### Requirement: Each placeholder in lets-go names one thing
`skills/lets-go/SKILL.md` SHALL hold a `## Placeholders` section after the overview of its parts and before the first part. It SHALL hold a table with one row for each placeholder that more than one section of the skill uses, in `SKILL.md` or in a file in `skills/lets-go/references/`: the placeholder, the one thing it stands for, and where the run sets it. A section is the text under one heading of any level, up to the next heading, and a line inside a code fence is never a heading; the `## Placeholders` section itself does not count as a use. A placeholder that only one section uses SHALL have no row. That section SHALL say what the placeholder stands for, at or before its first use there. Six placeholders that one section uses SHALL keep their rows: `<request>`, `<kebab-name>`, `<one-line outcome>`, `<skill>`, `<plain-language-path>` and `<the sentence above>`. Each placeholder SHALL have at most one row, and SHALL name one thing everywhere in the skill. One thing SHALL have one placeholder. The names SHALL be these:

- `<i>` is the run's issue, as its key: the key the user named, the issue `next` or *Run the epic* picked, or the issue or parent a shape step shaped. `<issue-url>` is its URL.
- `<parent>` is a parent issue: an epic that discovery filed, or a discovery in progress.
- `<story>` is one story that a shape step's report names.
- `<pr>` is the change's pull request.
- `<name>` is the change's name, the part of `<i>`'s title before ` — `. On a change's branch it is `<branch>`. *Check the issue* sets it from the `name` key of `lets go request`, so after a shape step it is set again from the shaped issue's title.
- `<request>` is the rest of the request after the question mode word is taken off, which *Read the request* passes to `lets go request`.
- `<shape-name>` is the shape step's name: the `name` that `lets go shape-name` prints for the step's input.
- `<session>` is a session label: for each step of the loop, the `session` key of the step's entry in the `steps` key of `lets go records <name>`; `<shape-name>-shape` for shape; and the label that *Run a dispute round* and *Start the story run* give their sessions.
- `<assignment>` is the work that one assignment line names: a step or a build round in plain words, as its `Done` line names it, `dispute round`, or `story #<i>`.
- `<models>` is the models that one assignment line names: the ranked models of the session, best first, joined with `, `, or `a subagent of this session` for the subagent step.
- `<claim>` is the unique session token in the `claim` key that `lets go enter` prints, kept for *Import the glossary checkpoint* to release.
- `<idea>` is the idea in the user's words.

Neither `SKILL.md` nor any reference file SHALL hold `<n>`, `<p>`, `<url>`, `<issue URL>`, `<words>`, `<project>`, `<owner>` or `<repo>`. The table's *Where the run sets it* column SHALL name the part or section that sets each placeholder, never a step number.

#### Scenario: Every placeholder has a row
- **WHEN** a reader lists each distinct text in angle brackets that starts with a letter, outside `## Placeholders`, in `skills/lets-go/SKILL.md` and in each file in `skills/lets-go/references/`, and keeps those that two or more sections use
- **THEN** each one is the first cell of exactly one row of the table under `## Placeholders` in `SKILL.md`

#### Scenario: A placeholder one section uses
- **WHEN** a reader looks for `<wave>`, which only *Run the epic* in `skills/lets-go/references/epic-run.md` uses
- **THEN** the table under `## Placeholders` has no row for it, and *Run the epic* says that `<wave>` is a wave's number, counted from 1, before the line that holds it

#### Scenario: The rows that one section's placeholders keep
- **WHEN** a reader lists the rows of the table under `## Placeholders` whose placeholder only one section uses
- **THEN** the rows are those of `<request>`, `<kebab-name>`, `<one-line outcome>`, `<skill>`, `<plain-language-path>` and `<the sentence above>`, and no other

#### Scenario: A placeholder with no row
- **WHEN** an edit adds `<base>` to *Enter the branch* in `SKILL.md` and to *Wait for the wave* in `skills/lets-go/references/epic-run.md`, and adds no row for it
- **THEN** the edit breaks this requirement, because two sections use `<base>` and it has no row under `## Placeholders`

#### Scenario: A placeholder with no row, in a reference file
- **WHEN** an edit adds `<base>` to *Wait for the wave* in `skills/lets-go/references/epic-run.md` only, adds no row for it, and does not say there what it stands for
- **THEN** the edit breaks this requirement, because the one section that uses `<base>` does not explain it

#### Scenario: A one-section placeholder with a row
- **WHEN** an edit adds a row for `<keys>`, which only *Run the epic* uses
- **THEN** the edit breaks this requirement, because `<keys>` is not one of the six that keep their rows

#### Scenario: The old names are gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and each file in `skills/lets-go/references/`
- **THEN** the reader finds none of `<n>`, `<p>`, `<url>`, `<issue URL>` and `<words>`

#### Scenario: The Project and the issue
- **WHEN** `lets-go` claims #197
- **THEN** it runs `lets go enter 197`, and no placeholder stands for the Project

#### Scenario: The change's name after shape
- **WHEN** the shape step ran as `issue-180-shape` and reported `done` with `issue #181: lets-sync-quiet — lets sync takes a --quiet flag`
- **THEN** `<name>` is `lets-sync-quiet`, and `lets go enter` creates the branch `lets-sync-quiet`, not `issue-180`

### Requirement: Each lets-go procedure returns a result
Each procedure of `lets-go` SHALL end by returning to the part that ran it, with a result. A procedure is a section under `## Procedures` in `SKILL.md`, or one of *Glossary preflight*, *Import the glossary checkpoint*, *Commit the discovery map*, and *Find the input's discovery* in a reference file. *Glossary preflight*, which only *Enter the branch* runs, SHALL return to *Enter the branch*. A procedure SHALL not tell the agent to stop, and SHALL not name the part that runs next: the part that ran it decides. Outside code, a procedure's text, its subsections included, SHALL not hold the word `stop` or `stops`, in any case. A procedure that can end more than one way SHALL list its results in one closing list, after its steps. Each result in the list is a name in backticks, with when it is returned and what it carries, such as the issue, who has it, or what to tell the user. Within the procedure, the closing list SHALL be the only place that says what a result carries. A step of the procedure that returns a result SHALL name the result and the condition that selects it, and SHALL not say what it carries. A procedure that passes on a result of another procedure SHALL name it in its own list and link the list of the procedure that returns it, and SHALL not describe it again. The results SHALL be these:

| Procedure | Results |
|---|---|
| *Find the source of demand* | `found`, `unresolved`, `matches`, `no-match`, `picked`, `nothing-ready` |
| *Confirm the packet* | `complete`, `needs-shape`, `epic` |
| *Check the prerequisite* | `resolved`, `unresolved` |
| *Check the checkpoint* | `verified`, `checkpoint-failed`, `unresolved` |
| *Glossary preflight* | `no-owned-edits`, `verified`, `unresolved`, `checkpoint-failed` |
| *Import the glossary checkpoint* | `imported`, `import-failed` |
| *Commit the map in an epic run* | `committed`, `commit-failed`, `restore-failed` |

*Glossary preflight* returns `no-owned-edits` when the story owns no glossary edits, and otherwise passes on what *Check the checkpoint* returns. `verified` carries the checkpoint commits to import. *Enter the branch* runs *Import the glossary checkpoint* only after *Glossary preflight* returned `verified` and `lets go enter` created the branch. *Commit the discovery map* ends one way only, so it names no result. Its epic-run form, *Commit the map in an epic run*, can fail after its commit, so it names its results: `committed` when the story's branch holds the maps' edits or no map changed, `commit-failed` with Git's error when the edits are still only in the epic run's checkout, and `restore-failed` with Git's error when the story's commit holds the edits but the checkout could not be restored. *Find the input's discovery* ends one way too: it returns each discovery it found, or none, and names no result.

#### Scenario: Every procedure returns
- **WHEN** a reader reads each procedure of `lets-go`, in `SKILL.md` and in its reference files
- **THEN** each one says it returns to the part that ran it, or, for *Glossary preflight*, to *Enter the branch*, has no `Next:` line, and holds no `stop` or `stops` outside code

#### Scenario: A procedure that stops
- **WHEN** an edit makes *Confirm the packet* say ``Say to run the `lets-shape` skill on `#<i>`, and stop.``
- **THEN** the edit breaks this requirement, because a procedure returns a result and holds no `stop`

#### Scenario: Claim lists its results
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and `lets go enter --help`
- **THEN** the reader finds no *Claim* section in the skill, and the help names each stop reason of `lets go enter`

#### Scenario: Confirm the packet lists its results
- **WHEN** a reader reads *Confirm the packet*
- **THEN** the reader finds `complete`, `needs-shape` and `epic`

#### Scenario: The epic-run map commit lists its results
- **WHEN** a reader reads *Commit the map in an epic run* and *Enter the branch*
- **THEN** the reader finds `committed`, `commit-failed` and `restore-failed` in each, with an action for each one in *Enter the branch*

#### Scenario: The import lists its results
- **WHEN** a reader reads *Import the glossary checkpoint* in `skills/lets-go/references/glossary-handoff.md`
- **THEN** the reader finds one closing list that holds `imported` and `import-failed`, each with when it is returned and what it carries

#### Scenario: A step names the result it returns
- **WHEN** a reader reads step 5 of *Recover from a failed import*, in `skills/lets-go/references/glossary-handoff.md`
- **THEN** the step says the result is `import-failed`, and only the closing list of *Import the glossary checkpoint* says what `import-failed` carries

#### Scenario: A step says again what a result carries
- **WHEN** an edit makes step 5 of *Recover from a failed import* say ``The result is `import-failed`, with every cleanup failure.``
- **THEN** the edit breaks this requirement, because the closing list already says what `import-failed` carries

#### Scenario: No stack procedure
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and each file in `skills/lets-go/references/`
- **THEN** the reader finds no heading *Stack the story*, *Take up a started story* or *Read a pull request's base*

#### Scenario: A passed-on result links its list
- **WHEN** a reader reads the results of *Glossary preflight*
- **THEN** *Glossary preflight* describes `no-owned-edits`, and for `verified`, `checkpoint-failed` and `unresolved` links the list of *Check the checkpoint*, and does not say again what those results carry

### Requirement: An epic run picks each story as next picks it
An epic run SHALL pick its stories one at a time with the `next` case of *Find the source of demand*, and SHALL start each picked story's run before it picks again, so the stories of one wave run at the same time. Before each pick, `lets-go` SHALL run `lets go epic next <parent>`. Its `candidates` SHALL be the only candidates, in its order: the current wave's stories that `lets backlog ready` lists, as the `go-epic` capability says. A story of a later wave SHALL not be picked while the current wave has a story not settled, whatever its Priority. The rank, *Check the prerequisite*, the `lets go request` and *Confirm the packet* on each candidate SHALL be those of `next`. While it checks a candidate, `lets-go` SHALL read only the `packet` key of that candidate's `lets go request`, and SHALL not act on its `stop`. *Check the issue* acts on the `stop` once the candidate is picked. That `lets go request` SHALL be the blocker read of *Check the issue* for the story it picks: *Check the issue* SHALL run no second `lets go request` for it. For each candidate that `next` skips, `lets-go` SHALL run `lets go epic skipped <parent> <story> --why packet` or `--why glossary`. For the candidate it picks, it SHALL run `lets go epic picked <parent> <story>`, and print the line that the call gives. Every story of the current wave that is ready and passes those checks SHALL start, with no limit on how many run at once. A story is settled once `lets go epic` has given it its line.

When the pick has a story, `lets-go` SHALL go on from the blocker read in *Check the issue* with that story as `<i>`, as for an issue number: *Check the issue*, *Route*, *Enter the branch* and *Set the question mode*, in this session. It SHALL then start the story's run in a child session, in the story's worktree, as *An epic run runs each story in a child session* says, and pick again without waiting for it to end. It SHALL run `lets go epic next` again for every pick, because a story settled in this run can change what is ready. It SHALL run no `git switch <default>` between picks: its checkout stays on the default branch.

When every candidate is skipped, `lets-go` SHALL run `lets go epic next` again. When `then` is `wait`, `lets go epic next` has settled every story of the current wave that is not started, and the epic run SHALL wait for the wave's children, as *An epic run waits for the children of a wave* says, then run `lets go epic next` again. When `then` is `end`, the epic run SHALL end as *An epic run ends with one line per story* says.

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

### Requirement: A failure or a stop skips only the stories that depend on it
While an epic run is on a story, from its pick to its line, a stop SHALL end that story's run, and not the epic run. This holds the same way for every stop of the parts and procedures the story runs through: a failed step, records that disagree, a pull request that is merged or closed, a stop of *Check the prerequisite*, a failed claim write, a `lets backlog` error, a worktree that cannot be created or that has changes that are not committed, and every other stop. The lost claim of *A lost claim drops the issue, and three lost claims stop the run* is unchanged: it settles the story with `not built, taken by <login>` and picks again. A stop between stories, such as a `lets go epic next` error, SHALL still end the epic run, as *A backlog error stops the run* says. When children of the wave still run at that stop, the epic run SHALL first wait for each of them and settle its story, as *An epic run waits for the children of a wave* says, and start no other story.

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

It SHALL not matter whether this epic run or an earlier one built the blocker. The blocker's change's name is the part of its title before ` — `, or the whole title when it has none. A blocker whose pull request is a draft, a blocker whose only pull request with that head branch comes from a fork, a blocker with no open pull request, and a blocker that is not one of the epic's stories SHALL not count as met. `lets go epic next` SHALL find the met stories for each pick, and `lets go epic stack` SHALL find them with the same rule for the story the epic run picked, as the `go-epic` capability says. `lets-go` SHALL read no pull request to find them.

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

### Requirement: An epic run stacks a story on its met blocker
In an epic run, for the story the epic run picked, *Check the issue* SHALL run `lets go epic stack <parent> <story>` once the story's `lets go request` has given no `stop`, or the `stop` `blocked`, and before it runs *Find the source of demand* for the story. `lets-go` SHALL print the lines of its `print`, and act on the `result` key of its `stack` key:

- `stacked`: the story is stacked on `#<blocker>` until it is settled. `<blocker>`, `<blocker-branch>` and `<blocker-pr>` SHALL be the `blocker`, `blocker-branch` and `blocker-pr` keys of `stack`. `lets-go` SHALL go on with the story.
- `not-stacked`: `lets-go` SHALL go on with the story, not stacked.
- `settled`: the call has given the story its line. `lets-go` SHALL go back to the pick, claim nothing, count no lost claim, and not end the epic run.

The `go-epic` capability says when a story stacks, which blocker is its base, and which line the call gives. `lets-go` SHALL itself read no pull request, fetch no branch, compare no branches and edit no pull request to decide a story's stack. For a stacked story, `lets-go` SHALL pass `--base origin/<blocker-branch>` to `lets go enter`, so that a story with no branch gets its branch off `origin/<blocker-branch>`, with no upstream, instead of off the default branch. *Glossary preflight*'s proposed base SHALL be `origin/<blocker-branch>`. A stacked story whose branch exists is not claimed again: its step prompts hold the `## Stack` section, so the plan step opens its pull request on `<blocker-branch>`. A run that is not an epic run SHALL not stack: an open blocker with no change's branch still stops it.

#### Scenario: One met blocker
- **WHEN** an epic run picks #280, and `lets go epic stack 278 280` prints `print` `["Stacks on #279: epic-run-skeleton, pull request #290."]` and `stack` `{"result":"stacked","blocker":"279","blocker-branch":"epic-run-skeleton","blocker-pr":290}`
- **THEN** `lets-go` prints `Stacks on #279: epic-run-skeleton, pull request #290.`, and `lets go enter` creates the branch `epic-run-stacks` off `origin/epic-run-skeleton`

#### Scenario: Two blockers on one stack
- **WHEN** an epic run picks #281, whose open blockers are #279 and #280, and `lets go epic stack 278 281` gives `stacked` on #280, with `epic-run-stacks`
- **THEN** `lets-go` creates #281's branch off `origin/epic-run-stacks`

#### Scenario: Two blockers on the same commit
- **WHEN** an epic run picks #287, and `lets go epic stack 278 287` prints `Stacks on #284: <#284's branch>, pull request #<pr>.` and gives `stacked` on #284
- **THEN** `lets-go` prints that line, and creates #287's branch off `origin/<#284's branch>`

#### Scenario: Two blockers on different branches
- **WHEN** an epic run picks #286, and `lets go epic stack 278 286` prints `#286 <story-name>: not built, blocked by #284 and #285, on different branches` and gives `settled`
- **THEN** `lets-go` prints that line, runs no `lets go epic settle` for #286, claims nothing, and picks again

#### Scenario: A blocker that stopped being met
- **WHEN** `lets go epic next 278` gave #280 while #279 was met, #279's pull request was marked as a draft before *Check the issue* read #280, and `lets go epic stack 278 280` prints `#280 epic-run-stacks: not built, blocked by #279` and gives `settled`
- **THEN** `lets-go` prints that line, claims nothing, and picks again

#### Scenario: A story that is not stacked
- **WHEN** an epic run picks #279, and `lets go epic stack 278 279` gives the result `not-stacked`
- **THEN** `lets-go` runs `lets go enter` for #279 with no `--base`, and no step prompt of #279 holds a `## Stack` section

#### Scenario: A resumed story with a branch and no pull request
- **WHEN** the epic run resumes #282, and `lets go epic stack 278 282` gives `stacked` on #281, with `epic-run-failures` and #292
- **THEN** `lets-go` prints `Stacks on #281: epic-run-failures, pull request #292.`, `lets go enter` claims nothing, and the plan step's prompt holds a `## Stack` section with `--base epic-run-failures`

#### Scenario: The skill holds no stack sequence
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and `skills/lets-go/references/epic-run.md`
- **THEN** neither holds `git merge-base`, `git fetch origin <blocker-branch>`, `gh pr edit` or `lets go epic settle <parent> <story> --on-different-branches`

#### Scenario: Outside an epic run
- **WHEN** the user runs `lets-go 280` on the default branch, #279 is open and its pull request is ready for review, and no branch `epic-run-stacks` exists
- **THEN** `lets-go` says #279 blocks #280, runs no `lets go epic stack`, creates no branch, and claims nothing

### Requirement: A stacked story's pull request targets its blocker's branch
When `lets-go` writes the prompt for a step of a stacked story, it SHALL pass `--blocker <blocker> --blocker-branch <blocker-branch> --blocker-pr <blocker-pr>` to `lets go step-prompt`, so that the prompt holds the `## Stack` section that *A stacked story's prompt holds a Stack section* in the `go-step-prompt` capability describes. It SHALL pass them for every step of the story, so that a step resumed after `needs-input` still sees them. A story is stacked when `lets go epic stack` gave the result `stacked` for it, or, in a story run's child, when the story prompt holds a `## Stack` section, whose blocker, branch and pull request the child passes on. For a story that is not stacked, `lets-go` SHALL pass none of the three flags. The brainstorm instruction of the `lets-standard` and `lets-minimal` schemas SHALL say to follow the prompt's `## Stack` section, when it has one, where it opens the draft pull request.

#### Scenario: The plan step of a stacked story
- **WHEN** an epic run writes the prompt for the plan step of #280, stacked on #279, whose pull request #290 is from `epic-run-skeleton`
- **THEN** it runs `lets go step-prompt --for plan` with `--blocker 279 --blocker-branch epic-run-skeleton --blocker-pr 290`, and the prompt's `## Stack` section holds `--base epic-run-skeleton` and `Stacked on #290; merge that first.`

#### Scenario: A story that is not stacked
- **WHEN** an epic run writes the prompt for a step of #279, which has no open blocker
- **THEN** its `lets go step-prompt` command carries no `--blocker`, and the prompt holds no `## Stack` section

#### Scenario: A stacked story in a child
- **WHEN** a story run's child writes the build prompt, and its story prompt holds a `## Stack` section that names #282, `epic-run-resume` and #293
- **THEN** the child runs `lets go step-prompt --for build` with `--blocker 282 --blocker-branch epic-run-resume --blocker-pr 293`

#### Scenario: The schemas follow the section
- **WHEN** a reader reads the brainstorm instruction of `schemas/lets-standard/schema.yaml` and `schemas/lets-minimal/schema.yaml`
- **THEN** each says to follow the step prompt's `## Stack` section where it opens the draft pull request

### Requirement: An epic run settles the stories already ready, merged or closed
When an epic run starts, before its first pick, `lets-go` SHALL run `lets go epic start <parent>`, which settles each story whose pull request is ready for review, merged or closed, as the `go-epic` capability says, and print the lines it gives. `lets-go` SHALL run none of the steps of a story settled there. A story whose pull request is an open draft, or that has no pull request, SHALL not be settled there. A story whose pull request merged or was closed SHALL not be resumed. A closed sub-issue is not one of the epic's stories, and SHALL get no line.

A ready pull request whose base is the branch of a blocker that has merged into the default branch moves to the default branch in `lets go epic start`, as the `go-epic` capability says. `lets-go` SHALL print the move's line and the story's line from `print`, and SHALL itself run no `gh pr edit` and no `lets go epic settle` for that story.

#### Scenario: A story ready for review from an earlier run
- **WHEN** an epic run on #278 starts, and #279's pull request #290, from `epic-run-skeleton` into the default branch, is open and ready for review
- **THEN** `lets-go` prints `#279 epic-run-skeleton: <#290's url>` from `lets go epic start 278`, before the first pick, runs no step of #279, and no `lets go epic next 278` gives #279

#### Scenario: A ready story stacked on an open story
- **WHEN** an epic run starts, #280's pull request #291 is open and ready for review, its base is `epic-run-skeleton`, and #279 is open
- **THEN** #280's line is `#280 epic-run-stacks: <#291's url>, stacked on #279`

#### Scenario: A ready story whose blocker has merged
- **WHEN** `lets go epic start 278` prints `Moved the base of pull request #291 from epic-run-skeleton to main: pull request #290 merged epic-run-skeleton into main.` and `#280 epic-run-stacks: <#291's url>` in `print`
- **THEN** `lets-go` prints both lines, in that order, runs no `gh pr edit` and no `lets go epic settle 278 280`, and goes on to `lets go epic next 278`

#### Scenario: A base that cannot move
- **WHEN** `lets go epic start 278` prints `The base of pull request #291 could not be moved from epic-run-skeleton to main.` and `#280 epic-run-stacks: stopped: GraphQL: Resource not accessible` in `print`
- **THEN** `lets-go` prints both lines, in that order, runs no `lets go epic settle 278 280`, and goes on to `lets go epic next 278`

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

### Requirement: A resumed story's pull request sets its stack
When the story the epic run picked is a started story, `lets go epic stack` SHALL decide its stack, as *An epic run stacks a story on its met blocker* says, even when all its blockers have closed. The call reads the story's pull request: a base on a met story's branch keeps the story stacked on that story, a base whose pull request merged into the default branch moves to the default branch, and any other base stays as it is, as the `go-epic` capability says. A stacked resumed story's step prompts SHALL hold the `## Stack` section, as *A stacked story's pull request targets its blocker's branch* says, and its line SHALL end `, stacked on #<blocker>`. A resumed story that is not stacked SHALL get no `## Stack` section, and its line SHALL have no `, stacked on`.

When its pull request merged or was closed during the epic run, the `lets go request` that *Check the issue* runs for the story SHALL stop it with `merged`, `reshaped` or `rejected`, before `lets go epic stack`, and the stop SHALL end only that story's run, as *A stop in an epic run* says. Restacking a story after a lower pull request changes in review is out of scope.

#### Scenario: A resumed story stacked on an open story
- **WHEN** the epic run resumes #281, and `lets go epic stack 278 281` gives `stacked` on #280, with `epic-run-stacks` and #291
- **THEN** each step prompt of #281 holds a `## Stack` section naming #280, `epic-run-stacks` and #291, and #281's line ends `, stacked on #280`

#### Scenario: A resumed story whose blocker has merged
- **WHEN** the epic run resumes #281, and `lets go epic stack 278 281` prints `Moved the base of pull request #292 from epic-run-stacks to main: pull request #291 merged epic-run-stacks into main.` and gives `not-stacked`
- **THEN** `lets-go` prints that line, runs no `gh pr edit`, no step prompt of #281 holds a `## Stack` section, and #281's line has no `, stacked on`

#### Scenario: A resumed story whose blocker merged during the epic run
- **WHEN** the epic run started with #280 open and its pull request #291 from `epic-run-stacks` ready for review, #291 then merged into the default branch while the run built another story, and the run resumes #281, whose draft pull request #292 has the base `epic-run-stacks`
- **THEN** `lets go epic stack 278 281` moves #292's base to the default branch and gives `not-stacked`, and no step prompt of #281 holds a `## Stack` section

#### Scenario: A resumed story whose own pull request merged during the epic run
- **WHEN** the epic run started with #281's pull request #292 open, #292 then merged while the run built another story, and the epic run picks #281
- **THEN** the `lets go request` of *Check the issue* for #281 stops with `merged`, `lets-go` runs no `lets go epic stack` for #281, and the stop ends only #281's run

#### Scenario: A resumed story on the default branch
- **WHEN** the epic run resumes #282, and `lets go epic stack 278 282` gives `not-stacked` and an empty `print`
- **THEN** no step prompt of #282 holds a `## Stack` section

### Requirement: An epic run runs each story in a child session
After *Set the question mode* has set `<mode>` for the story the epic run picked, with the story's branch `<name>` checked out in its worktree `<path>`, `lets-go` SHALL start the story's run in a child `lets-go` session, in the background, in this order:

1. Write the story prompt to `.workspace/lets-go/<name>-story-prompt.md` in the epic run's checkout, by running `lets go step-prompt --for story --name <name> --issue <i> --issue-url <issue-url> --parent <parent> --checkout <path> --schema <schema> --route <route line> --questions <mode>` and sending its stdout to that file. The `go-step-prompt` capability says what the story prompt holds. For a stacked story, the command SHALL carry the same `--blocker`, `--blocker-branch` and `--blocker-pr` as the story's step prompts. For a story that is not stacked, it SHALL carry none of them. When the command exits non-zero, the epic run SHALL stop the story's run, with the command's stderr as the story's reason.
2. Remove `.workspace/lets-go/<name>-story-answers.yaml` in the epic run's checkout, and each `.workspace/lets-go/<name>-<step>-rounds.txt` in the worktree, where the child keeps them, so the story run starts with no answers and no counted rounds. Do this only before the story's first child session in this run, never when relaying its questions.
3. Get the story run's models from the `lets-choose-model` skill, for `--for story`, naming no author family, as *Run a step* gets a step's. When the skill returns `none-listed`, pass its own family as the one model. When it returns `none-allowed`, act as *lets-go asks which model to allow when the guidance allows none* says for the epic run. When it returns `failed`, stop the story's run, with the stderr as the story's reason.
4. Run `lets delegate step start --for story --name <name>-story --checkout <path> --prompt-file .workspace/lets-go/<name>-story-prompt.md --report-file .workspace/lets-go/<name>-story-report.json --meta-file .workspace/lets-go/<name>-story-meta.txt --effort high`, with one `--model` per ranked option, best first. Before it, print the story run's assignment line, as *lets-go prints an assignment line before each session* says. The command returns once the child has started, and the epic run goes on without waiting for it.

While children run, the epic run SHALL print only its own lines: the `Picked` or `Resumed` lines, the `Stacks on` lines, the lines of a base move that `lets go epic stack` gives, the `Questions` lines, the questions it relays and their answers, the `Assigning` line of each story run it starts, and the stories' lines. It SHALL NOT print a child's `Skipped`, `Done`, `Failed` or `Assigning` lines.

#### Scenario: The story prompt
- **WHEN** an epic run on #278 has created the worktree `.workspace/lets-go/worktrees/story-run-child-sessions` for #284, on `lets-standard`, at the question mode `auto`, stacked on #282, whose pull request #293 is from `epic-run-resume`
- **THEN** `.workspace/lets-go/story-run-child-sessions-story-prompt.md` starts with `You run a story run of a lets-go epic run: #284, for the change story-run-child-sessions, under #278.`, names `lets-standard`, the question mode `auto` and the worktree `.workspace/lets-go/worktrees/story-run-child-sessions`, says that the epic run has already claimed #284, routed it and checked the branch out, and holds a `## Stack` section with `--base epic-run-resume` and `Stacked on #293; merge that first.`

#### Scenario: A story that is not stacked
- **WHEN** the epic run writes the story prompt for #279, which has no open blocker
- **THEN** its `lets go step-prompt --for story` command carries no `--blocker`, and the story prompt holds no `## Stack` section

#### Scenario: The child's command
- **WHEN** `lets delegate step instructions --for story` lists `claude/claude-opus-5-5` then `gpt/gpt-6-luna`, and its guidance is `null`
- **THEN** the epic run runs `lets delegate step start --for story --name story-run-child-sessions-story --checkout .workspace/lets-go/worktrees/story-run-child-sessions --prompt-file .workspace/lets-go/story-run-child-sessions-story-prompt.md --report-file .workspace/lets-go/story-run-child-sessions-story-report.json --meta-file .workspace/lets-go/story-run-child-sessions-story-meta.txt --effort high --model claude/claude-opus-5-5 --model gpt/gpt-6-luna`

#### Scenario: Story guidance ranks the models
- **WHEN** `options` lists `claude/claude-opus-5-5` then `gpt/gpt-6-luna`, and the guidance is `Prefer gpt.`
- **THEN** the first `--model` is `gpt/gpt-6-luna`

#### Scenario: The story starts with no answers
- **WHEN** an earlier epic run left `.workspace/lets-go/story-run-child-sessions-story-answers.yaml` in the epic run's checkout, and `.workspace/lets-go/story-run-child-sessions-plan-rounds.txt` in the story's worktree
- **THEN** the epic run removes both before the story's first `lets delegate step start --for story`

#### Scenario: The child's step lines stay in the child
- **WHEN** the child skips plan and runs build, which reports `done`
- **THEN** the epic run prints none of `Skipped plan:`, `Done build:` and `Assigning build to story-run-child-sessions-build:`

#### Scenario: A base move while a child runs
- **WHEN** #280's child runs, and `lets go epic stack 278 281` prints `Moved the base of pull request #292 from epic-run-stacks to main: pull request #291 merged epic-run-stacks into main.`
- **THEN** the epic run prints that line
