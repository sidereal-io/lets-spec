## MODIFIED Requirements

### Requirement: Start finds, confirms, routes and claims the issue
`lets-go` SHALL hold *Find the source of demand*, *Confirm the packet*, *Route*, *Glossary preflight* and *Import the glossary checkpoint* as sections of its own, and SHALL hold no *Claim* section and no *The story's worktree* section. They SHALL sit under no `## Start` heading: the parts that *lets-go opens with an overview of its parts* lists call them. It SHALL name no section of `lets-build`. It SHALL run *Find the source of demand*, *Confirm the packet* and *Route* in its own session on every run. *Enter the branch* SHALL claim the issue and enter the change's branch with one `lets go enter <i>`, as the `go-enter` capability says, and act on its output as *Enter the branch acts on the result of lets go enter* says. The command looks for the branch again, here and on `origin`, just before it acts. It claims the issue and creates the branch only when neither has the branch, and otherwise claims nothing and enters the branch that exists, so a local branch that appears after *Check the issue* looked is entered, not claimed. A branch that appears only on `origin` after the command looked does not make it fail: the plan step's first push is rejected, and that step fails. `lets-go` SHALL run no `lets backlog claim <i>`, no `git switch` and no `git merge --ff-only` of its own, and no `gh` command on the backlog. On a change's branch, and whenever the change's branch exists, the command brings the branch up to date from `origin` before `lets-go` reads any record, and a local branch that has diverged from `origin/<name>` is a disagreement. In an epic run the command enters the branch in the story's own worktree, and the epic run's checkout stays where it is, as *An epic run gives each story run a worktree of its own* says. `lets-go` SHALL read the issue's blockers, and decide on an open one, before it runs *Find the source of demand* for that issue. The skill SHALL state this rule before that call, so that an agent that follows it in reading order decides on an open blocker before it reaches the section. The blocker read SHALL be `lets go request`, whose `issue`, `name` and `blockers` keys it uses, so the change's name is known as `lets go enter` names the branch, before *Confirm the packet* reads the title. *Confirm the packet* SHALL use that line's `packet` key for the run's issue, and *Route* its `route` key. Neither SHALL run `lets backlog item <i>` or `lets backlog thread <i>` for it. `lets-go` SHALL look for the change's branch as *lets-go looks for the change's branch before the packet check* says. When a blocker is open and the branch exists, locally or on `origin`, it SHALL name the open blockers and go on: the user has stacked the branch by hand. *Find the source of demand* SHALL still run *Check the prerequisite* for the issue. When it returns `unresolved`, `lets-go` SHALL report the unresolved owner or checkpoint, and stop, even on a stacked branch. When a blocker is open and no such branch exists, `lets go request` stops with `blocked`, and `lets-go` SHALL show the stop's `message`, and stop. In an epic run, for the story the epic run picked, *An epic run stacks a story on its met blocker* decides instead of that stop. The first case of *Find the source of demand*, for an issue the run already has, SHALL make no blocker decision of its own, because the blocker read has decided. That case SHALL cover an issue the user named, and an issue the run picked or shaped. Its heading SHALL not say the user named it: whether the user named it matters only to the shape step. Each procedure returns a result, and the part that ran it decides what comes next, as *Each lets-go procedure returns a result* says. *Check the issue* holds the blocker read. For an idea, `lets-go` SHALL run that section's second case, described work with no issue: the search for an existing issue. It SHALL show the user the matches and ask, in either mode, whether one is the same work. A yes SHALL make that issue `<i>`. On a no, or when the case returns `no-match`, `lets-go` SHALL run the shape step for the idea. With no number and no idea, `lets-go` SHALL run that section's third case, `next`, as *lets-go takes one issue number or an idea* says. After a shape report that names a parent and stories, `lets-go` SHALL go on as an epic run on that parent, as *A shape step that files a parent goes on as an epic run* says. It SHALL not run that third case again for the report's stories. When `lets go enter` stops with `taken`, `lets-go` SHALL go on as *A lost claim drops the issue, and three lost claims stop the run* says. When *Confirm the packet* returns `needs-shape`, `lets-go` SHALL go on as *Only an idea or a named issue goes to the shape step* says. When it returns `epic`, `lets-go` SHALL shape the epic when it is empty, as *An epic run shapes an empty epic first* says; stop when it is finished, as *A finished epic stops the run* says; shape it when its discovery stopped partway, as *An epic run finishes a stopped discovery before it builds* says; and otherwise start an epic run, as *An epic run starts on an epic with open stories* says. Beside the commands those sections hold, the parts before *Give out the work* SHALL run only:

- `lets go questions`, run once when it reads the request, as *lets-go picks the question mode and says why* says;
- `lets go request`, run after it, as *lets-go takes one issue number or an idea* says, and again for each candidate that `next` or an epic run checks, in rank order, after a lost claim, for an issue the user confirms as the same work as an idea, and after a shape step for the issue or parent it shaped. Each of these later calls SHALL carry `--start <start>` when `<start>` is not `null`. It finds the default branch and the current one, decides whether the checkout is at the default branch, and makes the blocker read above, the branch lookup and the ready listing of `next`;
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
- **THEN** `lets-go` runs `lets go epic picked 278 284`, and *Check the issue* runs *Stack the story* for #284, and the epic run does not end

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
