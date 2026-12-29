## ADDED Requirements

### Requirement: Enter the branch acts on the result of lets go enter
*Enter the branch* SHALL first run *Glossary preflight* when the issue's body has a **Glossary handoff** section and the `change-branch` key of `lets go request` found the branch neither here nor on `origin`. On `unresolved` or `checkpoint-failed` it SHALL report what the result carries and stop, before any claim. It SHALL then run `lets go enter <i> --name <name> --schema <schema>`, where `<schema>` is the schema that *Route* picked, with `--start <start>` when `<start>` is not `null`, with `--base origin/<blocker-branch>` for a stacked story, and with `--worktree` in an epic run. It SHALL act on the command's output:

- exit 1: as *A backlog error stops the run* says;
- exit 4: show its stderr, and stop;
- no stop: keep `schema` as `<schema>` and `claim` as `<claim>`, and in an epic run `path` as `<path>`. When `created` is `true` and *Glossary preflight* returned `verified`, run *Import the glossary checkpoint* with the commits it carries. Then commit the discovery map when a shape step ran in this run, as *lets-go commits the discovery map on the story's branch* says;
- `taken`: as *A lost claim drops the issue, and three lost claims stop the run* says;
- `diverged`: stop as *Records that disagree stop the run* says;
- `worktree-changed`, `claim-failed`, `branch-failed`, `git-failed`, `sync-failed` or `schema-unreadable`: show the stop's message, and stop. In an epic run, the story's reason is that message.

In an epic run, on a stop too, it SHALL keep `path` as `<path>` when `path` is not `null`, for the ending of the story's line that *An epic run removes a built story's worktree* gives.

*Enter the branch* SHALL hold no copy of a stop's message, and no `git switch`, `git worktree add`, `git merge --ff-only`, `git check-ignore` or `lets sync` command.

#### Scenario: A new issue on the default branch
- **WHEN** a run on `main` for #149 found no branch `lets-go-chore` here or on `origin`, #149 has no **Glossary handoff**, and *Route* picked `lets-minimal`
- **THEN** `lets-go` runs `lets go enter 149 --name lets-go-chore --schema lets-minimal`, and sets `<schema>` from the `schema` key it prints

#### Scenario: A stop with its message
- **WHEN** `lets go enter` stops with `branch-failed` and the message `fatal: a branch named 'lets-go-chore' already exists`
- **THEN** `lets-go` shows that message, stops and runs no step

#### Scenario: A branch that appeared runs no import
- **WHEN** *Glossary preflight* returned `verified`, and `lets go enter` prints `"created":false` and no stop
- **THEN** `lets-go` runs no *Import the glossary checkpoint*

#### Scenario: Enter the branch runs no Git command of its own
- **WHEN** a reader reads *Enter the branch* in `skills/lets-go/SKILL.md`
- **THEN** the reader finds `lets go enter`, and no `git switch`, no `git worktree add`, no `git merge --ff-only`, no `git check-ignore` and no `lets sync`

## MODIFIED Requirements

### Requirement: Start finds, confirms, routes and claims the issue
`lets-go` SHALL hold *Find the source of demand*, *Confirm the packet*, *Route*, *Glossary preflight* and *Import the glossary checkpoint* as sections of its own, and SHALL hold no *Claim* section and no *The story's worktree* section. They SHALL sit under no `## Start` heading: the parts that *lets-go opens with an overview of its parts* lists call them. It SHALL name no section of `lets-build`. It SHALL run *Find the source of demand*, *Confirm the packet* and *Route* in its own session on every run. *Enter the branch* SHALL claim the issue and enter the change's branch with one `lets go enter <i>`, as the `go-enter` capability says, and act on its output as *Enter the branch acts on the result of lets go enter* says. The command looks for the branch again, here and on `origin`, just before it acts. It claims the issue and creates the branch only when neither has the branch, and otherwise claims nothing and enters the branch that exists, so a local branch that appears after *Check the issue* looked is entered, not claimed. A branch that appears only on `origin` after the command looked does not make it fail: the plan step's first push is rejected, and that step fails. `lets-go` SHALL run no `lets backlog claim <i>`, no `git switch` and no `git merge --ff-only` of its own, and no `gh` command on the backlog. On a change's branch, and whenever the change's branch exists, the command brings the branch up to date from `origin` before `lets-go` reads any record, and a local branch that has diverged from `origin/<name>` is a disagreement. In an epic run the command enters the branch in the story's own worktree, and the epic run's checkout stays where it is, as *An epic run gives each story run a worktree of its own* says. `lets-go` SHALL read the issue's blockers, and decide on an open one, before it runs *Find the source of demand* for that issue. The skill SHALL state this rule before that call, so that an agent that follows it in reading order decides on an open blocker before it reaches the section. The blocker read SHALL be `lets go request`, whose `issue`, `name` and `blockers` keys it uses, so the change's name is known as `lets go enter` names the branch, before *Confirm the packet* reads the title. *Confirm the packet* SHALL use that `issue` for the run's issue, and run no `lets backlog item <i>` for it. `lets-go` SHALL look for the change's branch as *lets-go looks for the change's branch before the packet check* says. When a blocker is open and the branch exists, locally or on `origin`, it SHALL name the open blockers and go on: the user has stacked the branch by hand. *Find the source of demand* SHALL still run *Check the prerequisite* for the issue. When it returns `unresolved`, `lets-go` SHALL report the unresolved owner or checkpoint, and stop, even on a stacked branch. When a blocker is open and no such branch exists, `lets go request` stops with `blocked`, and `lets-go` SHALL show the stop's `message`, and stop. In an epic run, for the story the epic run picked, *An epic run stacks a story on its met blocker* decides instead of that stop. The first case of *Find the source of demand*, for an issue the run already has, SHALL make no blocker decision of its own, because the blocker read has decided. That case SHALL cover an issue the user named, and an issue the run picked or shaped. Its heading SHALL not say the user named it: whether the user named it matters only to the shape step. Each procedure returns a result, and the part that ran it decides what comes next, as *Each lets-go procedure returns a result* says. *Check the issue* holds the blocker read. For an idea, `lets-go` SHALL run that section's second case, described work with no issue: the search for an existing issue. It SHALL show the user the matches and ask, in either mode, whether one is the same work. A yes SHALL make that issue `<i>`. On a no, or when the case returns `no-match`, `lets-go` SHALL run the shape step for the idea. With no number and no idea, `lets-go` SHALL run that section's third case, `next`, as *lets-go takes one issue number or an idea* says. After a shape report that names a parent and stories, `lets-go` SHALL go on as an epic run on that parent, as *A shape step that files a parent goes on as an epic run* says. It SHALL not run that third case again for the report's stories. When `lets go enter` stops with `taken`, `lets-go` SHALL go on as *A lost claim drops the issue, and three lost claims stop the run* says. When *Confirm the packet* returns `needs-shape`, `lets-go` SHALL go on as *Only an idea or a named issue goes to the shape step* says. When it returns `epic`, `lets-go` SHALL shape the epic when it is empty, as *An epic run shapes an empty epic first* says; stop when it is finished, as *A finished epic stops the run* says; shape it when its discovery stopped partway, as *An epic run finishes a stopped discovery before it builds* says; and otherwise start an epic run, as *An epic run starts on an epic with open stories* says. Beside the commands those sections hold, the parts before *Give out the work* SHALL run only:

- `lets go questions`, run once when it reads the request, as *lets-go picks the question mode and says why* says;
- `lets go request`, run after it, as *lets-go takes one issue number or an idea* says, and again for each issue that `next` picks, after a lost claim, for each story that an epic run picks, for an issue the user confirms as the same work as an idea, and after a shape step for the issue or parent it shaped. Each of these later calls SHALL carry `--start <start>` when `<start>` is not `null`. It finds the default branch and the current one, decides whether the checkout is at the default branch, and makes the blocker read above, the branch lookup and the ready listing of `next`;
- `git branch --show-current`, in a story run's child only, which runs no `lets go request`;
- the issue search of *lets-go takes one issue number or an idea*, for an idea;
- `lets go shape-name`, run for each input whose shape step's name the run needs, as *The shape step shapes an idea or an unshaped issue* and *A stopped discovery resumes from its parent issue* say;
- `lets go enter`, run in *Enter the branch* for the run's issue, for each issue that `next` picks again after a lost claim, and for each story that an epic run takes;
- `lets go records <name>`, run before the walk, after each `done` report, and after each `needs-input` report from any step but shape, as *lets-go gives out the work that is due* and *A needs-input report is checked against the records* say. It makes the loop's reads of Git, GitHub and the change state, the reads of `lets-review-plan`'s *Check an earlier review* among them;
- the parent query of *A stopped discovery resumes from its parent issue*, and its read of the answers files, run for an idea; for an issue `#<i>` when the discovery maps have uncommitted edits before the shape step, as *lets-go commits the discovery map on the story's branch* says; for an epic with open sub-issues, as *An epic run finishes a stopped discovery before it builds* says; and for a `complete` issue whose `Input:` line names the issue itself, as *An epic run shapes an empty epic first* says;
- in an epic run only, the reads of *An epic run picks each story as next picks it*, and the fetches and ancestry checks of *An epic run stacks a story on its met blocker*;
- the `git status --porcelain -uall -- openspec/discovery.md openspec/discovery` before the shape step and after `lets go enter`, and the commit of the discovery maps it lists, that *lets-go commits the discovery map on the story's branch* says. In an epic run, these include the copy into the story's worktree and the restore of the epic run's checkout that *An epic run commits the discovery map on the first story it claims* says.

No part SHALL be a step: the parts before the walk SHALL run no `lets delegate step` command of their own, beside *Run the shape step*, and SHALL produce no step report. The shape step that *Run the shape step* runs is a step, and has a report.

#### Scenario: The skill names the sections
- **WHEN** a reader reads `skills/lets-go/SKILL.md`
- **THEN** the reader finds *Find the source of demand*, *Confirm the packet*, *Route*, *Glossary preflight* and *Import the glossary checkpoint* as headings of `lets-go`, and no *Claim* heading. The reader also finds `lets go request` and `lets go enter`, no `lets backlog claim <i>`, no `gh repo view`, no `git ls-remote --heads origin refs/heads/<name>`, no `gh issue view <i> --json createdAt`, no `gh project` and no `gh api graphql`, and no section named as `lets-build`'s

#### Scenario: A lost race on next
- **WHEN** `lets-go` ran alone, `next` picked #149, and `lets go enter` stops with `taken` because #149 has an assignee
- **THEN** `lets-go` leaves #149 out, runs `lets go request --exclude 149`, prints a new `Picked` line, and runs the blocker read, *Confirm the packet* and *Route* for the new issue

#### Scenario: The branch exists
- **WHEN** `lets-go` runs for #149 on the default branch, and `origin` has a branch `lets-go-chore`
- **THEN** `lets go enter` claims nothing, fetches `lets-go-chore` and switches to it, and `lets-go` gives out the work that is due there

#### Scenario: A stale local branch
- **WHEN** the local branch `lets-go-chore` is two commits behind `origin/lets-go-chore`, and has no commit of its own
- **THEN** `lets go enter` fast-forwards it before `lets-go` reads the change state

#### Scenario: Claim fails
- **WHEN** the user named the issue, and `lets go enter` stops with `taken` because someone else has it
- **THEN** `lets-go` says who has it and stops, and runs no step

#### Scenario: A blocked story on its own branch
- **WHEN** `lets-go` runs for #152, which #149 blocks and #149 is open, and the branch `lets-go-story` exists on `origin`
- **THEN** `lets-go` names #149 as an open blocker, switches to `lets-go-story`, and gives out the work that is due there

#### Scenario: A blocked story with no branch
- **WHEN** `lets-go` runs for #152 on the default branch, #149 is open, and no branch `lets-go-story` exists locally or on `origin`
- **THEN** `lets go request -- 152` stops with `blocked`, `lets-go` shows `Open issues block #152: #149. Stack its branch on a blocker's branch by hand.`, and claims nothing

#### Scenario: A stacked story with an unresolved prerequisite
- **WHEN** `lets-go` runs for #152, which #149 blocks and #149 is open, the branch `lets-go-story` exists on `origin`, and #152's **Glossary handoff** names #150 as the owner of its definitions, and #150's pull request has not merged
- **THEN** `lets-go` names #149 as an open blocker, reports that #150 owns the definitions and has not merged, and stops, and runs no step

#### Scenario: The blocker rule comes before the call
- **WHEN** a reader reads *Check the issue* in `skills/lets-go/SKILL.md`
- **THEN** the reader finds `lets go request` before the call to *Find the source of demand*, and that section's named-issue case no longer says `If an open issue blocks it, say so and stop`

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
- **WHEN** *Check the issue* found no branch `lets-go-chore` for #149, and someone creates a local branch `lets-go-chore` before `lets go enter` looks
- **THEN** `lets go enter` claims nothing and switches to `lets-go-chore`, and `lets-go` runs no *Import the glossary checkpoint*

#### Scenario: An epic run checks a started story out in a worktree
- **WHEN** an epic run on #278 picks #280, whose branch `epic-run-stacks` is on `origin` and is not checked out anywhere
- **THEN** `lets-go` runs `lets go enter 280 --name epic-run-stacks --schema lets-standard --worktree`, which claims nothing, fetches `epic-run-stacks` and adds the worktree `.workspace/lets-go/worktrees/epic-run-stacks`, and the epic run's checkout stays on the default branch

### Requirement: A complete packet means shape is skipped, and the skip line says when
When *Confirm the packet* returns `complete`, and no shape step ran in this run, `lets-go` SHALL print `Skipped shape: #<i>'s packet is complete, last edited <date>.`, once for that issue. `<date>` SHALL be the day of the issue's `lastEditedAt`, which `lets backlog thread <i>` returns in *Confirm the packet*, as `YYYY-MM-DD`. When `lastEditedAt` is null, `<date>` SHALL be the day of the issue's `createdAt`, from the same result: `lets-go` SHALL run no other command for it. When `lets backlog thread <i>` returned `error: unsupported`, the backlog gives neither date, and `lets-go` SHALL print `Skipped shape: #<i>'s packet is complete; the backlog gives no edit date.` instead, once for that issue. When *Confirm the packet* returns `complete` after a shape step reported `done` in this run, `lets-go` SHALL print `Done shape: <date>. <evidence>` instead, with the report's `date` and its `evidence` joined with `; `. It SHALL print the `Done shape` line once per run: after a lost claim, *Check the issue* SHALL not print it again for the issue picked next, and in an epic run that a shape step started, it SHALL not print it again for any story. When *Confirm the packet* returns `needs-shape`, `lets-go` SHALL go on as *Only an idea or a named issue goes to the shape step* says, and print no skip line.

#### Scenario: An edited packet
- **WHEN** issue `#149`'s body was last edited on 2026-11-04
- **THEN** `lets-go` prints `Skipped shape: #149's packet is complete, last edited 2026-11-04.`

#### Scenario: A packet never edited
- **WHEN** `lets backlog thread 149` returns `"lastEditedAt": null` and `"createdAt": "2026-11-03T10:00:00Z"`
- **THEN** `lets-go` prints `Skipped shape: #149's packet is complete, last edited 2026-11-03.`, and runs no `gh issue view`

#### Scenario: A backlog without comments
- **WHEN** issue `ACME-12`'s packet is complete, `lets backlog item ACME-12` returns the `label` `ACME-12`, its backlog provider plugin has no comment methods, and `lets backlog thread ACME-12` returns `"error": "unsupported"`
- **THEN** `lets-go` prints `Skipped shape: ACME-12's packet is complete; the backlog gives no edit date.`

#### Scenario: A packet with a missing line
- **WHEN** the packet lacks its one-line outcome
- **THEN** `lets-go` prints no skip line, and runs the shape step for the issue

#### Scenario: A packet the shape step wrote
- **WHEN** the shape step reported `done` in this run with the date `2026-11-05T09:30:00Z`, and *Confirm the packet* passes for the issue it named
- **THEN** `lets-go` prints `Done shape: 2026-11-05T09:30:00Z.` followed by the report's evidence, and no `Skipped shape` line

#### Scenario: Done shape after a lost claim
- **WHEN** discovery filed the parent #190 with the stories #191 and #192, `lets-go` printed `Done shape:` before the waves for #190, `lets go enter` stopped with `taken` for #191, and the epic run then picked #192
- **THEN** `lets-go` prints no second `Done shape:` line, and no `Skipped shape:` line for #192

### Requirement: Records that disagree stop the run
When the records disagree, `lets-go` SHALL print `Records disagree:` and what it found, say what to fix by hand, and stop before any step. It SHALL repair nothing. `lets-go` SHALL find a disagreement in one of two ways:

- the local branch and `origin/<name>` have diverged, which `lets go enter` finds and stops on with `diverged`;
- `lets go records <name>` prints an entry under its `disagreements` key, for one of the rows `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review` and `null-record`, as *go-records* says.

For each entry, `lets-go` SHALL print the entry's `found`, and the fix by hand that `references/records.md` gives for the entry's `row`. `references/records.md` SHALL give one fix for each of the six rows, under the row's name, and one for the diverged branch. `lets-go` SHALL not restate when a row matches. The fix for `brainstorm-without-pull-request` SHALL say to push the branch and open the draft pull request with the `reference` field of `lets backlog item <i>` on its own line in the description. For a stacked story it SHALL also say to open the pull request on the blocker's branch as its base, and to put the line `Stacked on #<blocker-pr>; merge that first.` on its own line after the reference, and that the base and that line come from the blocker's pull request. It SHALL name no `Closes #`.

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

### Requirement: A closed pull request ends the run
`lets go request` SHALL stop the run before `lets go enter` on a merged or closed pull request for the change's name, as the `go-request` capability says, whether the change's branch still exists or not. `lets-go` SHALL show the stop's `message` and stop, claiming nothing and running no step: for `merged`, that the change is merged and the run is finished; for `rejected`, that the change was rejected and there is nothing to resume; for `reshaped`, that the story was shaped again after its pull request closed, and that it needs a new change name. Later in the run, when the `pull-request` key of `lets go records <name>` is `MERGED`, `lets-go` SHALL say the change is merged and the run is finished, and stop. When it is `CLOSED`, `lets-go` SHALL say the change was rejected and there is nothing to resume, and stop. Neither SHALL count as a disagreement, and neither SHALL run a step. `lets-go` SHALL check the `pull-request` key before the `disagreements` key, so a merged or closed change that also has a disagreement ends with this stop. The skill SHALL say when the `lets go records` stops run: when a pull request merges or closes while the run gives out the work, after `lets go request` has read it.
#### Scenario: A merged pull request
- **WHEN** `lets go records lets-go-chore` prints `"pull-request":"MERGED"`
- **THEN** `lets-go` says the change is merged, and runs no step

#### Scenario: A rejected pull request
- **WHEN** `lets go records lets-go-chore` prints `"pull-request":"CLOSED"`
- **THEN** `lets-go` says the change was rejected, and runs no step

#### Scenario: A merged pull request with a dirty tree
- **WHEN** `lets go records lets-go-chore` prints `"pull-request":"MERGED"` and a `dirty-tree` entry
- **THEN** `lets-go` says the change is merged, prints no `Records disagree:` line, and runs no step

#### Scenario: A stacked pull request merged into its base
- **WHEN** pull request #214 for `lets-go-one-rule-once` merged into `lets-go-procedures-return`, its issue #202 is still open, and the user runs `lets-go` on the branch `lets-go-one-rule-once`
- **THEN** `lets go request` finds #202 by the branch name and stops with `merged`, `lets-go` says the change is merged, and runs no `lets go records` and no step

#### Scenario: A rejected change is not claimed
- **WHEN** the user runs `lets-go 149` on the default branch, the branch `lets-go-chore` was deleted, and its pull request #170 is closed without merging
- **THEN** `lets go request` stops with `rejected`, `lets-go` says the change was rejected, runs no `lets go enter`, claims nothing and creates no branch

#### Scenario: A story shaped again after its pull request closed
- **WHEN** the user runs `lets-go 149` on the default branch, pull request #170 for `lets-go-chore` closed on 2026-12-10, and #149's body was last edited on 2026-12-12
- **THEN** `lets go request` stops with `reshaped`, `lets-go` shows its message, which names pull request #170 and says to give the story a new change name, and claims nothing

### Requirement: lets-go commits the discovery map on the story's branch
Discovery edits the discovery maps in the working tree on the default branch: `openspec/discovery.md`, and in a repository with several products the files under `openspec/discovery/`. Before it runs the shape step, `lets-go` SHALL run `git status --porcelain -uall -- openspec/discovery.md openspec/discovery`, which names each changed file and works when the folder does not exist. When that lists a path, `lets-go` SHALL look for this input's discovery, for an idea or an issue `#<i>`, as *A stopped discovery resumes from its parent issue* says. For an idea, it SHALL use what *Start from an idea* found. When this input has a discovery, the edits are that discovery's confirmed phases, and `lets-go` SHALL go on and run the shape step, which resumes the discovery or finishes its Finalize. When it has none, `lets-go` SHALL say the maps have uncommitted edits, name each path, say to commit or discard them, and stop. When the check went on only because one or more parents with no status line were this input's discovery, and the shape step then shaped none of those parents: the one issue it reports, or the parent it reports, is not one of them, the edits may be another discovery's: `lets-go` SHALL print the `Done shape` line, name each path the status command lists, say to commit or discard them, and stop in *Run the shape step*, before *Check the issue*. It SHALL claim nothing and create no branch. The shape step SHALL end on the default branch with the tree clean, except the discovery maps when discovery ran. When the shape step ran in this run and `lets go enter` created the branch of the issue it shaped, outside an epic run, `lets-go` SHALL run that status command again, on the branch, before *lets-go gives out the work that is due* reads the tree. A shape step that files a parent and its stories starts an epic run, as *A shape step that files a parent goes on as an epic run* says. In an epic run, the story's branch is in its own worktree, and `lets-go` SHALL commit the maps as *An epic run commits the discovery map on the first story it claims* says instead. It SHALL commit each path it lists, new files included. The commit is `git add -- <paths>`, then `git commit -m "docs: the discovery map from #<parent>" -- <paths>`. It SHALL never pass `openspec/discovery` itself to `git add` or `git commit`, because both fail on a path that matches no file. `<parent>` is the parent's number, or the story's when the parent became the one story. It SHALL commit no other path. When no discovery map changed, or no shape step ran in this run, it SHALL make no commit. When the run stops after discovery and before `lets go enter`, `lets-go` SHALL say that the discovery maps it names hold the discovery's edits, uncommitted on the default branch. While *Find the input's discovery* still takes the parent as this input's discovery, it SHALL say to leave the maps as they are, because running `lets-go` again with the same input resumes the discovery and keeps its edits. Otherwise, it SHALL say to commit or discard them before the next run, because a run stops on a dirty tree.

#### Scenario: The map is committed
- **WHEN** discovery changed `openspec/discovery.md`, the parent #190 became the one story `plugin-contract — ...`, and `lets go enter` created the branch `plugin-contract`
- **THEN** `lets-go` commits `openspec/discovery.md` alone on `plugin-contract` as `docs: the discovery map from #190`, and `git status --porcelain` then lists no path outside `.workspace/`

#### Scenario: A new map
- **WHEN** the project had no `openspec/discovery.md` and discovery created it
- **THEN** `lets-go` commits the new file the same way

#### Scenario: The run stops before Claim
- **WHEN** discovery turned the parent #190 into one story, *Check the issue* stops on #190's open blocker, and `openspec/discovery.md` is modified
- **THEN** `lets-go` says the map is uncommitted on the default branch, says to commit or discard it before the next run, and commits nothing

#### Scenario: A dirty map before the shape step
- **WHEN** `git status --porcelain` lists ` M openspec/discovery.md` before the shape step runs, and this input has no discovery
- **THEN** `lets-go` says the map has uncommitted edits, says to commit or discard them, and runs no step

#### Scenario: A dirty map from the discovery it resumes
- **WHEN** a run for `rewrite the backlog around a plugin model` stopped after Personas was confirmed, `git status --porcelain` lists ` M openspec/discovery.md`, and the open parent `Epic: plugin backlog` says `Discovery status: in-progress` with `Input: rewrite the backlog around a plugin model`
- **THEN** `lets-go` runs the shape step, which resumes the parent at the journey map, and the map commit after `lets go enter` takes the edits

#### Scenario: A dirty map after a stop during Finalize
- **WHEN** a run for `#180` stopped during Finalize, `git status --porcelain` lists ` M openspec/discovery.md`, the open parent `Epic: plugin backlog` has `Input: #180` and no status line, and `.workspace/lets-go/issue-180-shape-answers.yaml` holds the Phase 5 story table confirmed
- **THEN** `lets-go` does not say to commit or discard the map, and runs the shape step, whose round finishes Finalize on that parent

#### Scenario: A dirty map beside a finished discovery
- **WHEN** `git status --porcelain` lists ` M openspec/discovery.md` before the shape step for `#180` runs, the open epic `Epic: plugin backlog` has `Input: #180` and no status line, and `.workspace/lets-go/issue-180-shape-answers.yaml` does not exist
- **THEN** `lets-go` says the map has uncommitted edits, says to commit or discard them, and runs no step

#### Scenario: A dirty map beside a finished epic and an abandoned round
- **WHEN** `git status --porcelain` lists ` M openspec/discovery.md` before the shape step for `#180` runs, the open epic `Epic: plugin backlog` has `Input: #180` and no status line, `.workspace/lets-go/issue-180-shape-answers.yaml` holds one pair from an abandoned round, and the shape step reports `issue #180: Plugin contract`
- **THEN** `lets-go` prints the `Done shape` line, names `openspec/discovery.md`, says to commit or discard it, and stops before *Check the issue*. It claims nothing, creates no branch and makes no map commit

#### Scenario: A dirty map beside a finished epic, and a new discovery
- **WHEN** `git status --porcelain` lists ` M openspec/discovery.md` before the shape step for `#180` runs, the open epic `Epic: plugin backlog` has `Input: #180` and no status line, `.workspace/lets-go/issue-180-shape-answers.yaml` holds one pair from an abandoned round, and the shape step reports `epic #300: Plugin contract` with `story #301: Plugin loader`
- **THEN** `lets-go` prints the `Done shape` line, names `openspec/discovery.md`, says to commit or discard it, and stops before *Check the issue*. It starts no epic run, claims nothing and makes no map commit

#### Scenario: A later run with no shape step
- **WHEN** the user runs `lets-go #191` after the map was committed by hand, #191's packet is complete, and `lets go enter` creates the branch
- **THEN** `lets-go` makes no map commit

#### Scenario: A discovery that fits one story
- **WHEN** discovery edited the map and the parent became story #190, and `lets go enter` created #190's branch
- **THEN** `lets-go` commits the map as `docs: the discovery map from #190`

#### Scenario: A product's map and the root
- **WHEN** discovery moved the old map to `openspec/discovery/web-shop.md`, rewrote `openspec/discovery.md` as the root, and created `openspec/discovery/warehouse.md`, the parent became the one story `stock-alerts — ...`, and `lets go enter` created the branch `stock-alerts`
- **THEN** `lets-go` commits those three paths, and no other, on `stock-alerts` in one commit, `docs: the discovery map from #<parent>`

#### Scenario: A dirty product map before the shape step
- **WHEN** `git status --porcelain` lists ` M openspec/discovery/warehouse.md` before the shape step runs, and this input has no discovery
- **THEN** `lets-go` names `openspec/discovery/warehouse.md`, says to commit or discard it, and runs no step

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
- **WHEN** an edit adds `<base>` to *Enter the branch* in `SKILL.md` and to *Stack the story* in `skills/lets-go/references/epic-run.md`, and adds no row for it
- **THEN** the edit breaks this requirement, because two sections use `<base>` and it has no row under `## Placeholders`

#### Scenario: A placeholder with no row, in a reference file
- **WHEN** an edit adds `<base>` to *Stack the story* in `skills/lets-go/references/epic-run.md` only, adds no row for it, and does not say there what it stands for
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

### Requirement: The checkpoint names the prerequisite check it repeats
*Check the checkpoint* SHALL end by saying that, when the owner of the glossary definitions or the proposed base changed since *Find the source of demand* ran *Check the prerequisite*, the agent runs [Check the prerequisite](#check-the-prerequisite) again, before `lets go enter` claims the issue. It SHALL name that section and link to it. It SHALL not say `repeat steps 1 to 3`, and SHALL not say to go on with the packet, blocker and routing checks, which *Start* ran before `lets go enter`. When that second run finds an unresolved prerequisite, `lets-go` SHALL report it and stop, claiming nothing, whether the user named the issue or `next` picked it.

#### Scenario: The rerun is named
- **WHEN** a reader reads *Check the checkpoint* in `lets-go`
- **THEN** the reader finds a link to `#check-the-prerequisite` there, and no file of `lets-go` says `repeat steps 1 to 3` or `Go on with the normal packet, blocker and routing checks`

#### Scenario: The owner changed after next picked the story
- **WHEN** `next` picked #152, *Check the checkpoint* runs inside *Glossary preflight*, which *Enter the branch* runs, and #152's glossary owner has changed to #150, whose pull request has not merged
- **THEN** `lets-go` runs *Check the prerequisite* again, reports that #150 owns the definitions and has not merged, and stops without assigning #152 or creating a branch

### Requirement: A failed checkpoint check stops before the claim and repairs nothing
Each check in *Check the checkpoint* that fails SHALL make it return `checkpoint-failed`, with what it found. *Glossary preflight* SHALL then return `checkpoint-failed`, and *Enter the branch* SHALL report what was found and stop before it runs `lets go enter`, so that nothing is assigned and no branch is created. The run SHALL repair nothing: it SHALL not recover a missing commit, resolve a patch, drop or rewrite a commit, or change the working tree. The checks that can fail are:

- a checkpoint commit or the recorded head is missing, or exists only in a local checkout;
- the range from the base to the head holds a merge, a commit that is not recorded, or a commit that touches a path other than the recorded glossary paths;
- the context the commits need is not on the proposed base;
- the owned paths do not match the shaping baseline;
- the rehearsal finds a partial or conflicting patch.

An edit that the rehearsal finds already present on the base SHALL not be a failure: the import skips it. *Check the checkpoint* SHALL not say `Resolve a partial or conflicting patch` or `do not claim until it is recovered`.

#### Scenario: A missing checkpoint
- **WHEN** the **Glossary handoff** of #152 records a checkpoint commit that `git cat-file -e` cannot find after the recorded branch is fetched
- **THEN** `lets-go` reports the missing commit, and stops without assigning #152 or creating a branch

#### Scenario: A conflicting patch
- **WHEN** the rehearsal in `.workspace/` finds that a checkpoint commit conflicts with `openspec/glossary.md` on the proposed base
- **THEN** `lets-go` reports the conflict, and stops without assigning the issue, creating a branch or editing the glossary

#### Scenario: An edit already present
- **WHEN** the rehearsal finds that the base already holds one of two checkpoint commits, and the other applies cleanly
- **THEN** `lets-go` goes on to claim the issue, and the import skips the commit already present

#### Scenario: The wording that repairs is gone
- **WHEN** a reader reads `lets-go`
- **THEN** no file of `lets-go` says `Resolve a partial or conflicting patch` or `do not claim until it is recovered`, and *Check the checkpoint* returns `checkpoint-failed` where a check fails, with no word `stop`

### Requirement: Each part ends by saying what comes next
Every part but *End of the run* SHALL end its own text with a line that starts `Next:`, in the file that holds the part's heading. A part's own text runs from its heading to the next heading of any level, so the line comes before any subsection of the part. The line SHALL link the part or parts that can follow, and give the condition for each when there is more than one. A procedure that a part runs, such as *Find the source of demand*, *Confirm the packet* or *Glossary preflight*, SHALL say that it returns to the part that ran it, and SHALL have no `Next:` line. *End of the run* SHALL say that the run is over.

#### Scenario: Route says what comes next
- **WHEN** a reader reads the *Route* section of `skills/lets-go/SKILL.md`
- **THEN** its last non-empty line starts `Next:` and links `#enter-the-branch`

#### Scenario: A part with a subsection
- **WHEN** a reader reads *Run the epic* in `skills/lets-go/references/epic-run.md`, which has the subsection *Settle a story*
- **THEN** the last non-empty line before `### Settle a story` starts `Next:`, links `../SKILL.md#check-the-issue` with the story the epic run picked, and links `../SKILL.md#end-of-the-run` for when no story is left

#### Scenario: A part without a Next line
- **WHEN** an edit makes the *Set the question mode* section of `skills/lets-go/SKILL.md` end with no `Next:` line
- **THEN** the edit breaks this requirement

#### Scenario: Check the issue goes to shape or to route
- **WHEN** a reader reads *Check the issue*
- **THEN** its `Next:` line links `#run-the-shape-step` and `#route`, each with its condition

### Requirement: Each lets-go procedure returns a result
Each procedure of `lets-go` SHALL end by returning to the part that ran it, with a result. A procedure is a section under `## Procedures` in `SKILL.md`, or one of *Glossary preflight*, *Import the glossary checkpoint*, *Commit the discovery map*, *Find the input's discovery*, *Read a pull request's base*, *Take up a started story* and *Stack the story* in a reference file. *Glossary preflight*, which only *Enter the branch* runs, SHALL return to *Enter the branch*. A procedure SHALL not tell the agent to stop, and SHALL not name the part that runs next: the part that ran it decides. Outside code, a procedure's text, its subsections included, SHALL not hold the word `stop` or `stops`, in any case. A procedure that can end more than one way SHALL list its results in one closing list, after its steps. Each result in the list is a name in backticks, with when it is returned and what it carries, such as the issue, who has it, or what to tell the user. Within the procedure, the closing list SHALL be the only place that says what a result carries. A step of the procedure that returns a result SHALL name the result and the condition that selects it, and SHALL not say what it carries. A procedure that passes on a result of another procedure SHALL name it in its own list and link the list of the procedure that returns it, and SHALL not describe it again. The results SHALL be these:

| Procedure | Results |
|---|---|
| *Find the source of demand* | `found`, `unresolved`, `matches`, `no-match`, `picked`, `nothing-ready` |
| *Confirm the packet* | `complete`, `needs-shape`, `epic` |
| *Check the prerequisite* | `resolved`, `unresolved` |
| *Check the checkpoint* | `verified`, `checkpoint-failed`, `unresolved` |
| *Glossary preflight* | `no-owned-edits`, `verified`, `unresolved`, `checkpoint-failed` |
| *Import the glossary checkpoint* | `imported`, `import-failed` |
| *Commit the map in an epic run* | `committed`, `commit-failed`, `restore-failed` |
| *Read a pull request's base* | `on-story`, `not-stacked`, `edit-failed` |
| *Take up a started story* | `stacked`, `not-stacked`, `settled`, `fetch-failed`, `edit-failed`, `read-failed` |
| *Stack the story* | `stacked`, `settled`, `fetch-failed` |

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
- **WHEN** a reader reads step 3 of *Stack the story*, where a blocker's branch cannot be fetched
- **THEN** the step says to return `fetch-failed`, and only *Stack the story*'s closing list says that `fetch-failed` carries `<blocker-branch>` and Git's error

#### Scenario: A step says again what a result carries
- **WHEN** an edit makes step 3 of *Stack the story* say ``When a fetch fails, return `fetch-failed`, with `<blocker-branch>` and Git's error.``
- **THEN** the edit breaks this requirement, because the closing list already says what `fetch-failed` carries

#### Scenario: A passed-on result links its list
- **WHEN** a reader reads the results of *Glossary preflight*
- **THEN** *Glossary preflight* describes `no-owned-edits`, and for `verified`, `checkpoint-failed` and `unresolved` links the list of *Check the checkpoint*, and does not say again what those results carry

### Requirement: Each part names the action for each result
A part that runs a procedure SHALL name each result the procedure can return there. For each one, it SHALL say what to do: go on, run another part, or tell the user what the result carries and stop. The part SHALL give the action only. It SHALL not say again when the procedure returns the result, or what the result means, since the procedure's closing list says that. Where the action uses something the result carries, the part SHALL name that thing, such as `show the branch's error it carries`. A part SHALL not hold a catch-all such as `any other stop stands`. The overview's *Stops when* column SHALL name the results a part stops on.

#### Scenario: Check the issue acts on the packet's results
- **WHEN** a reader reads *Check the issue*
- **THEN** the reader finds `complete`, `needs-shape` and `epic`, each with its action

#### Scenario: Enter the branch acts on the claim's results
- **WHEN** a reader reads *Enter the branch*
- **THEN** the reader finds `unresolved`, `checkpoint-failed`, and each of the eight stop reasons of `lets go enter`, each with its action, and no `claimed` and no `branch-exists`

#### Scenario: A part gives the action only
- **WHEN** a reader reads the `branch-failed` action in *Enter the branch*
- **THEN** it says to show the stop's message, and to stop, and it does not say what the command undid

#### Scenario: A part restates a result
- **WHEN** an edit makes the `complete` action in *Check the issue* say that, for a Story with a parent, the result carries the parent's **Shared decisions**
- **THEN** the edit breaks this requirement, because *Confirm the packet*'s closing list already says what `complete` carries

#### Scenario: A claim with owned glossary edits
- **WHEN** *Glossary preflight* returns `verified` with two checkpoint commits, and `lets go enter` then prints `"created":true` and no stop
- **THEN** *Enter the branch* runs *Import the glossary checkpoint* with those two commits before it commits the discovery map

#### Scenario: A claim with no owned edits
- **WHEN** *Glossary preflight* returns `no-owned-edits`, and `lets go enter` prints no stop
- **THEN** *Enter the branch* runs no import

#### Scenario: An epic stops the run
- **WHEN** the user runs `lets-go` for `#194`, and *Confirm the packet* returns `epic`
- **THEN** `lets-go` says that an epic is built through its stories, lists its open sub-issues, claims nothing and stops

### Requirement: lets-go looks for the change's branch before the packet check
*Check the issue* SHALL look for the change's branch once for each issue it checks, through the `change-branch` key of the `lets go request` that read the issue. That read SHALL come before *Find the source of demand* and *Confirm the packet*, whether a blocker is open or not. `lets-go` SHALL run no `git branch --list <name>` and no `git ls-remote --heads origin refs/heads/<name>` itself. On a change's branch, the branch exists. *Enter the branch* SHALL use what *Check the issue* found only to decide whether to run *Glossary preflight*: `lets go enter` looks for the branch again, just before it acts, as the `go-enter` capability says. After a shape step, *Check the issue* SHALL run `lets go request` again for the shaped issue, whose title gives the name. Sometimes the branch exists and *Confirm the packet* returns `needs-shape`. Then `lets-go` SHALL say that the change has started on `<name>`, and why the packet needs shaping. It SHALL say to run `lets-shape` on `#<i>`, and stop. It SHALL do the same on the default branch and on the change's branch.

#### Scenario: The lookup comes before the packet check
- **WHEN** a reader reads *Check the issue*
- **THEN** `lets go request` and its `change-branch` key come before the link to `#confirm-the-packet`, and the section holds no `git ls-remote`

#### Scenario: A started change with a new comment, on the default branch
- **WHEN** the user runs `lets-go 123` on the default branch, `origin` has the branch `lets-go-chore`, and *Confirm the packet* returns `needs-shape` because #123 has a comment after the watermark
- **THEN** `lets-go` says the change has started on `lets-go-chore`, says to run `lets-shape` on #123, stops, and runs no shape step

#### Scenario: The same change, on its branch
- **WHEN** the user runs `lets-go` on the branch `lets-go-chore`, whose issue #123 has the same comment
- **THEN** `lets-go` says the same, and stops

### Requirement: Only an idea or a named issue goes to the shape step
`lets-go` SHALL run the shape step before `lets go enter` only for an idea, or for an issue the user named or confirmed as the same work. On `needs-shape`, `lets-go` SHALL run the shape step only when all three of these hold:

- the user named the issue, or confirmed it as the same work;
- the change's branch does not exist, locally or on `origin`;
- no shape step has run in this run.

Otherwise it SHALL say why the packet needs shaping, say to run `lets-shape` on `#<i>`, and stop, running no step. `next` SHALL count a candidate as ready only when *Check the prerequisite* returns `resolved` for it and *Confirm the packet* returns `complete`. It SHALL check the candidates in rank order, each with that candidate's number as `<i>` while it is checked. It SHALL skip a candidate for which either check fails. So `next` never sends an issue to the shape step, and never edits an issue it skips.

#### Scenario: Next skips a candidate with an unread comment
- **WHEN** `next` ranks #150 first and #151 second, #150 has a comment after the watermark, and #151's packet is complete
- **THEN** `lets-go` prints `Picked #151: <title>, the next ready issue.`, runs no shape step, and leaves #150 as it was

#### Scenario: Next skips a candidate with no Kind
- **WHEN** the Project's first Todo candidate, #160, has no Kind
- **THEN** `next` skips #160, and does not pick it

#### Scenario: A picked packet changes before the check
- **WHEN** `next` picked #151, and *Check the issue*'s *Confirm the packet* then returns `needs-shape` because a comment arrived in between
- **THEN** `lets-go` says to run `lets-shape` on #151, stops, claims nothing, and runs no shape step

#### Scenario: A named issue still goes to shape
- **WHEN** the user runs `lets-go` for `#180` on the default branch, no branch for its change exists, and #180 has no Kind
- **THEN** `lets-go` runs the shape step for #180

### Requirement: A lost claim drops the issue, and three lost claims stop the run
When `lets go enter` stops with `taken` for an issue the user named or confirmed as the same work, `lets-go` SHALL say who has it, and stop. In an epic run, the epic run picked each story, whether the user named the epic or the shape step filed it. When `lets go enter` stops with `taken` for such a story, `lets-go` SHALL settle the story with the line `#<story> <story-name>: not built, taken by <login>`, naming each login in the `assignees` key that the command prints. It SHALL count no lost claim, and SHALL pick again as *An epic run picks each story as next picks it* says. The three-lost-claims stop SHALL not apply in an epic run: the epic's stories are a fixed set, so the run always ends. When `next` picked the issue, `lets-go` SHALL leave out every issue lost in this run. It SHALL run `lets go request` again with no request, with every lost issue in `--exclude`, and take the first ready candidate that is left. It SHALL print the `Picked` line in the same form as the first pick: `Picked #<i>: <title>, the next ready issue.` It SHALL keep the lines it printed already. It SHALL go on from the blocker read with the new issue. When no candidate is left, it SHALL stop as when nothing is ready. Outside an epic run, after the third lost claim in one run, `lets-go` SHALL say that other sessions keep taking the picked issues, say to run `lets-go` again, and stop, claiming nothing.

#### Scenario: The lost issue is not picked again
- **WHEN** `next` picked #149, `lets go enter` stops with `taken` for it, and the candidate list read before the claim still holds #149
- **THEN** `lets-go` leaves #149 out, runs `lets go request --exclude 149`, and picks another issue

#### Scenario: A lost story under a parent
- **WHEN** discovery filed #190 with the stories #191 and #192, the epic run on #190 picked #191, and `lets go enter` stops with `taken` for it with the assignee `octocat`
- **THEN** `lets-go` settles #191 with `#191 plugin-contract: not built, taken by octocat`, picks #192 next, and picks no issue outside #190's stories

#### Scenario: Three lost claims
- **WHEN** `lets go enter` stops with `taken` for three picked issues in one run
- **THEN** `lets-go` says other sessions keep taking the picked issues, says to run `lets-go` again, claims nothing and stops

#### Scenario: A lost story in an epic run
- **WHEN** an epic run on #278 picked #279, and `lets go enter` stops with `taken` for it with the assignee `octocat`
- **THEN** `lets-go` settles #279 with `#279 epic-run-skeleton: not built, taken by octocat`, runs `lets backlog ready` again with `--exclude 279`, and does not stop

#### Scenario: Three lost stories in an epic run
- **WHEN** an epic run on #278 has five stories, and `lets go enter` stops with `taken` for three of them in turn
- **THEN** `lets-go` does not say that other sessions keep taking the picked issues, and goes on to pick from the two stories left

### Requirement: Each lets-go rule is written once
`lets-go` SHALL write each of these rules in one place. Every other place that uses a rule SHALL link to it or name it, and SHALL not restate it.

- The question mode, in *Set the question mode*.
- The form of each step's `Done` and `Failed` line and of shape's `Skipped` line, and what fills `<date>` and `<evidence>`, in one section.
- The order of the steps of the loop, each step's skill, `--for` value and session label, and each `Skipped` line but shape's: in none of `lets-go`'s files. `lets go records <name>` prints them in its `steps` key, as *go-records* says.
- The branch check, in *Check the issue*.
- What a `lets backlog` error does, in *Backlog errors*.
- The prerequisite check, in *Check the prerequisite*.
- The packet check, in *Confirm the packet*.
- When each procedure result is returned and what it carries, in the procedure's closing list, as *Each lets-go procedure returns a result* says.
- What a placeholder that one section uses stands for, in that section, as *Each placeholder in lets-go names one thing* says.
- Each step's done test, and each disagreement but the diverged branch: in none of `lets-go`'s files. `lets go records <name>` applies them, as *go-records* says, and the loop acts on what it prints.
- The claim, the branch and the worktree of a run's issue, the fast-forward, the schema read, the undo after a failure, and the message of each stop of `lets go enter`: in none of `lets-go`'s files. `lets go enter` does them, as *go-enter* says, and *Enter the branch* acts on what it prints.

A rule written once MAY run more than once. `next` runs *Check the prerequisite* and *Confirm the packet* on each candidate, and *Check the issue* runs both again for the picked issue. *Enter the branch*'s *Glossary preflight* SHALL run only *Check the checkpoint*, which runs *Check the prerequisite* again only when the owner of the glossary definitions or the proposed base has changed. *Find the source of demand* SHALL not say that it returns to *Enter the branch*, because *Enter the branch* never runs it.

#### Scenario: Each line form is written once
- **WHEN** a reader reads `lets-go`
- **THEN** the reader finds `Done shape: <date>. <evidence>` and `Skipped shape: #<i>'s packet is complete, last edited <date>.` once each

#### Scenario: Each preflight result is described once
- **WHEN** a reader reads `skills/lets-go/references/glossary-handoff.md` and *Enter the branch*
- **THEN** the reader finds what `verified` and `checkpoint-failed` carry once, in the closing list of *Check the checkpoint*, and what `unresolved` carries once, in the closing list of *Check the prerequisite*

#### Scenario: No done test is restated
- **WHEN** a reader reads *Give out the work* and *Read the report*
- **THEN** the reader finds `lets go records <name>` and no ordered list of the tests that say when plan, review plan, build or review build is done

#### Scenario: Claim looks for no branch
- **WHEN** a reader reads *Enter the branch* in `lets-go`
- **THEN** the reader finds no `branch-exists`, no `git branch --list` and no `git ls-remote`

#### Scenario: The preflight in Claim checks no prerequisite first
- **WHEN** `lets-go` runs *Enter the branch* for #152, whose **Glossary handoff** names #150 as the owner of its definitions, #150's pull request has merged, and neither the owner nor the base has changed since *Check the issue*
- **THEN** *Glossary preflight* runs *Check the checkpoint* only when #152 owns the edits, and does not run *Check the prerequisite* again

#### Scenario: No return to Claim
- **WHEN** a reader reads *Find the source of demand*
- **THEN** it does not say `When *Enter the branch* ran it, return to *Enter the branch*`

### Requirement: lets-go reads the glossary file only for a story with a glossary handoff
`SKILL.md` SHALL say to read `references/glossary-handoff.md` only when the issue's body has a **Glossary handoff** section. Where *Find the source of demand* runs *Check the prerequisite*, and where *Enter the branch* runs *Glossary preflight*, `SKILL.md` SHALL say what each returns for an issue with no such section: `resolved` and `no-owned-edits`, without reading the file. These are the results the moved text already gives for a story with no glossary handoff.

#### Scenario: An issue with no glossary handoff
- **WHEN** a reader reads *Find the source of demand* and *Enter the branch* in `SKILL.md`
- **THEN** each names **Glossary handoff** and links `references/glossary-handoff.md`, *Find the source of demand* names `resolved`, and *Enter the branch* names `no-owned-edits`

### Requirement: lets-go links each section it names
`skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/` SHALL name a section of a file by a link to its heading, every time, in prose and in table cells, the overview's *Next* column included. A link to a section of another `lets-go` file, or of another skill, SHALL use a path relative to the linking file, as *Every link inside lets-go names one of its headings* says. A section of another skill that a published flow does not install, such as *Check an earlier review* in `lets-review-plan`, which the `minimal` flow leaves out, SHALL stay in italics, so that every link resolves in both flows. A heading inside a step's prompt or a story prompt, which is not a heading of the file, SHALL be written as it is typed, in a code span, such as `## Stack`. `references/terms.md` is exempt: it copies `openspec/glossary.md` word for word, and the glossary names sections such as *Route* and *Glossary preflight* in italics.

#### Scenario: Every section reference is a link
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`, outside code
- **THEN** the reader finds no italic text that equals a heading of those files, such as `*Route*` or `*Check the issue*`

#### Scenario: An italic section name comes back
- **WHEN** an edit makes `skills/lets-go/SKILL.md`, which has a heading `## Route`, say `otherwise *Route*`
- **THEN** the edit breaks this requirement, because it names a section in italics and not by a link

#### Scenario: A section of another skill
- **WHEN** a reader reads *End of the run* in `skills/lets-go/SKILL.md`
- **THEN** the reader finds a link to `../lets-review-build/SKILL.md#finish-the-change`

#### Scenario: A section the minimal flow does not install
- **WHEN** a reader reads *Give out the work*
- **THEN** the reader finds `*Check an earlier review*` in italics and the `lets-review-plan` skill named, and no link to `../lets-review-plan/`

#### Scenario: A heading of the prompt frame
- **WHEN** a reader reads `references/story-run.md`
- **THEN** the reader finds `` `## Stack` `` and no `*Stack*`

#### Scenario: The glossary's copy keeps its italics
- **WHEN** a reader reads `references/terms.md`, which says `such as *Route* or *Give out the work*`
- **THEN** those italics break no rule, because this requirement exempts `terms.md`, and `terms.md` still matches `openspec/glossary.md`

#### Scenario: Italics that name no section
- **WHEN** `skills/lets-go/SKILL.md` has no heading `Resume mode`, and holds the text `*Resume mode*` inside a fenced code block
- **THEN** the file meets this requirement, because text in code names no section

### Requirement: lets-go reads and claims the backlog only through lets backlog
`lets-go` SHALL read the run's issue, its blockers, the ready issues of `next` and the issues whose title starts with the branch's name through `lets go request`, which reads them as `lets backlog item <i>`, `lets backlog ready` and `lets backlog find` do. In an epic run it SHALL read the ready issues with `lets backlog ready`. It SHALL read a candidate's packet with `lets backlog item <i>`, read an issue's comment thread with `lets backlog thread <i>`, through the *Issue comments* reference, search titles with `lets backlog find`, and claim the issue with `lets go enter <i>`, which claims and releases as `lets backlog claim <i>` and `lets backlog release <i>` do. It SHALL run `lets backlog release <i>` only where *Import the glossary checkpoint* releases the claim, and SHALL run no `lets backlog claim <i>`. It SHALL run no `gh project` command and no Project query. It SHALL run no `gh api graphql` thread query and no `gh issue view <i> --json createdAt`: the creation date comes from `lets backlog thread <i>`. It SHALL list the discovery parents with `lets backlog parents`, for *A stopped discovery resumes from its parent issue*, and SHALL run no `lets backlog unmarked`, no `gh issue` and no `gh label` command. Pull request reads and edits stay as `gh pr` commands.

#### Scenario: No backlog gh in the skill
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds no `gh project`, no `projectsV2`, no `--add-assignee`, no `--remove-assignee`, no `gh issue`, no `gh label`, no `lets backlog key` and no `lets backlog unmarked`, and finds `lets go request`, `lets backlog ready`, `lets backlog item <i>`, `lets backlog find`, `lets go enter <i>`, `lets backlog release <i>` and `lets backlog parents`, and no `lets backlog claim <i>`

#### Scenario: Why no shaped story is ready
- **WHEN** a shape step files #190 with the stories #191 and #192 in one wave, the epic run on #190 runs `lets backlog ready --only 191,192`, which returns no issues, and `lets backlog item 191` returns `"assignees": ["octocat"]`
- **THEN** the epic run settles #191 with `#191 <story-name>: not built, assigned to octocat`

#### Scenario: An epic's sub-issues
- **WHEN** the user runs `lets-go` for #52, and `lets backlog item 52` returns Kind Epic and `subIssues` #136 and #137
- **THEN** `lets-go` says that an epic is built through its stories, lists #136 and #137, and runs no other command to find them

#### Scenario: The parent's Shared decisions
- **WHEN** `lets-go` confirms the packet of a Story whose parent is #52
- **THEN** it reads the parent's **Shared decisions** from the `parent` that `lets backlog item <i>` returned, and runs no `gh issue view 52`

### Requirement: A failed claim write stops the run
When the claim that `lets go enter` makes prints `result: failed`, the command stops with `claim-failed` before it creates a branch, as the `go-enter` capability says. `lets-go` SHALL show the stop's message, which names the write that failed, its message and what the issue may be left holding, such as the user as an assignee, and stop. It SHALL not release the claim, and SHALL run no step. When creating the branch fails and the release then fails too, the command stops with `branch-failed`, and `lets-go` SHALL show the stop's message, which holds both errors, and stop.

#### Scenario: The Status write fails
- **WHEN** the claim in `lets go enter 149 --name lets-go-chore --schema lets-minimal` prints `"result": "failed"`, `"write": "status"` and `"message": "field not found"`
- **THEN** `lets-go` shows the stop's message, which says that the `status` write failed with `field not found` and that #149 may still list the user as an assignee, creates no branch and stops

#### Scenario: Release fails after a branch failure
- **WHEN** creating the branch `lets-go-chore` fails, and the release prints `failed` with `"write": "unassign"`
- **THEN** `lets go enter` stops with `branch-failed`, and `lets-go` shows its message, which holds the branch error and the release error, and stops

### Requirement: lets-go shows an item by its label and runs commands with its key
`lets-go` shows an item to a person in the lines it prints, the questions it asks and the text it writes in an issue. There, `#<i>`, `#<parent>` and `#<story>` SHALL stand for that item's `label`, as `lets backlog` returns it. Where `lets-go` runs a command, `<i>`, `<parent>` and `<story>` SHALL stand for the item's `key`. The `## Placeholders` section of `skills/lets-go/SKILL.md` SHALL say so once. With the GitHub backlog provider the label is `#` and the issue number, so every line reads as it did before.

#### Scenario: A GitHub pick
- **WHEN** `next` picks the issue whose `key` is `149` and whose `label` is `#149`
- **THEN** `lets-go` prints `Picked #149: <title>, the next ready issue.` and runs `lets go enter 149`

#### Scenario: A pick on another backlog provider
- **WHEN** `next` picks the item whose `key` and `label` are both `PROJ-12`
- **THEN** `lets-go` prints `Picked PROJ-12: <title>, the next ready issue.` and runs `lets go enter PROJ-12`

### Requirement: An epic run picks each story as next picks it
An epic run SHALL pick its stories one at a time with the `next` case of *Find the source of demand*, and SHALL start each picked story's run before it picks again, so the stories of one wave run at the same time. The current wave SHALL be the earliest wave, as *An epic run prints its waves before the first pick* found them, that holds a story not settled yet. The candidates SHALL be the current wave's stories that are not settled yet and whose run has not started in this epic run, and no other issue. `lets-go` SHALL pass the current wave's stories to `lets backlog ready` as `--only`, every story already settled or started in this epic run as `--exclude`, every met story as `--met-blockers`, as *An epic run counts a blocker as met when its story's pull request is ready* says, and every story not settled yet that has its change's branch as `--started`, as *An epic run resumes the stories this user started* says, such as `lets backlog ready --only 280,281 --exclude 279 --met-blockers 279 --started 281`. With no story settled or started it SHALL pass no `--exclude`, with no met story no `--met-blockers`, and with no such branch no `--started`. A story is settled once the epic run has given it its line. The rank, *Check the prerequisite* and *Confirm the packet* on each candidate SHALL be those of `next`, so a story of a later wave SHALL not be picked while the current wave has a story not settled, whatever its Priority. Every story of the current wave that is ready and passes those checks SHALL start, with no limit on how many run at once. A sub-issue in another repository SHALL not be passed in `--only`: its number can name an issue of this repository.

When the case returns `picked`, `lets-go` SHALL print `Picked #<i>: <title>, the next ready story under #<parent>.`, or the `Resumed` line for a story passed in `--started`. It SHALL then go on from the blocker read in *Check the issue* with that story as `<i>`, as for an issue number: *Check the issue*, *Route*, *Enter the branch* and *Set the question mode*, in this session. It SHALL then start the story's run in a child session, in the story's worktree, as *An epic run runs each story in a child session* says, and pick again without waiting for it to end. It SHALL rank the stories again for every pick, because a story settled in this run can change what is ready. It SHALL run no `git switch <default>` between picks: its checkout stays on the default branch.

When the case returns `nothing-ready`, every story of the current wave not settled yet and not started SHALL get its `not built` line, in the epic's order. The epic run SHALL then wait for the wave's children, as *An epic run waits for the children of a wave* says. When a later wave holds a story not settled yet, `lets-go` SHALL then pick again, from that wave. Otherwise the epic run SHALL end as *An epic run ends with one line per story* says.

#### Scenario: The first pick
- **WHEN** an epic run on #278 starts, nothing is settled, wave 1 holds only #279, `lets backlog ready --only 279` lists #279, and its prerequisite and packet pass
- **THEN** `lets-go` prints `Picked #279: epic-run-skeleton — lets-go on an epic with open stories builds each ready story in turn, and ends with one line per story, the next ready story under #278.`, reads #279's blockers, and runs `lets go enter` for it

#### Scenario: Two stories of one wave start at once
- **WHEN** the waves are `Wave 1: #279` and `Wave 2: #280, #281`, #279 is settled with its pull request ready for review, and both #280 and #281 are ready
- **THEN** `lets-go` runs `lets backlog ready --only 280,281 --exclude 279 --met-blockers 279`, starts #280's child session, then runs `lets backlog ready --only 280,281 --exclude 279,280 --met-blockers 279` and starts #281's child session, before either child ends

#### Scenario: The next pick leaves out the settled stories
- **WHEN** the waves are `Wave 1: #279` and `Wave 2: #280, #281`, and the epic run has built #279 and settles it with its line
- **THEN** `lets-go` runs no `git switch`, then runs `lets backlog ready --only 280,281 --exclude 279`, with `--met-blockers 279` when #279's pull request is open and ready for review

#### Scenario: A started story in the pick
- **WHEN** an epic run on #278 starts, nothing is settled at the start, wave 1 holds #281 and #282, and only #282's change's branch `epic-run-resume` exists, on `origin`
- **THEN** the first pick runs `lets backlog ready --only 281,282 --started 282`

#### Scenario: A story of a later wave waits, whatever its Priority
- **WHEN** wave 1 holds #283, whose Priority is Could, and wave 2 holds #287, whose Priority is Must
- **THEN** the first pick runs `lets backlog ready --only 283`, and can pick only #283

#### Scenario: A wave with nothing ready
- **WHEN** the waves are `Wave 1: #283, #285` and `Wave 2: #286`, the epic run has built #285, #283 is blocked by #263, which is not a story of the epic, and `lets backlog ready --only 283,285 --exclude 285 --met-blockers 285` returns no issues
- **THEN** `lets-go` settles #283 with `#283 <story-name>: not built, blocked by #263`, then runs `lets backlog ready --only 286 --exclude 283,285 --met-blockers 285`

#### Scenario: The last wave with nothing ready
- **WHEN** the current wave is the last, no child of it runs, and its pick returns `nothing-ready`
- **THEN** each story of that wave not settled yet gets its `not built` line, and the epic run goes to *End of the run*

#### Scenario: A candidate whose packet is not complete
- **WHEN** `lets backlog ready` lists #281 and #282, and *Confirm the packet* returns `needs-shape` for #281
- **THEN** `lets-go` picks #282, runs no shape step for #281, and #281 is not settled yet

#### Scenario: A sub-issue in another repository
- **WHEN** the epic's open sub-issues are #279 and `other-org/tools#5`
- **THEN** `lets-go` passes `--only 279`, and `other-org/tools#5` gets `not built, in another repository`

#### Scenario: The story runs in a child session
- **WHEN** the epic run has claimed #279 and created its worktree `.workspace/lets-go/worktrees/epic-run-skeleton`
- **THEN** `lets-go` runs `lets delegate step start --for story` for #279, with `--checkout .workspace/lets-go/worktrees/epic-run-skeleton`, and walks none of #279's steps in its own session

#### Scenario: No child session
- **WHEN** the epic run builds #279, and `lets delegate step wait` names #279's child with exit 3
- **THEN** the epic run gives out #279's work in its own session, in #279's worktree, once no other child of the wave runs, as *With no child session, the epic run walks the story itself* says

### Requirement: A failure or a stop skips only the stories that depend on it
While an epic run is on a story, from its pick to its line, a stop SHALL end that story's run, and not the epic run. This holds the same way for every stop of the parts and procedures the story runs through: a failed step, records that disagree, a pull request that is merged or closed, a stop of *Check the prerequisite*, a failed claim write, a `lets backlog` error, a `fetch-failed` from *Stack the story*, a worktree that cannot be created or that has changes that are not committed, and every other stop. The lost claim of *A lost claim drops the issue, and three lost claims stop the run* is unchanged: it settles the story with `not built, taken by <login>` and picks again. A stop between stories, such as a `lets backlog` error in a pick, SHALL still end the epic run, as *A backlog error stops the run* says. When children of the wave still run at that stop, the epic run SHALL first wait for each of them and settle its story, as *An epic run waits for the children of a wave* says, and start no other story.

On a stop in a story run, `lets-go` SHALL act in this order:

1. Do what the stop says, such as print the `Failed` line and the pull request's URL.
2. Settle the story with `failed at <step name>: <reason>` for a failed step, or `stopped: <reason>` for any other stop, with the worktree ending that *An epic run removes a built story's worktree* says. The story is `<failed>` from here on. Its worktree SHALL stay as it is, with any changes that are not committed: they stop no other story.
3. Settle each dependent of `<failed>`, in the epic's order, with `not built, it depends on #<failed>, which did not finish`, right after `<failed>`'s own line. A dependent is a story of the epic, in this repository and not settled yet, whose open blockers include `<failed>`, or include another dependent, through any number of stories. Only "blocked by" links between the epic's own stories that are not settled yet count: a link through an issue outside the epic, or through a story settled before this stop, does not make a story a dependent. The line names `<failed>` itself, even when the dependence goes through other stories.
4. Go back to where the epic run was: the next pick of the current wave, or the wait for its children. Every story settled in steps 2 and 3 is passed in `--exclude`, so none of them is picked. The epic run SHALL run no `git switch`.

`lets-go` SHALL not retry a failed step in the same run. Running `lets-go` again on the failed story's branch carries on, as for any run. The end of an epic run SHALL print no count of built, failed or skipped stories: the per-story lines are its summary.

`<failed>` is a different placeholder from `<story>`, the story the line is for.

The rule's text SHALL appear once, under the heading *A stop in an epic run* in `references/epic-run.md`. Each stop keeps its own text. Each section that holds a stop a story can reach SHALL link the rule, next to its stops, as each `lets backlog` call links *Backlog errors*: *Backlog errors*, *Check the issue*, *Enter the branch*, *Give out the work*, *Run a step*, *Read the report* and *Relay the questions* in `SKILL.md`, and *Records that disagree* in `references/records.md`. The sentence after the overview that says any part stops on a `lets backlog` error SHALL link the rule too, and SHALL say that a stop in a story run ends only that story.

#### Scenario: A failed build
- **WHEN** an epic run on #278 has built #279, the build step of #391 reports `failed` with the reason `tests fail on main`, #392 is blocked by #391, #393 is blocked by #392, and #394 has no open blocker
- **THEN** `lets-go` prints the lines `#391 <story-name>: failed at build: tests fail on main; its worktree is at .workspace/lets-go/worktrees/<story-name>`, `#392 <story-name>: not built, it depends on #391, which did not finish` and `#393 <story-name>: not built, it depends on #391, which did not finish`, in that order, runs no `git switch`, and runs the next pick with `--exclude` naming #279, #391, #392 and #393, which can pick #394

#### Scenario: Records that disagree
- **WHEN** the walk of #391 finds that the records disagree, and no story of the epic is blocked by #391
- **THEN** #391's line is `#391 <story-name>: stopped: ` followed by the disagreement and its worktree ending, no story gets a `depends on` line, and the epic run goes on

#### Scenario: A failed claim write
- **WHEN** `lets go enter` for #391 stops with `claim-failed`
- **THEN** `lets-go` shows the stop's message, settles #391 with `#391 <story-name>: stopped: ` followed by that message, and picks again

#### Scenario: Uncommitted changes after a failure
- **WHEN** the build step of #391 reports `failed`, #394 has no open blocker, and `git status` in #391's worktree shows a modified file `skills/lets-go/SKILL.md` that is not committed
- **THEN** #391's line ends with `; its worktree is at .workspace/lets-go/worktrees/<story-name>`, the modified file is still there, no story gets a line that says the epic run stopped, and the epic run can still pick #394

#### Scenario: Changes only in .workspace
- **WHEN** the build step of #391 reports `failed`, and the only uncommitted files in #391's worktree are under `.workspace/`
- **THEN** the epic run settles #391 with its worktree ending, settles #391's dependents and goes on, as it does when the worktree has other changes

#### Scenario: A link through an issue outside the epic
- **WHEN** the build step of #391 fails, and #395, a story of the epic, is blocked only by #263, which is not a story of the epic and is blocked by #391
- **THEN** #395 gets no `depends on` line when #391 settles, and gets its own line later, such as `#395 <story-name>: not built, blocked by #263`

#### Scenario: A stop between stories
- **WHEN** the epic run has settled #391 after a failure, no child runs, and the next `lets backlog ready` returns an error
- **THEN** `lets-go` stops as *Backlog errors* says, and picks no other story

#### Scenario: A stop between stories while children run
- **WHEN** the child of #280 runs, and the pick after it returns a `lets backlog` error
- **THEN** `lets-go` starts no other story, waits for #280's child and settles #280, then stops as *Backlog errors* says

#### Scenario: The rule is written once
- **WHEN** a reader reads `skills/lets-go/references/epic-run.md`
- **THEN** the reader finds `not built, it depends on #<failed>, which did not finish` and `failed at <step name>: <reason>` once each across the files of `lets-go`, all under the heading *A stop in an epic run*, and finds `the epic run stopped at` in no file of `lets-go`

#### Scenario: Each section with a stop links the rule
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and `skills/lets-go/references/records.md`
- **THEN** the reader finds a link to `epic-run.md#a-stop-in-an-epic-run` in the overview's sentence on `lets backlog` errors, in each of *Backlog errors*, *Check the issue*, *Enter the branch*, *Give out the work*, *Run a step*, *Read the report* and *Relay the questions*, and in *Records that disagree*

#### Scenario: A section with a stop that does not link the rule
- **WHEN** an edit takes the link to `epic-run.md#a-stop-in-an-epic-run` out of *Run a step*
- **THEN** the edit breaks this requirement

### Requirement: An epic run stacks a story on its met blocker
In an epic run, when *Check the issue* finds that the story the epic run picked has an open blocker, and either no change's branch here or on `origin`, or a change's branch and no pull request, `lets-go` SHALL decide as follows, in this order, before it runs *Find the source of demand* for the story:

1. When an open blocker is not met, as *An epic run counts a blocker as met when its story's pull request is ready* says, `lets-go` SHALL settle the story with `not built, blocked by #<blocker>`, naming each open blocker that is not met, and pick again.
2. Otherwise `lets-go` SHALL fetch each open blocker's branch with `git fetch origin <blocker-branch>`. The base is the open blocker whose branch contains every other open blocker's branch: for each other open blocker, `git merge-base --is-ancestor origin/<other-branch> origin/<blocker-branch>` succeeds. With one open blocker, that blocker is the base. When two blockers' branches point at the same commit, the base is the first of them in the epic's order.
3. When no open blocker's branch contains all the others, `lets-go` SHALL settle the story with `not built, blocked by #<a> and #<b>, on different branches`, naming every open blocker, and pick again. Three or more blockers are named as `#<a>, #<b> and #<c>`.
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
- **THEN** `lets-go` settles #286 with `#286 <story-name>: not built, blocked by #284 and #285, on different branches`, claims nothing, and picks again

#### Scenario: A blocker that stopped being met
- **WHEN** `lets backlog ready` listed #280 with `--met-blockers 279`, and #279's pull request was marked as a draft before *Check the issue* read #280
- **THEN** `lets-go` settles #280 with `not built, blocked by #279`, claims nothing, and picks again

#### Scenario: A resumed story with a branch and no pull request
- **WHEN** the epic run resumes #282, whose branch `epic-run-resume` exists and has no pull request, and whose only open blocker #281 has the pull request #292 from `epic-run-failures`, open and ready for review
- **THEN** `lets-go` prints `Stacks on #281: epic-run-failures, pull request #292.`, `lets go enter` claims nothing, and the plan step's prompt holds a `## Stack` section with `--base epic-run-failures`

#### Scenario: Outside an epic run
- **WHEN** the user runs `lets-go 280` on the default branch, #279 is open and its pull request is ready for review, and no branch `epic-run-stacks` exists
- **THEN** `lets-go` says #279 blocks #280, creates no branch, and claims nothing

### Requirement: An epic run resumes the stories this user started
A started story SHALL be an open story of the epic, in this repository, that is assigned to the signed-in user, and whose change's branch exists here or on `origin`. A story assigned to the signed-in user with no such branch is not started: its line stays `not built, assigned to <login>`. When an epic run starts, `lets-go` SHALL look for each story's change's branch, here and on `origin`. Each pick SHALL pass every story of the epic in this repository, not settled yet, that has its change's branch, in `--started`. `lets backlog ready` keeps those assigned to the signed-in user as candidates, as *ready lists the ready issues in rank order* says. A started story SHALL rank like any other candidate, and the met-blocker rule SHALL apply to it.

When the pick is a story passed in `--started`, `lets-go` SHALL print `Resumed #<i>: <title>, started in an earlier run, under #<parent>.` in place of the `Picked` line. It SHALL then go on with the story from the blocker read in *Check the issue*, as for a picked story. The branch exists, so `lets-go` SHALL not claim the story again: `lets go enter` enters the branch in the story's worktree, and the walk goes on from the first unfinished step.

#### Scenario: A story claimed in an earlier run
- **WHEN** an epic run on #278 starts, #282 is assigned to the signed-in user and In Progress, `origin` has the branch `epic-run-resume`, #282 has no pull request, and it has no open blocker
- **THEN** the pick passes `--started 282`, and when it picks #282, `lets-go` prints `Resumed #282: epic-run-resume — running lets-go on the epic again goes on with its unfinished stories, started in an earlier run, under #278.`, and `lets go enter` claims nothing and enters `epic-run-resume` in its worktree

#### Scenario: A started story ranks like any other
- **WHEN** #283 is Must and nobody has started it, and #282 is Should and started
- **THEN** the pick lists #283 before #282

#### Scenario: A started story waits for its blocker
- **WHEN** #282 is started, its only open blocker is #281, and #281's pull request is a draft
- **THEN** no pick lists #282, and #282's line is `#282 epic-run-resume: not built, blocked by #281`

#### Scenario: Assigned with no branch
- **WHEN** #284 is assigned to the signed-in user `octocat`, and no branch `epic-run-children` exists here or on `origin`
- **THEN** the pick does not pass #284 in `--started`, and #284's line is `#284 epic-run-children: not built, assigned to octocat`

#### Scenario: Started by someone else
- **WHEN** #285 is assigned to `hubot`, who is not the signed-in user, and `origin` has its change's branch
- **THEN** the pick passes #285 in `--started`, `lets backlog ready` does not list it, and #285's line is `#285 <story-name>: not built, assigned to hubot`

### Requirement: An epic run gives each story run a worktree of its own
In an epic run, every story run SHALL work in a git worktree of its own, even in a wave of one story. The epic run's own checkout SHALL stay where it is for the whole epic run: on the branch and at the commit it started on, whether that is the default branch or another branch of a checkout at the default branch. `<path>` is the story's worktree: `.workspace/lets-go/worktrees/<name>` in the epic run's checkout for a worktree the epic run creates, or the path `git worktree list --porcelain` prints for one it reuses, as *An epic run reuses a story's clean worktree* says.

*Enter the branch* SHALL run `lets go enter` with `--worktree` for each story that the epic run takes, so that the command creates the story's branch and worktree, or finds and reuses them, as the `go-enter` capability says. `<path>` SHALL be the `path` key that the command prints. `lets-go` SHALL pass:

- `--start <start>` when the epic run started in a checkout at the default branch on a branch of its own, where `<start>` is the `start` that the first `lets go request` printed. It SHALL pass that same commit for every story, in every wave, even after a fetch has moved `origin/<default>`;
- `--base origin/<blocker-branch>` for a stacked story.

When the command stops, the story's run SHALL stop with `stopped: ` followed by the stop's message, as *A failure or a stop skips only the stories that depend on it* says. The stop `taken` is the exception, as *A lost claim drops the issue, and three lost claims stop the run* says. The command runs `lets sync` in the worktree when git ignores the project's lets-spec skills, so the child finds the `lets-go` skill and the lets schemas. `lets-go` SHALL run no `git worktree add`, no `git check-ignore` and no `lets sync` of its own for the story.

From then on, every command of the story that reads or writes its branch SHALL run in `<path>`: *Import the glossary checkpoint*, the child session, and the walk in this session when no child session can start.

#### Scenario: A new story's worktree
- **WHEN** an epic run on #278 claims #279, which has no branch and no open blocker, on a repository whose default branch is `main`
- **THEN** `lets go enter` creates the worktree `.workspace/lets-go/worktrees/epic-run-skeleton` with the new branch `epic-run-skeleton` off `main`, and `git branch --show-current` in the epic run's checkout still prints `main`

#### Scenario: A new story's worktree from a T3 Code worktree
- **WHEN** an epic run on #278 starts in a checkout at the default branch on `t3/d0dcada9`, on a repository whose default branch is `main`, and claims #279, which has no branch and no open blocker
- **THEN** `lets-go` passes `--start <C>` to `lets go enter`, where `<C>` is the full commit that HEAD and `origin/main` shared, the command creates `epic-run-skeleton` and its worktree at `<C>` with no upstream, and `git branch --show-current` in the epic run's checkout still prints `t3/d0dcada9`

#### Scenario: A new story's worktree when the local default branch is behind
- **WHEN** an epic run on #278 starts in a checkout at the default branch on `t3/d0dcada9`, local `main` is at commit `C1`, HEAD and `origin/main` are at `C2`, the commits `C1..C2` changed `openspec/discovery.md`, the shape step's discovery left that file edited, and the epic run claims #279 first
- **THEN** `lets go enter` creates `.workspace/lets-go/worktrees/epic-run-skeleton` at `C2`, and the map commit `docs: the discovery map from #278` in that worktree holds the discovery's edits and none of the `C1..C2` changes

#### Scenario: A later wave after `origin/main` moved
- **WHEN** an epic run that started in a checkout at the default branch on `t3/d0dcada9`, with HEAD and `origin/main` at `C2`, claims #281 in its second wave after a fetch moved `origin/main` to `C3`, and #281 has no branch and is not stacked
- **THEN** `lets go enter` creates #281's branch and worktree at `C2`, not at `C3`

#### Scenario: A stacked story's worktree
- **WHEN** the epic run claims #280, stacked on #279, whose branch is `epic-run-skeleton`
- **THEN** `lets-go` passes `--base origin/epic-run-skeleton` to `lets go enter`, which creates `epic-run-stacks` and its worktree `.workspace/lets-go/worktrees/epic-run-stacks` off `origin/epic-run-skeleton`, with no upstream

#### Scenario: Ignored skills
- **WHEN** the epic run's checkout ignores `.agents/skills/lets-go`, and the epic run creates the worktree for #279
- **THEN** `lets go enter` runs `lets sync` in `.workspace/lets-go/worktrees/epic-run-skeleton` before the story's child session starts

#### Scenario: Committed skills
- **WHEN** git tracks `.agents/skills/lets-go` in the epic run's checkout
- **THEN** `lets go enter` runs no `lets sync` in the story's worktree

#### Scenario: A worktree that cannot be created
- **WHEN** `git worktree add` fails for #280, whose branch exists, with the error `fatal: '.workspace/lets-go/worktrees/epic-run-stacks' already exists`
- **THEN** `lets go enter` stops with `git-failed`, and #280's line is `#280 epic-run-stacks: stopped: fatal: '.workspace/lets-go/worktrees/epic-run-stacks' already exists`, and the epic run goes on with the other stories

#### Scenario: lets sync fails in a new worktree
- **WHEN** `lets go enter` for #279 created its branch and worktree, and stops with `sync-failed` and the message `lets sync failed in its worktree: no release folder`
- **THEN** #279's line is `#279 epic-run-skeleton: stopped: lets sync failed in its worktree: no release folder`, with no worktree ending, and `.workspace/lets-go/worktrees/epic-run-skeleton` does not exist

### Requirement: An epic run reuses a story's clean worktree
Before it creates a worktree for a story whose branch exists, `lets go enter` looks for a worktree that already has the branch checked out, as the `go-enter` capability says. An earlier epic run may have kept one, or the user may have made one. When it has no changes that are not committed outside `.workspace/`, the command uses it for the story's run, creates none, brings the branch up to date in it and prepares it as a new worktree, and `<path>` is its path. When it has such changes, the command stops with `worktree-changed`, and the epic run SHALL settle the story with `stopped: its worktree at <path> has changes that are not committed`, leave the worktree as it is, and go on with the other stories, as *A failure or a stop skips only the stories that depend on it* says.

#### Scenario: A clean worktree kept by an earlier run
- **WHEN** an earlier epic run stopped #281 and kept `.workspace/lets-go/worktrees/epic-run-failures`, which has no changes outside `.workspace/`, and the user runs `lets-go #278` again
- **THEN** the new run prints the `Resumed` line for #281, runs no `git worktree add` for it, and starts #281's child session in that worktree

#### Scenario: A worktree with changes
- **WHEN** `git worktree list --porcelain` shows `refs/heads/epic-run-failures` checked out at `/repo/.workspace/lets-go/worktrees/epic-run-failures`, and `git status` there shows a modified `skills/lets-go/SKILL.md`
- **THEN** #281's line is `#281 epic-run-failures: stopped: its worktree at /repo/.workspace/lets-go/worktrees/epic-run-failures has changes that are not committed`, the modified file is still there, and the stories that depend on #281 get their `depends on` lines

### Requirement: An epic run removes a built story's worktree
When a story run ends with the story's pull request ready for review, the epic run SHALL remove the story's worktree with `git worktree remove <path>`, before it settles the story, and SHALL keep the branch. It SHALL remove only a worktree under `.workspace/lets-go/worktrees/`: a worktree it reused from elsewhere stays as it is. When the removal fails, the epic run SHALL keep the worktree, and the story's line SHALL end with `; its worktree at <path> could not be removed: ` followed by Git's error.

When a story's run stops or fails, the epic run SHALL keep its worktree as it is, and the story's line SHALL end with `; its worktree is at <path>`. `<path>` is the `path` key that `lets go enter` printed, on a stop too. A story whose run stopped before its worktree existed, or whose new worktree `lets go enter` removed when it undid its work, has no such ending: `path` is `null`. A story that `lets go enter` stopped with `worktree-changed` has no such ending either, because its reason names the worktree.

#### Scenario: A built story
- **WHEN** the child for #279 ends with a `done` report, and #279's pull request is open and ready for review
- **THEN** the epic run runs `git worktree remove .workspace/lets-go/worktrees/epic-run-skeleton`, `git branch --list epic-run-skeleton` still prints the branch, and the line is `#279 epic-run-skeleton: <pr-url>`

#### Scenario: A worktree that cannot be removed
- **WHEN** #279 is built, and `git worktree remove` fails because the worktree holds an untracked file
- **THEN** the worktree is kept, and #279's line is `#279 epic-run-skeleton: <pr-url>; its worktree at .workspace/lets-go/worktrees/epic-run-skeleton could not be removed: ` followed by Git's error

#### Scenario: A failed story keeps its worktree
- **WHEN** the child for #391 ends with a `failed` report whose reason is `failed at build: tests fail on main`
- **THEN** the epic run removes no worktree, and #391's line is `#391 <story-name>: failed at build: tests fail on main; its worktree is at .workspace/lets-go/worktrees/<story-name>`

#### Scenario: A stop before the worktree exists
- **WHEN** `lets go enter` for #391 stops with `claim-failed`
- **THEN** #391's line is `#391 <story-name>: stopped: ` followed by the reason, with no worktree ending

### Requirement: An epic run commits the discovery map on the first story it claims
When a shape step ran in this run, and the epic run's `lets go enter` creates a story's branch and worktree, `lets-go` SHALL run `git status --porcelain -uall -- openspec/discovery.md openspec/discovery` in the epic run's own checkout. When it lists a path, `lets-go` SHALL carry each listed map into the story's worktree as it stands in the epic run's checkout, and commit them there, alone, as `docs: the discovery map from #<parent>`, before the story's child session starts. It SHALL then return each listed map in the epic run's checkout to its committed state, removing a map that was new, so that the checkout stays clean on the default branch. `lets-go` SHALL run this only for the first story the epic run claims, so a later story's claim makes no map commit, even when the first one failed. When the epic run claims no story, or a story it claims stops before its map commit, the maps' edits SHALL stay in the epic run's checkout. Before *End of the run*, whenever a shape step ran in this run, `lets-go` SHALL run the status command again in the epic run's checkout, and when it lists a path, SHALL say so as *lets-go commits the discovery map on the story's branch* says for a run that stops before `lets go enter`. When the shape step leaves the epic with no stories, or a shape step already ran when *Check the issue* finds a stopped discovery, `lets-go` SHALL name the maps' edits the same way before it stops.

#### Scenario: The first claimed story carries the map
- **WHEN** the shape step for #300 changed `openspec/discovery.md`, and the epic run claims #301 first, with the worktree `.workspace/lets-go/worktrees/plugin-contract`
- **THEN** the branch `plugin-contract` holds one commit `docs: the discovery map from #300` that changes `openspec/discovery.md` alone, and `git status --porcelain -- openspec/discovery.md` in the epic run's checkout lists nothing

#### Scenario: A later story carries no map
- **WHEN** the epic run on #300 then claims #302
- **THEN** `lets-go` makes no discovery map commit on #302's branch

#### Scenario: No story is claimed
- **WHEN** the shape step for #300 changed `openspec/discovery.md`, and no story under #300 is ready
- **THEN** `openspec/discovery.md` stays modified in the epic run's checkout, and `lets-go` says to commit or discard it before the next run

#### Scenario: The claimed story stops before its map commit
- **WHEN** the shape step for #300 changed `openspec/discovery.md`, the epic run claims #301, `lets sync` fails in #301's worktree, and no later story is claimed
- **THEN** `openspec/discovery.md` stays modified in the epic run's checkout, and before *End of the run* `lets-go` names it and says to commit or discard it before the next run

### Requirement: A run in a checkout at the default branch acts as on the default branch
A run that starts in a checkout at the default branch SHALL act as a run on the default branch does, wherever these requirements say what a run does on the default branch or that something needs the default branch: the entry table, the shape step, the `epic` case of *Check the issue*, *Enter the branch* and the epic run. On the default branch itself, `lets-go` SHALL create each change's branch and each story's worktree from `<default>`. In a checkout at the default branch on a branch of its own, it SHALL create each of them from `<start>`: the commit that the first `lets go request` of the run printed in its `start` key, which HEAD and `origin/<default>` shared after the fetch. It SHALL keep that commit for the whole run, so a later fetch that moves `origin/<default>` does not change where a new branch starts, and it SHALL give the new branch no upstream, so a plain `git push` never targets the default branch. There, *Glossary preflight*'s proposed base SHALL be that same commit. Uncommitted edits to the discovery maps SHALL then move to the new branch unchanged, even when the local `<default>` branch is behind `origin/<default>`. A stacked story SHALL start from `origin/<blocker-branch>`, wherever the run started, as *An epic run stacks a story on its met blocker* says. Outside an epic run, the run SHALL switch its checkout to the change's branch, as on the default branch, and leave the branch it started on as it was. A run on any other branch SHALL act as it does on a change's branch.

#### Scenario: A story from a T3 Code worktree
- **WHEN** the user runs `lets-go 308` in a checkout at the default branch on `t3/d0dcada9`, and #308, titled `step-strategy — ...`, has no branch here or on `origin`
- **THEN** `lets go enter`, with `--start` the commit that `lets go request` printed as `start`, claims #308 and creates `step-strategy` off that commit, the run goes on with `git branch --show-current` printing `step-strategy`, `git rev-parse --abbrev-ref step-strategy@{upstream}` fails because the branch has no upstream, and `t3/d0dcada9` still points at the commit it started on

#### Scenario: A story from a T3 Code worktree whose local default branch is behind
- **WHEN** the user runs `lets-go` with an idea in a checkout at the default branch on `t3/d0dcada9`, local `main` is at commit `C1`, HEAD and `origin/main` are at `C2`, the commits `C1..C2` changed `openspec/discovery.md`, and the shape step's discovery left that file edited and turned the idea into the one story #362, titled `fresh-start-point — ...`
- **THEN** `lets go enter` runs `git switch --no-track -c fresh-start-point <C2>`, with the full commit of `C2`, and it succeeds; the map commit `docs: the discovery map from #362` on `fresh-start-point` holds the discovery's edits and none of the `C1..C2` changes; and that commit's parent is `C2`

#### Scenario: A story on the default branch itself
- **WHEN** the user runs `lets-go 308` on `main`, and #308, titled `step-strategy — ...`, has no branch here or on `origin`
- **THEN** `lets go enter` runs `git switch --no-track -c step-strategy main`

#### Scenario: An epic from a T3 Code worktree
- **WHEN** the user runs `lets-go #278` in a checkout at the default branch on `t3/d0dcada9`, and #278's Kind is Epic with open sub-issues
- **THEN** `lets-go` starts an epic run on #278, and does not say that an epic run needs the default branch

#### Scenario: Nothing from a T3 Code worktree
- **WHEN** the user runs `lets-go` with nothing in a checkout at the default branch on `t3/d0dcada9`, and `next` picks #149
- **THEN** `lets-go` prints `Picked #149: lets-go-chore — ..., the next ready issue.` and goes to *Check the issue* with #149

#### Scenario: An epic on a change's branch
- **WHEN** the user runs `lets-go #278` on `lets-go-chore`, a branch the open issue #149's title starts with
- **THEN** the checkout is not at the default branch, and `lets-go` says that the issue and the branch do not match, starts no epic run and claims nothing

### Requirement: A story run's child gives out only its story's work
When the request starts with `You run a story run of a lets-go epic run:`, `lets-go` SHALL run as a story run's child. It SHALL take `<i>`, `<name>`, `<parent>`, `<schema>`, the route line, `<mode>` and any stack from the story prompt. It SHALL take `<schema>`, the change's schema, from the `Change schema:` label on the story prompt's second line, never from `Flow schema:`. When the current branch is not `<name>`, it SHALL end with a `failed` report whose reason is `stopped: the story run is on <branch>, not <name>`. Otherwise it SHALL run none of *Read the request*, *Check the issue*, *Route*, *Enter the branch* and *Set the question mode*, and SHALL claim nothing. It SHALL give out the work that is due on the branch `<name>`, as *lets-go gives out the work that is due* says, and run each step that is due as *Run a step* says, the subagent step on exit 3 included. Each step's prompt SHALL hold `<mode>` from the story prompt, and the story prompt's `## Stack` section when it has one.

The child's part SHALL be written in `skills/lets-go/references/story-run.md`, whose first lines say to read it only in a story run's child session. *Read the request* in `SKILL.md` SHALL link it for a request that starts with the story prompt's first line. `story-run.md` SHALL link *Give out the work* for the loop, and SHALL not restate it.

#### Scenario: A child on its branch
- **WHEN** a child session starts on the branch `story-run-child-sessions` with a story prompt for #284
- **THEN** it runs no `lets go enter`, no *Route* and no *Set the question mode*, and runs `lets go records story-run-child-sessions` before it gives out any step

#### Scenario: A child on another branch
- **WHEN** a child session starts on the branch `main` with a story prompt for the change `story-run-child-sessions`
- **THEN** it runs no step, and ends with a `failed` report whose reason is `stopped: the story run is on main, not story-run-child-sessions`

#### Scenario: A step prompt in a child
- **WHEN** the child writes the prompt for the plan step, and the story prompt says the question mode is `ask` and holds a `## Stack` section
- **THEN** the plan step's prompt says the question mode is `ask`, and holds the same `## Stack` section

#### Scenario: The child's part is in a reference file
- **WHEN** a reader reads `skills/lets-go/references/story-run.md` and *Read the request* in `skills/lets-go/SKILL.md`
- **THEN** the reference file says to read it only in a story run's child session, links `../SKILL.md#give-out-the-work`, and *Read the request* links `references/story-run.md` beside the text `You run a story run of a lets-go epic run:`

#### Scenario: The child takes the change's schema
- **WHEN** a reader reads step 1 of *Take up the story run* in `skills/lets-go/references/story-run.md`
- **THEN** it says to take `<schema>` from the `Change schema:` label on the story prompt's second line

### Requirement: A backlog error stops the run
When a `lets backlog` command, `lets go request` or `lets go enter` returns an `error`, `lets-go` SHALL stop, claim nothing more and run no step. For `no-backlog` it SHALL say to run the `lets-setup-backlog` skill. For `several-backlogs` it SHALL list each Project's title and URL, ask the user to unlink the extras, and never pick one. For any other error it SHALL show the error's `message`. The one exception is `error: unsupported` from `lets backlog thread <i>`: the backlog keeps no comments, so `lets-go` SHALL read it as an issue with no comments and go on, as the `issue-comments` capability says. *Backlog errors* SHALL hold this rule and its exception, and every part that runs a `lets backlog` command, `lets go request` or `lets go enter` SHALL link to it. When `lets go request` or `lets go enter` exits 4, `lets-go` SHALL show its stderr, and stop, claiming nothing and running no step.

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

#### Scenario: A thread read that fails
- **WHEN** `lets backlog thread 149` returns `"error": "backend-failed"` with the message `HTTP 502`
- **THEN** `lets-go` shows `HTTP 502`, claims nothing and stops

### Requirement: lets-go decides once whether the run starts in a checkout at the default branch
The first `lets go request` of the run, in *Read the request*, SHALL decide whether the run starts in a checkout at the default branch, as the glossary's *Checkout at the default branch* defines it and the `go-request` capability says. `lets-go` SHALL keep its `default`, `branch`, `at-default` and `start` keys to the end of the run as `<default>`, `<start-branch>`, the answer and `<start>`. When `branch` is `null`, on a detached HEAD, `<start-branch>` SHALL be `HEAD`. Edits that a shape step makes during the run SHALL not change the answer. Each later `lets go request` of the run SHALL carry `--start <start>` when `<start>` is not `null`, so that it runs none of the three checks again. Each `lets go enter` of the run SHALL carry the same `--start <start>`, so that a new branch starts from that commit. `lets-go` SHALL run none of the three checks itself: no `lets backlog find <branch>`, no `git status --porcelain` for this decision, and no `git fetch origin <default>`.

When the request starts with `You run a story run of a lets-go epic run:`, the session is a story run's child, and `lets-go` SHALL run no `lets go request`. The child reads its branch with `git branch --show-current`, and checks only that it is the story's, as *Take up the story run* says.
#### Scenario: A clean T3 Code worktree at the default branch's commit
- **WHEN** the user runs `lets-go 308` on `t3/d0dcada9`, a branch no open issue's title starts with, the checkout has no changes, and HEAD is the commit of `origin/main` after `git fetch origin main`
- **THEN** the checkout is at the default branch, and `lets-go` goes to *Check the issue* for #308 without saying that the issue and the branch do not match

#### Scenario: Changes only in the scratch folder
- **WHEN** the checkout on `t3/d0dcada9` holds the untracked file `.workspace/notes.md` and no other change, and HEAD is the commit of `origin/main`
- **THEN** the checkout is at the default branch

#### Scenario: A change outside the scratch folder
- **WHEN** the user runs `lets-go 308` on `t3/d0dcada9`, HEAD is the commit of `origin/main`, and `openspec/discovery.md` has an uncommitted edit
- **THEN** `lets go request` prints `"at-default":false` and stops with `issue-branch-mismatch`, and `lets-go` shows its message and stops

#### Scenario: A checkout behind origin
- **WHEN** the checkout on `t3/d0dcada9` has no changes, and HEAD is one commit behind `origin/main` after `git fetch origin main`
- **THEN** the checkout is not at the default branch

#### Scenario: A change's branch just after its claim
- **WHEN** the user runs `lets-go` with nothing on `lets-go-chore`, the checkout has no changes, HEAD is the commit of `origin/main`, and the open issue #149's title starts with `lets-go-chore — `
- **THEN** the checkout is not at the default branch, `lets go request` runs no `git fetch origin main`, and `lets-go` takes #149 as the issue

#### Scenario: The default branch with changes
- **WHEN** the user runs `lets-go 308` on `main`, the default branch, and `README.md` has an uncommitted edit
- **THEN** the checkout is at the default branch, and `lets go request` searches no title and runs no `git fetch origin main`

#### Scenario: The fetch fails
- **WHEN** the user runs `lets-go 308` on `t3/d0dcada9`, the checkout has no changes, and `git fetch origin main` fails with `fatal: unable to access 'https://github.com/o/r.git/'`
- **THEN** `lets go request` exits 4 with that error on stderr, and `lets-go` shows it, claims nothing, runs no step and stops

#### Scenario: A shape step's edits keep the answer
- **WHEN** a run that started in a checkout at the default branch on `t3/d0dcada9` runs a shape step whose discovery leaves `openspec/discovery.md` edited
- **THEN** the run still acts as in a checkout at the default branch when it claims the first story, and each later `lets go request` carries `--start` with the commit the first one printed

#### Scenario: A story run's child
- **WHEN** an epic run starts a story run's child on `step-strategy`, with a request that starts with `You run a story run of a lets-go epic run:`
- **THEN** the child runs no `lets go request`, and neither `lets backlog find step-strategy` nor `git fetch origin main`, before it takes up the story run

### Requirement: The prose holds the fixed lines the tests check
`skills/lets-go/SKILL.md`, or a file in `skills/lets-go/references/`, SHALL hold each of these strings, exactly as written: they are lines `lets-go` prints, commands it runs, and names, paths and markers that its steps and other skills read. A string may wrap across lines. `## Placeholders` SHALL be in `SKILL.md` itself, as *Each placeholder in lets-go names one thing* says:

- `Skipped shape: #<i>'s packet is complete, last edited <date>.`
- `Skipped shape: #<i>'s packet is complete; the backlog gives no edit date.`
- `Done shape: <date>. <evidence>`
- `Done plan: <date>. <evidence>`
- `Done review plan: <date>. <evidence>`
- `Done build contracts: <date>. <evidence>`
- `Done test: <date>. <evidence>`
- `Done build: <date>. <evidence>`
- `Done review build: <date>. <evidence>`
- `Records disagree:`
- `Assigning <assignment> to <session>: role <for>; models <models>.`
- `Questions: <mode>, because #<i> is a <Kind>.`
- `Questions: <mode>, because you asked for it.`
- `Questions: ask, because shape has not run yet.`
- `Questions: <mode>, because your lets config sets go.questions.`
- `lets go questions`
- `issue #<i>: <title>`
- `epic #<parent>: <title>`
- `story #<story>: <title>`
- `Plan review: <verdict> for <sha>`
- `Picked #<i>: <title>, the next ready issue.`
- `docs: the discovery map from #<parent>`
- `Discovery status: in-progress`
- `lets backlog parents`
- `lets go shape-name --issue <i>`
- `lets go shape-name --idea`
- `--for review-plan`
- `lets go records <name>`
- `the step reported done, but lets go records <name> says it is not done`
- `git status --porcelain`
- `.workspace/lets-go/<session>-prompt.md`
- `.workspace/lets-go/<session>-answers.yaml`
- `--answers-file`
- `.workspace/lets-delegate/<session>.prompt.md`
- `step-report`
- `asked a settled question again`
- `**3**: no fresh session can run here`
- `## Placeholders`
- `<shape-name>`
- `<session>`

Below, the skill means `SKILL.md` together with its reference files. The skill SHALL not hold `review.md`, `VERDICT:`, `#152 adds`, `#153 adds` or `#154 adds`. The skill SHALL not hold `Mark these open issues as discovery parents`: only `lets-setup-backlog` asks that question. The skill SHALL not say that `lets-go` takes chores only, or that `lets-go` needs an issue number on the default branch. The skill SHALL not say that review plan runs inside plan or inside build, or that `lets-go` reuses the `lets-build` skill. The skill SHALL not hold `Done review plan: the Plan review` or `with a Code review section`. The skill SHALL not hold the in-progress-only discovery query `gh issue list --state open --search '"Discovery status: in-progress" in:body' --json number,title,body`, which matches no parent during Finalize, and SHALL not hold the old parent query `gh issue list --state open --limit 500 --search '"Input:" in:body' --json number,title,body`, which stopped at 500 issues. The skill SHALL not say that a too-large idea ends the shape step with a `failed` report. The skill SHALL not hold `the first ready story under`, and SHALL have no heading *Pick the first ready story*. The skill SHALL not hold `--diff-filter` or `--format=%as`, and SHALL have no heading *Read the records*: `lets go records` makes those reads. The skill SHALL not hold `Skipped plan:`, `Skipped review plan:`, `Skipped build contracts:`, `Skipped test:`, `Skipped build:` or `Skipped review build:`, and SHALL have no heading *The step table*, *Walk the step table* or *The change's name*: the `line` key of each entry of the `steps` key of `lets go records <name>` holds each of those lines, as *go-records* says. *The step lines* SHALL stay as a `##` section of `SKILL.md`, and SHALL hold only shape's `Skipped` lines and the `Done` and `Failed` line forms. The skill SHALL not hold `openspec instructions apply`, `isDraft,body`, `git merge-base --is-ancestor <sha>` or `git show`, because `lets go records` makes the done tests' reads too. The skill SHALL not hold `idea-<slug>` or `<slug>`, and SHALL have no heading *The shape step's name*: the `go-shape-name` capability holds the naming rule. The README's `lets-go` section SHALL not say that an idea too large for one issue stops the run, or that review plan runs inside build.

#### Scenario: The fixed lines
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds every string this requirement lists, and does not find `review.md`, `VERDICT:`, `#152 adds`, `#153 adds`, `#154 adds`, `Mark these open issues as discovery parents`, `reuses the \`lets-build\` skill`, `runs inside build`, `Done review plan: the Plan review` or `with a Code review section`

#### Scenario: The too-large idea
- **WHEN** a reader reads `skills/lets-go/SKILL.md`, the files in `skills/lets-go/references/` and `README.md`
- **THEN** the skill does not say `end with a failed report that says so and names`, and the README does not say `An idea too large for one issue stops the run`

#### Scenario: The first-ready-story pick is gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader does not find `the first ready story under`, and no heading is `Pick the first ready story`

#### Scenario: The old discovery query
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `lets backlog parents`, and does not find `gh issue list --state open --limit 500 --search '"Input:" in:body' --json number,title,body` or `gh issue list --state open --search '"Discovery status: in-progress" in:body' --json number,title,body`

#### Scenario: The record reads are gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `lets go records <name>`, does not find `--diff-filter` or `--format=%as`, and no heading is `Read the records`

#### Scenario: The done tests' reads are gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader does not find `openspec instructions apply`, `isDraft,body`, `git merge-base --is-ancestor <sha>` or `git show`

#### Scenario: The step table header changes
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** no table has a header that starts `| Step | Skill |`, because `lets go records <name>` holds the steps

#### Scenario: The Skip lines of the loop are gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `Skipped shape: #<i>'s packet is complete, last edited <date>.`, does not find `Skipped plan:`, `Skipped review plan:`, `Skipped build contracts:`, `Skipped test:`, `Skipped build:` or `Skipped review build:`, no heading is `The step table`, `Walk the step table` or `The change's name`, and `## The step lines` is a heading of `SKILL.md`

#### Scenario: The slug rule is gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `lets go shape-name --issue <i>` and `lets go shape-name --idea`, does not find `idea-<slug>`, `<slug>` or `Join the first five words`, and no heading is `The shape step's name`

### Requirement: lets-go links each glossary term at its first use
In `skills/lets-go/SKILL.md`, the first mention of each of *Packet*, *Step*, *Build round*, *Step report*, *Question mode*, *Checkout at the default branch*, *Assignment* and *Delegate*, in any case and outside the frontmatter and code, SHALL sit in a link to that term's heading in `references/terms.md`, such as `[step report](references/terms.md#step-report)`. A mention of *Step report* SHALL not count as a mention of *Step*. The skill SHALL not repeat a definition that `terms.md` holds, so the opening paragraphs of `SKILL.md` SHALL link *Build round* and SHALL not say again what a build round is. The skill SHALL use the word assignment only in the sense of the glossary's *Assignment*. For an issue that lists this session's user, it SHALL say assignee, such as `the issue may still list you as an assignee`. The messages of `lets go enter` say what a failed claim or release leaves, so *Enter the branch* holds no such text of its own.

#### Scenario: Each term links at its first mention
- **WHEN** a reader finds, in `SKILL.md` outside the frontmatter and code, the first line that mentions each of `packet`, `step`, `build round`, `step report`, `question mode`, `checkout at the default branch`, `assignment` and `delegate`
- **THEN** that line holds a link to `references/terms.md#packet`, `#step`, `#build-round`, `#step-report`, `#question-mode`, `#checkout-at-the-default-branch`, `#assignment` or `#delegate`, as the term is

#### Scenario: A term used before its link
- **WHEN** an edit makes `SKILL.md` say `the issue's packet` on one line, and link `[packet](references/terms.md#packet)` only on a later line
- **THEN** the edit breaks this requirement, because the first line that mentions `packet` has no link

#### Scenario: An issue's assignee is not an assignment
- **WHEN** a reader reads *Backlog errors* and *Enter the branch* in `SKILL.md`
- **THEN** neither holds `your assignment` or `assignment of yours`, and *Backlog errors* says `assignee` where it names what the issue may still hold

#### Scenario: The step table's intro
- **WHEN** a reader reads the opening paragraphs of `SKILL.md`, before the overview table
- **THEN** it links `[build rounds](references/terms.md#build-round)` or `[build round](references/terms.md#build-round)`, and does not hold `commits the shared contracts only and ticks no task`, a phrase of the *Build round* entry in `terms.md`

## REMOVED Requirements

### Requirement: Claim instructions describe session arbitration
**Reason**: *Claim* leaves `lets-go`. `lets go enter` claims the issue, and the arbitration between two sessions is its behaviour, not text in the skill.
**Migration**: `lets go enter --help` says that an assigned issue gives `taken` before any write, that two sessions that claim at once normally give one winner and one `taken`, and where the claim comment's format and read-lag risk are, as the `go-enter` capability's *The help says what each key and each stop holds* says. The command releases with its own claim token when it undoes its work. The routing after a lost claim is unchanged.

### Requirement: Claim recovery names the next action
**Reason**: *Claim* leaves `lets-go`. The next action after a failed claim write or a failed release is now part of the stop's message that `lets go enter` prints.
**Migration**: the `go-enter` capability's *A failed claim write is a stop that says what may remain* and *A failure after a write undoes only what this call made* say what the message asks the user to do, `result: not-found` included. `lets-go` shows the message. *Recover from a failed import* in `references/glossary-handoff.md` still runs its own release, so it says there that on `result: not-found` the agent asks the user to inspect the issue before a retry.
