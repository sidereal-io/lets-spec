## ADDED Requirements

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

## MODIFIED Requirements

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
A story run's child SHALL ask the user nothing. When the `lets-choose-model` skill returns `none-allowed` for one of the story's steps, the child SHALL start no session for that step, and SHALL end with a `failed` report whose reason starts `stopped: the guidance allows no listed model for <step name>`, followed by the guidance and the listed models. For a dispute round, `<step name>` SHALL be `dispute round`, and the reason SHALL NOT start `failed at dispute round: `, because no round ran. The epic run SHALL settle the story from that report, as after any other stop in a child, and SHALL go on with its other stories.

#### Scenario: The test step in a child
- **WHEN** a story run's child reaches the test step, `lets delegate step instructions --for test` lists `gemini/gemini-3-pro` only, and `team.roles.test.selection` is `Never use gemini.`
- **THEN** the child runs no `lets delegate step run --for test`, and ends with a `failed` report whose reason starts `stopped: the guidance allows no listed model for test` and holds `Never use gemini.` and `gemini/gemini-3-pro`

#### Scenario: A dispute round in a child
- **WHEN** a story run's child runs a dispute round, and the `lets-choose-model` skill returns `none-allowed` for its `--for test` session
- **THEN** the child starts no dispute round session, and ends with a `failed` report whose reason starts `stopped: the guidance allows no listed model for dispute round`

#### Scenario: The epic run goes on
- **WHEN** the child of #284 ends with that report, and the story #285 of the same wave does not depend on #284
- **THEN** the epic run settles #284 from the report and goes on with #285
