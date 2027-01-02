# lets-go Specification

## Purpose

Says what the `lets-go` skill does for a shaped Chore, Bug or Story, or for an idea in words: where it starts, how it shapes an idea or an unshaped issue, how it runs discovery for a large idea and builds every story it files, what it skips and how it says so, which question mode it picks, how it runs each step and reads its report, how it relays a step's questions to the user, and how the run ends.

## Requirements

### Requirement: Start finds, confirms, routes and claims the issue
`lets-go` SHALL hold *Find the source of demand*, *Confirm the packet*, *Route*, *Glossary preflight* and *Import the glossary checkpoint* as sections of its own, and SHALL hold no *Claim* section and no *The story's worktree* section. They SHALL sit under no `## Start` heading: the parts that *lets-go opens with an overview of its parts* lists call them. It SHALL name no section of `lets-build`. It SHALL run *Find the source of demand*, *Confirm the packet* and *Route* in its own session on every run. *Enter the branch* SHALL claim the issue and enter the change's branch with one `lets go enter <i>`, as the `go-enter` capability says, and act on its output as *Enter the branch acts on the result of lets go enter* says. The command looks for the branch again, here and on `origin`, just before it acts. It claims the issue and creates the branch only when neither has the branch, and otherwise claims nothing and enters the branch that exists, so a local branch that appears after *Check the issue* looked is entered, not claimed. A branch that appears only on `origin` after the command looked does not make it fail: the plan step's first push is rejected, and that step fails. `lets-go` SHALL run no `lets backlog claim <i>`, no `git switch` and no `git merge --ff-only` of its own, and no `gh` command on the backlog. On a change's branch, and whenever the change's branch exists, the command brings the branch up to date from `origin` before `lets-go` reads any record, and a local branch that has diverged from `origin/<name>` is a disagreement. In an epic run the command enters the branch in the story's own worktree, and the epic run's checkout stays where it is, as *An epic run gives each story run a worktree of its own* says. `lets-go` SHALL read the issue's blockers, and decide on an open one, before it runs *Find the source of demand* for that issue. The skill SHALL state this rule before that call, so that an agent that follows it in reading order decides on an open blocker before it reaches the section. The blocker read SHALL be `lets go request`, whose `issue`, `name` and `blockers` keys it uses, so the change's name is known as `lets go enter` names the branch, before *Confirm the packet* reads the title. *Confirm the packet* SHALL use that line's `packet` key for the run's issue, and *Route* its `route` key. Neither SHALL run `lets backlog item <i>` or `lets backlog thread <i>` for it. `lets-go` SHALL look for the change's branch as *lets-go looks for the change's branch before the packet check* says. When a blocker is open and the branch exists, locally or on `origin`, it SHALL name the open blockers and go on: the user has stacked the branch by hand. *Find the source of demand* SHALL still run *Check the prerequisite* for the issue. When it returns `unresolved`, `lets-go` SHALL report the unresolved owner or checkpoint, and stop, even on a stacked branch. When a blocker is open and no such branch exists, `lets go request` stops with `blocked`, and `lets-go` SHALL show the stop's `message`, and stop. In an epic run, for the story the epic run picked, *An epic run stacks a story on its met blocker* decides instead of that stop. The first case of *Find the source of demand*, for an issue the run already has, SHALL make no blocker decision of its own, because the blocker read has decided. That case SHALL cover an issue the user named, and an issue the run picked or shaped. Its heading SHALL not say the user named it: whether the user named it matters only to the shape step. Each procedure returns a result, and the part that ran it decides what comes next, as *Each lets-go procedure returns a result* says. *Check the issue* holds the blocker read. For an idea, `lets-go` SHALL run that section's second case, described work with no issue: the search for an existing issue. It SHALL show the user the matches and ask, in either mode, whether one is the same work. A yes SHALL make that issue `<i>`. On a no, or when the case returns `no-match`, `lets-go` SHALL run the shape step for the idea. With no number and no idea, `lets-go` SHALL run that section's third case, `next`, as *lets-go takes one issue number or an idea* says. After a shape report that names a parent and stories, `lets-go` SHALL go on as an epic run on that parent, as *A shape step that files a parent goes on as an epic run* says. It SHALL not run that third case again for the report's stories. When `lets go enter` stops with `taken`, `lets-go` SHALL go on as *A lost claim drops the issue, and three lost claims stop the run* says. When *Confirm the packet* returns `needs-shape`, `lets-go` SHALL go on as *Only an idea or a named issue goes to the shape step* says. When it returns `epic`, `lets-go` SHALL shape the epic when it is empty, as *An epic run shapes an empty epic first* says; stop when it is finished, as *A finished epic stops the run* says; shape it when its discovery stopped partway, as *An epic run finishes a stopped discovery before it builds* says; and otherwise start an epic run, as *An epic run starts on an epic with open stories* says. Beside the commands those sections hold, the parts before *Give out the work* SHALL run only:

- `lets go questions`, run once when it reads the request, as *lets-go picks the question mode and says why* says;
- `lets go team`, run right after it, and once more after `lets go enter` enters a branch that existed, as *lets-go reads the team guidance before it claims anything* says;
- `lets go request`, run after both, as *lets-go takes one issue number or an idea* says, and again for each candidate that `next` or an epic run checks, in rank order, after a lost claim, for an issue the user confirms as the same work as an idea, and after a shape step for the issue or parent it shaped. Each of these later calls SHALL carry `--start <start>` when `<start>` is not `null`. It finds the default branch and the current one, decides whether the checkout is at the default branch, and makes the blocker read above, the branch lookup and the ready listing of `next`;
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
- **THEN** `lets-go` leaves #149 out, runs `lets go request --exclude 149`, runs `lets go request` for the new candidates in rank order, prints a new `Picked` line, and runs the blocker read, *Confirm the packet* and *Route* for the new issue from that call's result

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
When *Confirm the packet* returns `complete`, and no shape step ran in this run, `lets-go` SHALL print the `line` of the `packet` key that `lets go request` printed for the issue, once for that issue. That line is `Skipped shape: #<i>'s packet is complete, last edited <date>.`, or `Skipped shape: #<i>'s packet is complete; the backlog gives no edit date.` when the backlog keeps no comments, as the `go-request` capability says. `lets-go` SHALL run no command of its own for the date, and SHALL not build the line itself. When *Confirm the packet* returns `complete` after a shape step reported `done` in this run, `lets-go` SHALL print `Done shape: <date>. <evidence>` instead, with the report's `date` and its `evidence` joined with `; `. It SHALL print the `Done shape` line once per run: after a lost claim, *Check the issue* SHALL not print it again for the issue picked next, and in an epic run that a shape step started, it SHALL not print it again for any story. When *Confirm the packet* returns `needs-shape`, `lets-go` SHALL go on as *Only an idea or a named issue goes to the shape step* says, and print no skip line.

#### Scenario: An edited packet
- **WHEN** issue `#149`'s body was last edited on 2026-11-04, so `lets go request -- '149'` prints the `packet` `{"result":"complete","line":"Skipped shape: #149's packet is complete, last edited 2026-11-04."}`
- **THEN** `lets-go` prints `Skipped shape: #149's packet is complete, last edited 2026-11-04.`

#### Scenario: A packet never edited
- **WHEN** #149's `lastEditedAt` is null and its `createdAt` is `2026-11-03T10:00:00Z`
- **THEN** `lets-go` prints `Skipped shape: #149's packet is complete, last edited 2026-11-03.`, and runs no `gh issue view` and no `lets backlog thread 149`

#### Scenario: A backlog without comments
- **WHEN** issue `ACME-12`'s packet is complete, `lets backlog item ACME-12` returns the `label` `ACME-12`, and its backlog provider plugin has no comment methods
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

### Requirement: Review plan runs as a step, or is not in the route
On the minimal flow, when the schema is `lets-minimal`, review plan never runs. `lets-go` SHALL print `Skipped review plan: not in the lets-minimal route.` after the plan step is done, and before the build step. That line SHALL carry no date. On the standard flow, whatever the change's schema is, review plan runs or is omitted, as *lets-go chooses the reviews from what the change touched* says. When it runs, review plan SHALL be a step of its own. It SHALL run as *Each step runs through lets delegate step* says, with `--for plan` and `--name <name>-review-plan`. Its prompt SHALL say to invoke the `lets-review-plan` skill for the change, as *lets go step-prompt prints a walk step's prompt* in the `go-step-prompt` capability says. That skill reviews the plan, or lets its *Check an earlier review* decide, runs its own rounds, and records the review in the pull request description under **Plan review**. When the walk reaches review plan, `lets-go` SHALL take whether it is done from the `review-plan` key of the `done` key that `lets go records <name>` prints. The command applies *Check an earlier review*, as *go-records* says, and `lets-go` SHALL not apply its rules itself. When the answer is `false`, `lets-go` SHALL choose the plan review when the choice is due, and review plan SHALL run unless that choice omits it, whatever the change's `state`. So a `ready` change with no covering review and no omitted review goes to review plan, not build. The answer SHALL come from the command's latest output, so a pull request that a step in this run opened or changed is read after that step. When a review covers the plan before this run, `lets-go` SHALL print `Skipped review plan: the Plan review in pull request #<pr> says <verdict> for <sha>, committed <date>.`, the `line` of review plan's entry in the `steps` key, which *go-records* fills from the `review-plan` record, as *lets-go prints a done step's line as lets go records gives it* says. When the plan review is omitted, in this run or before it, that `line` is `Skipped review plan: omitted at <sha>, as the Check choices of pull request #<pr> say.` `lets-go` SHALL not cut the **Plan review** section out of the body to fill the line, and SHALL not run `git log` for its date. When the review plan step reports `done` in this run, `lets-go` SHALL print `Done review plan: <date>. <evidence>`, with the report's `date` and its `evidence` joined with `; `, as for any other step. The change's schema that picks the line SHALL be the `schema:` line of the first of these files that exists: the change's `openspec/changes/<name>/.openspec.yaml`, then the archived change's `openspec/changes/archive/<YYYY-MM-DD>-<name>/.openspec.yaml`. When neither exists, it SHALL be the route's schema. So an archived change keeps the schema it was built with, even when the route would now pick another.

#### Scenario: A chore's route
- **WHEN** `openspec/config.yaml` says `schema: lets-minimal`, the change's schema is `lets-minimal`, and the plan step reports `done`
- **THEN** `lets-go` prints `Skipped review plan: not in the lets-minimal route.` and goes on to build

#### Scenario: A chore on the standard flow
- **WHEN** `openspec/config.yaml` says `schema: lets-standard`, the change's schema is `lets-minimal`, its plan holds only `brainstorm.md` and `tasks.md`, the plan step reports `done`, and `lets-go` omits the plan review at `7d16565`
- **THEN** `lets-go` prints the choice with its reason, then `Skipped review plan: omitted at 7d16565, as the Check choices of pull request #167 say.`, and goes on to build

#### Scenario: A review that ran in this run
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the walk reached review plan with no **Plan review** section in pull request #167, and the review plan step reported `done` with the date `2026-11-05T10:00:00Z` and the evidence `Plan review: APPROVE for 7d16565` and `pull request #167`
- **THEN** `lets-go` prints `Done review plan: 2026-11-05T10:00:00Z. Plan review: APPROVE for 7d16565; pull request #167` before it runs build

#### Scenario: A schema with a review
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `lets go records lets-go-chore` maps `review-plan` to `true` under `done` and prints the `review-plan` record `{"commit":"7d16565","date":"2026-11-03","pr":167,"verdict":"APPROVE"}`
- **THEN** `lets-go` prints `Skipped review plan: the Plan review in pull request #167 says APPROVE for 7d16565, committed 2026-11-03.` and runs no review plan step

#### Scenario: A ready change with no review
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `lets go records lets-go-chore` maps `plan` to `true` and `review-plan` to `false` under `done`, and the choice for the plan review is `run`
- **THEN** the next step to run is review plan, with `--for plan` and `--name <name>-review-plan`, and build runs only after it reports `done`

#### Scenario: A stale review
- **WHEN** the **Plan review** section says `Reviewed: 7d16565` and `- **Verdict:** APPROVE`, a later commit changed `design.md` that no rebuttal names, so `lets go records lets-go-chore` maps `review-plan` to `false`, and `lets-go` then chooses `run`
- **THEN** `lets-go` runs the review plan step, whose `lets-review-plan` runs a new round

#### Scenario: The body is read when the row is reached
- **WHEN** the plan step reported `done` in this run, and its brainstorm opened the pull request
- **THEN** `lets-go` takes review plan's answer from the output of `lets go records <name>` that it ran after the plan step's `done` report, not from the output before the walk

#### Scenario: An archived change on lets-minimal
- **WHEN** `openspec/changes/archive/2026-11-04-lets-go-chore/.openspec.yaml` says `schema: lets-minimal`, the issue's Size has since changed to M so that the route would pick `lets-standard`, and pull request #167's body has no **Plan review** section
- **THEN** `lets-go` prints `Skipped review plan: not in the lets-minimal route.`, and prints no `Records disagree:` line, because `lets go records lets-go-chore` reports no disagreement

### Requirement: lets-go picks the question mode and says why
In *Read the settings*, before it asks GitHub for anything, `lets-go` SHALL run `lets go questions` from the repo root, once per run. When the command exits non-zero, `lets-go` SHALL show the user its stderr and stop. It SHALL then claim nothing and run no step. Otherwise it SHALL keep the `questions` value the command printed for the whole run. Each time it picks the question mode, it SHALL take the first of these that is set. First, the question mode the user named in the request. Then the kept `questions` value, when it is not `null`. Then the Kind's default: `auto` for a Chore or a Bug, and `ask` for a Story or any other Kind, because *Confirm the packet* reads any other Kind as a Story. It SHALL print the line for the source it used. For the request's question mode: `Questions: <mode>, because you asked for it.` For the config's: `Questions: <mode>, because your lets config sets go.questions.` For the Kind's: `Questions: <mode>, because #<i> is a <Kind>.` Before a shape step, the Kind is not settled. The question mode for the shape step SHALL be the request's, when named; else the config's, when set; else `ask`. In that last case the line SHALL read `Questions: ask, because shape has not run yet.` After the shape step, `lets-go` SHALL pick the question mode again, in the same order, and print its line. *Set the question mode* SHALL hold this rule, and *Run the shape step* SHALL link to it, not write it again. `lets-go` SHALL never ask the user which question mode to use. The question mode SHALL hold for the whole run and SHALL not be kept for a later run. It SHALL put the question mode, and what it means for the step, into every step prompt.

#### Scenario: The question mode line
- **WHEN** issue `#149` is a Chore and Start has passed
- **THEN** `lets-go` prints `Questions: auto, because #149 is a Chore.` before it runs plan

#### Scenario: A Story
- **WHEN** issue `#152` is a Story and Start has passed
- **THEN** `lets-go` prints `Questions: ask, because #152 is a Story.` before it runs plan

#### Scenario: A Bug
- **WHEN** the issue is a Bug
- **THEN** `lets-go` prints `Questions: auto, because #<i> is a Bug.` with the issue's number

#### Scenario: The user names the question mode
- **WHEN** the user runs `lets-go` for `#152`, a Story, and says `auto`
- **THEN** `lets-go` prints `Questions: auto, because you asked for it.` and relays at `auto`

#### Scenario: A later run
- **WHEN** an earlier run of `lets-go` for `#152` ran at `auto` because the user said so, and the user runs `lets-go` for `#152` again without naming a question mode
- **THEN** `lets-go` prints `Questions: ask, because #152 is a Story.`

#### Scenario: The shape step's question mode
- **WHEN** the user runs `lets-go add a --quiet flag to lets sync` without naming a question mode
- **THEN** `lets-go` prints `Questions: ask, because shape has not run yet.` before the shape step, and relays its questions at `ask`

#### Scenario: The question mode after shape
- **WHEN** the shape step wrote `#181` as a Chore, and the user named no question mode
- **THEN** `lets-go` prints `Questions: auto, because #181 is a Chore.` before it runs plan

#### Scenario: A named question mode holds through shape
- **WHEN** the user runs `lets-go auto add a --quiet flag to lets sync`, and the shape step writes a Story
- **THEN** `lets-go` prints `Questions: auto, because you asked for it.` before the shape step and again before plan

#### Scenario: The config sets the question mode
- **WHEN** the `lets` config holds `go.questions: auto`, issue `#152` is a Story, the user named no question mode, and Start has passed
- **THEN** `lets-go` prints `Questions: auto, because your lets config sets go.questions.` before it runs plan, and relays at `auto`

#### Scenario: The request's question mode beats the config's
- **WHEN** the `lets` config holds `go.questions: auto`, and the user runs `lets-go` for `#152`, a Story, and says `ask`
- **THEN** `lets-go` prints `Questions: ask, because you asked for it.`

#### Scenario: The config's question mode before shape
- **WHEN** the `lets` config holds `go.questions: auto`, and the user runs `lets-go add a --quiet flag to lets sync` without naming a question mode
- **THEN** `lets-go` prints `Questions: auto, because your lets config sets go.questions.` before the shape step, and again before plan

#### Scenario: The config holds no question mode
- **WHEN** `lets go questions` prints `{"questions":null}`, issue `#152` is a Story, and the user named no question mode
- **THEN** `lets-go` prints `Questions: ask, because #152 is a Story.`

#### Scenario: lets go questions fails
- **WHEN** the `lets` config holds `go.questions: loud`, and the user runs `lets-go` for `#152`
- **THEN** `lets-go` shows the user the command's stderr, which names `go.questions`, claims nothing, and runs no step

#### Scenario: Another Kind
- **WHEN** issue `#160` has the Kind Spike on the Project, its packet has every Story line, and the user named no question mode and the config sets none
- **THEN** `lets-go` prints `Questions: ask, because #160 is a Spike.`

#### Scenario: The rule is written once
- **WHEN** a reader reads *Run the shape step* in `lets-go`
- **THEN** the reader finds a link to `#set-the-question-mode`, and not the line `Questions: <mode>, because your lets config sets go.questions.`

### Requirement: Each step runs through lets delegate step
`lets-go` SHALL run shape, when it is needed, then plan, review plan, build contracts, test, build and review build, in that order. Build contracts and build are the build step's two build rounds: the contracts round and the code round. The test step runs between them. It SHALL run shape when *Check the issue* or *Start from an idea* sends the run to *Run the shape step*, before the walk. It SHALL run each other step when the loop of *lets-go gives out the work that is due* reaches the step's entry and finds it not done. For each step it SHALL write the prompt to `.workspace/lets-go/<session>-prompt.md`. `<step>` is `shape`, `plan`, `review-plan`, `build-contracts`, `test`, `build` or `review-build`. `<for>` is the `--for` value that starts the step's own session: `shape` for shape, and for every other step the `for` key of the step's entry in the `steps` key of `lets go records <name>`, as *go-records* says. `<for>` is also the role of the session, and a step SHALL have no guidance of its own: its session gets the guidance of its role, as *team-guidance* says. So the contracts round takes the guidance of the role `build` and credits the build model, as the code round does, and the test step takes the guidance of the role `test` and credits its own model. `lets-go` SHALL rank the test step's models as it ranks any other step's, and SHALL add no rule of its own about the build model's family: `lets delegate step instructions` already lists the models outside that family first, as *delegate-instructions* says. `lets-go` SHALL NOT pass `--for review-plan` or `--for review-build`, which start a read-only reviewer, as *delegate-step* says; the review step's own skill starts that reviewer. `<session>` is the step's session label: for every step but shape, the `session` key of the step's entry in the same `steps` key. For the shape step, it is `<shape-name>-shape`, where `<shape-name>` is the name `lets go shape-name` prints for the step's input, as *The shape step shapes an idea or an unshaped issue* says. It SHALL get the step's models from the `lets-choose-model` skill, for `--for <for>`, naming no author family, so the skill runs `lets delegate step instructions --for <for>`, leaves out a model the guidance rules out, and ranks the rest by the guidance first, then the order the options came in. `lets-go` SHALL hold no ranking rule of its own. When the skill returns `none-listed`, `lets-go` SHALL pass its own family as the one model. When it returns `none-allowed`, `lets-go` SHALL act as *lets-go asks which model to allow when the guidance allows none* says. It SHALL then run `lets delegate step run --for <for> --name <session> --prompt-file <that file> --effort high`, with one `--model` per ranked option, best first. `.workspace/lets-go/<session>-answers.yaml` can exist before the step's first round. When it holds at least one pair, that round SHALL add `--answers-file` with that file, as a resumed round does. An empty or unreadable answers file SHALL count as absent. Stdout SHALL go to `.workspace/lets-go/<session>-report.json` and stderr to `.workspace/lets-go/<session>-meta.txt`. When the skill returns `failed`, because `step instructions` exited non-zero, or `step run` exits non-zero other than 3, it SHALL show the user the command's stderr and stop.

#### Scenario: The skill names both commands
- **WHEN** a reader reads `skills/lets-go/SKILL.md`
- **THEN** the reader finds the `lets-choose-model` skill named in *Run a step*, `lets delegate step run --for <for>` and `none-listed`, reads there that a session takes the guidance of the role `<for>`, and does not find `the guidance first, then the order the options came in`

#### Scenario: The skill names the key each review step reads
- **WHEN** a reader reads *Run a step* in `skills/lets-go/SKILL.md`
- **THEN** it says that the review plan step runs with `--for plan`, that the review build step runs with `--for build`, that each session takes the guidance of the role `<for>`, and that the reviewers those steps start have the roles `review-plan` and `review-build`

#### Scenario: A step with a resolver
- **WHEN** `step instructions --for plan` lists `claude/claude-opus-5-5` and `gpt/gpt-6-luna`, and the guidance prefers `gpt`
- **THEN** `lets-go` runs `step run --for plan --name lets-go-chore-plan` with `--model gpt/gpt-6-luna --model claude/claude-opus-5-5`

#### Scenario: A run that starts at apply
- **WHEN** the first entry of the `steps` key whose `done` is `false` is build's
- **THEN** `lets-go` writes no plan prompt and no review plan prompt, and the first `step run` is `--for build`

#### Scenario: An answers file from an interrupted run
- **WHEN** `.workspace/lets-go/lets-go-chore-plan-answers.yaml` exists with one pair before the plan step's first round
- **THEN** that round's `step run` carries `--answers-file .workspace/lets-go/lets-go-chore-plan-answers.yaml`

#### Scenario: An empty answers file
- **WHEN** `.workspace/lets-go/lets-go-chore-plan-answers.yaml` exists and is empty
- **THEN** the first round's `step run` carries no `--answers-file`

#### Scenario: A timeout
- **WHEN** `step run` exits 6
- **THEN** `lets-go` shows the user the meta file, names the step, and stops without running the step again

#### Scenario: The shape step's answers file
- **WHEN** the user runs `lets-go add a --quiet flag to lets sync` again after a run stopped, and `.workspace/lets-go/idea-add-a-quiet-flag-to-f1ade72f-shape-answers.yaml` holds two pairs
- **THEN** the shape step's first round carries `--answers-file` with that file

#### Scenario: The review plan step's name
- **WHEN** the loop reaches review plan's entry for the change `lets-go-story`, whose `done` is `false`, `for` is `plan` and `session` is `lets-go-story-review-plan`
- **THEN** `lets-go` writes `.workspace/lets-go/lets-go-story-review-plan-prompt.md`, and runs `step run --for plan --name lets-go-story-review-plan` with it

#### Scenario: The review build step's own session
- **WHEN** the loop reaches review build's entry for the change `lets-go-story`, whose `done` is `false`, `for` is `build` and `session` is `lets-go-story-review-build`
- **THEN** `lets-go` runs `step instructions --for build`, then `step run --for build --name lets-go-story-review-build`, and runs no `step run --for review-build`

#### Scenario: The contracts round's session
- **WHEN** the loop reaches build contracts' entry for the change `lets-go-story`, whose `done` is `false`, `for` is `build` and `session` is `lets-go-story-build-contracts`
- **THEN** `lets-go` writes `.workspace/lets-go/lets-go-story-build-contracts-prompt.md` with `lets go step-prompt --for build-contracts`, runs `step instructions --for build`, then `step run --for build --name lets-go-story-build-contracts`, and runs no `step run --for build-contracts`

#### Scenario: The test step's session
- **WHEN** the loop reaches test's entry for the change `lets-go-story`, whose `done` is `false`, `for` is `test` and `session` is `lets-go-story-test`
- **THEN** `lets-go` writes `.workspace/lets-go/lets-go-story-test-prompt.md` with `lets go step-prompt --for test`, runs `step instructions --for test`, then `step run --for test --name lets-go-story-test`

#### Scenario: The test step's guidance
- **WHEN** `lets delegate step instructions --for test` lists `claude/claude-opus-5-5` and `gpt/gpt-6-luna`, in that order, its `selection` is `null`, and the build model was `claude/claude-opus-5-5`, but the contracts round's commit has no `Co-Authored-By` trailer that names a family, so the command kept the resolver's order
- **THEN** `lets-go` runs the test step with `--model claude/claude-opus-5-5 --model gpt/gpt-6-luna`, in that order, and moves no model ahead for its family

#### Scenario: The skill leaves the family order to the command
- **WHEN** a reader reads *Run a step* in `skills/lets-go/SKILL.md`
- **THEN** it says that `lets delegate step instructions` lists the models outside the builder's family first, and does not contain `no rule here ties them to the build model's family`

### Requirement: Exit 3 runs the step in a subagent
When `step run` exits 3 and its meta file names the prompt `lets` saved, `.workspace/lets-delegate/<session>.prompt.md`, `lets-go` SHALL run the step in a subagent. The subagent SHALL start with no context from the `lets-go` session. Its prompt SHALL be that saved file. It SHALL follow the saved prompt, work only in this repository, on the branch `<name>` or, for shape, on the default branch, and make only the changes that the step calls for. `lets-go` SHALL then save the subagent's final message, unchanged, to `.workspace/lets-go/<session>-message.md`, and run `lets delegate step read --message-file .workspace/lets-go/<session>-message.md`, with its stdout written to `.workspace/lets-go/<session>-report.json`. It SHALL read that report as it reads a report from `step run`. It SHALL NOT read the `step-report` block, check the report or add its date itself: `lets delegate step read` does that, as the `delegate-step` capability says. When `step read` exits with any code but 0, `lets-go` SHALL show the user its stderr, name the step, and stop. In an epic run's walk, `lets-go` SHALL save the message file in the story's worktree and run `step read` from that worktree, as it runs every other walk command there.

When `step run` with `--message` exits 3, its meta file names two prompts. `lets-go` SHALL continue the subagent that did the work with `.workspace/lets-delegate/<session>.messages.md` when its harness can do that. Otherwise a new subagent SHALL get `.workspace/lets-delegate/<session>.prompt.md`. For a reviewer, the subagent SHALL be read-only, and `lets-go` SHALL compare `git status --porcelain` and `git rev-parse HEAD` from before and after, stop when one of them differs, and write the answer as a message with `lets go message write --answers`, in place of `step read`. The text of that message SHALL start with the line `Answer of <session>:`, because the record names the coordinator as its sender.

#### Scenario: The subagent step
- **WHEN** `step run --for build` exits 3 and its stderr names `.workspace/lets-delegate/lets-go-chore-build.prompt.md`
- **THEN** `lets-go` runs a subagent with that prompt file, saves its final message to `.workspace/lets-go/lets-go-chore-build-message.md`, and runs `lets delegate step read --message-file .workspace/lets-go/lets-go-chore-build-message.md` with its stdout written to `.workspace/lets-go/lets-go-chore-build-report.json`

#### Scenario: A message for the subagent that did the work
- **WHEN** `step run --for test --message 3f2a9c1d` exits 3, and the harness can continue the subagent that ran `lets-go-chore-test`
- **THEN** `lets-go` gives that subagent the text of `.workspace/lets-delegate/lets-go-chore-test.messages.md`, and runs `lets delegate step read` on its final message

#### Scenario: What the subagent may change
- **WHEN** a reader reads *Run a step in a subagent*
- **THEN** it says that the subagent follows the saved prompt, works only in this repository on the branch `<name>`, and makes only the changes that the step calls for, and it does not say `may write files`

#### Scenario: A subagent with no block
- **WHEN** the subagent's final message holds no `step-report` block
- **THEN** the report file holds the `failed` report that `lets delegate step read` prints, whose reason names `step-report`, and `lets-go` treats the step as `failed` and stops

#### Scenario: A done report with no evidence
- **WHEN** the subagent's block holds `outcome: done` and no `evidence`
- **THEN** the report file holds the `failed` report that `lets delegate step read` prints, whose reason names `evidence`, and `lets-go` treats the step as `failed` and stops

#### Scenario: A subagent's marked question
- **WHEN** the subagent's block holds `outcome: needs-input` and one question with `ask: true`
- **THEN** `.workspace/lets-go/<session>-report.json` holds that question with `"ask":true`, as `lets delegate step read` printed it

#### Scenario: step read cannot read the message
- **WHEN** `lets delegate step read` exits 2 because it cannot read the message file
- **THEN** `lets-go` shows its stderr, names the step, and stops without reading a report

#### Scenario: A subagent step in an epic run's walk
- **WHEN** an epic run walks the story in the worktree `.workspace/lets-go/worktrees/fix-x`, and a step there exits 3
- **THEN** `lets-go` saves the subagent's final message under `.workspace/lets-go/worktrees/fix-x/.workspace/lets-go/` and runs `lets delegate step read` from `.workspace/lets-go/worktrees/fix-x`

### Requirement: lets-go relays a needs-input report in auto mode
When a report's outcome is `needs-input`, `lets-go` SHALL go through its questions in order. For a question with a `recommendation`, it SHALL take the recommendation as the answer, and tell the user the question and the answer it gave. It SHALL write that answer as the recommendation followed by ` (lets-go accepted the step's recommendation; the user did not decide)`. For a question without one, it SHALL ask the user that question alone, and wait for the answer before the next. It SHALL append every pair, in order, to `.workspace/lets-go/<session>-answers.yaml`. That file is a YAML list of `question` and `answer` mappings, and keeps the pairs of earlier rounds. `lets-go` SHALL then run the step again with the same `--prompt-file` and `--answers-file <that file>`, through the same `step instructions`, `step run` and exit 3 rules. Answers SHALL start a new session, with one exception: when the report also held a message, and the reply is open, the run of the step SHALL get the reply with `--message` too, so that the same session goes on when it can. A session that got a message, and that the loop did not give out as a step, SHALL get its answers in the same way, and runs again as *lets-go runs a waiting session again* says.

The rounds at `auto` SHALL have a limit. From a step's sixth `needs-input` report in a run, `lets-go` SHALL relay every question of that step as at `ask`: it SHALL ask the user each one, show the recommendation as the suggested answer, and write the answer as the user gave it, with no marker. Before the first such question, it SHALL print `Questions: ask for the rest of this step, because it asked for input five times.` once. The count SHALL be per step and per run: a new run, or another step, starts again at none. A report that holds messages and no question SHALL not count.

#### Scenario: A mixed report
- **WHEN** the plan step reports `needs-input` with `Which schema?` recommended `lets-minimal`, then `Confirm the ledger?` with no recommendation
- **THEN** `lets-go` tells the user it answered `Which schema?` with `lets-minimal`, asks the user `Confirm the ledger?`, writes both pairs to the answers file with the first marked as accepted by `lets-go`, and runs `step run --for plan` again with `--answers-file .workspace/lets-go/lets-go-chore-plan-answers.yaml`

#### Scenario: A second round
- **WHEN** the resumed step reports `needs-input` with one new question
- **THEN** the answers file holds the earlier pairs and the new one, in order, and the step runs a third time with it

#### Scenario: A step that keeps asking
- **WHEN** the question mode is `auto`, and the build step reports `needs-input` for the sixth time in this run, with `Which flag name?` recommended `--quiet`
- **THEN** `lets-go` prints `Questions: ask for the rest of this step, because it asked for input five times.`, asks the user `Which flag name?` with `--quiet` as the suggested answer, and writes the user's answer with no marker

#### Scenario: A report with only messages is no round of questions
- **WHEN** the question mode is `auto`, the build step reported `needs-input` five times with questions, and its next report holds one message and no question
- **THEN** `lets-go` handles the message, and prints no `Questions:` line

#### Scenario: Answers and a reply
- **WHEN** the report of `lets-go-chore-build` holds the question `Which flag name?` and a message to `test`, and the test writer replied with `77b0c1e2`
- **THEN** `lets-go` runs the build step once, with `--answers-file .workspace/lets-go/lets-go-chore-build-answers.yaml` and `--message 77b0c1e2`

#### Scenario: The fifth round is still answered
- **WHEN** the question mode is `auto`, and the build step reports `needs-input` for the fifth time in this run, with every question recommended
- **THEN** `lets-go` takes each recommendation as the answer, as for the first round, and prints no `Questions:` line

### Requirement: A run ends on done, failed, or a repeated question
`lets-go` SHALL run a step's rounds until its report is `done` or `failed`. At `auto`, from a step's sixth `needs-input` report in a run, the user answers every question of that step, as *lets-go relays a needs-input report in auto mode* says. When a `needs-input` report holds a question that is already in the answers file, `lets-go` SHALL stop, say the step asked a settled question again, and show the report. *Read the report* SHALL handle a failed shape step before any other failed step. For a failed shape step there is no branch: `lets-go` SHALL print `Failed shape: <reason>`, say to run `lets-shape` on the idea or the issue, name no branch and print no pull request URL. On a `failed` report from any other step it SHALL show the reason, name the step and the branch, and stop. It SHALL say that running `lets-go` again on the branch carries on from the first unfinished step. It SHALL print the pull request's URL only when the branch has a pull request. When it has none, it SHALL print no URL, and SHALL say that the branch has no pull request yet. It SHALL not run a failed step again in the same run.

#### Scenario: A failed apply
- **WHEN** the build step reports `failed` with reason `tests fail on main`
- **THEN** `lets-go` shows `tests fail on main`, names `build` and the branch, says to run `lets-go` again on the branch, and runs no review build

#### Scenario: A repeated question
- **WHEN** the resumed plan step asks `Which schema?` again, and that question is in the answers file
- **THEN** `lets-go` stops and says the step asked a settled question again

#### Scenario: A failed shape
- **WHEN** the shape step reports `failed`
- **THEN** `lets-go` prints `Failed shape:` with the reason, says to run `lets-shape`, names no branch, prints no pull request URL, and runs no plan

#### Scenario: A failed plan with no pull request
- **WHEN** the plan step reports `failed` on the branch `lets-go-chore` before its brainstorm opened a pull request, and `gh pr view lets-go-chore` finds none
- **THEN** `lets-go` names `plan` and `lets-go-chore`, says the branch has no pull request yet, and prints no URL

#### Scenario: The shape case comes first
- **WHEN** a reader reads *Read the report* in `skills/lets-go/SKILL.md`
- **THEN** the case for a failed shape step comes before the case for any other failed step

### Requirement: Review build ends the run
The review build step SHALL run the `lets-review-build` skill. When the flow's schema, the `schema:` line of `openspec/config.yaml`, is `lets-standard`, that skill reviews the code first, whatever the change's schema is, unless the step prompt says that `lets-go` omitted the code review. *Start* in `skills/lets-review-build/SKILL.md` SHALL say that the flow's schema decides the code review, that the change's schema and the route line in a `lets-go` step prompt do not, and that a `## Omitted review` section of the step prompt can omit it. On every flow it then follows the project's finishing rules, verifies, archives, and marks the pull request ready. When it reports `done` and the check that *A done report is checked against its record* sets passes, or when the loop of *lets-go gives out the work that is due* found every step done, the run SHALL have printed one line for shape and at least one for each entry of the `steps` key that no earlier run settled. The first lines of the entries SHALL be in the order of the entries. A step that runs again, as *lets-go gives out the work that is due* allows for review plan and build, SHALL print a `Done` line for each time. A step done before this run prints its entry's `line`, as *lets-go prints a done step's line as lets go records gives it* says. A done step prints `Done`, the step's spoken name, a colon, the report's `date` and its evidence: `Done build: <date>. <evidence>`. Review plan prints the line *Review plan runs as a step, or is not in the route* sets. A failed step prints `Failed`, the spoken name, a colon and the reason: `Failed review build: <reason>`. The spoken name has a space, never a hyphen. `lets-go` SHALL then print the pull request's URL and stop. In an epic run, it SHALL instead settle the story with its line and go on, as *An epic run picks each story as next picks it* says. It SHALL keep no state of its own outside `.workspace/`, and SHALL need none: without its files in `.workspace/lets-go/`, a run reaches the same step.

#### Scenario: A finished run
- **WHEN** review build reports `done` with evidence `archive commit 9a1b2c3` and `pull request #167 ready`
- **THEN** `lets-go` prints a line for shape, plan, review plan, build contracts, test, build and review build, then the pull request's URL

#### Scenario: A finished run on lets-standard
- **WHEN** the review plan step, the contracts round, the test step and the code round ran in this run on `lets-standard`, and review build reports `done`
- **THEN** the third line starts `Done review plan: `, the fourth starts `Done build contracts: `, the fifth starts `Done test: ` and the sixth starts `Done build: `

#### Scenario: A finished story in an epic run
- **WHEN** an epic run on #278 is building #279, and review build reports `done` for it with pull request #392 ready for review
- **THEN** `lets-go` prints `#279 epic-run-skeleton: https://github.com/sidereal-io/lets-spec/pull/392`, switches to the default branch, and ranks the epic's stories again, and the run is not over

#### Scenario: Every step was already done
- **WHEN** Start finds the archive folder `openspec/changes/archive/2026-11-04-lets-go-chore`, and pull request #167 is ready for review with a `Code review` section or a recorded omitted code review
- **THEN** `lets-go` runs no step, prints seven `Skipped` lines, then the pull request's URL

#### Scenario: A lets-minimal change on a lets-standard flow
- **WHEN** a reader reads *Start* in `skills/lets-review-build/SKILL.md`
- **THEN** it says that the flow's schema, the `schema:` line of `openspec/config.yaml`, decides the code review, that neither the change's schema nor the route line in a `lets-go` step prompt does, and that the review is omitted only when the step prompt's `## Omitted review` section says so

### Requirement: The prose holds the fixed lines the tests check
`skills/lets-go/SKILL.md`, or a file in `skills/lets-go/references/`, SHALL hold each of these strings, exactly as written: they are lines `lets-go` prints, commands it runs, and names, paths and markers that its steps and other skills read. A string may wrap across lines. `## Placeholders` SHALL be in `SKILL.md` itself, as *Each placeholder in lets-go names one thing* says:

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
- `lets go team`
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

Below, the skill means `SKILL.md` together with its reference files. The skill SHALL not hold `review.md`, `VERDICT:`, `#152 adds`, `#153 adds` or `#154 adds`. The skill SHALL not hold `Mark these open issues as discovery parents`: only `lets-setup-backlog` asks that question. The skill SHALL not say that `lets-go` takes chores only, or that `lets-go` needs an issue number on the default branch. The skill SHALL not say that review plan runs inside plan or inside build, or that `lets-go` reuses the `lets-build` skill. The skill SHALL not hold `Done review plan: the Plan review` or `with a Code review section`. The skill SHALL not hold the in-progress-only discovery query `gh issue list --state open --search '"Discovery status: in-progress" in:body' --json number,title,body`, which matches no parent during Finalize, and SHALL not hold the old parent query `gh issue list --state open --limit 500 --search '"Input:" in:body' --json number,title,body`, which stopped at 500 issues. The skill SHALL not say that a too-large idea ends the shape step with a `failed` report. The skill SHALL not hold `the first ready story under`, and SHALL have no heading *Pick the first ready story*. The skill SHALL not hold `--diff-filter` or `--format=%as`, and SHALL have no heading *Read the records*: `lets go records` makes those reads. The skill SHALL not hold `Skipped plan:`, `Skipped review plan:`, `Skipped build contracts:`, `Skipped test:`, `Skipped build:` or `Skipped review build:`, and SHALL have no heading *The step table*, *Walk the step table* or *The change's name*: the `line` key of each entry of the `steps` key of `lets go records <name>` holds each of those lines, as *go-records* says. *The step lines* SHALL stay as a `##` section of `SKILL.md`, and SHALL hold only the `Done` and `Failed` line forms, and say that shape's `Skipped` line is the `line` of the `packet` key of `lets go request`. The skill SHALL not hold `Skipped shape:`, `last edited <date>` or `the backlog gives no edit date`: `lets go request` prints shape's `Skipped` line. The skill SHALL not hold the route table's rows, such as `| Kind Chore |`, or `Route: lets-minimal, because`: `lets go request` prints the route line. The skill SHALL not hold `openspec instructions apply`, `isDraft,body`, `git merge-base --is-ancestor <sha>` or `git show`, because `lets go records` makes the done tests' reads too. The skill SHALL not hold `idea-<slug>` or `<slug>`, and SHALL have no heading *The shape step's name*: the `go-shape-name` capability holds the naming rule. The README's `lets-go` section SHALL not say that an idea too large for one issue stops the run, or that review plan runs inside build.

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
- **THEN** the reader does not find `Skipped shape:`, `Skipped plan:`, `Skipped review plan:`, `Skipped build contracts:`, `Skipped test:`, `Skipped build:` or `Skipped review build:`, no heading is `The step table`, `Walk the step table` or `The change's name`, and `## The step lines` is a heading of `SKILL.md`

#### Scenario: The route table is gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `## Route` and the `route` key of `lets go request`, and does not find `| Kind Chore |`, `Route: lets-minimal, because` or `relies on or creates`

#### Scenario: The slug rule is gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `lets go shape-name --issue <i>` and `lets go shape-name --idea`, does not find `idea-<slug>`, `<slug>` or `Join the first five words`, and no heading is `The shape step's name`

### Requirement: lets-go ships in both flows as an entry point
Both flows in `flows.json` SHALL ship `lets-go` and `lets-plan`. The routing table in `overlays/AGENTS.md` SHALL hold a row whose request is `Take a shaped story, bug or chore, or an idea in words, to a ready pull request in one run`, and a row whose request is `Start the next story, or move the current branch's change on`. Each row's answer SHALL be `The \`lets-go\` skill`, in that table's form. The README's usage table SHALL hold a row with the first request, and a row whose request is `Start the next story, or carry on the change on your current branch`, each with the answer `\`lets-go\``, in that table's form. Neither table SHALL keep a row whose request is `Take a shaped story, bug or chore to a ready pull request in one run`, and neither SHALL point a row at `lets-build`. The `lets-shape` rows SHALL stay: shaping alone is still a request. The Node skills check, `tests/contracts/skills.test.ts`, SHALL count `lets-go` as an entry point, which no schema, config or skill needs to name. The same check SHALL fail when a flow does not ship a skill that the routing table in `overlays/AGENTS.md` or a file of `lets-go` names, and SHALL name `flows.json` and the skill. Every flow SHALL ship each skill the routing table names, with no exemption, because every flow's agent gets the same routing table. A skill that only a file of `lets-go` names is exempt when a schema names it and the flow ships none of the schemas that name it: `minimal` ships only `lets-minimal`, so it may leave out `lets-review-plan`, which only `lets-standard` names. The check SHALL read the skills from those texts, not from a list typed into the test.

#### Scenario: The flows
- **WHEN** a reader reads `flows.json`
- **THEN** `standard` and `minimal` both list `lets-go` and `lets-plan` in `skills`

#### Scenario: A flow drops a skill that lets-go runs
- **WHEN** the Node skills check reads a small project written for the test, whose `flows.json` leaves `lets-plan` out of a flow, and whose `lets-go` names the `lets-plan` skill
- **THEN** the check fails, and its output names `flows.json` and `lets-plan`

#### Scenario: A flow drops an entry point that another flow's schema names
- **WHEN** the Node skills check reads a small project written for the test, whose routing table names the `lets-shape` skill, whose `flows.json` leaves `lets-shape` out of one flow, and whose only schema that names `lets-shape` belongs to the other flow
- **THEN** the check fails, and its output names `flows.json` and `lets-shape`

#### Scenario: A flow leaves out a skill that only another flow's schema runs
- **WHEN** the Node skills check reads this repository, whose `minimal` flow ships `lets-minimal` and leaves out `lets-review-plan`, which `lets-go` and `schemas/lets-standard/schema.yaml` name
- **THEN** the check passes

#### Scenario: The routing rows
- **WHEN** a reader reads `overlays/AGENTS.md` and `README.md`
- **THEN** each holds a row whose request is `Take a shaped story, bug or chore, or an idea in words, to a ready pull request in one run` and whose answer names `lets-go`. Each holds its next-story row with the answer `lets-go`. Neither holds the row without the idea, or a row that names `lets-build`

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

### Requirement: lets-go runs for a Chore, a Bug or a Story
`lets-go` SHALL run on the repository's default branch, or on a change's branch. A change's branch is a branch named after the change, whose issue `lets-go` finds as *lets-go takes one issue number or an idea* says. On any other branch it SHALL say that `lets-go` runs on the default branch or on a change's branch, and stop. It SHALL run for an issue whose Kind is Chore, Bug or Story. It SHALL run for an issue of any other Kind but Epic as for a Story. It SHALL also run for an idea or an unshaped issue, which the shape step turns into one. It SHALL add no Kind check of its own: an Epic starts an epic run where *Confirm the packet* returns `epic`, as *An epic run starts on an epic with open stories* says. It SHALL read no parent's **Shared decisions** itself: `lets go request` reads them for the route, as the `go-request` capability says. When a procedure returns a result that ends the run, such as `unresolved` for a glossary prerequisite, `lets-go` SHALL stop as the part that ran it says.

#### Scenario: A change's branch
- **WHEN** the current branch is `lets-go-chore`, and issue #149's title starts with `lets-go-chore — `
- **THEN** `lets-go` runs for #149 on that branch, and claims nothing

#### Scenario: A Story
- **WHEN** the issue's Kind is Story, it has a parent, and `lets go request` prints a complete `packet` and a `route`
- **THEN** `lets-go` prints the `route`'s `line`, runs no command for the parent, and goes on to the first step

#### Scenario: A Bug
- **WHEN** the issue's Kind is Bug and its packet has every Bug line
- **THEN** `lets-go` goes on to *Route* without reading a parent

#### Scenario: An Epic
- **WHEN** the issue's Kind is Epic, it has open sub-issues, and the run started on the default branch
- **THEN** `lets-go` starts an epic run, and claims nothing on the epic

#### Scenario: A branch with no issue
- **WHEN** the current branch is `fix-typo`, and no open issue's title starts with `fix-typo — `
- **THEN** `lets-go` says it runs on the default branch or on a change's branch, and stops

#### Scenario: A glossary prerequisite still stops
- **WHEN** the issue's **Glossary handoff** names an owner whose pull request has not merged
- **THEN** `lets-go` stops as *Check the prerequisite* says, and runs no step

#### Scenario: Another Kind
- **WHEN** the issue's Kind is Spike, and its packet has every Story line
- **THEN** `lets-go` goes on to *Route*, as for a Story

### Requirement: lets-go relays a needs-input report in ask mode
In `ask` mode, when a report's outcome is `needs-input`, `lets-go` SHALL ask the user every question, one at a time, in the report's order. It SHALL wait for each answer before the next question. For a question with a `recommendation`, it SHALL show the recommendation as the suggested answer. It SHALL write each answer as the user gave it, even when the user took the recommendation. It SHALL add no ` (lets-go accepted the step's recommendation; the user did not decide)` marker. It SHALL append every pair, in order, to `.workspace/lets-go/<session>-answers.yaml`. It SHALL then run the step again, as *lets-go relays a needs-input report in auto mode* says.

#### Scenario: A recommended question at ask
- **WHEN** the question mode is `ask` and the plan step reports `needs-input` with `Which schema?` recommended `lets-minimal`
- **THEN** `lets-go` asks the user `Which schema?`, shows `lets-minimal` as the suggested answer, and writes the user's answer with no marker

#### Scenario: The user takes the recommendation at ask
- **WHEN** the question mode is `ask` and the user answers a recommended question with the recommendation
- **THEN** the answers file holds the recommendation as the answer, with no marker, so the step records it as `User`

#### Scenario: A confirmation at ask
- **WHEN** the question mode is `ask` and the report holds `Do you confirm the ledger?` with no recommendation
- **THEN** `lets-go` asks the user that question alone, as it does at `auto`

### Requirement: lets-go takes one issue number or an idea
`lets-go` SHALL take one issue number, or an idea in words, or nothing. An issue number here is any item key of the backlog provider. A leading or trailing `ask` or `auto` may name the question mode. `lets-go` SHALL take that word off, and pass the rest of the request to `lets go request` as one argument in single quotes, after `--`, with each `'` in it written as `'\''`. With no such word, it SHALL pass the whole request. `lets go request` decides what the rest is, as the `go-request` capability says: `request: issue` when it is one word that is one of the backlog provider's keys, `request: next` when it is nothing, and `request: idea` otherwise. `lets-go` SHALL run no `lets backlog key`. With the GitHub backlog provider, `#149` and `149` name the issue whose key is `149`. For `request: issue` and `request: next`, the word SHALL name the question mode. For `request: idea` with no `stop`, the checkout is at the default branch, and `lets-go` SHALL ask the user whether that word names the question mode or is part of the idea, and show both readings. It SHALL ask in either mode, before *Start from an idea* runs. Only when the user says the word names the question mode SHALL `lets-go` take it off, as the question mode. Otherwise the word SHALL stay in the idea, and *Set the question mode* SHALL take the question mode from its next source. Every other request with words SHALL be the idea, kept word for word. For an idea in a checkout at the default branch, `lets-go` SHALL first run `lets go shape-name --idea` with the idea as one argument in single quotes, with each `'` in it written as `'\''`. When the command exits non-zero, `lets-go` SHALL show the user its stderr, which for an idea with no letter or digit in any script says that an idea needs at least one letter or digit, and stop. It SHALL stop before the discovery query and the title search, claiming nothing and running no step. Otherwise the `name` it prints SHALL be the idea's `<shape-name>`, and its `answers` the idea's answers file. In a checkout at the default branch, for `request: next`, `lets-go` SHALL take `next`: the third case of *Find the source of demand*, over the candidates in the `candidates` key. That case keeps their rank, and runs *Check the prerequisite*, then `lets go request` with the candidate's key, then *Confirm the packet* on each candidate, as *Only an idea or a named issue goes to the shape step* says. While it checks a candidate, `lets-go` SHALL read only the `packet` key of that candidate's `lets go request`, and SHALL not act on its `stop`. *Check the issue* acts on the `stop` once the candidate is picked. `lets-go` SHALL print `Picked #<i>: <title>, the next ready issue.` for the candidate it picks, then go on from the blocker read with that issue as `<i>`, with the result of that call. It SHALL run no second `lets go request` for the picked issue. When the case returns `nothing-ready`, `lets-go` SHALL say the backlog has nothing ready, suggest the `lets-shape` skill, and stop, claiming nothing. On another branch, `lets go request` finds the issue by the branch name, or stops with a reason. When the result holds a `stop`, `lets-go` SHALL show the stop's `message`, and stop, claiming nothing and running no step. It SHALL take an issue number as *Find the source of demand* takes a named issue. It SHALL take an idea as that section takes described work.
#### Scenario: Neither a number nor words
- **WHEN** the user runs `lets-go` alone on the default branch, and `next` finds `#149 lets-go-chore — ...` as the first ready issue
- **THEN** `lets-go` runs `lets go request -- '149'`, prints `Picked #149: lets-go-chore — ..., the next ready issue.`, and goes on to its blocker read with #149 from that call's result, with no second `lets go request -- '149'`

#### Scenario: Nothing is ready
- **WHEN** the user runs `lets-go` alone on the default branch, and no Todo issue is unassigned, unblocked and ready
- **THEN** `lets-go` says the backlog has nothing ready, suggests `lets-shape`, and claims nothing

#### Scenario: An issue number
- **WHEN** the user runs `lets-go` for `#149`
- **THEN** `lets-go` reads issue `#149` as *Find the source of demand* does for a named issue

#### Scenario: An idea
- **WHEN** the user runs `lets-go add a --quiet flag to lets sync` on the default branch
- **THEN** `lets-go` takes `add a --quiet flag to lets sync` as the idea, and searches for an existing issue as *Find the source of demand* does for described work

#### Scenario: An idea with a question mode
- **WHEN** the user runs `lets-go auto add a --quiet flag to lets sync` on the default branch, and answers that `auto` names the question mode
- **THEN** the idea is `add a --quiet flag to lets sync`, and the question mode is `auto`

#### Scenario: A question mode word that is part of the idea
- **WHEN** the user runs `lets-go ask before deleting the branch` on the default branch, and answers that `ask` is part of the idea
- **THEN** the idea is `ask before deleting the branch`, and *Set the question mode* takes the question mode from `go.questions` or the Kind

#### Scenario: A question mode with a number
- **WHEN** the user runs `lets-go ask #149`
- **THEN** `lets-go` runs `lets go request -- '#149'`, which returns `request: issue`; the question mode is `ask`, the issue is `#149`, and `lets-go` asks no question about the word

#### Scenario: An idea with no letters or digits
- **WHEN** the user runs `lets-go ???` on the default branch
- **THEN** `lets go shape-name --idea '???'` exits 2, and `lets-go` shows `lets go: an idea needs at least one letter or digit`, and stops, claiming nothing, before the discovery query and the title search

#### Scenario: Letters in another script
- **WHEN** the user runs `lets-go ログを直す` on the default branch
- **THEN** the idea is `ログを直す`, its `<shape-name>` is `idea-ログを直す-bffc2164`, and the run goes to *Start from an idea*

#### Scenario: No issue number on a change's branch
- **WHEN** the user runs `lets-go` with no issue number on the branch `lets-go-chore`, and one open issue's title starts with `lets-go-chore — `
- **THEN** `lets-go` takes that issue as `<i>`

#### Scenario: Two issues match the branch
- **WHEN** two open issues, #149 and #150, have titles that start with `lets-go-chore — `, and the user runs `lets-go` on `lets-go-chore`
- **THEN** `lets go request` stops with `several-change-issues`, and `lets-go` shows `Several open issues' titles start with "lets-go-chore — ": #149, #150. lets-go needs the issue number.`, and stops

#### Scenario: The number does not match the branch
- **WHEN** the user runs `lets-go` for `#149` on the branch `step-strategy`, and #149's title does not start with `step-strategy — `
- **THEN** `lets go request` stops with `issue-branch-mismatch`, and `lets-go` shows its message, which says that #149 and the branch step-strategy do not match, and stops

#### Scenario: Words on a change's branch
- **WHEN** the user runs `lets-go fix the typo in the README` on the branch `lets-go-chore`
- **THEN** `lets go request` stops with `idea-needs-default-branch`, and `lets-go` shows `An idea needs the default branch. Run lets-go with the idea in a checkout at the default branch.`, asks no question about any word, runs no step, and stops

#### Scenario: A key of another backlog provider
- **WHEN** the user runs `lets-go PROJ-12` on the default branch, and the backlog provider's keys look like `PROJ-12`
- **THEN** `lets go request -- 'PROJ-12'` returns `request: issue` with the item `PROJ-12` in `issue`, and `lets-go` takes `PROJ-12` as `<i>`

#### Scenario: One word that is not a key
- **WHEN** the user runs `lets-go refactor` on the default branch, and `lets go request -- 'refactor'` returns `request: idea`
- **THEN** `lets-go` takes `refactor` as the idea, and goes to *Start from an idea*

#### Scenario: One word with an apostrophe
- **WHEN** the user runs `lets-go can't` on the default branch
- **THEN** `lets-go` runs `lets go request -- 'can'\''t'`, which returns `request: idea`, and takes `can't` as the idea

#### Scenario: The key command fails
- **WHEN** the user runs `lets-go 149`, and `lets go request -- '149'` returns `"error": "unknown-backlog-provider"`
- **THEN** `lets-go` shows the error's `message`, claims nothing and runs no step

### Requirement: The shape step shapes an idea or an unshaped issue
`lets-go` SHALL run a step named `shape` when the request is an idea that no existing issue matches. It SHALL also run it when *Confirm the packet* returns `needs-shape` for an issue the user named, as *Only an idea or a named issue goes to the shape step* says, and for an epic the user named, as *An epic run shapes an empty epic first* and *An epic run finishes a stopped discovery before it builds* say. For an epic whose stopped Finalize *A stopped discovery resumes from its parent issue* found through another input's answers, the step SHALL run for that input, under that input's `<shape-name>`. It SHALL run that step as *Each step runs through lets delegate step* says, with `--for shape`, on the default branch, before any branch or change exists. The shape step SHALL run at most once per run. After it, a `needs-shape` result SHALL make `lets-go` say to run `lets-shape` on `#<i>`, and stop. `lets-go` SHALL take an input's `<shape-name>` and answers file from `lets go shape-name`: the `name` and `answers` it prints for `--issue <i>` for an issue, or for `--idea` with the idea. It SHALL build no shape name itself. Once the shape step reports `done` or `failed`, `lets-go` SHALL remove `.workspace/lets-go/<shape-name>-shape-answers.yaml`. When the step ran for an epic `#<i>` whose `Input:` line names another input, `lets-go` SHALL also remove that input's answers file, the `answers` that `lets go shape-name` prints for that input: otherwise a stopped round of that input leaves answers that *A stopped discovery resumes from its parent issue* finds when the run goes back to *Check the issue*. When the step reports `done` with an `epic #<parent>` line, `lets-go` SHALL also remove the answers file of `#<parent>`, the `answers` that `lets go shape-name --issue <parent>` prints, whatever input the step ran for: a stopped round of `lets-go #<parent>` may have left answers there. The step SHALL run `lets-shape` on the idea or on `#<i>`, with the prompt that *lets go step-prompt prints the shape prompt for an issue or an idea* in the `go-step-prompt` capability describes. `lets-shape` SHALL pick its path as the `discovery-checkpoints` capability says: it shapes the work as one issue, to the end of its comment reads, its reply and its glossary handoff, or runs discovery when the work is too large, as *The shape step runs discovery only after a yes* says. For an idea that the title search already checked, the step SHALL run no second title search. The step SHALL create no change and no change branch, and SHALL end on the default branch with a clean tree, except the discovery maps, `openspec/discovery.md` and the files under `openspec/discovery/`, when discovery ran; a glossary holding branch that `lets-shape` makes is allowed. The packet confirmation, the question about which product an idea belongs to, and the question that moves the map for a second product SHALL reach `lets-go` with no recommendation, so `lets-go` asks the user in either mode. The first evidence line of a `done` report SHALL be `issue #<i>: <title>` for one issue. When discovery filed stories, it SHALL be `epic #<parent>: <title>`, followed by `story #<story>: <title>` lines. When the step reports `done` for one issue, `lets-go` SHALL read `<i>` from that first evidence line. When it reports `done` for a parent and stories, `lets-go` SHALL take the parent as `<i>`, and go on as *A shape step that files a parent goes on as an epic run* says. A `done` report whose first evidence line is in neither form SHALL count as `failed`, with a reason that says the shape step named no issue. After a `done` report, Start SHALL go on from its blocker read with `<i>`, as for an issue number or an epic's number, and the shape line SHALL be `Done shape: <date>. <evidence>`. When the step reports `failed`, `lets-go` SHALL print `Failed shape: <reason>`, say to run `lets-shape` on the idea or the issue, name no branch, and stop. When exit 3 sends the step to a subagent, the subagent SHALL work on the default branch.

#### Scenario: An idea no issue matches
- **WHEN** the user runs `lets-go add a --quiet flag to lets sync`, and the search finds no open issue
- **THEN** `lets-go` writes `.workspace/lets-go/idea-add-a-quiet-flag-to-f1ade72f-shape-prompt.md`, and runs `lets delegate step run --for shape --name idea-add-a-quiet-flag-to-f1ade72f-shape`

#### Scenario: A short idea with punctuation
- **WHEN** the idea is `fix lets-sync — quiet output`
- **THEN** `lets-go` runs `lets go shape-name --idea 'fix lets-sync — quiet output'`, and takes the `name` it prints, `idea-fix-letssync-quiet-output-ef93442d`, as `<shape-name>`

#### Scenario: The shape prompt for an idea
- **WHEN** `lets-go` writes the shape prompt for the idea `add a --quiet flag to lets sync`, after the title search found no match
- **THEN** its header holds `add a --quiet flag to lets sync` and says the search ran and no open issue is the same work, and its `## What to run` section holds only ``Invoke the `lets-shape` skill for the idea above, and stop where it stops.``

#### Scenario: The shape prompt names discovery
- **WHEN** `lets-go` writes the shape prompt
- **THEN** its report rules name discovery's evidence lines, `epic #<parent>: <title>` and `story #<story>: <title>`, and the file holds none of `lets-shape`'s discovery rules: not `Run discovery on it?`, not `Discovery status: in-progress` and not *Resume mode*

#### Scenario: An idea the search already checked
- **WHEN** the shape step runs for the idea `add a --quiet flag to lets sync`, after the title search found no match
- **THEN** the step runs no title search of its own, creates the issue, ends on the default branch with a clean tree, and its first evidence line is `issue #<i>: <title>`

#### Scenario: The packet confirmation reaches the user
- **WHEN** the shape step reports `needs-input` with the packet confirmation, at `auto`
- **THEN** the question carries no `recommendation`, and `lets-go` asks the user it

#### Scenario: The answers file after shape
- **WHEN** the shape step for `idea-add-a-quiet-flag-to-f1ade72f` reports `done`, and `.workspace/lets-go/idea-add-a-quiet-flag-to-f1ade72f-shape-answers.yaml` holds three pairs
- **THEN** `lets-go` removes that file before it goes on, so the same idea typed again starts with no answers

#### Scenario: An epic's round removes its named input's answers
- **WHEN** a run for the idea `rewrite the backlog around a plugin model` stopped with #190 at `Discovery status: in-progress`, `.workspace/lets-go/idea-rewrite-the-backlog-around-a-9f0acd9e-shape-answers.yaml` holds one pair, and the user runs `lets-go #190`, whose shape step for #190 reports `done` for `epic #190`
- **THEN** `lets-go` removes `.workspace/lets-go/issue-190-shape-answers.yaml` and `.workspace/lets-go/idea-rewrite-the-backlog-around-a-9f0acd9e-shape-answers.yaml`, so the lookup back in *Check the issue* finds no discovery, and the epic run starts

#### Scenario: An idea's round removes the epic's own answers
- **WHEN** a run for `lets-go #190` resumed #190 at `Discovery status: in-progress`, left `.workspace/lets-go/issue-190-shape-answers.yaml` holding one pair, and stopped, and the user then runs `lets-go rewrite the backlog around a plugin model`, the idea #190's `Input:` line names, whose shape step reports `done` for `epic #190`
- **THEN** `lets-go` removes `.workspace/lets-go/idea-rewrite-the-backlog-around-a-9f0acd9e-shape-answers.yaml` and `.workspace/lets-go/issue-190-shape-answers.yaml`, so the lookup back in *Check the issue* finds no discovery, and the epic run starts

#### Scenario: Another idea with the same first five words
- **WHEN** a run for `add a --quiet flag to lets sync` stopped at `needs-input`, and the user now runs `lets-go add a --quiet flag to lets status`
- **THEN** the shape step runs under `idea-add-a-quiet-flag-to-cb62daa9-shape`, its first round carries no `--answers-file`, and `.workspace/lets-go/idea-add-a-quiet-flag-to-f1ade72f-shape-answers.yaml` stays as it was

#### Scenario: Confirm the packet stops after shape
- **WHEN** the shape step reported `done` for #181 in this run, and *Confirm the packet* then returns `needs-shape` because #181 has no Kind
- **THEN** `lets-go` says to run `lets-shape` on #181, stops, and runs no second shape step

#### Scenario: An issue with no packet
- **WHEN** the user runs `lets-go` for `#180`, no branch for its change exists, and *Confirm the packet* returns `needs-shape` because #180 has no Kind
- **THEN** `lets-go` runs the shape step with `--name issue-180-shape`, and its prompt says to shape #180

#### Scenario: The shape step is done
- **WHEN** the shape step reports `done` with the first evidence line `issue #181: lets-sync-quiet — lets sync takes a --quiet flag` and the date `2026-11-05T09:30:00Z`
- **THEN** `lets-go` takes `#181` as `<i>`, reads its blockers, and confirms its packet. It prints `Done shape: 2026-11-05T09:30:00Z. issue #181: lets-sync-quiet — lets sync takes a --quiet flag`, and goes on to *Route*

#### Scenario: A done report that names no issue
- **WHEN** the shape step reports `done` and its first evidence line is `created the issue`
- **THEN** `lets-go` treats the step as `failed`, with a reason that says the shape step named no issue, and stops

#### Scenario: An idea too large for one issue
- **WHEN** the shape step sizes the idea XL
- **THEN** it ends the round with the discovery question instead of a `failed` report, and `lets-go` prints no `Failed shape:` line

#### Scenario: An issue that holds a large idea
- **WHEN** the user runs `lets-go` for `#180`, whose body is a two-page vision with no packet, and the shape step finds it holds a large idea
- **THEN** the step's report is `needs-input` with the discovery question, and on `yes` discovery runs with #180 as its input, which stays open as `lets-shape` leaves it

#### Scenario: The shape step in a subagent
- **WHEN** `step run --for shape` exits 3 and its stderr names `.workspace/lets-delegate/idea-add-a-quiet-flag-to-f1ade72f-shape.prompt.md`
- **THEN** `lets-go` runs a subagent with that prompt file on the default branch, and reads its `step-report` block

### Requirement: The shape report names the parent and the stories
When discovery filed stories, the shape step's `done` report SHALL hold, as its first evidence line, `epic #<parent>: <title>`, with the parent issue's number and title. It SHALL then hold one line per story, `story #<story>: <title>`, in the order the stories were created. When discovery found that the whole run fits one story, so the parent became that story, the first evidence line SHALL be `issue #<i>: <title>`, as for one issue. `lets-go` SHALL read `<parent>` and each `<story>` from those lines. A `done` report whose first evidence line is in neither form SHALL count as `failed`, with a reason that says the shape step named no issue. A `done` report whose first line is an `epic` line and that holds no `story` line SHALL count as `failed`, with a reason that says the shape step named no story. The `Done shape: <date>. <evidence>` line SHALL carry those lines as its evidence.

#### Scenario: A discovery with three stories
- **WHEN** the shape step reports `done` with the evidence `epic #190: Epic: plugin backlog`, `story #191: plugin-contract — ...`, `story #192: plugin-github — ...` and `story #193: plugin-docs — ...`
- **THEN** `lets-go` takes `190` as the parent and `191`, `192` and `193` as the stories, and prints `Done shape: <date>. epic #190: Epic: plugin backlog; story #191: ...; story #192: ...; story #193: ...`

#### Scenario: A discovery that fits one story
- **WHEN** discovery found the run fits one story and retitled the parent `plugin-contract — ...`, and the report's first evidence line is `issue #190: plugin-contract — ...`
- **THEN** `lets-go` takes `#190` as `<i>`, picks no story, and goes on as for an issue number

#### Scenario: An epic with no stories
- **WHEN** the report's evidence is the one line `epic #190: Epic: plugin backlog`
- **THEN** `lets-go` treats the step as `failed`, with a reason that says the shape step named no story, and stops

### Requirement: A stopped discovery resumes from its parent issue
A discovery can stop between rounds, or during Finalize. Finalize removes the parent's status line before it asks its own questions, so a stop during Finalize leaves a parent with no status line. To find an input's discovery, `lets-go` SHALL list the open discovery parents with `lets backlog parents`, the command `lets-shape` runs, and keep each entry of its `parents` field whose `Input:` line, read from its `body` field, names this input: the idea word for word for an idea, and `#<i>` or the issue's URL for an issue. When the input is an issue `#<i>` that is itself in that list, `lets-go` SHALL keep it too, whatever its `Input:` line names, as `lets-shape` does. A kept parent SHALL be this input's discovery when it says `Discovery status: in-progress`. It SHALL also be this input's discovery when it has no status line and an earlier shape round of this input left answers: `.workspace/lets-go/<shape-name>-shape-answers.yaml` holds at least one pair. A parent in neither state, such as an open epic whose discovery finished, SHALL NOT be this input's discovery. An issue that `lets backlog parents` does not list SHALL never be this input's discovery, whatever its body holds. `lets-go` SHALL not run `lets backlog unmarked`, and SHALL not ask whether to mark older parents.

An epic that discovery filed from another input names that input in its `Input:` line: an idea, or an issue `#<n>` that discovery split. A stop during Finalize leaves that input's answers, not the epic's. So when the input is an issue `#<i>` kept because it is itself in the list, its `Input:` line names another input, and it has no status line, `lets-go` SHALL also look for the answers of that named input: `.workspace/lets-go/<shape-name>-shape-answers.yaml` holds at least one pair, where `<shape-name>` is the `name` that `lets go shape-name` prints for that input: with `--idea` and the idea, or with `--issue <n>` for `#<n>` and for an issue's URL that ends in `/issues/<n>`: `lets-go` SHALL pass the number, never the URL. When it finds them, the epic SHALL be this input's discovery, and the lookup SHALL return with it the named input, whose shape round the shape step resumes. When the epic's own answers, `.workspace/lets-go/issue-<i>-shape-answers.yaml`, also make it this input's discovery, `lets-go` SHALL take the answers file that changed last, and return the input whose answers they are: the round that stopped last is the one to resume. Otherwise the lookup SHALL return each discovery with this input. `lets-go` SHALL read no other file and run no other query for this. The answers file exists only on the machine where that round ran: on another machine, the lookup SHALL find no discovery for that epic.

For an idea, `lets-go` SHALL run this lookup before the title search of *Start from an idea*. When it finds a discovery, `lets-go` SHALL say that a discovery of this idea is in progress at `#<parent>`, naming each parent it found, skip the title search, and run the shape step for the idea. The step resumes the discovery, or finishes its Finalize, because `lets-shape` matches the parent's `Input:` line to the idea, as the `discovery-checkpoints` capability says. When it finds none, `lets-go` SHALL run the title search. For an issue, *Start from an idea* does not run: when *Confirm the packet* returns `needs-shape` for `#<i>`, the shape step runs, and finds the parent whose `Input:` is `#<i>`. For an epic with open sub-issues, `lets-go` SHALL run this lookup for `#<epic>` before the epic run starts, as *An epic run finishes a stopped discovery before it builds* says. For a `complete` issue whose `Input:` line names the issue itself, the one story an empty epic became, `lets-go` SHALL run this lookup for it before it claims the issue, as *An epic run shapes an empty epic first* says. The answers file rules of *The shape step shapes an idea or an unshaped issue* SHALL hold: an idea retyped word for word keeps its answers, and a reworded idea starts with none and is a new input. The phases the parent already recorded are not lost either way.

#### Scenario: The same idea again
- **WHEN** a run for `rewrite the backlog around a plugin model` stopped at MoSCoW, the open parent `Epic: plugin backlog` says `Discovery status: in-progress` with `Input: rewrite the backlog around a plugin model`, and the user runs `lets-go rewrite the backlog around a plugin model` again
- **THEN** `lets-go` says a discovery of this idea is in progress at that parent, runs no title search, and runs the shape step, whose round resumes the parent at MoSCoW

#### Scenario: An epic with answers under two inputs
- **WHEN** a run for `rewrite the backlog around a plugin model` stopped with #190 at `Discovery status: in-progress` and left `.workspace/lets-go/idea-rewrite-the-backlog-around-a-9f0acd9e-shape-answers.yaml` holding one pair, a later run for `lets-go #190` stopped during Finalize and left `.workspace/lets-go/issue-190-shape-answers.yaml` holding the Phase 5 story table confirmed, and the user runs `lets-go #190`
- **THEN** the lookup returns #190 with #190 as its shape input, because the epic's own answers file changed last, and the shape step runs under `issue-190-shape`

#### Scenario: The same idea after a stop during Finalize
- **WHEN** a run for `rewrite the backlog around a plugin model` stopped during Finalize, the open parent `Epic: plugin backlog` has `Input: rewrite the backlog around a plugin model` and no status line, `.workspace/lets-go/idea-rewrite-the-backlog-around-a-9f0acd9e-shape-answers.yaml` holds the Phase 5 story table confirmed, and the user runs `lets-go rewrite the backlog around a plugin model` again
- **THEN** `lets-go` says a discovery of this idea is in progress at that parent, runs no title search, asks no question, and runs the shape step, whose round finishes Finalize on that parent

#### Scenario: A finished discovery of the same idea
- **WHEN** the open epic `Epic: plugin backlog` has `Input: rewrite the backlog around a plugin model` and no status line, `.workspace/lets-go/idea-rewrite-the-backlog-around-a-9f0acd9e-shape-answers.yaml` does not exist, and the user runs `lets-go rewrite the backlog around a plugin model`
- **THEN** `lets-go` does not say a discovery is in progress, and runs the title search as usual

#### Scenario: A reworded idea
- **WHEN** the user runs `lets-go rewrite the backlog around a plugin system` instead, and no parent's `Input:` line holds those words
- **THEN** `lets-go` runs the title search as usual, and on a yes for `Epic: plugin backlog`, *Confirm the packet* returns `epic`, and `lets-go` stops as `lets-build` does

#### Scenario: An issue's discovery again
- **WHEN** the user runs `lets-go` for `#180` again, #180 still has no Kind, and an open parent says `Discovery status: in-progress` with `Input: #180`
- **THEN** *Confirm the packet* returns `needs-shape` for #180, and the shape step's round resumes that parent

#### Scenario: An idea's epic after a stop during Finalize
- **WHEN** the lookup runs for `#190`, the open parent #190 has `Input: rewrite the backlog around a plugin model` and no status line, `.workspace/lets-go/issue-190-shape-answers.yaml` does not exist, `.workspace/lets-go/idea-rewrite-the-backlog-around-a-9f0acd9e-shape-answers.yaml` holds the Phase 5 story table confirmed
- **THEN** the lookup returns #190, with the idea `rewrite the backlog around a plugin model` as the input whose round resumes

#### Scenario: A split issue's epic after a stop during Finalize
- **WHEN** the lookup runs for `#300`, the open parent #300 has `Input: #180` and no status line, and `.workspace/lets-go/issue-180-shape-answers.yaml` holds the Phase 5 story table confirmed
- **THEN** the lookup returns #300, with `#180` as the input whose round resumes

#### Scenario: A split issue's epic named by URL
- **WHEN** the lookup runs for `#300`, the open parent #300 has `Input: https://github.com/sidereal-io/lets-spec/issues/180` and no status line, and `.workspace/lets-go/issue-180-shape-answers.yaml` holds the Phase 5 story table confirmed
- **THEN** `lets-go` runs `lets go shape-name --issue 180`, and the lookup returns #300, with `#180` as the input whose round resumes

#### Scenario: The answers are on another machine
- **WHEN** the lookup runs for `#190`, the open parent #190 has `Input: rewrite the backlog around a plugin model` and no status line, and neither `.workspace/lets-go/issue-190-shape-answers.yaml` nor `.workspace/lets-go/idea-rewrite-the-backlog-around-a-9f0acd9e-shape-answers.yaml` exists
- **THEN** the lookup finds no discovery

#### Scenario: Another idea's answers under the same name
- **WHEN** the lookup runs for `#190`, the open parent #190 has `Input: rewrite the backlog around a plugin model` and no status line, `.workspace/lets-go/idea-rewrite-the-backlog-around-a-8839bea8-shape-answers.yaml`, the answers of `rewrite the backlog around a plugin store`, holds one pair, and neither `.workspace/lets-go/issue-190-shape-answers.yaml` nor `.workspace/lets-go/idea-rewrite-the-backlog-around-a-9f0acd9e-shape-answers.yaml` exists
- **THEN** the lookup finds no discovery, and reads no prompt file

#### Scenario: The input is itself the parent
- **WHEN** the lookup runs for `#200`, and the open parent #200 says `Discovery status: in-progress — next phase: stories` with `Input: rewrite the backlog around a plugin model`
- **THEN** the lookup keeps #200 as this input's discovery

#### Scenario: An older parent without the mark
- **WHEN** the user runs `lets-go rewrite the backlog around a plugin model`, and open #52, without the mark, has an opening quote block whose `Input:` line names that idea and that says `Discovery status: in-progress`
- **THEN** `lets-go` asks no marking question, does not take #52 as the input's discovery, and runs the title search as usual

#### Scenario: The parent list fails
- **WHEN** the user runs `lets-go rewrite the backlog around a plugin model`, and `lets backlog parents` returns `"error": "backend-failed"`
- **THEN** `lets-go` shows the error's message and stops, as *A backlog error stops the run* says, and runs no title search and no shape step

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

### Requirement: Placeholders in lets-go render as written
Every placeholder in `skills/lets-go/SKILL.md` and in each file in `skills/lets-go/references/`, a name in angle brackets such as `<i>`, SHALL sit inside a fenced code block or an inline code span. A placeholder that follows `#`, such as `#<i>`, SHALL have the `#` inside the same code span. So GitHub shows each placeholder as written: it SHALL not read `<i>` or `<p>` as an HTML tag, drop the placeholder, or set the text after it in italics.

#### Scenario: No placeholder outside code
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and each file in `skills/lets-go/references/`, and removes every fenced code block and every inline code span
- **THEN** no text in angle brackets that starts with a letter is left

#### Scenario: A fence inside a longer fence
- **WHEN** a file of `lets-go` holds a fence of four backticks that holds fences of three
- **THEN** the whole outer fence is code, the text after the inner fences close included, up to the four-backtick line that closes it, so a placeholder there renders as written

#### Scenario: A stop that names the issue
- **WHEN** `lets-go` says to run `lets-shape` on the issue
- **THEN** the skill writes the line as ``Say to run the `lets-shape` skill on `#<i>`, and stop.``

#### Scenario: A placeholder outside code in a reference file
- **WHEN** an edit makes `skills/lets-go/references/records.md` hold `pull request #<pr>` outside a code span
- **THEN** the edit breaks this requirement, because Markdown would hide `<pr>`

### Requirement: Each placeholder in lets-go names one thing
`skills/lets-go/SKILL.md` SHALL hold a `## Placeholders` section after the overview of its parts and before the first part. It SHALL hold a table with one row for each placeholder that more than one section of the skill uses, in `SKILL.md` or in a file in `skills/lets-go/references/`: the placeholder, the one thing it stands for, and where the run sets it. A section is the text under one heading of any level, up to the next heading, and a line inside a code fence is never a heading; the `## Placeholders` section itself does not count as a use. A placeholder that only one section uses SHALL have no row. That section SHALL say what the placeholder stands for, at or before its first use there. Six placeholders that one section uses SHALL keep their rows: `<request>`, `<kebab-name>`, `<one-line outcome>`, `<skill>`, `<plain-language-path>` and `<the sentence above>`. Each placeholder SHALL have at most one row, and SHALL name one thing everywhere in the skill. One thing SHALL have one placeholder. The names SHALL be these:

- `<i>` is the run's issue, as its key: the key the user named, the issue `next` or *Run the epic* picked, or the issue or parent a shape step shaped. `<issue-url>` is its URL.
- `<parent>` is a parent issue: an epic that discovery filed, or a discovery in progress.
- `<story>` is one story that a shape step's report names.
- `<pr>` is the change's pull request.
- `<name>` is the change's name, the part of `<i>`'s title before ` — `. On a change's branch it is `<branch>`. *Check the issue* sets it from the `name` key of `lets go request`, so after a shape step it is set again from the shaped issue's title.
- `<request>` is the rest of the request after the question mode word is taken off, which *Read the request* passes to `lets go request`.
- `<shape-name>` is the shape step's name: the `name` that `lets go shape-name` prints for the step's input.
- `<session>` is a session label: for each step of the loop, the `session` key of the step's entry in the `steps` key of `lets go records <name>`; `<shape-name>-shape` for shape; the label that *Start the story run* gives its session; and the label of the session that *Pass a message on* gives a message.
- `<assignment>` is the work that one assignment line names: a step or a build round in plain words, as its `Done` line names it, `message <id>`, or `story #<i>`.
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

### Requirement: Each numbered list in lets-go starts at 1 under its heading
In `skills/lets-go/SKILL.md` and every `skills/lets-go/references/*.md`, the first numbered item after each heading, outside fenced code blocks, SHALL be numbered `1.`. A list SHALL not carry on its numbers from the list under an earlier heading. *Check the prerequisite* SHALL number its steps 1 to 4, and *Check the checkpoint* SHALL number its steps from 1. Where one of these sections sends the agent to the other, it SHALL name the other section and link to it, and SHALL not refer to it by step number.

#### Scenario: The checkpoint steps start at 1
- **WHEN** a reader reads `lets-go`
- **THEN** the first numbered item after `#### Check the checkpoint` is `1.`

#### Scenario: A list that carries on across a heading
- **WHEN** an edit makes `skills/lets-go/SKILL.md` hold `### Steps` followed by `5. Read the base.`
- **THEN** the edit breaks this requirement, because the first numbered item under `### Steps` is not `1.`

#### Scenario: A number inside a code block
- **WHEN** a heading is followed by a fenced code block whose first line is `5. not a step`, and then by `1. Read the base.`
- **THEN** the section meets this requirement, because the line in the code block is no numbered item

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

### Requirement: lets-go opens with an overview of its parts
`skills/lets-go/SKILL.md` SHALL describe a run as named parts. A part is one named piece of a run, as `openspec/glossary.md` defines it. The parts SHALL be these eleven, in run order:

1. *Read the settings*
2. *Read the request*
3. *Start from an idea*
4. *Check the issue*
5. *Run the shape step*
6. *Run the epic*
7. *Route*
8. *Enter the branch*
9. *Set the question mode*
10. *Give out the work*
11. *End of the run*

 *Start from an idea*, *Run the shape step* and *Run the epic* run only when the request or the packet needs them. *Run the epic* runs only in an epic run. Each part but *Run the epic* SHALL be a `##` heading of `SKILL.md`, in that order. *Run the epic* SHALL be the `## Run the epic` heading of `references/epic-run.md`, and `SKILL.md` SHALL hold no `## Run the epic` heading. `SKILL.md` SHALL hold an overview table right after its opening paragraphs, and before `## Placeholders`. The table SHALL have one row per part, in the same order. Each row SHALL name the part and link to its heading, in whichever file holds it. It SHALL say what the part does, and whether it runs in the `lets-go` session or a fresh one. It SHALL say what comes next, and when the part stops. The skill SHALL hold no `## Start` heading, and SHALL not name *Start* anywhere. Another requirement of this spec may still say *Start*. There it means the parts from *Read the settings* to *Set the question mode*, which run before the walk. *Start*'s blocker read is the blocker read in *Check the issue*.

#### Scenario: The overview lists every part
- **WHEN** a reader reads `skills/lets-go/SKILL.md`
- **THEN** the reader finds a table before `## Placeholders` whose rows name the eleven parts, each linked to its heading, in run order

#### Scenario: The parts are headings in run order
- **WHEN** a reader lists the `##` headings of `skills/lets-go/SKILL.md`
- **THEN** each of the eleven parts but *Run the epic* is one of them, in the order the overview lists them, none is `## Start` or `## Run the epic`, and no file of `lets-go` says `*Start*`

#### Scenario: The epic part's row links its reference file
- **WHEN** a reader reads the *Run the epic* row of the overview table
- **THEN** its link is `references/epic-run.md#run-the-epic`, and `references/epic-run.md` has the heading `## Run the epic`

#### Scenario: The epic part's stub comes back
- **WHEN** an edit makes `skills/lets-go/SKILL.md` hold a `## Run the epic` section that only links `references/epic-run.md#run-the-epic`
- **THEN** the edit breaks this requirement, because the part's heading belongs in `references/epic-run.md` only

#### Scenario: A part missing from the overview
- **WHEN** an edit makes `skills/lets-go/SKILL.md` hold a `## Route` heading and an overview table with no row for *Route*
- **THEN** the edit breaks this requirement, because the overview does not name every part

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

### Requirement: Every link inside lets-go names one of its headings
This holds for `skills/lets-go/SKILL.md` and for each file in `skills/lets-go/references/`. A link to a place in the same file is written `](#<anchor>)`. Outside code, each such link SHALL match the anchor GitHub makes from one of that file's own headings. GitHub makes it from the heading's text: in lower case, with each space made a hyphen and punctuation dropped. A link to another file is written with a path relative to the linking file, such as `](references/records.md#records-that-disagree)` or `](../SKILL.md#give-out-the-work)`. Outside code, the path SHALL name a file that exists, and an anchor after it SHALL match one of that file's headings. A link SHALL not leave the skills folder: the skill is installed without the rest of the repository. A link that starts with a URL scheme such as `https:`, or whose target holds a placeholder, is not checked here. The Node link check, `tests/contracts/links.test.ts`, SHALL fail on a link that matches no file or no heading, or that leaves the skills folder, and SHALL name the linking file and the link. It SHALL run on the source skills, and on `lets-go` as the release build installs it in each published flow, `standard` and `minimal`.

#### Scenario: Every link resolves
- **WHEN** the Node link check reads `skills/lets-go/SKILL.md`
- **THEN** every `](#...)` link outside code matches one of its headings, such as `#enter-the-branch` for `## Enter the branch` and `#raise-a-flag` for `## Raise a flag`

#### Scenario: A link to a heading that is gone
- **WHEN** a small skills folder written for the test holds `lets-go/SKILL.md` with a link `[Start](#start)` and no heading `Start`
- **THEN** the check fails, and its output names `SKILL.md` and `#start`

#### Scenario: A link in a reference file
- **WHEN** a small skills folder written for the test holds `lets-go/references/glossary-preflight.md`, which links `[Check the prerequisite](#check-the-prerequisite)` and has a heading `## Check the prerequisite`
- **THEN** the check passes for that file

#### Scenario: A link to a heading in another file
- **WHEN** a small skills folder written for the test holds `lets-go/SKILL.md` linking `[records disagree](references/records.md#records-that-disagree)`, and `lets-go/references/records.md` has a heading `## Records that disagree`
- **THEN** the check passes

#### Scenario: A link to a missing file
- **WHEN** a small skills folder written for the test holds `lets-go/SKILL.md` linking `[the frame](references/frame.md)`, and there is no `lets-go/references/frame.md`
- **THEN** the check fails, and its output names `SKILL.md` and `references/frame.md`

#### Scenario: A link to a heading another file does not have
- **WHEN** a small skills folder written for the test holds `lets-go/references/shape.md` linking `[Check the issue](../SKILL.md#check-the-issue)`, and `lets-go/SKILL.md` has no heading `Check the issue`
- **THEN** the check fails, and its output names `references/shape.md` and `../SKILL.md#check-the-issue`

#### Scenario: The links in both published flows
- **WHEN** the release build installs the `standard` flow and the `minimal` flow
- **THEN** every link in each installed file of `lets-go` resolves to a file and a heading inside the installed skills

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
- **WHEN** an edit makes the `needs-shape` action in *Check the issue* say that the result means a required line is missing or holds a placeholder, or a comment is unread
- **THEN** the edit breaks this requirement, because *Confirm the packet*'s closing list already says when it returns `needs-shape`

#### Scenario: A claim with owned glossary edits
- **WHEN** *Glossary preflight* returns `verified` with two checkpoint commits, and `lets go enter` then prints `"created":true` and no stop
- **THEN** *Enter the branch* runs *Import the glossary checkpoint* with those two commits before it commits the discovery map

#### Scenario: A claim with no owned edits
- **WHEN** *Glossary preflight* returns `no-owned-edits`, and `lets go enter` prints no stop
- **THEN** *Enter the branch* runs no import

#### Scenario: An epic stops the run
- **WHEN** the user runs `lets-go` for `#194`, and *Confirm the packet* returns `epic`
- **THEN** `lets-go` says that an epic is built through its stories, lists its open sub-issues, claims nothing and stops

### Requirement: lets-go states the action, not an override
`lets-go` SHALL state each action directly. Outside code, no text of `lets-go` SHALL hold `aside`, or the word `stand` or `stands`, in any case, except in `stands for`. So the skill SHALL not say `set that stop aside`, `the stop in next stands` or `The lines printed for the lost issue stand`.

#### Scenario: No override idiom
- **WHEN** a reader reads `lets-go`, outside code
- **THEN** the reader finds no `aside`, and no `stand` or `stands` other than in `stands for`

#### Scenario: An override comes back
- **WHEN** an edit makes `skills/lets-go/SKILL.md` hold the line ``When nothing is ready, the stop in `next` stands.``
- **THEN** the edit breaks this requirement, because of the word `stands`

#### Scenario: The placeholders table
- **WHEN** `lets-go` says `Each one stands for one thing` and has a column `What it stands for`
- **THEN** the skill meets this requirement, because `stands for` is allowed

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

Otherwise it SHALL say why the packet needs shaping, say to run `lets-shape` on `#<i>`, and stop, running no step. `next` SHALL count a candidate as ready only when *Check the prerequisite* returns `resolved` for it and *Confirm the packet* returns `complete` from the `packet` key of the candidate's `lets go request`. It SHALL check the candidates in rank order, each with that candidate's number as `<i>` while it is checked. It SHALL skip a candidate for which either check fails, unread comments included, and check the next one. So `next` never sends an issue to the shape step, and never edits an issue it skips.

#### Scenario: Next skips a candidate with an unread comment
- **WHEN** `next` ranks #150 first and #151 second, #150 has a comment after the watermark, and #151's packet is complete
- **THEN** `lets-go` prints `Picked #151: <title>, the next ready issue.`, runs no shape step, and leaves #150 as it was

#### Scenario: Next skips a candidate with no Kind
- **WHEN** the Project's first Todo candidate, #160, has no Kind
- **THEN** `next` skips #160, and does not pick it

#### Scenario: A picked packet changes before the check
- **WHEN** `next` checks #151 with `lets go request -- '151'`, its `packet` is complete, and a comment arrives on #151 after that call
- **THEN** `lets-go` picks #151, and *Check the issue* runs no second `lets go request` for it

#### Scenario: A named issue still goes to shape
- **WHEN** the user runs `lets-go` for `#180` on the default branch, no branch for its change exists, and #180 has no Kind
- **THEN** `lets-go` runs the shape step for #180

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

### Requirement: A done report is checked against its record
After a `done` report from plan, review plan, build contracts, test, build or review build, the walk SHALL check the report before it prints the step's line. It SHALL run `lets go records <name>` again, because the step may have changed any record, and act on its output as before the walk: a non-zero exit, a merged or closed pull request, or a disagreement stops the run. When the records disagree, `lets-go` SHALL stop as *Records that disagree stop the run* says. Otherwise, when the `done` key maps the row's step to `true`, the walk SHALL print the step's `Done` line and go on. When it maps the step to `false`, the step has failed. `lets-go` SHALL print its `Failed` line, whose reason is `the step reported done, but lets go records <name> says it is not done`. It SHALL end the walk as for a `failed` report, and SHALL not run the step again. A session that got a message, and that the loop did not give out as a step, SHALL get no such check: *lets-go reads the report of a session that got a message* says how `lets-go` reads its report. A shape step's `done` report SHALL need no check of its own: *Check the issue* runs *Confirm the packet* after it, and a second `needs-shape` stops the run.

#### Scenario: Plan reports done on a blocked change
- **WHEN** the plan step reports `done`, and `lets go records lets-go-chore` then maps `plan` to `false`
- **THEN** `lets-go` prints `Failed plan: the step reported done, but lets go records lets-go-chore says it is not done`, prints no `Done plan:` line, and runs no review plan

#### Scenario: Review plan reports done with no section
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the review plan step reports `done`, and `lets go records lets-go-chore` then maps `review-plan` to `false`
- **THEN** `lets-go` prints a line that starts `Failed review plan: the step reported done, but`, and runs no build

#### Scenario: Review build reports done on a draft
- **WHEN** the review build step reports `done`, and `lets go records lets-go-chore` then prints the entry `{"row":"archive-not-ready","found":"isDraft: true"}`
- **THEN** `lets-go` prints `Records disagree:`, names `isDraft: true`, and prints no `Done review build:` line

#### Scenario: Plan leaves a file uncommitted
- **WHEN** the plan step reports `done`, and `lets go records lets-go-chore` then prints the entry `{"row":"dirty-tree","found":"openspec/changes/lets-go-chore/tasks.md"}`
- **THEN** `lets-go` prints `Records disagree:`, names the path, prints no `Done plan:` line, and runs no review plan

#### Scenario: A report the records agree with
- **WHEN** the build step reports `done`, and `lets go records lets-go-chore` then maps `build` to `true`
- **THEN** `lets-go` prints `Done build:` with the report's date and evidence, and goes on to review build

#### Scenario: The contracts round reports done with no contracts commit
- **WHEN** the contracts round reports `done`, and `lets go records lets-go-chore` then maps `build-contracts` to `false` because no commit carries a `Lets-Step: build-contracts` trailer
- **THEN** `lets-go` prints `Failed build contracts: the step reported done, but lets go records lets-go-chore says it is not done`, and runs no build

#### Scenario: A test step with no trailer
- **WHEN** the test step reports `done`, and `lets go records lets-go-chore` then maps `test` to `false` because no commit after the contracts commit carries a `Lets-Step: test` trailer
- **THEN** `lets-go` prints `Failed test: the step reported done, but lets go records lets-go-chore says it is not done`, and runs no build

#### Scenario: A message session while the step is not done
- **WHEN** the session `lets-go-chore-test` got the message `3f2a9c1d` after an edit of the plan made the `done` of test `false`, and it reports `done`
- **THEN** `lets-go` prints a line that starts `Done message 3f2a9c1d: `, prints no `Failed test:` line, and goes on

### Requirement: Each lets-go rule is written once
`lets-go` SHALL write each of these rules in one place. Every other place that uses a rule SHALL link to it or name it, and SHALL not restate it.

- The question mode, in *Set the question mode*.
- The form of each step's `Done` and `Failed` line, and what fills `<date>` and `<evidence>`, in one section.
- Shape's `Skipped` line, its date, the required lines of each Kind, the placeholder rule, the watermark, the unread comments and the route table: in none of `lets-go`'s files. `lets go request` applies them, as the `go-request` capability says.
- The order of the steps of the loop, each step's skill, `--for` value and session label, and each `Skipped` line but shape's: in none of `lets-go`'s files. `lets go records <name>` prints them in its `steps` key, as *go-records* says.
- The branch check, in *Check the issue*.
- What a `lets backlog` error does, in *Backlog errors*.
- The prerequisite check, in *Check the prerequisite*.
- What `lets-go` does with the packet check's result, in *Confirm the packet*.
- When each procedure result is returned and what it carries, in the procedure's closing list, as *Each lets-go procedure returns a result* says.
- What a placeholder that one section uses stands for, in that section, as *Each placeholder in lets-go names one thing* says.
- Each step's done test, and each disagreement but the diverged branch: in none of `lets-go`'s files. `lets go records <name>` applies them, as *go-records* says, and the loop acts on what it prints.
- The claim, the branch and the worktree of a run's issue, the fast-forward, the schema read, the undo after a failure, and the message of each stop of `lets go enter`: in none of `lets-go`'s files. `lets go enter` does them, as *go-enter* says, and *Enter the branch* acts on what it prints.

A rule written once MAY run more than once. `next` runs *Check the prerequisite* and *Confirm the packet* on each candidate, and *Check the issue* runs *Check the prerequisite* again for the picked issue, and reads the `packet` key of the candidate's `lets go request` again, with no second call. *Enter the branch*'s *Glossary preflight* SHALL run only *Check the checkpoint*, which runs *Check the prerequisite* again only when the owner of the glossary definitions or the proposed base has changed. *Find the source of demand* SHALL not say that it returns to *Enter the branch*, because *Enter the branch* never runs it.

#### Scenario: Each line form is written once
- **WHEN** a reader reads `lets-go`
- **THEN** the reader finds `Done shape: <date>. <evidence>` once, and no `Skipped shape:`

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

### Requirement: lets-go keeps what only some runs need in reference files
`skills/lets-go/references/` SHALL hold these eight files, and no other. Each SHALL open with a `#` title and one line that says when a run reads it.

| File | What it holds |
|---|---|
| `epic-run.md` | The part *Run the epic*: how an epic run starts, picks each story, records each story's line and ends |
| `glossary-handoff.md` | *Glossary preflight*, with *Check the prerequisite*, *Check the checkpoint* and *What the preflight returns*, and *Import the glossary checkpoint*, with *Import the commits*, *Recover from a failed import* and *What the import returns* |
| `shape.md` | The steps of *Start from an idea* and *Run the shape step*, *Find the input's discovery* and *Commit the discovery map* |
| `story-run.md` | A story run's child session: how the child takes what the story prompt gives, gives out the work that is due, passes its steps' questions up, and ends with one step report |
| `messages.md` | *Handle the messages*, with *Pass a message on* and *Decide a dispute* |
| `records.md` | *Records that disagree* |
| `subagent.md` | *Run a step in a subagent* |
| `terms.md` | The glossary's entries for the terms `lets-go` uses, as *lets-go carries the glossary's entries for its own terms* says |

`SKILL.md` SHALL hold no heading of a section in this table, except the two shape parts. *Start from an idea* and *Run the shape step* SHALL each keep, in `SKILL.md`, its `##` heading, its row in the overview, a sentence that links its steps in its reference file, and its `Next:` line. `shape.md` SHALL hold the steps of the two shape parts, each under a heading with the part's name. *Run the epic* SHALL have no section in `SKILL.md`: `epic-run.md` SHALL hold the whole part under its `## Run the epic` heading, with its `Next:` line, and every link to the part SHALL name `epic-run.md`. Every link to a moved section SHALL name the file that holds it. The moved text SHALL keep its words, except for heading levels, links that now cross files, and what *lets-go reads the glossary file only for a story with a glossary handoff* and *Exit 3 runs the step in a subagent* change.

#### Scenario: The moved sections are in their files
- **WHEN** a reader lists the headings of each file of `lets-go`
- **THEN** the reader finds *Records that disagree* in `references/records.md`, *Run a step in a subagent* in `references/subagent.md`, *Commit the discovery map* in `references/shape.md`, and *Glossary preflight* and *Import the glossary checkpoint* in `references/glossary-handoff.md`, and none of them in `SKILL.md`; no file of `lets-go` has a heading *What shape runs* or *Read the records*

#### Scenario: A part whose steps moved
- **WHEN** a reader reads the *Run the shape step* section of `SKILL.md`
- **THEN** it links `references/shape.md#run-the-shape-step`, its last paragraph starts `Next:`, and `references/shape.md` has a heading `Run the shape step`

#### Scenario: The epic run's steps are in their file
- **WHEN** a reader reads `SKILL.md` and `references/epic-run.md`
- **THEN** `SKILL.md` has no heading `Run the epic`, each of its links to the part is `references/epic-run.md#run-the-epic`, and `references/epic-run.md` opens with a `#` title and a line that says a run reads it only in an epic run, then holds the heading `## Run the epic`

#### Scenario: The prompt frame is one block to copy
- **WHEN** a reader looks for a step's prompt frame in `lets-go`
- **THEN** no file of `lets-go` holds it: `skills/lets-go/references/` has no `step-prompt.md`, no file has a heading *Write the prompt*, and *Run a step* sends the one block that `lets go step-prompt` prints to `.workspace/lets-go/<session>-prompt.md`

#### Scenario: The messages are in their file
- **WHEN** a reader lists the headings of each file of `lets-go`
- **THEN** *Handle the messages*, *Pass a message on* and *Decide a dispute* are in `references/messages.md` and not in `SKILL.md`, and no file has a heading *Run a dispute round* or *Repeat the build*

#### Scenario: A section left behind
- **WHEN** an edit makes `skills/lets-go/SKILL.md` hold a heading `Records that disagree`
- **THEN** the edit breaks this requirement, because that section belongs in `references/records.md`

#### Scenario: The child's part is in its file
- **WHEN** a reader lists the headings of each file of `lets-go`
- **THEN** `references/story-run.md` opens with a `#` title and a line that says a run reads it only in a story run's child session, and `SKILL.md` holds none of its headings

### Requirement: lets-go reads the glossary file only for a story with a glossary handoff
`SKILL.md` SHALL say to read `references/glossary-handoff.md` only when the issue's body has a **Glossary handoff** section. Where *Find the source of demand* runs *Check the prerequisite*, and where *Enter the branch* runs *Glossary preflight*, `SKILL.md` SHALL say what each returns for an issue with no such section: `resolved` and `no-owned-edits`, without reading the file. These are the results the moved text already gives for a story with no glossary handoff.

#### Scenario: An issue with no glossary handoff
- **WHEN** a reader reads *Find the source of demand* and *Enter the branch* in `SKILL.md`
- **THEN** each names **Glossary handoff** and links `references/glossary-handoff.md`, *Find the source of demand* names `resolved`, and *Enter the branch* names `no-owned-edits`

### Requirement: lets-go carries the glossary's entries for its own terms
`skills/lets-go/references/terms.md` SHALL hold the entries of `openspec/glossary.md` for *Part*, *Procedure*, *Step*, *Build round*, *Step report*, *Test writer*, *Dispute*, *Message*, *Question mode*, *Packet*, *Checkout at the default branch*, *Assignment*, *Delegate*, *Assignment record* and *Check pattern*. Each entry SHALL be a `##` heading with the term, as in the glossary, and its text SHALL be the glossary entry's text, word for word. The file SHALL hold no other entry. An installed skill cannot link `openspec/glossary.md`: in a project that installs `lets-go`, that path is the project's own glossary. So this file is how the definitions travel with the skill. The Node terms check, `tests/contracts/terms.test.ts`, SHALL fail when an entry's text differs from the glossary's, or when the glossary has no entry for a term that `terms.md` holds, and SHALL name the term. It SHALL read the terms from the `##` headings of `terms.md`, not from a list typed into the test. An entry missing from `terms.md` that `lets-go` links fails the Node link check instead.

#### Scenario: The copy matches the glossary
- **WHEN** the Node terms check reads `skills/lets-go/references/terms.md` and `openspec/glossary.md`
- **THEN** each of the fifteen terms has a `##` heading in both files, the text under each heading is the same once whitespace is collapsed, and the check passes

#### Scenario: The glossary changes and the copy does not
- **WHEN** a small glossary written for the test has a *Procedure* entry that says `run by a part`, and a small `terms.md` says `run by a part or another procedure`
- **THEN** the check fails, and its output names `Procedure`

#### Scenario: A term missing from the glossary
- **WHEN** a small `terms.md` written for the test has a `## Packet` entry, and the small glossary beside it has no `## Packet` heading
- **THEN** the check fails, and its output names `terms.md` and `Packet`

#### Scenario: A term missing from the copy
- **WHEN** an edit takes the `## Step report` entry out of `terms.md`, and `SKILL.md` still links `references/terms.md#step-report`
- **THEN** the Node link check fails, and its output names `SKILL.md` and the link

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

### Requirement: lets-go explains each of its own terms where it first appears
`lets-go` SHALL explain each term below, in the section where it first appears, in the same sentence or the one before it. The explanation SHALL say what the term is, not only where it is used.

| Term | Where | What the explanation says |
|---|---|---|
| *Find the source of demand* and `next` | The paragraph before the overview table in `SKILL.md` | *Find the source of demand* finds the run's issue: the one the user named, the one an idea's words describe, or `next`. `next` is the first ready issue on the backlog, as that procedure ranks it. |
| *Procedure* | The same paragraph | A part or another procedure runs it, and it returns a result to what ran it. It links `references/terms.md#procedure`. |
| *Glossary handoff* | Its first mention in `SKILL.md`, in *Find the source of demand* | The section `lets-shape` writes in a story's issue body when shaping added glossary terms. It records which issue owns the definitions, and where the owner's glossary commits are. |
| *prerequisite* | *Check the prerequisite*, in `references/glossary-handoff.md` | The glossary definitions a story needs that another issue owns. |
| *checkpoint* and *owned paths* | *Check the checkpoint* | The checkpoint is the ordered `docs:` commits that hold shaping's glossary edits. The owned paths are the glossary files those commits may change. |
| *rehearse* | *Check the checkpoint*, at its first use | Try the import first in a throwaway checkout, and keep the real working tree as it is. |
| *holding branch* | *Import the commits* | The branch `lets-shape` makes from the default branch to keep the checkpoint commits until a story's branch imports them. |

The opening paragraphs of `SKILL.md`, before the overview, SHALL say that "you" is the agent that runs the skill, and "the user" is the person who asked for the run. No reference file SHALL say it again.

The `## Procedures` section of `SKILL.md` SHALL say, before its first procedure, that a part or another procedure runs each procedure, and that each returns to what ran it.

#### Scenario: The explanations are in their sections
- **WHEN** a reader reads the paragraph before the overview table, *Find the source of demand*, *Check the prerequisite*, *Check the checkpoint* and *Import the commits*
- **THEN** each holds its row's explanation

#### Scenario: Who "you" is
- **WHEN** a reader reads `SKILL.md` up to the overview table
- **THEN** it says `"You" is the agent`, and no file in `skills/lets-go/references/` says it

#### Scenario: A procedure that another runs
- **WHEN** a reader reads `## Procedures` up to its first `###` heading
- **THEN** it says that a part or another procedure runs each procedure

### Requirement: The lets-go description says when to use it in about 50 words
The `description` in the frontmatter of `skills/lets-go/SKILL.md` SHALL start with `Use when`, and SHALL hold at most 60 words. It SHALL name these requests: a story, bug or chore, or an idea in words, built end to end to a pull request ready for review; the next story; the change on the current branch; and `lets-go` run again after a run stopped. It SHALL say that `lets-go` runs each step in a fresh session. It SHALL leave the question modes, the shape rules and the resume details to the body.

#### Scenario: The description as it ships
- **WHEN** a reader reads the frontmatter of `skills/lets-go/SKILL.md`
- **THEN** its `description` starts `Use when`, holds at most 60 words, and holds `next story`, `current branch` and `fresh session`

#### Scenario: A description that grew
- **WHEN** an edit gives `SKILL.md` a `description` of 61 words that starts `Use when`
- **THEN** the edit breaks this requirement, because the description holds more than 60 words

### Requirement: The resume paragraph says what a run started again does
The paragraph near the top of `SKILL.md` that tells the user to run `lets-go` again after a run stops SHALL say what the new run does in each of these cases:

- **On the change's branch:** it finds the issue from the branch's name, prints a dated line for each step already done, and goes on from the first unfinished step.
- **On the default branch, with the issue number:** it finds the change's branch, here or on `origin`, switches to it, and goes on the same way. It does not claim the issue again.
- **On the default branch, with an epic's number:** it starts the epic run again. It gives each story whose pull request is ready, merged or closed its line, resumes each story this user started, and builds the rest.
- **On the default branch, with nothing:** it does not resume. It picks the next ready issue, and a claimed issue is never ready. To resume, give the issue number, or run it on the change's branch.
- **After a failed step:** the run that failed never runs that step again. A new run starts it afresh, in a new session, with the answers given so far. A failed shape step has no branch: the run says to run `lets-shape` on the idea or the issue.
- **After the pull request is merged or closed:** there is nothing to resume, and the run stops.

#### Scenario: Each case is named
- **WHEN** a reader reads `SKILL.md` up to the overview table
- **THEN** it names the change's branch, the default branch with the issue number, the default branch with an epic's number, the default branch with nothing, a failed step and a merged or closed pull request, each with what the new run does

### Requirement: Enter the branch opens the shape file only after a shape step
*Enter the branch* SHALL link *Commit the discovery map* in `references/shape.md` only for a run in which a shape step ran. For a run with no shape step, it SHALL say that there is no map to commit, so the run reads no part of `references/shape.md`. *Commit the discovery map* keeps its own rule, so a map is committed exactly when *lets-go commits the discovery map on the story's branch* says.

#### Scenario: A claim with no shape step
- **WHEN** a reader reads *Enter the branch*
- **THEN** each link to `references/shape.md#commit-the-discovery-map` sits in a sentence that says a shape step ran in this run

### Requirement: lets-go wraps its prose at 72 columns
No line of `skills/lets-go/SKILL.md` or of a file in `skills/lets-go/references/` SHALL be longer than 72 columns, outside these exceptions. A column is one character (one Unicode code point), not one byte.

- the frontmatter, between the opening and closing `---`;
- a table row, a line whose first character other than a space is `|`;
- a line inside a fenced code block, the fence lines included;
- a line that holds one link and nothing else but leading spaces, a list marker such as `-` or `1.`, and one closing `.`, `,`, `;` or `:`;
- every line of `references/terms.md`, which copies `openspec/glossary.md` word for word.

#### Scenario: The source wraps
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds no line longer than 72 columns outside the exceptions

#### Scenario: A prose line too long
- **WHEN** an edit makes line 4 of `skills/lets-go/references/shape.md` 73 characters of prose
- **THEN** the edit breaks this requirement

#### Scenario: A table row, a command and a lone link
- **WHEN** `skills/lets-go/SKILL.md` holds a 120-column table row, a 120-column line inside a ```` ```bash ```` block, and a line longer than 72 columns that holds only `   [Import the glossary checkpoint](references/glossary-handoff.md#import-the-glossary-checkpoint).`
- **THEN** the file meets this requirement, because each of those lines is an exception

#### Scenario: Wide characters count once
- **WHEN** `skills/lets-go/SKILL.md` holds a prose line of 70 characters, five of them `ログを直す`
- **THEN** the line meets this requirement, because each character counts as one column

#### Scenario: The exit-3 sentence wraps
- **WHEN** a reader reads *Run a step* in `skills/lets-go/SKILL.md`
- **THEN** `**3**: no fresh session can run here, for example because no resolver started one` spans more than one line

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

### Requirement: lets-go names a pull request section in bold
`skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/` SHALL name a section of a pull request's body in bold, such as **Code review** and **Plan review**. A heading the agent searches for, such as `## Plan review`, and a printed line SHALL stay in code font.

#### Scenario: The sections are bold
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `**Code review**` in *Records that disagree*, and no code span that holds only `Code review` or `Plan review`

#### Scenario: A section name in code font comes back
- **WHEN** an edit makes `skills/lets-go/references/records.md` say ``has no `Code review` section``
- **THEN** the edit breaks this requirement, because it names a section of the pull request in code font and not in bold

#### Scenario: A heading to search for
- **WHEN** `references/records.md` says ``Find the `## Plan review` heading``
- **THEN** the file meets this requirement, because a heading the agent searches for stays in code font

### Requirement: lets-go names a step in plain words in prose
In prose, `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/` SHALL name a step or a build round as its `Done` line names it: shape, plan, review plan, build contracts, test, build or review build, in plain words. Code font SHALL stay for a `--for` value, a file name, a config key and a key of `lets go records` output, such as `review-plan`.

#### Scenario: The steps named in code font are plain
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** none of them says ``Run the `shape` step``, ``When `review-build` reports`` or ``after `shape`, go on``

#### Scenario: The `--for` names stay in code font
- **WHEN** a reader reads the `<step>` row of `## Placeholders` in `SKILL.md`
- **THEN** it still names `shape`, `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build` in code font

### Requirement: lets-go gives a whole printed line in a text block
`skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/` SHALL give each whole line the run prints in a fenced `text` block. A part of a line, such as the `Records disagree:` prefix, a line named in passing, and a line in a table cell SHALL be an inline code span.

#### Scenario: The Picked line of next
- **WHEN** a reader reads *Read the request* in `skills/lets-go/SKILL.md`
- **THEN** `Picked #<i>: <title>, the next ready issue.` is a line of a `text` block

#### Scenario: The Failed examples
- **WHEN** a reader reads *The step lines*
- **THEN** `Failed review build: <reason>` and `Failed shape: <reason>` are lines of a `text` block

#### Scenario: The dispute round's lines
- **WHEN** a reader reads `skills/lets-go/references/messages.md`
- **THEN** each of `Message <id>, <from> to <to>: <what it says>`, `Done message <id>: <date>. <evidence>` and `Failed message <id>: <reason>` is a line of a `text` block, and no file of `lets-go` holds `Dispute round:`

### Requirement: lets-go reads and claims the backlog only through lets backlog
`lets-go` SHALL read the run's issue, its blockers, the ready issues of `next` and the issues whose title starts with the branch's name through `lets go request`, which reads them as `lets backlog item <i>`, `lets backlog ready` and `lets backlog find` do. In an epic run it SHALL read the epic's stories, the ready issues and why a story is not ready through `lets go epic start` and `lets go epic next`, which read them as `lets backlog item`, `lets backlog waves` and `lets backlog ready` do. It SHALL read a candidate's packet, the parent's **Shared decisions** and the issue's comment thread through `lets go request`, which reads them as `lets backlog item <i>` and `lets backlog thread <i>` do, and SHALL run no `lets backlog thread <i>` itself. It SHALL search titles with `lets backlog find`, and claim the issue with `lets go enter <i>`, which claims and releases as `lets backlog claim <i>` and `lets backlog release <i>` do. It SHALL run `lets backlog release <i>` only where *Import the glossary checkpoint* releases the claim, and SHALL run no `lets backlog claim <i>`. It SHALL run no `gh project` command and no Project query. It SHALL run no `gh api graphql` thread query and no `gh issue view <i> --json createdAt`: `lets go request` gives the line that holds the date. It SHALL list the discovery parents with `lets backlog parents`, for *A stopped discovery resumes from its parent issue*, and SHALL run no `lets backlog unmarked`, no `gh issue` and no `gh label` command. Pull request reads and edits stay as `gh pr` commands.

#### Scenario: No backlog gh in the skill
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds no `lets backlog thread`, no `gh project`, no `projectsV2`, no `--add-assignee`, no `--remove-assignee`, no `gh issue`, no `gh label`, no `lets backlog key` and no `lets backlog unmarked`, and finds `lets go request`, `lets go epic next`, `lets backlog item <i>`, `lets backlog find`, `lets go enter <i>`, `lets backlog release <i>` and `lets backlog parents`, and no `lets backlog claim <i>`

#### Scenario: Why no shaped story is ready
- **WHEN** a shape step files #190 with the stories #191 and #192 in one wave, and the epic run on #190 runs `lets go epic next 190`, which finds no candidate, and #191 is assigned to `octocat`
- **THEN** the call gives `#191 <story-name>: not built, assigned to octocat`, and `lets-go` prints it and runs no `lets backlog item 191`

#### Scenario: An epic's sub-issues
- **WHEN** the user runs `lets-go` for #52, and `lets backlog item 52` returns Kind Epic and `subIssues` #136 and #137
- **THEN** `lets-go` says that an epic is built through its stories, lists #136 and #137, and runs no other command to find them

#### Scenario: The parent's Shared decisions
- **WHEN** `lets-go` confirms the packet of a Story whose parent is #52
- **THEN** it runs no command for #52: the `route` key of `lets go request` holds what the parent's **Shared decisions** decide

### Requirement: A backlog error stops the run
When a `lets backlog` command, `lets go request`, `lets go enter` or a `lets go epic` call returns an `error`, `lets-go` SHALL stop, claim nothing more and run no step. For `no-backlog` it SHALL say to run the `lets-setup-backlog` skill. For `several-backlogs` it SHALL list each Project's title and URL, ask the user to unlink the extras, and never pick one. For any other error it SHALL show the error's `message`. `lets-go` runs no `lets backlog thread <i>`, so it meets no `error: unsupported` from it: `lets go request` reads a backlog that keeps no comments as an issue with no comments, as the `go-request` capability says. *Backlog errors* SHALL hold this rule, and every part that runs a `lets backlog` command, `lets go request`, `lets go enter` or a `lets go epic` call SHALL link to it. When `lets go request` or `lets go enter` exits 4, `lets-go` SHALL show its stderr, and stop, claiming nothing and running no step. A `lets go epic` call that exits 1, 2 or 4 SHALL stop the epic run as *An epic run keeps its record through lets go epic* says.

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
- **WHEN** the backlog provider of `ACME-12` keeps no comments, and the packet of `ACME-12` is complete
- **THEN** `lets go request` prints a `complete` packet, `lets-go` does not stop, and the run goes on to *Route*

#### Scenario: An epic call that fails
- **WHEN** `lets go epic next 278` exits 4, and no child runs
- **THEN** `lets-go` shows the command's stderr, picks no story and stops

#### Scenario: A thread read that fails
- **WHEN** the thread read of `lets go request -- '149'` fails, so the command prints `"error": "backend-failed"` with the message `HTTP 502`
- **THEN** `lets-go` shows `HTTP 502`, claims nothing and stops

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

### Requirement: An epic run starts on an epic with open stories
When *Confirm the packet* returns `epic` for the run's issue, the run started on the default branch, the epic has open sub-issues, and *An epic run finishes a stopped discovery before it builds* found no discovery in progress, `lets-go` SHALL start an epic run on that epic, `#<parent>`. On a change's branch it SHALL say that an epic run needs the default branch, and stop: an epic has no change's branch. The epic's stories SHALL be the open sub-issues that `lets backlog item <parent>` printed in *Check the issue*, in the order it printed them. They SHALL stay the same set for the whole epic run: a sub-issue added or closed during the run does not change it. `lets-go` SHALL claim nothing on the epic, and create no branch for it: it claims each story it builds, as for any picked issue. Before the epic run starts, *Check the issue* SHALL run only these checks on the epic:

- the blocker read and the open-blocker decision, as for any issue. An epic has no change's branch, so `lets-go` SHALL not look for one. An open blocker on the epic SHALL stop the run, as for an issue with no branch;
- *Confirm the packet*, which returns `epic` from the Kind alone.

It SHALL not run *Find the source of demand* or *Check the prerequisite* on the epic. Each story's own *Check the prerequisite* runs when the epic run ranks it.

Each story run SHALL run in a child `lets-go` session, as *An epic run runs each story in a child session* says. An empty epic SHALL go as *An epic run shapes an empty epic first* says, and an epic whose sub-issues are all closed as *A finished epic stops the run* says.

#### Scenario: An epic with open stories
- **WHEN** the user runs `lets-go #278` on the default branch, #278's Kind is Epic, it has no open blocker, and it has the open sub-issues #279 to #287
- **THEN** `lets-go` starts an epic run whose stories are #279 to #287, in that order, and claims nothing on #278

#### Scenario: An epic with an open blocker
- **WHEN** the user runs `lets-go #278` on the default branch, and #278 is blocked by the open issue #263
- **THEN** `lets-go` says that #263 blocks #278, starts no epic run, and claims nothing

#### Scenario: The epic's own glossary handoff is not checked
- **WHEN** #278's body has a **Glossary handoff** that names #279 as the owner of its definitions, and #279's pull request has not merged
- **THEN** `lets-go` runs no *Check the prerequisite* on #278, and starts the epic run

#### Scenario: The checks on the epic come before the epic run
- **WHEN** a reader reads *Check the issue* in `skills/lets-go/SKILL.md`
- **THEN** it says that an epic has no change's branch to look for, and that *Find the source of demand* does not run for an epic, and its `epic` case links `references/epic-run.md#run-the-epic`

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
While an epic run is on a story, from its pick to its line, a stop SHALL end that story's run, and not the epic run. This holds the same way for every stop of the parts and procedures the story runs through: a failed step, records that disagree, a pull request that is merged or closed, a stop of *Check the prerequisite*, a failed claim write, a `lets backlog` error, a worktree that cannot be created or that has changes that are not committed, and every other stop. The lost claim of *A lost claim drops the issue, and three lost claims stop the run* is unchanged: it settles the story with `not built, taken by <login>` and picks again. A stop between stories, such as a `lets go epic next` error, SHALL still end the epic run, as *A backlog error stops the run* says. When children of the wave still run at that stop, the epic run SHALL first wait for each of them and settle its story, as *An epic run waits for the children of a wave* says, and start no other story: it SHALL run no `lets go epic next` after those settles.

On a stop in a story run, `lets-go` SHALL act in this order:

1. Do what the stop says, such as print the `Failed` line and the pull request's URL.
2. Run `lets go epic settle <parent> <story>` with `--failed <step name> --reason <reason>` for a failed step or a session that failed on a message, or `--stopped <reason>` for any other stop. For a message, `<step name>` is `message <id>`, so the story's line is the same as when it happens in the story's child. Pass `--worktree <path>` too when the story's worktree exists. `<path>` is the `path` key that `lets go enter` printed, on a stop too. Print the lines the call gives: the story's line, then the line of each story that depends on it, which the command settles in the same call. The story's worktree SHALL stay as it is, with any changes that are not committed: they stop no other story.
3. Go back to the next pick: run `lets go epic next` again, wherever the stop came from. The settled story has given back its place under the limit. `lets go epic next` gives none of the stories settled in step 2, and says to wait when no story can start. The epic run SHALL run no `git switch`.

`lets-go` SHALL not retry a failed step in the same run. Running `lets-go` again on the failed story's branch carries on, as for any run. The end of an epic run SHALL print no count of built, failed or skipped stories: the per-story lines are its summary.

The rule's text SHALL appear once, under the heading *A stop in an epic run* in `references/epic-run.md`. Each stop keeps its own text. Each section that holds a stop a story can reach SHALL link the rule, next to its stops, as each `lets backlog` call links *Backlog errors*: *Backlog errors*, *Check the issue*, *Enter the branch*, *Give out the work*, *Run a step*, *Read the report* and *Relay the questions* in `SKILL.md`, and *Records that disagree* in `references/records.md`. The sentence after the overview that says any part stops on a `lets backlog` error SHALL link the rule too, and SHALL say that a stop in a story run ends only that story.

#### Scenario: A failed build
- **WHEN** an epic run on #278 has built #279, the build step of #391 reports `failed` with the reason `tests fail on main`, #392 is blocked by #391, #393 is blocked by #392, and #394 has no open blocker
- **THEN** `lets-go` runs `lets go epic settle 278 391 --failed build --reason 'tests fail on main' --worktree .workspace/lets-go/worktrees/<story-name>`, prints the lines of #391, #392 and #393 that it gives, in that order, runs no `git switch`, and the next `lets go epic next 278` can give #394

#### Scenario: A failed dispute round in a walk
- **WHEN** the epic run walks #391 itself, and the session that got the message `3f2a9c1d` reports `failed` with the reason `the tests do not run`
- **THEN** `lets-go` runs `lets go epic settle 278 391 --failed 'message 3f2a9c1d' --reason 'the tests do not run' --worktree .workspace/lets-go/worktrees/<story-name>`, and #391's line holds `failed at message 3f2a9c1d: the tests do not run`, with no `stopped: ` and no `failed at build: `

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
A story run's child SHALL answer no step's question, at either question mode. When a step reports `needs-input`, the child SHALL first check the report against the records, as *A needs-input report is checked against the records* says, and end as that requirement says when the check fails. Then it SHALL apply the settled-question stop of *Relay the questions*, and end with a `failed` report whose reason is `stopped: the <step name> session asked a settled question again` when it stops there. It SHALL then handle the messages of the report, as *A story run's child handles the messages of its story* says. When the report holds no question, the child SHALL add no line, pass nothing up, and go on with the loop. Otherwise it SHALL append one line to `.workspace/lets-go/<session>-rounds.txt`, and count the step's rounds in this story run as the lines in that file. It SHALL end with a `needs-input` report that holds the step's questions, in the step's order, each with the step's `recommendation` when it has one. From the step's sixth round, each question SHALL also hold `ask: true`.

When the story prompt ends with an `## Answers` section, the child SHALL give those answers to the session that asked, before it handles the open messages and the waiting sessions. The session that asked is the one whose assignment ended last, of the assignments in `lets go assignments` whose `checkout` is this repository root and whose `waits` is `true`: the child before this one ended when it passed up the questions of that session. With no such assignment, it is the session of the first entry of the `steps` key whose `done` is `false` and that *lets-go gives out the work that is due* does not pass over. When its `.workspace/lets-go/<session>-report.json` holds a `needs-input` report, the child SHALL append each answer pair whose question is one of that report's questions to `.workspace/lets-go/<session>-answers.yaml`, as *Relay the questions* writes pairs. When the loop will give out the step of that session, the child SHALL then run the step with `--answers-file` that file, in place of giving the step out as that loop does, and read its report. Otherwise *lets-go runs a waiting session again* runs the session with that file. Before it writes any pair, the child SHALL check that report. When the report is not `needs-input`, or a pair matches no question of that report, the child SHALL write nothing, run no step, and end with a `failed` report whose reason is `stopped: the answers match no question the <step name> session asked`. A stop reason SHALL say "the <step name> session", never "the <step name> step": `<step name>` can be build contracts, which is a build round and not a step, or `message <id>` for a session that got a message after its step was done.

A pair whose question starts `Flag: ` answers a flag that the child raised, as *lets-go raises a flag when the work does not converge* says, and no question of a step. For such a pair, the child SHALL not check the report of the step. It SHALL act on the answer as that requirement says. The epic run does the same when it walks the story itself, as *With no child session, the epic run walks the story itself* says. *Give the answers to the step* in `skills/lets-go/references/story-run.md` SHALL hold this exception in its first action, where the child and the epic run both read it.

#### Scenario: A question with a recommendation at auto
- **WHEN** the story prompt says the question mode is `auto`, and the plan step reports `needs-input` with one question that has a recommendation
- **THEN** the child answers nothing, appends a line to `.workspace/lets-go/<name>-plan-rounds.txt`, and ends with a `needs-input` report holding that question and its recommendation, with no `ask`

#### Scenario: A report with only a message
- **WHEN** the build step reports `needs-input` with one message to `test` and no question
- **THEN** the child passes the message on, adds no line to `.workspace/lets-go/<name>-build-rounds.txt`, and ends with no `needs-input` report for it

#### Scenario: The sixth round
- **WHEN** `.workspace/lets-go/<name>-plan-rounds.txt` holds five lines, and the plan step reports `needs-input` again
- **THEN** the child ends with a `needs-input` report each of whose questions holds `ask: true`

#### Scenario: The answers reach the step
- **WHEN** the child starts with a story prompt whose `## Answers` section holds the answer to `Which schema?`, plan is the first entry not done, and `.workspace/lets-go/<name>-plan-report.json` holds a `needs-input` report asking `Which schema?`
- **THEN** the child appends that pair to `.workspace/lets-go/<name>-plan-answers.yaml`, and runs the plan step with `--answers-file .workspace/lets-go/<name>-plan-answers.yaml`

#### Scenario: The answers reach a session whose step is done
- **WHEN** plan is done, the session `<name>-plan` got the message `3f2a9c1d` and asked `Message 3f2a9c1d: do you confirm the new row D9?`, the child passed the question up and ended, and the next child starts with its answer while build is the first entry not done
- **THEN** the child appends the pair to `.workspace/lets-go/<name>-plan-answers.yaml`, runs `<name>-plan` with `--answers-file` that file before it gives out build, and does not end with `stopped: the answers match no question the build session asked`

#### Scenario: Answers to no open question
- **WHEN** the story prompt's `## Answers` section answers `Which schema?`, and the plan step's last report asked only `Do you confirm the ledger?`
- **THEN** the child runs no step, and ends with a `failed` report whose reason is `stopped: the answers match no question the plan session asked`

#### Scenario: The answer to a flag
- **WHEN** the child starts with a story prompt whose `## Answers` section holds one pair, whose question starts `Flag: ` and whose answer is `Build it once more.`, build is the first entry not done, and `.workspace/lets-go/<name>-build-report.json` holds a `done` report
- **THEN** the child appends that pair to `.workspace/lets-go/<name>-build-answers.yaml`, gives out build with `--answers-file` that file, and does not end with `stopped: the answers match no question the build session asked`

#### Scenario: The answers pass over a settled contracts round
- **WHEN** a second plan review added a requirement, a repeated build then asked `Which exit code?`, the child starts again with its answer, and the output says `"done":false` and `"settled":true` for build contracts and `"done":false` for build
- **THEN** the child passes over build contracts, appends the pair to `.workspace/lets-go/<name>-build-answers.yaml`, and runs build with it

#### Scenario: A settled question asked again
- **WHEN** the plan step's `needs-input` report asks a question whose exact text is in `.workspace/lets-go/<name>-plan-answers.yaml`
- **THEN** the child ends with a `failed` report whose reason is `stopped: the plan session asked a settled question again`, and passes no question up

#### Scenario: A settled question asked again in the contracts round
- **WHEN** the contracts round's `needs-input` report asks a question whose exact text is in `.workspace/lets-go/<name>-build-contracts-answers.yaml`
- **THEN** the child ends with a `failed` report whose reason is `stopped: the build contracts session asked a settled question again`

### Requirement: The epic run relays a story run's questions
When a child's report is `needs-input`, the epic run SHALL relay that one report before it acts on another child's report, and the other children SHALL keep running while it does. It SHALL take the reports in the order `lets delegate step wait` names their children. It SHALL put `#<i>: ` before each question it asks the user or answers itself, where `#<i>` is the story whose child asked, such as `#286: Which schema?`. It SHALL go through the report's questions in the report's order:

- A question that holds `ask` true SHALL go to the user, with its `recommendation` as the suggested answer, whatever `<mode>` is, and its answer SHALL be written as the user gave it, with no marker. Before the first such question of a report, the epic run SHALL print `Questions: ask for the rest of this step, because it asked for input five times.`
- Every other question SHALL go as `<mode>` says, as *Relay the questions* does: at `auto`, a question with a `recommendation` takes it as the answer, with the marker ` (lets-go accepted the step's recommendation; the user did not decide)`, and one without goes to the user; at `ask`, every question goes to the user.

Once every question of the report has an answer, the epic run SHALL write this report's pairs, in order, to `.workspace/lets-go/<name>-story-answers.yaml`, replacing what it held, and start the child again with steps 3 and 4 of *An epic run runs each story in a child session*, with the same prompt file and `--answers-file .workspace/lets-go/<name>-story-answers.yaml`. It SHALL ask for the options again, and rank them again. It SHALL NOT write the story prompt again, and SHALL NOT remove the story's answers file or rounds files. The questions written to the answers file SHALL be the child's, without the `#<i>: ` before them.

#### Scenario: Auto with a recommendation
- **WHEN** `<mode>` is `auto`, and the child of #286 reports a question `Which schema?` with the recommendation `lets-minimal`
- **THEN** the epic run says it answered `#286: Which schema?` with `lets-minimal`, writes the question `Which schema?` with the answer `lets-minimal (lets-go accepted the step's recommendation; the user did not decide)`, and starts the child again with `--answers-file .workspace/lets-go/<name>-story-answers.yaml`

#### Scenario: A marked question at auto
- **WHEN** `<mode>` is `auto`, and the child's report asks one question with a recommendation and `ask` true
- **THEN** the epic run prints `Questions: ask for the rest of this step, because it asked for input five times.`, asks the user that question, prefixed with its story, with the recommendation as the suggested answer, and writes the user's answer with no marker

#### Scenario: Two children ask at once
- **WHEN** the children of #280 and #281 both end with `needs-input`, and `lets delegate step wait` names #281's child first
- **THEN** the epic run asks or answers every question of #281's report, each prefixed `#281: `, and starts #281's child again before it relays any question of #280

#### Scenario: Other children run while the user answers
- **WHEN** the epic run asks the user `#281: Which schema?`, and #280's child still runs
- **THEN** #280's child keeps running, and the epic run acts on #280's report only after it has started #281's child again

#### Scenario: Each round replaces the answers file
- **WHEN** the epic run relays a second `needs-input` report from the same story
- **THEN** `.workspace/lets-go/<name>-story-answers.yaml` holds only the second report's pairs

#### Scenario: A relay keeps the counted rounds
- **WHEN** `.workspace/lets-go/<name>-plan-rounds.txt` in the story's worktree holds two lines, and the epic run relays the child's `needs-input` report
- **THEN** the epic run starts the child again with `--answers-file .workspace/lets-go/<name>-story-answers.yaml`, and that rounds file still holds its two lines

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

### Requirement: With no child session, the epic run walks the story itself
When `lets delegate step wait` names a story's child with exit 3, the epic run SHALL keep the story until no other child of the wave runs. It SHALL then print `No child session could start for #<i>, so this session walks its steps.` and give out the story's work in its own session, with the story's worktree as the repository root, as *Give out the work* says, with each step in a fresh session or a subagent, as *Run a step* says. It SHALL walk such stories one at a time, in the order their children ended, and settle each as *Run the epic* does when its walk ends, removing its worktree when it is built. It SHALL NOT run the story prompt in a subagent, even when the meta file names a saved prompt.

When the child that `lets delegate step wait` names with exit 3 had been started again after the epic run relayed its questions, the epic run SHALL first give the pairs of `.workspace/lets-go/<name>-story-answers.yaml` in the epic run's checkout to the session that asked, as *A story run's child passes its steps' questions up* says for the child with an `## Answers` section. It SHALL find that session with `lets go assignments` in the story's worktree, check its last report and append the pairs to `.workspace/lets-go/<session>-answers.yaml` there, or stop the story's run when a pair matches none of its questions. A pair whose question starts `Flag: ` is the exception: the epic run SHALL act on it as that requirement says, and SHALL not check a step's report for it. That step's count of `needs-input` reports SHALL start from the lines in its `.workspace/lets-go/<session>-rounds.txt` in the story's worktree.

#### Scenario: Only the default resolver
- **WHEN** the config lists only `subagent`, and the epic run starts the child for #279
- **THEN** `lets delegate step wait` names #279's child with exit 3, the epic run prints `No child session could start for #279, so this session walks its steps.`, runs #279's plan step with `lets delegate step run --for plan` from `.workspace/lets-go/worktrees/epic-run-skeleton`, and starts no subagent with the story prompt

#### Scenario: The walk waits for the wave
- **WHEN** #279's child exits 3, and #280's child, of the same wave, still runs
- **THEN** the epic run walks none of #279's steps until #280 has settled

#### Scenario: Two stories with no child session
- **WHEN** the children of #280 and #281 both exit 3, #281's first
- **THEN** the epic run walks #281's steps, settles #281, then walks #280's steps

#### Scenario: Exit 3 after a relay keeps the answers
- **WHEN** the epic run relays the plan step's question `Which schema?`, writes its answer to `.workspace/lets-go/<name>-story-answers.yaml` in the epic run's checkout, starts the child again, and `lets delegate step wait` then names the child with exit 3
- **THEN** the epic run appends that pair to `.workspace/lets-go/<name>-plan-answers.yaml` in the story's worktree, and runs the plan step in its own walk with `--answers-file .workspace/lets-go/<name>-plan-answers.yaml`

#### Scenario: Exit 3 after the answer to a flag
- **WHEN** the child of a story run raised a flag about build, the epic run wrote the pair of the flag and the answer `Build it once more.` to `.workspace/lets-go/<name>-story-answers.yaml` and started the child again, `lets delegate step wait` then names the child with exit 3, and the last report of build is `done`
- **THEN** the epic run appends that pair to `.workspace/lets-go/<name>-build-answers.yaml` in the story's worktree, gives out build in its own walk with `--answers-file` that file, and does not stop the story's run

#### Scenario: Exit 3 after the answer to a question about a message
- **WHEN** the plan step is done, the session `<name>-plan` got the message `3f2a9c1d` and asked a question, the epic run wrote its answer to `.workspace/lets-go/<name>-story-answers.yaml` and started the child again, and `lets delegate step wait` then names the child with exit 3
- **THEN** the epic run appends that pair to `.workspace/lets-go/<name>-plan-answers.yaml` in the story's worktree, runs `<name>-plan` again with `--answers-file` that file, and does not stop the story's run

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

### Requirement: The shape step runs discovery only after a yes
The shape step SHALL NOT fail, and SHALL NOT start discovery on its own, when it finds the work too large for one issue. Too large means Size L or XL, or an input that holds a large idea. Its round SHALL end with a `needs-input` report that holds the question `The work is Size <L or XL>, too large for one issue. Run discovery on it?` with the recommendation `yes`, as *lets-shape asks before it runs discovery* says. `lets-go` SHALL relay that question as it relays any other, in the run's question mode. When the answer is `yes`, the resumed step SHALL run `lets-shape`'s discovery with the idea or `#<i>` as its input, every phase from Ingest to Finalize, including the glossary handoff. Each phase's confirmation, and the story table in Phase 5, SHALL reach `lets-go` with no recommendation. A later round SHALL carry the discovery on from its parent issue, and SHALL NOT start a second one: it resumes the parent at its recorded next phase, or finishes Finalize on a parent whose status line Finalize removed, as the `discovery-checkpoints` capability says. A phase the answers confirmed SHALL NOT be asked again. When the answer is anything but `yes`, the step SHALL end with a `failed` report that says the work is too large for one issue and discovery was declined. The step SHALL create no change and no change branch; the parent issue, the stories and a glossary holding branch are `lets-shape`'s own. The owner of glossary edits made in discovery SHALL reach `lets-go` with the first story in dependency order as its recommendation.

#### Scenario: A too-large idea asks
- **WHEN** the shape step for the idea `rewrite the backlog around a plugin model` sizes it XL
- **THEN** its report is `needs-input`, with the question `The work is Size XL, too large for one issue. Run discovery on it?` and the recommendation `yes`, and the step has created no issue

#### Scenario: The user says yes
- **WHEN** the answers file holds that question with the answer `yes`, and no parent issue says `Discovery status: in-progress`
- **THEN** the resumed step runs discovery from Ingest with the idea as its input, and ends its next round with Ingest's questions and the parent issue's confirmation, which has no recommendation

#### Scenario: A resumed round finds the parent
- **WHEN** the idea is `rewrite the backlog around a plugin model`, the answers file holds the discovery question answered `yes` and Ingest's confirmation, and the open parent issue `Epic: plugin backlog` says `Discovery status: in-progress — next phase: moscow` with `Input: rewrite the backlog around a plugin model`
- **THEN** the resumed step resumes that parent at MoSCoW, asks no confirmation of where discovery stopped, and creates no second parent

#### Scenario: A resumed round for an issue
- **WHEN** the shape step is for `#180`, and an open parent issue says `Discovery status: in-progress` with `Input: #180`
- **THEN** the resumed step resumes that parent, and does not shape #180 as one issue

#### Scenario: A round during Finalize
- **WHEN** the answers file holds the discovery question answered `yes` and the Phase 5 story table confirmed, and the open parent `Epic: plugin backlog` has `Input: rewrite the backlog around a plugin model` and no status line, because Finalize removed it before the glossary handoff asked who carries the edits
- **THEN** the resumed step finishes Finalize on that parent with the handoff's answer, and does not run discovery from Ingest or create a second parent

#### Scenario: The user declines
- **WHEN** the answers file holds that question with the answer `no`
- **THEN** the step ends `failed`, with a reason that says the work is too large for one issue and discovery was declined, and `lets-go` prints `Failed shape:` with it

#### Scenario: At auto
- **WHEN** the user ran `lets-go auto` with the idea, and the shape step reports the discovery question
- **THEN** `lets-go` answers `yes` itself, tells the user, and runs the step again with the answers file

### Requirement: lets-go names a part of a skill, never its step number
`skills/lets-go/SKILL.md` and every `skills/lets-go/references/*.md` SHALL refer to another part of the skill by its name and a link, never by a step number. Outside fenced code blocks and inline code spans, no text SHALL match the word `step` or `steps` followed by a number, in any case. So the skill SHALL not say `*Start* step 3`, `*Claim* step 2`, `Step 3 of [Run a step](#run-a-step)` or `go on to step 4`. A numbered list SHALL still number its items.

#### Scenario: No step numbers
- **WHEN** a reader reads `lets-go`, outside code
- **THEN** the reader finds no `step` or `steps` followed by a number

#### Scenario: A step number comes back
- **WHEN** an edit makes `skills/lets-go/SKILL.md` hold the line `Go on from *Claim* step 3.`
- **THEN** the edit breaks this requirement, because of `step 3`

#### Scenario: A numbered list
- **WHEN** a section of `lets-go` holds a list numbered `1.` to `4.`
- **THEN** the section meets this requirement, because a numbered list still numbers its items

### Requirement: An epic run shapes an empty epic first
An empty epic is an epic with no sub-issues, open or closed: `lets backlog item <epic>` returns an empty `subIssues` and an empty `closedSubIssues`. When *Confirm the packet* returns `epic` for an empty epic, and the run started on the default branch, `lets-go` SHALL run the shape step for `#<epic>`, with `<shape-name>` `issue-<epic>`, as *The shape step shapes an idea or an unshaped issue* says. It SHALL claim nothing on the epic and create no branch before the step. When a shape step has already run in this run, `lets-go` SHALL instead say that `#<epic>` has no stories after shaping, say to run the `lets-shape` skill on `#<epic>`, and stop, running no second shape step. The step's `lets-shape` shapes the epic in place, as the `discovery-checkpoints` capability says.

When the step reports `done` and its first evidence line is `epic #<epic>: <title>`, naming the run's epic, `lets-go` SHALL go on from the blocker read in *Check the issue* with the epic as `<i>`, so it reads the epic's new open sub-issues. It SHALL print the `Done shape` line once, before the epic run prints its waves, and SHALL then start the epic run on those sub-issues as *An epic run starts on an epic with open stories* says. When the first evidence line is `issue #<epic>: <title>`, because the whole epic fits one story and became it, `lets-go` SHALL go on from the blocker read with `#<epic>` as `<i>`, as for an issue number, and build it as one story. That story keeps `Input: #<epic>`. On a later run, when *Confirm the packet* returns `complete` for an issue whose `Input:` line names the issue itself, `lets-go` SHALL first run *Find the input's discovery* for it. When the lookup finds the issue, its discovery stopped before it finished, and `lets-go` SHALL act as for `needs-shape`, with the reason that its discovery is in progress, so the shape step resumes the discovery or finishes its Finalize. When the step reports `failed` or `needs-input`, `lets-go` SHALL act as *The shape step shapes an idea or an unshaped issue* says.

#### Scenario: An empty epic runs the shape step
- **WHEN** the user runs `lets-go #300` on the default branch, #300's Kind is Epic, it has no open blocker, and `lets backlog item 300` returns `"subIssues": []` and `"closedSubIssues": []`
- **THEN** `lets-go` runs `lets delegate step run --for shape --name issue-300-shape`, its prompt says ``Invoke the `lets-shape` skill for issue #300, and stop where it stops.``, and it claims nothing and creates no branch before the step

#### Scenario: The shaped epic is built as an epic run
- **WHEN** the shape step for #300 reports `done` with `epic #300: Epic: plugin backlog`, `story #301: ...`, `story #302: ...` and `story #303: ...`
- **THEN** `lets-go` prints `Done shape: <date>. epic #300: Epic: plugin backlog; story #301: ...; story #302: ...; story #303: ...` once, runs `lets backlog item 300` again, and starts an epic run on #300 whose stories are #301, #302 and #303

#### Scenario: The epic became one story
- **WHEN** the shape step for #300 reports `done` with the first evidence line `issue #300: plugin-contract — the backlog reads its provider from a plugin`
- **THEN** `lets-go` takes #300 as `<i>`, reads its blockers, confirms its packet as a Story, and starts no epic run

#### Scenario: The one story's discovery stopped
- **WHEN** an earlier run turned #300 into one story and stopped during Finalize, #300's body says `Input: #300` and has no status line, `.workspace/lets-go/issue-300-shape-answers.yaml` holds the Phase 5 story table confirmed, and the user runs `lets-go #300` on the default branch
- **THEN** *Confirm the packet* returns `complete`, *Find the input's discovery* finds #300, and `lets-go` runs the shape step for #300 before it claims #300

#### Scenario: Still empty after a shape step
- **WHEN** a shape step has run in this run, and *Confirm the packet* then returns `epic` for #300 with no sub-issues
- **THEN** `lets-go` says that #300 has no stories after shaping, says to run the `lets-shape` skill on #300, and stops without a second shape step

#### Scenario: The old line is gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds no `lets-go does not shape an empty epic yet`

### Requirement: A finished epic stops the run
When *Confirm the packet* returns `epic` for an epic with no open sub-issues and at least one closed sub-issue, `lets-go` SHALL print `#<parent> is finished: every story under it is closed.` and stop. It SHALL claim nothing, create no branch, run no step and leave the epic open.

#### Scenario: Every story is closed
- **WHEN** the user runs `lets-go #278` on the default branch, and `lets backlog item 278` returns `"subIssues": []` and `closedSubIssues` with #279 to #287
- **THEN** `lets-go` prints `#278 is finished: every story under it is closed.`, claims nothing, creates no branch, runs no step, and #278 stays open

#### Scenario: The line is a text block
- **WHEN** a reader reads `skills/lets-go/references/epic-run.md` and `skills/lets-go/SKILL.md`
- **THEN** one of them holds `#<parent> is finished: every story under it is closed.` as a line of its own in a `text` block

### Requirement: An epic run finishes a stopped discovery before it builds
When *Confirm the packet* returns `epic` for an epic with open sub-issues, on the default branch, `lets-go` SHALL run *Find the input's discovery* for `#<epic>` before the epic run starts, as *A stopped discovery resumes from its parent issue* says. That lookup keeps the epic itself when it is a parent. When the lookup finds one or more discoveries, `lets-go` SHALL say that a discovery of `#<epic>` is in progress at each `#<parent>` it found, and run the shape step for the input the lookup returned with it, whose round resumes the discovery or finishes its Finalize. That input is `#<epic>`, or the idea or issue `#<n>` that the epic's `Input:` line names when the lookup found that input's answers. When the step reports `done` with the first evidence line `epic #<epic>: <title>`, followed by a `story #<story>: <title>` line for each of the epic's stories, including stories an earlier round filed, `lets-go` SHALL go on from the blocker read in *Check the issue* with `#<epic>` as `<i>`, and start the epic run. The step prompt SHALL ask for a `story` line for each story, in the order discovery created them, so that a round that only finishes Finalize still lists the stories and *Read the report* does not fail it for naming no story. When a shape step has already run in this run, it SHALL instead say to run the `lets-shape` skill on `#<epic>`, and stop. When the lookup finds none, the epic run SHALL start. An epic whose discovery finished SHALL NOT be shaped again: it has no status line, and no answers file of an earlier round of `issue-<epic>`, or of the input its `Input:` line names, holds a pair.

#### Scenario: A stop between rounds
- **WHEN** the user runs `lets-go #300`, #300 has the open sub-issues #301 and #302, and its body says `Discovery status: in-progress — next phase: stories` with `Input: #300`
- **THEN** `lets-go` says a discovery of #300 is in progress at #300, runs the shape step for #300, and starts no epic run before the step reports

#### Scenario: A stop during Finalize
- **WHEN** #300 has the open sub-issues #301 to #303, `Input: #300` and no status line, and `.workspace/lets-go/issue-300-shape-answers.yaml` holds the Phase 5 story table confirmed
- **THEN** `lets-go` runs the shape step for #300, whose round finishes Finalize, and after its `done` report starts the epic run on #301 to #303

#### Scenario: An idea's epic stopped during Finalize
- **WHEN** an earlier run for the idea `rewrite the backlog around a plugin model` filed #190 with the open sub-issues #191 to #193 and stopped during Finalize, #190 has `Input: rewrite the backlog around a plugin model` and no status line, `.workspace/lets-go/idea-rewrite-the-backlog-around-a-9f0acd9e-shape-answers.yaml` holds the Phase 5 story table confirmed, and the user runs `lets-go #190`
- **THEN** `lets-go` says a discovery of #190 is in progress at #190, runs `lets delegate step run --for shape --name idea-rewrite-the-backlog-around-a-9f0acd9e-shape` with the answers file, and its prompt names the idea, not #190. After the step's `done` report for `epic #190`, `lets-go` starts the epic run on #191 to #193

#### Scenario: A split issue's epic stopped during Finalize
- **WHEN** an earlier run for #180 filed #300 with `Input: #180` and the open sub-issues #301 and #302, and stopped during Finalize, #300 has no status line, `.workspace/lets-go/issue-180-shape-answers.yaml` holds the Phase 5 story table confirmed, and the user runs `lets-go #300`
- **THEN** `lets-go` runs the shape step with `--name issue-180-shape`, and its prompt says to shape #180. After the step's `done` report for `epic #300`, `lets-go` starts the epic run on #301 and #302

#### Scenario: A finished discovery is not shaped again
- **WHEN** #300 has the open sub-issues #301 to #303, `Input: #300` and no status line, and `.workspace/lets-go/issue-300-shape-answers.yaml` does not exist
- **THEN** `lets-go` runs no shape step and starts the epic run on #301 to #303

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

### Requirement: A shape step that files a parent goes on as an epic run
When the shape step reports `done` with the first evidence line `epic #<parent>: <title>` and at least one `story #<story>: <title>` line, `lets-go` SHALL go on from the blocker read in *Check the issue* with `<parent>` as `<i>`, whatever the run started from: an idea, an issue that discovery split into a new parent whose `Input:` line names that issue, an empty epic that discovery shaped in place, or an epic whose stopped discovery the step finished. That read SHALL find the parent's open stories, and its `epic` case SHALL start an epic run on them, as *An epic run starts on an epic with open stories* says. The epic run SHALL build every one of those stories, in waves, and end with one line per story. `lets-go` SHALL ask the user nothing before the epic run starts, in either question mode: the user already confirmed the stories in discovery's Phase 5. It SHALL print the `Done shape` line once, before the epic run prints its waves. It SHALL pick no single story from the report. A story that is not ready SHALL get its `not built` line, as *An epic run ends with one line per story* says. When the first evidence line is `issue #<i>: <title>`, `lets-go` SHALL go on with that one issue and start no epic run.

#### Scenario: An idea's discovery builds every story
- **WHEN** the user runs `lets-go rewrite the backlog around a plugin model`, and the shape step reports `done` with `epic #190: Epic: plugin backlog`, `story #191: plugin-contract — ...`, `story #192: plugin-github — ...` and `story #193: plugin-docs — ...`
- **THEN** `lets-go` prints one `Done shape:` line, runs `lets backlog item 190`, prints `Waves for #190:`, and starts an epic run on #190 whose stories are #191, #192 and #193

#### Scenario: A split issue builds every story
- **WHEN** the user runs `lets-go #180`, and the shape step reports `done` with `epic #300: Epic: plugin contract`, `story #301: ...` and `story #302: ...`, and #300's body says `Input: #180`
- **THEN** `lets-go` starts an epic run on #300 whose stories are #301 and #302, and claims nothing on #180 or #300

#### Scenario: No question before the epic run
- **WHEN** the question mode is `ask`, and the shape step reports `done` for `epic #190: Epic: plugin backlog` with three stories
- **THEN** `lets-go` asks the user no question between the step's report and the line `Waves for #190:`

#### Scenario: No story under the parent is ready
- **WHEN** the shape step filed #190 with the stories #191 and #192, and both are blocked by the open issue #120, which is not under #190
- **THEN** the epic run claims nothing, ends with one `not built, blocked by #120` line for each of #191 and #192, and prints no `Picked` line

#### Scenario: A discovery that fits one story starts no epic run
- **WHEN** the shape step reports `done` with the first evidence line `issue #190: plugin-contract — ...`
- **THEN** `lets-go` takes #190 as `<i>`, confirms its packet as a Story, and starts no epic run

### Requirement: Each skill that delegates says what exit 3 means
`lets-review-build`, `lets-review-plan` and `lets-go` SHALL each say `**3**: no fresh session can run here, for example because no resolver started one`, in the skill's `SKILL.md` or in one of its reference files. The sentence may wrap across lines.

#### Scenario: The three skills say it
- **WHEN** a reader reads `lets-review-build`, `lets-review-plan` and `lets-go`, each with its reference files
- **THEN** each says `**3**: no fresh session can run here, for example because no resolver started one`, whatever its line breaks

### Requirement: lets-go writes each step's prompt with lets go step-prompt
Before it runs a step, *Run a step* SHALL create `.workspace/lets-go` when it is missing, run `lets go step-prompt --for <step>` from the repo root with the step's values, and send its stdout to `.workspace/lets-go/<session>-prompt.md`. The `go-step-prompt` capability says what each prompt holds. The values SHALL be the ones the run holds for the step:

- For every step but shape: `--name <name> --issue <i> --issue-url <issue-url> --schema <schema> --route <route line> --questions <mode>`. In a story run's child, `<schema>`, the route line and `<mode>` are the ones the story prompt gives.
- For shape on an issue: `--issue <i> --issue-url <issue-url> --branch <default> --questions <mode>`.
- For shape on an idea: `--idea <idea> --branch <default> --questions <mode>`, and `--searched` only when *Start from an idea* ran its title search and the search or the user found no match.
- For a stacked story, the stack flags that *A stacked story's pull request targets its blocker's branch* names.

When the command exits non-zero, `lets-go` SHALL show the user its stderr, name the step, and stop, and SHALL run no `lets delegate step` command for that step. No file of `skills/lets-go/` SHALL hold a copy of a prompt's text for `lets-go` to fill in.

#### Scenario: The plan prompt
- **WHEN** the walk reaches plan for the change `lets-go-chore`, issue `149`, on `lets-minimal`, at the question mode `auto`
- **THEN** `lets-go` runs `lets go step-prompt --for plan --name lets-go-chore --issue 149` with `--issue-url`, `--schema lets-minimal`, the route line as `--route` and `--questions auto`, sends its stdout to `.workspace/lets-go/lets-go-chore-plan-prompt.md`, and then runs `lets delegate step run --for plan --name lets-go-chore-plan --prompt-file .workspace/lets-go/lets-go-chore-plan-prompt.md`

#### Scenario: The shape prompt for a searched idea
- **WHEN** *Start from an idea* searched the open issue titles for `add a --quiet flag to lets sync` and found no match, on a repository whose default branch is `main`, at `auto`
- **THEN** `lets-go` runs `lets go step-prompt --for shape --idea "add a --quiet flag to lets sync" --branch main --questions auto --searched`, and sends its stdout to `.workspace/lets-go/idea-add-a-quiet-flag-to-shape-prompt.md`

#### Scenario: The shape prompt for an issue
- **WHEN** the shape step runs for `#180` on a repository whose default branch is `main`
- **THEN** its `lets go step-prompt` command carries `--issue 180`, `--branch main` and no `--idea`, `--schema` or `--route`

#### Scenario: The command fails
- **WHEN** `lets go step-prompt` exits 2 because the writing reference is not installed
- **THEN** `lets-go` shows the user its stderr, names the step, stops, and runs no `lets delegate step instructions` and no `lets delegate step run` for it

#### Scenario: No prompt frame in the skill
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `lets go step-prompt` in *Run a step* and in *Start the story run*, and no line `The question mode is <mode>. At auto, the lets-go session answers each` and no line `You run a story run of a lets-go epic run: #<i>, for the change <name>, under #<parent>.`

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

### Requirement: The draft pull request carries the work item reference
`skills/lets-plan/SKILL.md` SHALL tell the step, before it invokes `openspec-propose`, to run `lets backlog item <i>` and to keep its `reference` field for the pull request. `<i>` SHALL be, in this order: the key that the `Key:` line of the step prompt gives; when the prompt has no such line, a key the caller gives; and otherwise the key that `lets-plan` finds with `lets backlog find`. When that command prints an `error` field, `lets-plan` SHALL tell the step to show the user its `message` field and to stop before it invokes `openspec-propose`, so that nothing is written or committed. Where the brainstorm instruction of `schemas/lets-standard/schema.yaml` and of `schemas/lets-minimal/schema.yaml` opens the draft pull request, it SHALL tell the step to put the kept `reference` field, unchanged, on its own line in the pull request's description, and, when the session kept none, to run `lets backlog item <i>` first. The instruction SHALL name no fixed `Closes #<n>`. `skills/lets-review-build/SKILL.md` and `skills/lets-review-plan/SKILL.md` SHALL tell the agent to keep the work item reference where they say what to keep of the pull request's body. `overlays/AGENTS.md` SHALL say that a piece of work's pull request holds the work item reference that `lets backlog item` gives. Of the skills, the schemas and the overlay, only the documentation pull request of `lets-shape` SHALL still name `Closes #`, until shaping reaches the backlog only through `lets backlog`.

#### Scenario: lets-plan reads the reference before propose
- **WHEN** a reader reads `skills/lets-plan/SKILL.md`
- **THEN** the paragraph or list item that names `lets backlog item` also names the `reference` field, and it comes before the `## Plan` heading, which invokes `openspec-propose`

#### Scenario: lets-plan takes the key from the Key line
- **WHEN** a reader reads the paragraph or list item of `skills/lets-plan/SKILL.md` that says where `<i>` comes from
- **THEN** it names `Key:`, a key the caller gives and `lets backlog find`, in that order

#### Scenario: lets-plan stops on an error
- **WHEN** a reader reads the paragraph or list item of `skills/lets-plan/SKILL.md` that names `lets backlog item`
- **THEN** it names the `error` field and the `message` field, says to stop, and says that nothing is written yet

#### Scenario: The schemas copy the reference unchanged
- **WHEN** a reader reads the paragraph of each schema's brainstorm instruction that names the draft pull request
- **THEN** that paragraph names the `reference` field, `unchanged` and `lets backlog item`, and neither schema holds `Closes #`

#### Scenario: The review skills keep the reference
- **WHEN** a reader reads the paragraph of `skills/lets-review-build/SKILL.md` and of `skills/lets-review-plan/SKILL.md` that starts or holds `Keep the rest of the body`
- **THEN** each such paragraph names the work item reference, and neither skill names `Closes #<n>`

#### Scenario: The overlay names where the reference comes from
- **WHEN** a reader reads `overlays/AGENTS.md`
- **THEN** the paragraph or list item that names the work item reference also names `lets backlog item`, and the overlay holds no `Closes #`

#### Scenario: Only lets-shape names Closes
- **WHEN** a test searches every file under `skills/` and `schemas/`, and `overlays/AGENTS.md`, for `Closes #`
- **THEN** it finds it only in `skills/lets-shape/SKILL.md`

### Requirement: The README names the build rounds
The README's `lets-go` section SHALL say that, for a change whose delta specs add, change or remove a requirement, `lets-go` runs the build step in two build rounds, each in a fresh session: a contracts round that commits the contracts, then a code round that builds the tasks. It SHALL say that any other change builds in one round.

#### Scenario: The README's lets-go section
- **WHEN** a reader reads the `lets-go` section of `README.md`
- **THEN** it names the contracts round and the code round, and says that a change whose delta specs add, change or remove no requirement builds in one round

### Requirement: The README names the test step and lets-test
The README's `lets-go` section SHALL say that, for a change whose delta specs add, change or remove a requirement, `lets-go` runs the test step between the contracts round and the code round: a test writer, in a fresh session, commits failing tests from the specs and contracts, and the code round makes them pass. It SHALL say that only the test writer changes its tests, and that the code round sends it a message when it thinks that one of them is wrong. It SHALL say that the test step runs only while no task is ticked, and that a change gets a test step exactly when it gets a contracts round, or when its issue's Kind is Bug. The README's table of step skills SHALL have a `lets-test` row that says it writes a change's failing tests from its specs and contracts, before the code. The README's *What is this thing?* section SHALL say that five step skills do one step each, where it now says four. In the README's table of flows, the *Skills it adds* cell of both columns SHALL name `lets-test`, and the *Building* cell of both columns SHALL say that a test writer writes the failing tests between the contracts and the code. In the `standard` flow's table of stages, the apply row SHALL say the same.

#### Scenario: The README's lets-go section
- **WHEN** a reader reads the `lets-go` section of `README.md`
- **THEN** it names the test step between the contracts round and the code round, says it runs for a change whose delta specs add, change or remove a requirement, as the contracts round does, says it runs only while no task is ticked, and says that only the test writer changes its tests

#### Scenario: The README names five step skills
- **WHEN** a reader reads the README
- **THEN** its *What is this thing?* section says five step skills do one step each, its table of step skills has a `lets-test` row, and both columns of its table of flows name `lets-test`

### Requirement: The plan step records the issue's Kind in the change
`skills/lets-plan/SKILL.md` SHALL tell the step, where it runs `lets backlog item <i>` and keeps the `reference` field, to keep the `kind` field too. Where the brainstorm instruction of `schemas/lets-standard/schema.yaml` and of `schemas/lets-minimal/schema.yaml` commits `brainstorm.md`, it SHALL tell the step to add the line `issue_kind: <kind>` to the change's `.openspec.yaml`, with the kept `kind` field unchanged, such as `issue_kind: Bug`, and to commit it in the same commit as `brainstorm.md`. When the kept `kind` field is `null` or empty, the step SHALL add no `issue_kind` line. When `.openspec.yaml` already holds an `issue_kind` line, the step SHALL leave it as it is. No skill, schema or record SHALL read the issue's Kind from the backlog to decide whether a change gets a reproduction: `lets go records` and `lets-test` read the `issue_kind` line on the branch.

#### Scenario: lets-plan keeps the Kind
- **WHEN** a reader reads the paragraph or list item of `skills/lets-plan/SKILL.md` that names `lets backlog item`
- **THEN** it names the `reference` field and the `kind` field

#### Scenario: The schemas write the Kind
- **WHEN** a reader reads the brainstorm instruction of `schemas/lets-standard/schema.yaml` and of `schemas/lets-minimal/schema.yaml`
- **THEN** each names `issue_kind`, `.openspec.yaml` and the `kind` field, and says to commit the line with `brainstorm.md`

#### Scenario: A bug's brainstorm commit
- **WHEN** the plan step brainstorms the change `lets-go-bug` for an issue whose `lets backlog item` output holds the `kind` field `Bug`
- **THEN** the commit that adds `openspec/changes/lets-go-bug/brainstorm.md` also adds the line `issue_kind: Bug` to `openspec/changes/lets-go-bug/.openspec.yaml`

### Requirement: The README names a bug's reproduction
The README's `lets-go` section SHALL say that, for a change whose issue's Kind is Bug, the test step also writes a failing test that reproduces the bug from the issue's **Expected**, **Actual** and **How to reproduce** lines, before the fix, on every schema, and that the code round then fixes the bug until that test passes. It SHALL say that a chore gets no reproduction.

#### Scenario: The README's lets-go section
- **WHEN** a reader reads the `lets-go` section of `README.md`
- **THEN** it says that a bug's test step reproduces the bug before the fix, that this holds on every schema, and that a chore gets no reproduction

### Requirement: lets-go asks which model to allow when the guidance allows none
When the `lets-choose-model` skill returns `none-allowed` for a step's session, at the top level of a run, `lets-go` SHALL put the skill's question to the user, at either question mode, with no recommendation, and SHALL wait for the answer before it starts the session. The question shows the guidance and the listed models, and asks which listed model to allow for this run. `lets-go` SHALL then ask the skill again with the model the user allowed, and run the step with the models it returns. When the answer names no listed model, the skill returns `none-allowed` again, with a question that names the rejected answer; `lets-go` SHALL put that question to the user, and SHALL start no session before the user allows a listed model. The answer SHALL hold for that step's rounds in this session only: when *Relay the questions* runs a later round of the same step, `lets-go` SHALL ask the skill again with the same allowed model, and not ask the user again. `lets-go` SHALL write the answer to no file and change no config, and SHALL ask again at any later step where the skill returns `none-allowed`. An epic run SHALL ask the same way for a story run's own session, `--for story`, with `#<i>: ` before the question, as it does for the questions it relays. That answer SHALL hold for that story's run in this session, so when *Relay a story run's questions* starts the child again, the epic run SHALL ask the skill again with the same allowed model, and not ask the user again.

#### Scenario: The plan step's guidance rules out every listed model
- **WHEN** `lets-go` runs at `auto`, `lets delegate step instructions --for plan` lists `gpt/gpt-6-luna` only, and `team.roles.plan.selection` is `Use claude only.`
- **THEN** `lets-go` shows the user `Use claude only.` and `gpt/gpt-6-luna`, asks which listed model to allow for this run, and runs no `lets delegate step run` before the answer

#### Scenario: The user allows a model
- **WHEN** the user answers `gpt/gpt-6-luna` to that question
- **THEN** `lets-go` runs the plan step with `--model gpt/gpt-6-luna`, and the `lets` config is unchanged

#### Scenario: The user names a model that is not listed
- **WHEN** the user answers `claude/claude-opus-5-5` to that question
- **THEN** `lets-go` asks the user again, with the skill's question that names `claude/claude-opus-5-5` as not listed, and runs no `lets delegate step run` before the answer

#### Scenario: A later step
- **WHEN** the user allowed `gpt/gpt-6-luna` for the plan step, and the skill returns `none-allowed` for the build contracts round of the same run
- **THEN** `lets-go` asks the user again before it starts the contracts round

#### Scenario: A later round of the same step
- **WHEN** the user allowed `gpt/gpt-6-luna` for the plan step, and the plan step's first round ends with `needs-input`
- **THEN** `lets-go` runs the plan step's next round with `--model gpt/gpt-6-luna`, and does not ask which model to allow again

#### Scenario: A story run started again
- **WHEN** an epic run's user allowed `gpt/gpt-6-luna` for #284's story run, and the child ends with `needs-input`
- **THEN** the epic run starts the child again with `--model gpt/gpt-6-luna`, and does not ask which model to allow again

### Requirement: A story run's child stops when the guidance allows no listed model
A story run's child SHALL ask the user nothing. When the `lets-choose-model` skill returns `none-allowed` for one of the story's steps, the child SHALL start no session for that step, and SHALL end with a `failed` report whose reason starts `stopped: the guidance allows no listed model for <step name>`, followed by the guidance and the listed models. For a session that gets a message, `<step name>` SHALL be `message <id>`, and the reason SHALL NOT start `failed at message <id>: `, because no session ran. The epic run SHALL settle the story from that report, as after any other stop in a child, and SHALL go on with its other stories.

#### Scenario: The test step in a child
- **WHEN** a story run's child reaches the test step, `lets delegate step instructions --for test` lists `gemini/gemini-3-pro` only, and `team.roles.test.selection` is `Never use gemini.`
- **THEN** the child runs no `lets delegate step run --for test`, and ends with a `failed` report whose reason starts `stopped: the guidance allows no listed model for test` and holds `Never use gemini.` and `gemini/gemini-3-pro`

#### Scenario: A dispute round in a child
- **WHEN** a story run's child passes on the message `3f2a9c1d`, and the `lets-choose-model` skill returns `none-allowed` for its `--for test` session
- **THEN** the child starts no session, and ends with a `failed` report whose reason starts `stopped: the guidance allows no listed model for message 3f2a9c1d`

#### Scenario: The epic run goes on
- **WHEN** the child of #284 ends with that report, and the story #285 of the same wave does not depend on #284
- **THEN** the epic run settles #284 from the report and goes on with #285

### Requirement: A needs-input report is checked against the records
After a `needs-input` report from plan, review plan, build contracts, test, build or review build, `lets-go` SHALL check the report before it acts on its messages and questions. It SHALL run `lets go records <name>` again, because the step may have changed any record, and act on its output in this order:

1. When the command exits non-zero, or its `pull-request` key is `MERGED` or `CLOSED`, `lets-go` SHALL stop as before the first assignment.
2. When the `disagreements` key is not empty, the step has failed. Its reason SHALL be `the step reported needs-input, but lets go records <name> finds records that disagree: ` followed by each entry as its `row`, a colon, a space and its `found`, with `; ` between two entries.
3. When the `done` key maps the step's key to `true`, the step has failed: a commit finished it before it asked. This SHALL not hold for a session that got a message and that the loop did not give out as a step: its step stays done while the session asks or sends a message. Its reason SHALL be `the step reported needs-input, but lets go records <name> says it is done`.
4. Otherwise, `lets-go` SHALL act on the report: handle its messages, as *lets-go handles each open message* says, and then relay its questions, or in a story run's child, pass them up.

When the step has failed here, `lets-go` SHALL print the step's `Failed` line with that reason, and end the walk as for a `failed` report. It SHALL relay no question, write no answers file pair, pass no question up, add no line to a rounds file, pass no message on, and not run the step again. Before it says that running `lets-go` again carries on from the first unfinished step, it SHALL say what that run finds:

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

#### Scenario: A finished step that got a message asks
- **WHEN** the session `lets-go-chore-test` got a message after the test step was done, it reports `needs-input` with one message to `plan`, and `lets go records lets-go-chore` then prints `"disagreements":[]` and maps `test` to `true` under `done`
- **THEN** `lets-go` prints no `Failed` line, and handles the message to `plan`

#### Scenario: Shape asks before there is a branch
- **WHEN** the shape step reports `needs-input`
- **THEN** `lets-go` runs no `lets go records`, and relays the shape step's questions as the question mode says

### Requirement: lets-go prints a done step's line as lets go records gives it
Each step that was done before this run, and a plan review that `lets-go` omits in this run, SHALL print one line when the loop of *lets-go gives out the work that is due* reaches its entry. The line SHALL be the entry's `line`, from the `steps` key of the latest output of `lets go records <name>`, printed as it is. *go-records* says what each line holds and which record fills it. *lets-go gives out the work that is due* says which output is the latest one, so it holds the records as they are when the loop reaches the entry. `lets-go` SHALL fill no Skip line itself: it SHALL not run `git log`, cut a section out of the pull request's body, or read a record's `commit`, `date`, `pr` or `verdict` to make a line. A `null` record for a step that is done, other than build contracts and test, is a disagreement that the command reports, as *Records that disagree stop the run* says, so the loop stops before it reaches the entry. The shape line is set by its own requirement.

#### Scenario: A skipped plan
- **WHEN** `lets go records lets-go-chore` prints the `steps` entry for plan with `"done":true` and `"line":"Skipped plan: the plan is ready, tasks.md committed 2026-11-03 (2bbc7d0)."`
- **THEN** `lets-go` prints `Skipped plan: the plan is ready, tasks.md committed 2026-11-03 (2bbc7d0).`

#### Scenario: A skipped review build
- **WHEN** the `steps` entry for review build has `"done":true` and `"line":"Skipped review build: archived 2026-11-04 (1d253bd); pull request #167 is ready for review."`
- **THEN** `lets-go` prints that line, unchanged

#### Scenario: Each entry reads the records again
- **WHEN** the loop prints plan's line, then gives out the review plan step in this run, then reaches build's entry with `"done":true`
- **THEN** `lets-go` runs `lets go records <name>` twice, before the first assignment and after review plan's `done` report, prints build's `line` from the second output, and runs no `git log` command for either line

#### Scenario: A plan review omitted in this run
- **WHEN** `lets-go` records `omit` for the plan review, and the output of `lets go records <name>` after that choice holds `"done":true` for review plan and the `line` `Skipped review plan: omitted at 7d16565, as the Check choices of pull request #167 say.`
- **THEN** `lets-go` prints that line, unchanged, when the loop reaches review plan's entry

#### Scenario: The command fails
- **WHEN** `lets go records lets-go-chore` exits 4 before the first assignment, with `lets go: gh pr view: HTTP 502` on stderr
- **THEN** `lets-go` shows that stderr, stops, and gives out no step

### Requirement: lets-go gives out the work that is due
After *Set the question mode*, on the change's branch, `lets-go` SHALL run `lets go records <name>` from the repo root, once, before the first assignment. It SHALL act on what the command prints, in this order:

1. When the command exits non-zero, `lets-go` SHALL show the user its stderr, stop, and run no step.
2. When the `pull-request` key is `MERGED` or `CLOSED`, `lets-go` SHALL stop as *A closed pull request ends the run* says.
3. When the `disagreements` key is not empty, `lets-go` SHALL stop as *Records that disagree stop the run* says.

Before the first assignment, and after the check of each `done` or `needs-input` report, `lets-go` SHALL handle the open messages, as *lets-go handles each open message* says, and then the waiting sessions, as *lets-go runs a waiting session again* says. Then `lets-go` SHALL go through the entries of the `steps` key of the latest output, in their order, and pass over each entry whose step already has a line in this run, a `Skipped` line or a `Done` line, and each entry whose `settled` is `true`, printing no line for it: an earlier run on the same goal settled that step, as *go-records* says. Review plan and build are the two exceptions: when the latest output says that the `done` of one of them is `false`, `lets-go` SHALL not pass over its entry, even with a line in this run or `settled` `true`. For review plan, a later step then touched the plan, and no review asked for that edit. For build, `tasks.md` then holds an unticked task, such as one that a plan review after the build added. For an entry whose `done` is `true`, it SHALL print the entry's `line`, as *lets-go prints a done step's line as lets go records gives it* says. At the first entry whose `done` is `false`, it SHALL first choose the review of that step when the step is review plan or review build and the choice is due, as *lets-go chooses the reviews from what the change touched* says. It SHALL then give the step to a delegate, unless the choice omits the plan review, as *Each step runs through lets delegate step* says, with the entry's `step` as `<step>`, its `for` as `<for>` and its `session` as `<session>`. It SHALL read the step's report as *A run ends on done, failed, or a repeated question* says. After a `done` report, it SHALL run `lets go records <name>` again and check the report, as *A done report is checked against its record* says. When that check passes, it SHALL print the step's `Done` line and go through the entries of that newer output from the first entry again, because the step changed the records. After a `needs-input` report, it SHALL run the command again and check the report, as *A needs-input report is checked against the records* says. When that check passes, that newer output becomes the latest output, and `lets-go` SHALL act on the report as that requirement says: handle its messages, then relay its questions, or in a story run's child, pass them up. When the report holds a question, it SHALL not go through the entries again until the step's next round reports. When the `session` of an entry that it does not pass over has open messages that wait for it, `lets-go` SHALL give the step out with those messages, as *lets-go passes a message on to the session that did the work* says. The loop SHALL end when every entry has a line in this run or is settled, the `done` of review plan and of build is `true`, no message of this checkout is open, and no session waits that *lets-go runs a waiting session again* must run. Each further pass needs a new unticked task, or a new edit of the plan that no review asked for. No number limits the passes: before each one, `lets-go` judges if the work converges, as *lets-go raises a flag when the work does not converge* says. A repeated build SHALL get a message, as *A repeated build gets a message about the missed work* says. A step that runs again SHALL keep its answers file and its count of `needs-input` reports: an answer of the user holds for the whole run, and the user answers the questions of a step that asked five times.

The latest output is the one from before the first assignment, the one from after the last `done` or `needs-input` report, or the one from after the last choice that `lets-go` recorded. `lets-go` SHALL make no other read to decide which step is due or what a line says. Only the choice of a review, a message and the evidence of a flag can read more, as their requirements say, and none of them decides which step is due. It SHALL not run `git status`, `gh pr view` or `openspec instructions apply` to decide whether a step is done, and SHALL not restate a done test: *go-records* says each one. `lets-go` SHALL hold no table of the steps and no list of their order: the order of the entries is the order of the steps. An entry of plan, build contracts or test whose step already has a line in this run, or whose `settled` is `true`, SHALL never run again as a step while the run on the goal is unfinished, even when a later output says that it is not done. Its session can still get a message. So the builder writes the contracts and the tests of a task that a plan review after the build added. Review plan and build can run again, as the exceptions above say. The loop SHALL be the part *Give out the work* of `skills/lets-go/SKILL.md`. For review plan, `lets go records` applies *Check an earlier review* in the `lets-review-plan` skill, so the loop SHALL not apply that rule itself.

#### Scenario: A branch with no change
- **WHEN** `lets go records lets-go-chore` exits 0 with `"disagreements":[]`, `"pull-request":null` and every entry of `steps` with `"done":false`
- **THEN** the first step `lets-go` gives out is plan, with `--for plan` and `--name lets-go-chore-plan`, and `lets-go` prints only the shape skip line before it

#### Scenario: A ready plan
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and the entries of `steps` say `"done":true` for plan and `"done":false` for the other steps
- **THEN** `lets-go` prints the shape line and plan's `line`, chooses the plan review, gives out review plan when the choice is `run`, runs `lets go records lets-go-chore` again after review plan reports `done`, and gives out build contracts when that output's entry for build contracts says `"done":false`

#### Scenario: Every task ticked
- **WHEN** the entries of `steps` say `"done":true` for plan, review plan, build contracts, test and build, and `"done":false` for review build
- **THEN** `lets-go` prints the shape line and five `line` values, chooses the code review when the choice is due, then gives out review build

#### Scenario: An archived change
- **WHEN** every entry of `steps` says `"done":true`, and `disagreements` is `[]`
- **THEN** `lets-go` prints the shape line and the `line` of each of the six entries, in their order, and gives out no step

#### Scenario: A built change whose review is missing
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and the entries of `steps` say `"done":true` for plan, build contracts, test and build, and `"done":false` for review plan and review build
- **THEN** `lets-go` prints the shape line and plan's `line`, chooses `run` for the plan review, gives out review plan, then prints the `line` of build contracts, test and build from the output after review plan's `done` report, chooses the code review, and gives out review build

#### Scenario: A lets-minimal change keeps the order of its lines
- **WHEN** `openspec/config.yaml` and the change's `.openspec.yaml` both say `schema: lets-minimal`, and before the first assignment the entries of `steps` say `"done":false` for plan and `"done":true` for review plan
- **THEN** `lets-go` gives out plan first, prints `Done plan:` after its checked `done` report, and only then prints review plan's `line`, `Skipped review plan: not in the lets-minimal route.`

#### Scenario: A review round adds a task
- **WHEN** the output before the first assignment said `"done":true` for build, the review plan step ran in this run, and its `REVISE` round added an unticked task to `tasks.md`, so the output after its `done` report says `"done":true` for build contracts and test and `"done":false` for build
- **THEN** `lets-go` gives out build with a message that names the task, and prints no `line` for build

#### Scenario: A step that a later step undoes
- **WHEN** `lets-go` printed a `Done` line for review plan, build contracts, test and build in this run, a commit of the build changed a decision record, `lets-go` then omitted the second plan review, and the output after that choice says `"done":false` only for review build
- **THEN** `lets-go` prints no second line for a step, and goes on to the choice of the code review

#### Scenario: The build edits the plan
- **WHEN** `lets-go` printed `Done review plan:` in this run, the build step changed `design.md` and reports `done`, and the output after it says `"done":false` for review plan and `"due":true` for `plan-review`
- **THEN** `lets-go` prints `Done build:`, then chooses the plan review again and prints the choice with its reason, before it chooses the code review

#### Scenario: A plan review after the build adds a task
- **WHEN** `lets-go` printed `Done build contracts:`, `Done test:` and `Done build:` in this run, review plan then ran again and added a requirement and an unticked task, and the output after its `done` report says `"done":true` for plan, review plan and test, because a task is ticked, and `"done":false` for build contracts, build and review build
- **THEN** `lets-go` prints a second `Done review plan:` line, passes over build contracts and test, gives out build with a message that names the task, and after its checked `done` report prints a second `Done build:` line, before it chooses the code review

#### Scenario: A plan review after the build adds no task
- **WHEN** `lets-go` printed `Done build:` in this run, review plan then ran again and its fixes needed no build, and the output after its `done` report says `"done":true` for review plan and build
- **THEN** `lets-go` gives out no build, and goes on to the choice of the code review

#### Scenario: A second plan review keeps the answers
- **WHEN** the user answered a question of the first plan review in this run, review plan reported `done`, and `lets-go` gives out review plan again after the build
- **THEN** `lets-go` gives it out with `--answers-file .workspace/lets-go/<name>-review-plan-answers.yaml`, and the file still holds that answer

#### Scenario: A new run finds an unticked task after a settled build
- **WHEN** an earlier run on #442 printed `Done build:`, its second plan review added an unticked task, the run then stopped, and in the new run the output before the first assignment says `"settled":true` for every entry but review build, `"done":false` for build contracts, build and review build, and `"done":true` for plan, review plan and test
- **THEN** `lets-go` prints no line for the settled steps, and gives out build, with a message that names the task, before review build

#### Scenario: The loop waits for an open message
- **WHEN** every entry of `steps` has a line in this run, and a message to `plan` is still open
- **THEN** `lets-go` handles that message before the loop ends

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
- **THEN** it says that the latest output of `lets go records <name>` is the one from before the first assignment, the one from after the last `done` or `needs-input` report, or the one from after the last recorded choice

#### Scenario: A new run passes over a step an earlier run settled
- **WHEN** an earlier run on #442 printed `Done build contracts:` and stopped during build, and in the new run the output before the first assignment says `"done":false` and `"settled":true` for build contracts, `"done":true` for plan, review plan and test, and `"done":false` for build
- **THEN** `lets-go` prints the `line` of plan, review plan and test, prints no line for build contracts, and gives out build

#### Scenario: A new run finds an edited plan
- **WHEN** an earlier run on #442 printed `Done review plan:` and stopped during build, a commit of that build changed `design.md`, and in the new run the output before the first assignment says `"done":false` and `"settled":true` for review plan and `"due":true` for `plan-review`
- **THEN** `lets-go` chooses the plan review, prints the choice with its reason, and only then goes on to the build step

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

### Requirement: lets-go prints an assignment line before each session
Before each session that `lets-go` starts, it SHALL print one assignment line, which says who has the work:

```text
Assigning <assignment> to <session>: role <for>; models <models>.
```

- `<assignment>` is the work, in plain words: the step or the build round as its `Done` line names it, such as `plan`, `review plan` or `build contracts`; `message <id>` for a message to a session whose step is done, or to a reviewer, with the ids joined with `, ` when there are several; or `story #<i>` for a story run.
- `<session>` is the session label that the command passes as `--name`.
- `<for>` is the `--for` value that the command passes. It is the delegate's role.
- `<models>` is the models that the command passes as `--model`, in the same order, best first, joined with `, `.

`lets-go` SHALL print the line after it has the session's models and before the command that starts the session. That command is `lets delegate step run` for the shape step, each step and build round of the loop, each later round of a step, and each message, and `lets delegate step start` for each start of a story run's child, the start with answers included. A later round of a step SHALL get a line of its own. When `lets delegate step run` exits 3 and `lets-go` takes the subagent step, it SHALL print the line again before the subagent starts, with `a subagent of this session` as `<models>`. `lets-go` SHALL print no line for a session that it does not start: a session that a step's own skill starts, such as a reviewer for its review, or a session that a story run's child starts, which the child's own lines name. When `lets go step-prompt` exits non-zero, or the `lets-choose-model` skill returns `failed`, or it returns `none-allowed` and the user allows no model, no session starts, and `lets-go` SHALL print no line.

The rule SHALL be written once, in *Run a step*. *Start the story run* and *Relay a story run's questions* in `references/epic-run.md`, *Run a step in a subagent* in `references/subagent.md` and *Pass a message on* in `references/messages.md` SHALL link it, and SHALL not restate the line. Each of them SHALL name the value it gives the line: `story #<i>` as `<assignment>` in the two sections of `epic-run.md`, `a subagent of this session` as `<models>` in `subagent.md`, and `message <id>` as `<assignment>` in *Pass a message on*. So `<step>`, `<for>`, `<session>`, `<assignment>` and `<models>` are each used in two or more sections, and keep their rows under `## Placeholders`.

#### Scenario: The plan step
- **WHEN** `lets-go` gives out plan for the change `lets-go-chore`, and the `lets-choose-model` skill returns `ranked` with `gpt/gpt-6-luna`, then `claude/claude-opus-5-5`
- **THEN** `lets-go` prints `Assigning plan to lets-go-chore-plan: role plan; models gpt/gpt-6-luna, claude/claude-opus-5-5.`, then runs `lets delegate step run --for plan --name lets-go-chore-plan` with `--model gpt/gpt-6-luna --model claude/claude-opus-5-5`

#### Scenario: The contracts round
- **WHEN** `lets-go` gives out build contracts for the change `lets-go-story`, and the skill returns `ranked` with `claude/claude-opus-5-5`
- **THEN** `lets-go` prints `Assigning build contracts to lets-go-story-build-contracts: role build; models claude/claude-opus-5-5.` before `lets delegate step run --for build`

#### Scenario: No listed model
- **WHEN** the skill returns `none-listed` for the review plan step of `lets-go-story`, and this session's family is `claude`
- **THEN** `lets-go` prints `Assigning review plan to lets-go-story-review-plan: role plan; models claude.`

#### Scenario: A later round with answers
- **WHEN** the plan step of `lets-go-chore` reported `needs-input`, and `lets-go` runs the plan step again with `--answers-file .workspace/lets-go/lets-go-chore-plan-answers.yaml`
- **THEN** `lets-go` prints a second `Assigning plan to lets-go-chore-plan:` line before that `lets delegate step run`

#### Scenario: The subagent step
- **WHEN** `lets delegate step run --for plan --name lets-go-chore-plan` exits 3, and the meta file names `.workspace/lets-delegate/lets-go-chore-plan.prompt.md`
- **THEN** `lets-go` prints `Assigning plan to lets-go-chore-plan: role plan; models a subagent of this session.` before the subagent starts

#### Scenario: A dispute round
- **WHEN** the build of `lets-go-chore` sent the message `3f2a9c1d` about a test, the test step is done, and the skill returns `ranked` with `gpt/gpt-6-luna` for `--for test`
- **THEN** `lets-go` prints `Assigning message 3f2a9c1d to lets-go-chore-test: role test; models gpt/gpt-6-luna.` before `lets delegate step run --for test --name lets-go-chore-test --message 3f2a9c1d`

#### Scenario: A story run
- **WHEN** an epic run starts the child for #284, the change `story-run-child-sessions`, and the skill returns `ranked` with `claude/claude-opus-5-5` for `--for story`
- **THEN** the epic run prints `Assigning story #284 to story-run-child-sessions-story: role story; models claude/claude-opus-5-5.` before `lets delegate step start --for story --name story-run-child-sessions-story`

#### Scenario: The shape step
- **WHEN** `lets-go` runs the shape step for #180, whose shape name is `issue-180`, and the skill returns `ranked` with `claude/claude-opus-5-5` for `--for shape`
- **THEN** `lets-go` prints `Assigning shape to issue-180-shape: role shape; models claude/claude-opus-5-5.`

#### Scenario: A prompt that cannot be written
- **WHEN** `lets go step-prompt --for plan` exits non-zero
- **THEN** `lets-go` prints no `Assigning` line, and runs no `lets delegate step run`

#### Scenario: No line for a reviewer
- **WHEN** the review plan step's own session starts its reviewer with `lets delegate step run --for review-plan`
- **THEN** `lets-go` prints no `Assigning` line for the reviewer, because the review step's skill starts it

#### Scenario: The rule is written once
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `Assigning <assignment> to <session>: role <for>; models <models>.` once, in *Run a step*, and finds a link to `#run-a-step` or `../SKILL.md#run-a-step` in *Start the story run*, *Relay a story run's questions*, *Run a step in a subagent* and *Pass a message on*

### Requirement: The entry table acts on the result of lets go request
`lets go request` SHALL decide where the run goes from the checkout the run started in and the request, as the `go-request` capability says. *Read the request* SHALL hold a table that names, for each result of that command, the part the run goes to next, or the stop. Its rows SHALL be these, and the first that matches SHALL win:

- The result holds a `stop`: `lets-go` shows the stop's `message`, and stops, claiming nothing.
- `request: issue`, or `request: next` with an issue in `issue`: the run goes to *Check the issue*.
- `request: idea`: after the question about the question mode word, when there is one, the run names the shape step with `lets go shape-name --idea`, and goes to *Start from an idea*.
- `request: next` with `candidates`: the run takes `next`. A pick prints `Picked #<i>: <title>, the next ready issue.`, and goes to *Check the issue* with the result of that candidate's `lets go request`. An empty list, or no candidate left, stops.

*Read the request* SHALL hold no row or column for the checkout: the command has read it. A leading or trailing `ask` or `auto` SHALL be taken off before the command runs, as *lets-go takes one issue number or an idea* says. On another branch, words stop the run in the command, so `lets-go` SHALL ask no question about the word there.

#### Scenario: An idea on the default branch
- **WHEN** the user runs `lets-go add a --quiet flag to lets sync` on `main`, the default branch
- **THEN** `lets go request` returns `request: idea` with no `stop`, and the entry table sends the run to *Start from an idea*

#### Scenario: An idea in a T3 Code worktree
- **WHEN** the user runs `lets-go add a --quiet flag to lets sync` in a checkout on `t3/d0dcada9` that has no changes, whose HEAD is the commit of `origin/main` after `git fetch origin main`, and whose branch no open issue's title starts with
- **THEN** the entry table sends the run to *Start from an idea*, and `lets-go` does not say that an idea needs the default branch

#### Scenario: An idea on a change's branch
- **WHEN** the user runs `lets-go add a --quiet flag` on the branch `lets-go-chore`
- **THEN** `lets go request` returns the `stop` `idea-needs-default-branch`, and `lets-go` shows its message and stops

#### Scenario: Nothing on a change's branch with one match
- **WHEN** the user runs `lets-go` with nothing on the branch `lets-go-chore`, and one open issue's title starts `lets-go-chore — `
- **THEN** `lets go request` returns `request: next` with that issue in `issue`, and the entry table sends the run to *Check the issue* for it

#### Scenario: The table names each result
- **WHEN** a reader reads *Read the request* in `skills/lets-go/SKILL.md`
- **THEN** the reader finds a table with a row for a `stop`, for `request: issue`, for `request: idea` and for `request: next`, and no `lets backlog key`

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

### Requirement: lets-go starts the assignment record before its first assignment
Outside a story run's child, *Read the request* SHALL start the run's assignment record once it has the goal, before *Check the issue* or *Start from an idea*: `<goal>` is `<i>` when the table of *Read the request* found an issue, the epic's key included, or `<shape-name>` for an idea. It SHALL run `lets go assignments '<goal>' --start`. When its `running` list is not empty, a delegate of an earlier run on the goal still works: `lets-go` SHALL run `lets go assignments '<goal>' --wait --timeout-minutes 5`, and run it again while it exits 6, and SHALL give out no work before it exits 0. When either command exits with any other non-zero code, `lets-go` SHALL show its stderr and stop, claiming nothing and running no step. A story run's child SHALL run neither command: its sessions go into its coordinator's record, which it reads with `lets go assignments` and no goal. An epic run's pick of a story SHALL NOT start the record again.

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
- **THEN** the session runs no `lets go assignments` with `--start`, `--wait` or `--end`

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

### Requirement: lets-go reads the team guidance before it claims anything
In *Read the settings*, after `lets go questions` and before it asks the backlog for anything, `lets-go` SHALL run `lets go team` from the repo root. When the command exits non-zero, `lets-go` SHALL show the user its stderr and stop, claim nothing, and run no step. Otherwise, when the printed `line` is not `null`, `lets-go` SHALL print it as it is, once. When `line` is `null`, `lets-go` SHALL print nothing about the team guidance. `lets-go` SHALL hold no rule of its own on how to word a `line` that is not `null`. A story run's child SHALL do the same in its own checkout. Outside an epic run, when `lets go enter` gives no stop and its `created` is `false`, the branch can hold another config, so `lets-go` SHALL run `lets go team` once more there, before it runs a step. When the second `line` is the same as the first, it SHALL print nothing. When the two differ, it SHALL print the second `line`, or `Team guidance: none.` when the second `line` is `null`, so that the first line does not stay on the screen as the guidance of the branch. It SHALL show the stderr and stop when the command fails. The guidance SHALL change no step, skip no check, and give no permission.

#### Scenario: A config with team guidance
- **WHEN** `lets go team` prints a `line` that is `Team guidance: selection: build (role), all other roles (none); instructions: all roles (default).`, and the user runs `lets-go #149`
- **THEN** `lets-go` prints `Team guidance: selection: build (role), all other roles (none); instructions: all roles (default).` once, before the first `Assigning` line

#### Scenario: No team guidance
- **WHEN** `lets go team` prints `"line":null`
- **THEN** `lets-go` prints no line that starts `Team guidance:`, and goes on

#### Scenario: A bad team section
- **WHEN** `lets go team` exits 2 because `team.roles` holds `biuld`
- **THEN** `lets-go` shows its stderr and stops, runs no `lets go request`, and claims no issue

#### Scenario: The change's branch holds another config
- **WHEN** the user runs `lets-go #149` on the default branch, whose config has no `team`, and `lets go enter` enters the existing branch of #149, where `lets go team` prints the `line` `Team guidance: selection: test (role), all other roles (none); instructions: all roles (none).`
- **THEN** `lets-go` prints `Team guidance: selection: test (role), all other roles (none); instructions: all roles (none).` before the first `Assigning` line

#### Scenario: The change's branch holds no team guidance
- **WHEN** the user runs `lets-go #149` on the default branch, where `lets go team` prints the `line` `Team guidance: selection: all roles (default); instructions: all roles (none).`, and `lets go enter` enters the existing branch of #149, where `lets go team` prints `"line":null`
- **THEN** `lets-go` prints `Team guidance: none.` before the first `Assigning` line

#### Scenario: The change's branch holds the old version
- **WHEN** `lets go enter` enters an existing branch whose `.lets/config.yaml` holds `version: 4`
- **THEN** `lets go team` exits 2 there, and `lets-go` shows its stderr and stops, and runs no step

### Requirement: lets-go chooses the reviews from what the change touched
When the loop reaches review plan or review build, its `done` is `false`, and the `checks` key of the latest output holds `"due":true` for the review of that step, `lets-go` SHALL choose `run` or `omit` for that review before it gives out the step. The review of review plan is `plan-review`, and the review of review build is `code-review`. So the plan review is chosen when the plan is ready, and the code review when every task is ticked. When `checks` is `null` or `due` is `false`, `lets-go` SHALL make no choice: it gives out the step, and a choice that stands applies.

`lets-go` SHALL choose from the entry's `covered`, `planning` and `other`, and from the check patterns. When the paths do not settle a pattern, it SHALL read `git diff <since> HEAD -- <path>` for the paths in question. It SHALL ask the user nothing for the choice. It SHALL then run `lets go choose-check <name>` with `--check`, `--choice` and `--reason`, and print the `print` of its output, also for `omit`. The reason SHALL name the pattern that decided, and say in one sentence what the change touched. When `lets-go` ignores a pattern, the reason SHALL say which one and why. `lets-go` SHALL pass the reason in single quotes, with each `'` in it written as `'\''`, because the shell changes a name in backticks inside double quotes. A name that starts with `@`, such as `@types/node`, SHALL stand in backticks in the reason, so that GitHub notifies nobody. When the command exits non-zero, `lets-go` SHALL show its stderr and stop, as for any stop of the loop.

After the choice, `lets-go` SHALL run `lets go records <name>` again and go through the entries of that output from the first entry. When that output still holds `"due":true` for the same review, `lets-go` SHALL stop, name the review, and say that the recorded choice does not stand. It SHALL not choose a second time. An omitted plan review is then done. Review build runs also when the code review is omitted: `lets-go` SHALL then add `--omit-code-review` to its `lets go step-prompt` command. When the omitted code review is a choice that stands from an earlier run, `lets-go` SHALL first print `Code review: omitted, chosen at <commit>. <reason>`, from the `choice` of the `code-review` entry. So each run that omits the code review says so. In an epic run, the child session of a story run chooses for its own story.

#### Scenario: A new requirement
- **WHEN** the plan is ready, and the `plan-review` entry holds `"due":true` and a `planning` list with `openspec/changes/csv-export/specs/export/spec.md`
- **THEN** `lets-go` records `run` with a reason that names `requirement`, prints a line that starts `Plan review: run, chosen at `, and gives out review plan

#### Scenario: A chore that changes no requirement
- **WHEN** the plan is ready, and `planning` holds only the `.openspec.yaml`, `brainstorm.md` and `tasks.md` of the change
- **THEN** `lets-go` records `omit` with a reason that names `task-list`, prints a line that starts `Plan review: omitted, chosen at `, and starts no session for review plan

#### Scenario: A dependency bump
- **WHEN** every task is ticked, and the `other` list of `code-review` holds only `package.json` and `pnpm-lock.yaml`, whose diff changes only versions
- **THEN** `lets-go` records `omit` with a reason that names `dependencies`, prints a line that starts `Code review: omitted, chosen at `, and gives out review build with a prompt that has a `## Omitted review` section

#### Scenario: A package file with a new script
- **WHEN** every task is ticked, and the diff of `package.json` also adds a script
- **THEN** `lets-go` records `run` for the code review

#### Scenario: An ignored pattern
- **WHEN** the build changed `design.md` after the plan review, the diff only corrects a file path in it, and `lets-go` omits the second plan review
- **THEN** the printed line and the **Check choices** section both name `requirement` as the ignored pattern and give the reason, and `lets-go` asks the user nothing

#### Scenario: A new run with a choice that stands
- **WHEN** an earlier run recorded `run` for the plan review and stopped before the review, and the first output of the new run holds that `choice` and `"due":false`
- **THEN** `lets-go` records no new choice and gives out review plan

#### Scenario: A new run with an omitted code review
- **WHEN** an earlier run recorded the code review as omitted at `9c0ffee` with the reason `dependencies: only package.json and the lock file changed.` and stopped, and the first output of the new run holds that `choice`, `"due":false`, and `"done":false` only for review build
- **THEN** `lets-go` prints `Code review: omitted, chosen at 9c0ffee. dependencies: only package.json and the lock file changed.`, and gives out review build with `--omit-code-review`

#### Scenario: A recorded choice that does not stand
- **WHEN** `lets go choose-check` exits 0 for the plan review, and the output of `lets go records <name>` right after it still holds `"due":true` for `plan-review`
- **THEN** `lets-go` stops, says that the recorded choice of the plan review does not stand, and runs no second `lets go choose-check`

#### Scenario: A reason with a name in backticks
- **WHEN** a reader reads *Choose the checks* in `skills/lets-go/SKILL.md`
- **THEN** its example of `lets go choose-check` holds the reason in single quotes, and the section says how to write a `'` and a name that starts with `@`

#### Scenario: The minimal flow
- **WHEN** `lets go records <name>` prints `"checks":null` for a change on the minimal flow
- **THEN** `lets-go` runs no `lets go choose-check`, and its run is the same as before this requirement

### Requirement: The check patterns are in one section of lets-go
`skills/lets-go/SKILL.md` SHALL hold a section *Choose the checks* with these five check patterns, each with its name, when it fits, and the check it asks for:

| Name | When it fits | Check |
|---|---|---|
| `requirement` | The plan changes a requirement, a design or a decision record | Plan review |
| `task-list` | The plan holds only a ledger and a task list, and changes no requirement | No plan review |
| `code` | The change touches code, tests, skill instructions, or configuration that changes behavior | Code review |
| `dependencies` | The change touches only dependency versions and lock files | No review |
| `reviewed` | The change touched nothing that the review covers after that review last ran | No second review |

The section SHALL say that the patterns do not bind `lets-go`: it weighs them, and can ignore one in either direction, with a reason. It SHALL say that the review runs when no pattern fits or when `lets-go` is in doubt. It SHALL say that `lets go records` applies `reviewed` itself, through `due`, so that no choice is due for a review that still covers the change. No other file under `skills/` and no schema SHALL hold a pattern. A skill that needs the patterns SHALL link to the section or name it.

#### Scenario: One list
- **WHEN** a reader looks for the check patterns in `skills/` and `schemas/`
- **THEN** the reader finds the five names only in *Choose the checks* of `skills/lets-go/SKILL.md`

#### Scenario: No pattern fits
- **WHEN** every task is ticked, and the change touched only `README.md`
- **THEN** no pattern fits, and `lets-go` records `run` for the code review with a reason that says so

### Requirement: lets-go raises a flag when the work does not converge
`lets-go` SHALL set no limit on the number of times that review plan and build run. It SHALL judge if the work converges each time before it chooses or gives out review plan again, before it gives out build again, and before it passes on one more message about the same problem. `skills/lets-go/SKILL.md` SHALL hold a section *Raise a flag* with these four signs, and SHALL say that they guide a judgement and are not a limit:

- A dispute comes back after the coordinator decided it, and nobody has new evidence.
- The same problem comes back after a fix.
- The passes continue, but the open work does not get smaller.
- A fix would change the scope, or an answer that the user confirmed.

A session can have no memory of the earlier passes: a new run has none, and each new child of a story run has none. So when `lets-go` judges, it SHALL read these sources, and *Raise a flag* SHALL name them:

- `git log -p <base>..HEAD -- openspec/changes/<name>/`, where `<base>` is the base of the pull request: the edits of the plan and the tasks that each pass added.
- The **Plan review** section of the pull request: the last findings, and the verdict of the round before.
- The pairs whose question starts `Flag: ` in `.workspace/lets-go/<name>-review-plan-answers.yaml` and `.workspace/lets-go/<name>-build-answers.yaml`: each flag that the user answered.
- The `messages` of `lets go assignments`: what the delegates told each other, and what the coordinator decided.

It SHALL also raise a flag for a dispute that the coordinator may not decide, as *The coordinator decides a dispute that the delegates do not settle* says.

When `lets-go` judges that the work does not converge, it SHALL raise a flag before it gives out more work. It SHALL tell the user what does not converge, the evidence, and its recommendation, and wait for the answer. This SHALL hold at `auto` and at `ask`: `lets-go` SHALL never take its own recommendation as the answer to a flag.

On the answer, `lets-go` SHALL do what the user says. When the user says to stop, it SHALL stop, as for any stop of the loop. Otherwise it SHALL append the pair of the flag and the answer, with no marker, to the answers file of the step that the flag is about, which is review plan or build. The question of that pair SHALL start `Flag: `, at the top level of a run too. When `lets-go` gives out that step, it SHALL pass `--answers-file` with that file, so that the delegate reads the answer as the user's. When the flag comes before a choice of the plan review, `lets-go` SHALL make that choice as the answer says. It SHALL give the pair to no other step. When the flag is about a message, `lets-go` SHALL write no pair: it SHALL give the message the result `raised`, with the answer in short in the reason, in one line of at most 500 characters. It SHALL write the whole answer as a message to the delegate that must act on it, and as a reply to the session that waits, when that is a different one. It SHALL raise no second flag for the same problem without new evidence.

The child of a story run asks the user nothing. It SHALL raise a flag as it passes up a question: it ends its session with a `needs-input` report that holds one question. The question SHALL start `Flag: `, name the step that the flag is about, or the id of the message when it is about one, and hold what does not converge, the evidence and the recommendation. It SHALL have no `recommendation` key and no `ask` key, so that the epic run puts it to the user at either question mode, as *The epic run relays a story run's questions* says. When the user says to stop, the child SHALL end with a `failed` report whose reason starts `stopped: `, as *A story run's child ends with one step report* says.

#### Scenario: The same problem comes back at auto
- **WHEN** the question mode is `auto`, the plan review found a gap in a requirement, the build and a second plan review followed, and the third plan review finds the same gap again and adds a task for it
- **THEN** before it gives out build, `lets-go` tells the user what comes back, names the findings as evidence, gives a recommendation, and waits for the answer

#### Scenario: A pass that makes progress
- **WHEN** each of three plan reviews after a build found a different problem, and each had fewer open tasks than the one before
- **THEN** `lets-go` can give out build again with no flag, and no number of passes stops it

#### Scenario: The user says to go on
- **WHEN** the user answers a flag with `Build it once more, and leave the text of the help as it is.`, and build is the next step
- **THEN** `lets-go` appends the flag and that answer, with no marker, to `.workspace/lets-go/<name>-build-answers.yaml`, and gives out build with `--answers-file` that file

#### Scenario: The user says to omit the plan review
- **WHEN** `lets-go` raises a flag before a new choice of the plan review, and the user answers `Omit the review and finish.`
- **THEN** `lets-go` appends the pair to `.workspace/lets-go/<name>-review-plan-answers.yaml`, records `omit` with a reason that names the answer, and gives out review build with no flag among its answers

#### Scenario: A new child judges the passes
- **WHEN** a new child of a story run is about to give out build again, and the commits on `openspec/changes/<name>/` show that two earlier passes each added a task for the same gap
- **THEN** the child raises a flag that names those commits, also when no earlier pass ran in its own session

#### Scenario: The user decides a dispute
- **WHEN** `lets-go` raised a flag about the message `3f2a9c1d`, which is about a requirement, and the user answers `Keep the requirement.`
- **THEN** `lets-go` records `raised` for `3f2a9c1d` with that answer, writes a message to the delegate that must act on it, and adds no pair to an answers file

#### Scenario: A long answer about a message
- **WHEN** the user answers a flag about the message `3f2a9c1d`, which the waiting build sent, with two paragraphs that tell the plan what to change
- **THEN** the reason of `raised` is one line of at most 500 characters, the message to `plan` holds both paragraphs, and the build gets a reply that holds them too

#### Scenario: The user says to stop
- **WHEN** the user answers a flag with `Stop, I want to change the story.`
- **THEN** `lets-go` stops, and gives out no step

#### Scenario: A flag in a story run
- **WHEN** the child of a story run finds that a dispute came back after its decision with no new evidence, at the question mode `auto`
- **THEN** it ends with a `needs-input` report with one question that starts `Flag: ` and holds the recommendation in its text, with no `recommendation` and no `ask`, and the epic run puts that question to the user

#### Scenario: The signs in the skill
- **WHEN** a reader reads *Raise a flag* in `skills/lets-go/SKILL.md`
- **THEN** the reader finds the four signs, the four sources, that the signs are not a limit, that `lets-go` waits for the answer in both question modes, and a link to what the child of a story run does

### Requirement: The README and the schema say how the reviews are chosen
`README.md` SHALL say that on the standard flow `lets-go` chooses the plan review and the code review from what the change touched, and that the **Check choices** section of the pull request holds each choice and its reason. It SHALL say that a `lets-minimal` change on the standard flow can get both reviews, that the minimal flow has none, and that a run can omit a review. It SHALL not say that review plan runs on `lets-standard` only. It SHALL link the section *Choose the checks* and repeat no pattern. The apply instruction of `schemas/lets-standard/schema.yaml` SHALL say that before the build, `lets-go` chooses if the `lets-review-plan` skill reviews the plan. It SHALL not say that the plan was reviewed.

#### Scenario: A reader looks for the reviews
- **WHEN** a reader reads the `lets-go` section and the section *The flows* of `README.md`
- **THEN** the reader finds `Check choices` and who chooses the reviews, and finds no sentence that says that review plan runs on `lets-standard` only

#### Scenario: A builder reads the apply instruction
- **WHEN** the plan review was omitted, and the build step reads the apply instruction of `lets-standard`
- **THEN** the instruction says that `lets-go` chooses the plan review, and holds no sentence that says that the plan was reviewed

### Requirement: lets-go handles each open message
`lets-go` SHALL read each message before it is passed on, and before it gives out more work. It SHALL read the open messages with `lets go assignments`, with no goal: the objects of `messages` whose `open` is `true` and whose `checkout` is this repository root. A message that an earlier run left open is one of them. It SHALL take them in their order. For each one it SHALL read the file that `file` names, and print this line once:

```text
Message <id>, <from> to <to>: <what it says>
```

`<from>` is the `session` of the message, or `coordinator` when it has none: a role does not name one session, because the own session of a review step has the role `plan` or `build` too. `<what it says>` is one sentence in plain words. Then `lets-go` SHALL do one of these, and SHALL judge which:

- **Pass it on** to the session that did the work, as *lets-go passes a message on to the session that did the work* says.
- **Send it to a different role,** when the work in question is that role's. It gives the reason.
- **Answer it,** when the specs, the records or an earlier answer of the user settle it: `lets go message settle <id> --result answered`. When `waits` of the session that sent it is `true`, `lets-go` SHALL also write the answer with `lets go message write --answers <id>`.
- **Decide that no work is needed:** `--result no-work`, with the reason, and a reply as for an answer.
- **Decide a dispute,** as *The coordinator decides a dispute that the delegates do not settle* says.

It SHALL print the `print` of each `lets go message settle`. What only the user can decide SHALL go to the user at `auto` and at `ask`, as a flag. When a command of `lets go message` exits non-zero, `lets-go` SHALL show its stderr and stop. The procedure SHALL be *Handle the messages* in `skills/lets-go/references/messages.md`, and the loop SHALL link it.

#### Scenario: The build found a wrong test
- **WHEN** the build of `lets-go-story` reports `needs-input` with one message to `test`, `3f2a9c1d`, and no question
- **THEN** `lets-go` asks the user nothing, prints a line that starts `Message 3f2a9c1d, lets-go-story-build to test: `, and gives the message to the session `lets-go-story-test`, at `auto` and at `ask`

#### Scenario: The records settle it
- **WHEN** a message of the code review to `build` asks for a fix that commit `1a2b3c4` already holds
- **THEN** `lets-go` records `no-work` with a reason that names `1a2b3c4`, prints the command's `print`, writes a reply for the review build step that waits, and starts no build session

#### Scenario: A message for the wrong role
- **WHEN** a message to `build` is about a requirement that contradicts a second one
- **THEN** `lets-go` gives it to the session of the role `plan`, with a reason, and the record holds `rerouted`

#### Scenario: A run that stopped with an open message
- **WHEN** an earlier run on the goal stopped after the build's report, and its message `3f2a9c1d` is open
- **THEN** the new run handles `3f2a9c1d` before its first assignment

### Requirement: lets-go runs a waiting session again
A session outside the loop can end with a `needs-input` report too: the plan step is done, its session gets a message, and then it asks the user or sends a message of its own. No entry of the `steps` key brings that session back. A run can also stop before it writes the reply that a session waits for. So each time after it handled the open messages, `lets-go` SHALL look for waiting sessions in `lets go assignments`: each assignment whose `waits` is `true` and whose `checkout` is this repository root. This SHALL hold in a new run and in a new child of a story run too, because the record holds what the earlier session knew.

First, for every waiting session, also one that the loop will give out as a step, `lets-go` SHALL write each reply that is missing. A reply is missing when the last report of the session holds a message that is not open, that is not with a session that still works or that waits itself, and that no message of the record answers. A message that replaced it counts as that message. `lets-go` SHALL write the reply with `lets go message write --answers <id>`, from the last report of the session that got the message, or from the result that the message has. The loop then gives the step out with that reply.

Then `lets-go` SHALL run each waiting session again whose `messages` holds an id and that the loop will not give out as a step. It SHALL leave such a session alone while a message that it sent is open, or is with a session that still works or that waits itself. For every other one, it SHALL act in this order:

1. Read the session's last report, `.workspace/lets-go/<session>-report.json`. When it holds a question that has no answer in `.workspace/lets-go/<session>-answers.yaml`, relay its questions as for a step, or in a story run's child, pass them up.
2. Run the session again, once, as *lets-go passes a message on to the session that did the work* says: with `--answers-file` when its answers file exists, and with `--message` for each open message to it. With answers alone, it is a new session, and `lets` gives it the earlier messages again. Its assignment is `message <id>`, with the ids that the waiting assignment holds.

A message to a waiting session whose last report holds a question with no answer SHALL stay open until the question has its answer, so that the session gets both in one run. The procedure SHALL be a part of *Handle the messages* in `skills/lets-go/references/messages.md`.

#### Scenario: The run stops while the user is asked
- **WHEN** the plan step is done, `lets-go-story-plan` got `3f2a9c1d` and asked `Message 3f2a9c1d: do you confirm the new row D9?`, and the run stopped before the user answered
- **THEN** the new run asks the user that question before it gives out a step, and runs `lets delegate step run --for plan --name lets-go-story-plan --answers-file .workspace/lets-go/lets-go-story-plan-answers.yaml`

#### Scenario: The run stops before the reply
- **WHEN** `lets-go-story-plan` waits for a reply to `5e6f7a8b`, the test writer ended `done` with the evidence `commit 4d5e6f7` and no message, and the run stopped then
- **THEN** the new run writes a message that answers `5e6f7a8b` and names `4d5e6f7`, and gives it to `lets-go-story-plan`

#### Scenario: The answer is for the loop's step
- **WHEN** `lets-go-story-build` has `"waits":true`, and the latest output maps `build` to `false`
- **THEN** `lets-go` does not run it as a waiting session: the loop gives out build

#### Scenario: The build waits for a reply that nobody wrote
- **WHEN** `lets-go-story-build` ended `needs-input` with the message `3f2a9c1d` to `test`, `lets-go-story-test` got it and ended `done` with the evidence `The test matches the scenario A plan commit.` and no message, and the run stopped then
- **THEN** the new run writes a message that answers `3f2a9c1d` and holds that evidence, and gives out build with `--message` and the id of that reply

#### Scenario: The message is with the build
- **WHEN** `lets-go-story-plan` waits for a reply to a message to `build`, and that message is open until the loop gives out build
- **THEN** `lets-go` goes through the entries and gives out build with the message, and does not run `lets-go-story-plan` before the reply

### Requirement: lets-go passes a message on to the session that did the work
`lets-go` SHALL choose the session that gets a message in this way:

- A message whose `replyTo` names a session goes to that session: it is a reply.
- Any other message goes to the session that made the work in question. For a role, that is the last assignment of that role in `lets go assignments` that made the work in question, such as `<name>-plan`, `<name>-test` or `<name>-build`, and for a reviewer `<name>-plan-review` or `<name>-code-review`. The own session of a review step has the role `plan` or `build` too, but it made neither the plan nor the code.

There SHALL be no fixed list of roles, so a role that `lets` adds later needs no new rule. When that session belongs to a step that the loop will give out, the message SHALL stay open, and the loop SHALL give the step out with it. That is a step whose `done` is `false` in the latest output and whose entry the loop does not pass over. Otherwise `lets-go` SHALL give the message to the session at once: also when the `done` of plan, build contracts or test is `false` after an edit of the plan, and the loop passes over the entry. Either way it SHALL do so as *Run a step* runs a step, with `--message <id>` for each open message to that session, and `--reason` in one line. The prompt file is the one of that step, or the prompt that the review step wrote for its reviewer: `lets` uses it only when it must start a new session. `lets-go` SHALL add `--new-session` when it has a reason to start one, and `--reason` SHALL then give it. For a reviewer, it SHALL pass the `models` of the reviewer's assignment.

Two kinds of message need care:

- **A message to the test writer.** Before it is passed on, `lets-go` SHALL check that it holds no code, and no text of the plan except the specs. When it does, `lets-go` SHALL write a message without that text, with `lets go message write --to test --replaces <id>`, and pass that one on. `lets` cannot make this check.
- **A message to a reviewer.** The reviewer answers about its finding in its own session. That is not a second review and sets no verdict. A second review of changed work SHALL get a new session, which the review step starts.

#### Scenario: The test step is done
- **WHEN** `3f2a9c1d` is a message from the build about a test, and the latest output maps `test` to `true`
- **THEN** `lets-go` runs `lets delegate step run --for test --name lets-go-story-test --message 3f2a9c1d` with a `--reason`, and the record line says if the session went on

#### Scenario: The plan changed before the first ticked task
- **WHEN** the test step has its `Done` line, the build disputed the plan before it ticked a task, the plan session then changed a spec, so that the latest output maps `test` to `false`, and a message to `test` says that the edit made a test old
- **THEN** `lets-go` gives the message to `lets-go-story-test` at once, with the assignment `message <id>`, does not run the test step again, and after the test writer's `done` report goes on with the build

#### Scenario: The reply waits for the build
- **WHEN** the test writer replied with `77b0c1e2` to the build's message, and the latest output maps `build` to `false`
- **THEN** the loop gives out build with `--name lets-go-story-build --message 77b0c1e2`, and prints `Assigning build to lets-go-story-build:` before it

#### Scenario: A fix of the plan gets its review first
- **WHEN** the build sent a message to `plan`, and the plan session changed `design.md` and replied
- **THEN** `lets-go` chooses the plan review again, because its choice is due, before it gives out build with the reply

#### Scenario: A message to the test writer that holds code
- **WHEN** the build's message to `test` quotes the function that it wrote
- **THEN** `lets-go` writes a message with the test, the spec line and the difference, and without the function, and passes on only that one

#### Scenario: A dispute about a finding
- **WHEN** the review plan step sent a message to `review-plan` about finding 2
- **THEN** `lets-go` gives it to the session `lets-go-story-plan-review`, and gives the answer to the session `lets-go-story-review-plan`, which then finishes its review

### Requirement: lets-go reads the report of a session that got a message
For a session that the loop gave out as a step, `lets-go` SHALL read the report as it reads any report of that step. For every other session that got a message, a reviewer included, `lets-go` SHALL run `lets go records <name>` and stop as before the first assignment when the records say so. A `done` report SHALL then stand, unless one of these is true:

- The step was done before the session got the message, and is not done now.
- The `test` record named a commit before the session got the message, and now names a different one or is `null`. Then the record no longer names the commit of the test step, and its tests lose their protection.

For a report that stands, `lets-go` SHALL print this line, with `the reviewer answered` as the evidence of a reviewer:

```text
Done message <id>: <date>. <evidence>
```

Then it SHALL handle the messages of the report. When `waits` of the session that sent the message is `true`, and the report holds no reply, `lets-go` SHALL write the reply itself from the evidence of the report. On a `failed` report, and when a `done` report does not stand, it SHALL print this line and stop, as it stops on a failed step:

```text
Failed message <id>: <reason>
```

When the `test` record moved, the reason SHALL be `the session moved the test record`. When the record names a commit, the stop SHALL name it, and say to take it off the branch before `lets-go` runs again: a new run would read it as the commit of the test step. When the record is `null`, the stop SHALL name no commit as the record's, and say that a commit of the session with the trailer `Lets-Step: test` also changed a path under `openspec/changes/<name>/` or `docs/decisions/`, and must come off the branch.

#### Scenario: The session moved the test record
- **WHEN** the `test` record named `9c0ffee`, the session `lets-go-story-test` got `3f2a9c1d` and committed `4d5e6f7` with the trailer `Lets-Step: test`, and the `test` record now names `4d5e6f7`
- **THEN** `lets-go` prints `Failed message 3f2a9c1d: the session moved the test record`, names `4d5e6f7`, says to take it off the branch, and gives out no more work

#### Scenario: The test writer changed its test
- **WHEN** the session `lets-go-story-test` got `3f2a9c1d`, and reports `done` with the evidence `commit 4d5e6f7` and a reply to `build`
- **THEN** `lets-go` prints a line that starts `Done message 3f2a9c1d: ` and holds `commit 4d5e6f7`, prints no second `Done test:` line, and gives the build the reply

#### Scenario: No reply in the report
- **WHEN** the session reports `done` with the evidence `commit 4d5e6f7` and no message, and the build waits
- **THEN** `lets-go` writes a message to `build` that names `4d5e6f7` and answers `3f2a9c1d`

#### Scenario: The session failed
- **WHEN** the session reports `failed` with the reason `the tests do not run`
- **THEN** `lets-go` prints `Failed message 3f2a9c1d: the tests do not run`, names the branch, says that a new run carries on, and gives out no more work

### Requirement: The coordinator decides a dispute that the delegates do not settle
Any delegate can dispute the work of a different delegate, or a message. The delegates exchange messages through `lets-go` until they agree. When the delegate that owns the work keeps it, and the other one still does not agree, `lets-go` SHALL decide, at `auto` and at `ask`. It SHALL judge from the specs, the records and the evidence in the messages, and run `lets go message settle <id> --result decided --reason <reason>` on the last message of the dispute. The reason SHALL say what was in dispute, what it decided, and why, so that the user can judge it from the pull request. Then `lets-go` SHALL write the decision as a message to the delegate that must act on it, and as a reply to the one that waits.

Only the delegate that owns the work SHALL change it, also after the coordinator or the user decided. So only the test writer changes its tests.

`lets-go` SHALL NOT decide against a requirement, against an answer that the user confirmed or against the scope, and SHALL NOT fill a gap in the specs. For these it SHALL raise a flag, as *lets-go raises a flag when the work does not converge* says. The user's answer goes as a message to the delegate that owns the work: to `plan`, when the specs must change. When a decided dispute comes back with no new evidence, `lets-go` SHALL raise a flag and SHALL NOT decide it again.

#### Scenario: The test writer keeps its test
- **WHEN** the test writer replied that the scenario *A plan commit* names the planned key, and the build still does not agree and gives no new evidence
- **THEN** `lets-go` asks the user nothing, records `decided` with its reason, the **Coordinator decisions** section of the pull request lists it, and the build gets a message that says to change the code

#### Scenario: The decision is for the builder
- **WHEN** `lets-go` decides that the test does not match the scenario
- **THEN** the session of the test writer gets the decision and changes the test, and the build changes no test

#### Scenario: A dispute about a design
- **WHEN** the build disputes a choice in `design.md`, the plan session keeps it, and no requirement depends on it
- **THEN** `lets-go` decides, and the session of the plan changes `design.md` when the decision is for the build

#### Scenario: A gap in the specs
- **WHEN** the test writer replies that no requirement says what the key is
- **THEN** `lets-go` raises a flag at `auto` and at `ask`, and gives the user's answer to `plan`, which changes the spec

#### Scenario: A decided dispute comes back
- **WHEN** `lets-go` decided a dispute for the test writer, and the build sends the same point again with no new evidence
- **THEN** `lets-go` raises a flag, and records no second `decided`

### Requirement: The plan session answers a message about the plan
`skills/lets-plan/SKILL.md` SHALL tell the plan session what to do with a `## Messages` section, in the session that wrote the plan and in a new one. When the change state is `blocked`, the plan is not ready: the session SHALL continue it with `openspec-propose`, with the messages in mind. Otherwise it SHALL NOT invoke `openspec-propose`. It SHALL judge each message from the confirmed ledger, the issue's packet, the specs and the evidence in the message, and then do one of these:

- **It does not agree:** it changes nothing for that message, and replies with its evidence.
- **It agrees:** it revises the plan with the `openspec-update-change` skill, and commits the edit. The message stands for the confirmation that this skill asks for, because nobody can answer in the session. It keeps the ledger, the specs, the design, the ADR manifest with its records and the tasks in agreement with each other.
- **The change needs the user:** an edit that goes against a requirement that the user confirmed, a row of the ledger whose source is the user, or the scope. It changes nothing for that message, and asks with a `needs-input` report.

When an edit changes what the code must do, and a task is already ticked, the session SHALL add an unticked task that names the changed requirement and its verify command. It SHALL NOT untick a task. Without that task, the build stays done against a spec that it does not meet. When the edit makes a test of the test writer wrong or old, the session SHALL also send a message `to: test` that names the test and the changed scenario: the test step does not run again in this run.

#### Scenario: A dispute about the design after the build
- **WHEN** every task is ticked, a message from the code review says that *Records print as JSON* must name the exit code, and the session of the plan agrees
- **THEN** it changes the spec with `openspec-update-change`, adds an unticked task for *Records print as JSON*, commits both, and replies with the commit, and `lets go records` then maps `build` to `false`

#### Scenario: A new session gets the message
- **WHEN** a new session gets the prompt of the plan step with a `## Messages` section, and the change state is `ready`
- **THEN** it does not invoke `openspec-propose`, and answers the message

#### Scenario: The session does not agree
- **WHEN** the message asks for a design that contradicts a requirement, and the evidence does not show that the requirement is wrong
- **THEN** the session commits nothing, and its reply names the requirement

#### Scenario: A row that the user decided
- **WHEN** the message asks for an edit that contradicts a row of the ledger whose source is the user
- **THEN** the session commits nothing for it, and ends with a `needs-input` report whose question starts `Message 3f2a9c1d: ` and names the row

#### Scenario: The edit makes a test old
- **WHEN** the edit changes what the scenario *A plan commit* expects, and the test commit's `Tested:` paragraph names a test of its requirement
- **THEN** the report holds a message `to: test` that names that test and the scenario

### Requirement: A repeated build gets a message about the missed work
A build is a repeated build when `lets go assignments` holds a session `<name>-build` of this run that ended with a `done` report, and the `done` of build is now `false`. When `lets-go` gives out a repeated build, the build SHALL get a message that says who found the missed work, which unticked tasks are open and what each one asks for, and where the evidence is. The step that found the work sends it in its report. When no open message to that session holds these facts, `lets-go` SHALL write one with `lets go message write --to build`, from the report of the step, `tasks.md`, the commit that added the task and the **Plan review** section. It SHALL state no fact that it did not find there. A build that stopped in the middle is not a repeated build, and SHALL get no such message.

#### Scenario: A second plan review adds a task
- **WHEN** `lets-go` printed `Done build:` in this run, the review plan step ran again and added the unticked task 2.4, and its `done` report holds a message to `build` about it
- **THEN** `lets-go` gives out build with that message, and writes none of its own

#### Scenario: No message names the task
- **WHEN** build is a repeated build, and no message to it is open
- **THEN** `lets-go` writes a message that names who found the work, the task and the evidence, and gives out build with it

#### Scenario: A build that stopped
- **WHEN** an earlier run stopped in the middle of its first build
- **THEN** the new run gives out build with no `--message`, in a new session

### Requirement: A story run's child handles the messages of its story
In an epic run, the child session of a story run gives out the steps of its story, so it SHALL handle the messages of that story itself, as *lets-go handles each open message* says, and SHALL decide its disputes. It SHALL pass up no message, and no message SHALL go to a story run. It SHALL pass a flag up, as *lets-go raises a flag when the work does not converge* says. It SHALL leave the message that the flag is about open, so that the next child of the story finds it, records `raised` with the user's answer, and writes the answer as a message. When a session fails on a message, the child SHALL end with a `failed` report whose reason is `failed at message <id>: ` followed by the session's reason.

#### Scenario: A child settles a dispute
- **WHEN** in a story run's child, the build sends a message to `test`, and the test writer changes its test
- **THEN** the child gives the reply to the build, and ends with no `needs-input` report for the dispute

#### Scenario: A flag about a message
- **WHEN** the child finds a gap in the specs through the message `3f2a9c1d`, and passes a flag up
- **THEN** it ends with a `needs-input` report with one question that starts `Flag: ` and names `3f2a9c1d`, and `3f2a9c1d` is still open

#### Scenario: The next child acts on the answer
- **WHEN** the story prompt's `## Answers` section answers that flag
- **THEN** the child records `raised` for `3f2a9c1d` with the answer, and writes a message to `plan` that holds it

### Requirement: The README says which fixes go out as messages
The README's `lets-go` section SHALL say, in words that a user with no knowledge of the code can follow:

- which fixes a review step makes itself: the small ones that its findings name;
- which fixes go out as messages: a fix in work that a different delegate must change, such as a test, a task that a review adds after the build, or a fix that is larger than its finding;
- what this saves: a review with only small findings starts no more sessions;
- what it costs: the session that wrote the work does not see a small fix, and the step that reads the findings both judges them and fixes them;
- that delegates can dispute each other's work, that the coordinator can decide, and that the **Coordinator decisions** section of the pull request lists each decision before the merge;
- that `lets go assignments` shows the messages, and until when.

It SHALL NOT name a dispute round.

#### Scenario: The user asks who fixed a finding
- **WHEN** a user reads the `lets-go` section of `README.md`
- **THEN** the reader can say which fixes the review step makes, which ones it sends out, what that saves and what it costs, and where the decisions are

#### Scenario: The old term is gone
- **WHEN** a test reads `README.md` and every file under `skills/`
- **THEN** none of them holds `dispute round`, in any case
