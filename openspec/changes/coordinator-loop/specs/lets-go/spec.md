## MODIFIED Requirements

### Requirement: Start finds, confirms, routes and claims the issue
`lets-go` SHALL hold *Find the source of demand*, *Confirm the packet*, *Route*, *Glossary preflight*, *Claim* and *Import the glossary checkpoint* as sections of its own. They SHALL sit under no `## Start` heading: the parts that *lets-go opens with an overview of its parts* lists call them. It SHALL name no section of `lets-build`. It SHALL run *Find the source of demand*, *Confirm the packet* and *Route* in its own session on every run. It SHALL run *Claim* only when no branch with the change's name exists, locally or on `origin`. *Check the issue* SHALL be the only part that looks for the branch: *Claim* SHALL not look again, and SHALL have no `branch-exists` result. When a local branch with the change's name appears after *Check the issue* looked, creating it fails, and *Claim* SHALL release the claim and return `branch-failed`. A branch that appears only on `origin` does not make it fail: the plan step's first push is rejected, and that step fails. *Claim* claims the issue with `lets backlog claim <i>`, and releases it with `lets backlog release <i>`. It runs no `gh` command on the backlog. When the change's branch exists and `lets-go` is on the default branch, it SHALL run `git switch <name>`, and go on as on a change's branch. In an epic run it SHALL instead check the branch out in the story's own worktree, and stay on the default branch, as *An epic run gives each story run a worktree of its own* says. On a change's branch that `origin` has, it SHALL run `git fetch origin <name>` before it reads any record. A local branch behind `origin/<name>` SHALL be fast-forwarded with `git merge --ff-only origin/<name>`. A local branch that has diverged from `origin/<name>` is a disagreement. `lets-go` SHALL read the issue's blockers, and decide on an open one, before it runs *Find the source of demand* for that issue. The skill SHALL state this rule before that call, so that an agent that follows it in reading order decides on an open blocker before it reaches the section. The blocker read SHALL be `lets backlog item <i>`, whose `title` and `blockedBy` it uses, so the change's name is known as *Claim* names it, before *Confirm the packet* reads the title. `lets-go` SHALL look for the change's branch as *lets-go looks for the change's branch before the packet check* says. When a blocker is open and the branch exists, locally or on `origin`, it SHALL name the open blockers and go on: the user has stacked the branch by hand. *Find the source of demand* SHALL still run *Check the prerequisite* for the issue. When it returns `unresolved`, `lets-go` SHALL report the unresolved owner or checkpoint, and stop, even on a stacked branch. When a blocker is open and no such branch exists, `lets-go` SHALL say which open issues block it, and stop. In an epic run, for the story the epic run picked, *An epic run stacks a story on its met blocker* decides instead. The first case of *Find the source of demand*, for an issue the run already has, SHALL make no blocker decision of its own, because the blocker read has decided. That case SHALL cover an issue the user named, and an issue the run picked or shaped. Its heading SHALL not say the user named it: whether the user named it matters only to the shape step. Each procedure returns a result, and the part that ran it decides what comes next, as *Each lets-go procedure returns a result* says. *Check the issue* holds the blocker read. For an idea, `lets-go` SHALL run that section's second case, described work with no issue: the search for an existing issue. It SHALL show the user the matches and ask, in either mode, whether one is the same work. A yes SHALL make that issue `<i>`. On a no, or when the case returns `no-match`, `lets-go` SHALL run the shape step for the idea. With no number and no idea, `lets-go` SHALL run that section's third case, `next`, as *lets-go takes one issue number or an idea* says. After a shape report that names a parent and stories, `lets-go` SHALL go on as an epic run on that parent, as *A shape step that files a parent goes on as an epic run* says. It SHALL not run that third case again for the report's stories. When *Claim* returns `taken`, `lets-go` SHALL go on as *A lost claim drops the issue, and three lost claims stop the run* says. When *Confirm the packet* returns `needs-shape`, `lets-go` SHALL go on as *Only an idea or a named issue goes to the shape step* says. When it returns `epic`, `lets-go` SHALL shape the epic when it is empty, as *An epic run shapes an empty epic first* says; stop when it is finished, as *A finished epic stops the run* says; shape it when its discovery stopped partway, as *An epic run finishes a stopped discovery before it builds* says; and otherwise start an epic run, as *An epic run starts on an epic with open stories* says. Beside the commands those sections hold, the parts before *Give out the work* SHALL run only:

- `lets go questions`, run once when it reads the request, as *lets-go picks the question mode and says why* says;
- `gh repo view --json defaultBranchRef --jq .defaultBranchRef.name` and `git branch --show-current`, run once after it, to find the default branch and the current one;
- the blocker read above;
- the issue search of *lets-go takes one issue number or an idea*;
- `lets go shape-name`, run for each input whose shape step's name the run needs, as *The shape step shapes an idea or an unshaped issue* and *A stopped discovery resumes from its parent issue* say;
- `git branch --list <name>` and `git ls-remote --heads origin refs/heads/<name>`, to find the change's branch, and the fetch, switch and fast-forward above;
- `lets go records <name>`, run before the walk, after each `done` report, and after each `needs-input` report from any step but shape, as *lets-go gives out the work that is due* and *A needs-input report is checked against the records* say. It makes the loop's reads of Git, GitHub and the change state, the reads of `lets-review-plan`'s *Check an earlier review* among them;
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
- **THEN** `lets-go` does not run *Claim*, switches to `lets-go-chore`, fetches it, and gives out the work that is due there

#### Scenario: A stale local branch
- **WHEN** the local branch `lets-go-chore` is two commits behind `origin/lets-go-chore`, and has no commit of its own
- **THEN** `lets-go` fast-forwards it before it reads the change state

#### Scenario: Claim fails
- **WHEN** the user named the issue, and *Claim* returns `taken` because someone else has it
- **THEN** `lets-go` says who has it and stops, and runs no step

#### Scenario: A blocked story on its own branch
- **WHEN** `lets-go` runs for #152, which #149 blocks and #149 is open, and the branch `lets-go-story` exists on `origin`
- **THEN** `lets-go` names #149 as an open blocker, switches to `lets-go-story`, and gives out the work that is due there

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

### Requirement: Each step runs through lets delegate step
`lets-go` SHALL run shape, when it is needed, then plan, review plan, build contracts, test, build and review build, in that order. Build contracts and build are the build step's two build rounds: the contracts round and the code round. The test step runs between them. It SHALL run shape when *Check the issue* or *Start from an idea* sends the run to *Run the shape step*, before the walk. It SHALL run each other step when the loop of *lets-go gives out the work that is due* reaches the step's entry and finds it not done. For each step it SHALL write the prompt to `.workspace/lets-go/<session>-prompt.md`. `<step>` is `shape`, `plan`, `review-plan`, `build-contracts`, `test`, `build` or `review-build`. `<for>` is the `--for` value that starts the step's own session: `shape` for shape, and for every other step the `for` key of the step's entry in the `steps` key of `lets go records <name>`, as *go-records* says. So the contracts round reads `delegate.build.guidance` and credits the build model, as the code round does, and the test step reads `delegate.test.guidance` and credits its own model. `lets-go` SHALL rank the test step's models as it ranks any other step's, and SHALL add no rule of its own about the build model's family: `lets delegate step instructions` already lists the models outside that family first, as *delegate-instructions* says. `lets-go` SHALL NOT pass `--for review-plan` or `--for review-build`, which start a read-only reviewer, as *delegate-step* says; the review step's own skill starts that reviewer. `<session>` is the step's session label: for every step but shape, the `session` key of the step's entry in the same `steps` key. For the shape step, it is `<shape-name>-shape`, where `<shape-name>` is the name `lets go shape-name` prints for the step's input, as *The shape step shapes an idea or an unshaped issue* says. It SHALL get the step's models from the `lets-choose-model` skill, for `--for <for>`, naming no author family, so the skill runs `lets delegate step instructions --for <for>`, leaves out a model the guidance rules out, and ranks the rest by the guidance first, then the order the options came in. `lets-go` SHALL hold no ranking rule of its own. When the skill returns `none-listed`, `lets-go` SHALL pass its own family as the one model. When it returns `none-allowed`, `lets-go` SHALL act as *lets-go asks which model to allow when the guidance allows none* says. It SHALL then run `lets delegate step run --for <for> --name <session> --prompt-file <that file> --effort high`, with one `--model` per ranked option, best first. `.workspace/lets-go/<session>-answers.yaml` can exist before the step's first round. When it holds at least one pair, that round SHALL add `--answers-file` with that file, as a resumed round does. An empty or unreadable answers file SHALL count as absent. Stdout SHALL go to `.workspace/lets-go/<session>-report.json` and stderr to `.workspace/lets-go/<session>-meta.txt`. When the skill returns `failed`, because `step instructions` exited non-zero, or `step run` exits non-zero other than 3, it SHALL show the user the command's stderr and stop.

#### Scenario: The skill names both commands
- **WHEN** a reader reads `skills/lets-go/SKILL.md`
- **THEN** the reader finds the `lets-choose-model` skill named in *Run a step*, `lets delegate step run --for <for>`, `delegate.plan.guidance`, `delegate.build.guidance` and `none-listed`, and does not find `delegate.step.` or `the guidance first, then the order the options came in`

#### Scenario: The skill names the key each review step reads
- **WHEN** a reader reads *Run a step* in `skills/lets-go/SKILL.md`
- **THEN** it says that the review plan step runs with `--for plan` and reads `delegate.plan.guidance`, that the review build step runs with `--for build` and reads `delegate.build.guidance`, and that `delegate.review-plan` and `delegate.review-build` steer the reviewers those steps start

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
- **WHEN** `lets delegate step instructions --for test` lists `claude/claude-opus-5-5` and `gpt/gpt-6-luna`, in that order, its `guidance` is `null`, and the build model was `claude/claude-opus-5-5`, but the contracts round's commit has no `Co-Authored-By` trailer that names a family, so the command kept the resolver's order
- **THEN** `lets-go` runs the test step with `--model claude/claude-opus-5-5 --model gpt/gpt-6-luna`, in that order, and moves no model ahead for its family

#### Scenario: The skill leaves the family order to the command
- **WHEN** a reader reads *Run a step* in `skills/lets-go/SKILL.md`
- **THEN** it says that `lets delegate step instructions` lists the models outside the builder's family first, and does not contain `no rule here ties them to the build model's family`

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
- `git fetch origin <name>`
- `git merge --ff-only origin/<name>`
- `git switch <name>`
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

### Requirement: Records that disagree stop the run
When the records disagree, `lets-go` SHALL print `Records disagree:` and what it found, say what to fix by hand, and stop before any step. It SHALL repair nothing. `lets-go` SHALL find a disagreement in one of two ways:

- the local branch and `origin/<name>` have diverged, which `lets-go` finds when `git merge --ff-only origin/<name>` cannot fast-forward;
- `lets go records <name>` prints an entry under its `disagreements` key, for one of the rows `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review` and `null-record`, as *go-records* says.

For each entry, `lets-go` SHALL print the entry's `found`, and the fix by hand that `references/records.md` gives for the entry's `row`. `references/records.md` SHALL give one fix for each of the six rows, under the row's name, and one for the diverged branch. `lets-go` SHALL not restate when a row matches. The fix for `brainstorm-without-pull-request` SHALL say to push the branch and open the draft pull request with the `reference` field of `lets backlog item <i>` on its own line in the description. For a stacked story it SHALL also say to open the pull request on the blocker's branch as its base, and to put the line `Stacked on #<blocker-pr>; merge that first.` on its own line after the reference, and that the base and that line come from the blocker's pull request. It SHALL name no `Closes #`.

#### Scenario: A dirty tree
- **WHEN** `lets go records lets-go-chore` prints the entry `{"row":"dirty-tree","found":"skills/lets-go/SKILL.md"}`
- **THEN** `lets-go` prints `Records disagree:`, names `skills/lets-go/SKILL.md`, says to commit or discard it, and runs no step

#### Scenario: A diverged branch
- **WHEN** the local branch `lets-go-chore` and `origin/lets-go-chore` each have a commit the other lacks
- **THEN** `lets-go` prints `Records disagree:`, says the branch and `origin` have diverged, and runs no step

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

### Requirement: Each placeholder in lets-go names one thing
`skills/lets-go/SKILL.md` SHALL hold a `## Placeholders` section after the overview of its parts and before the first part. It SHALL hold a table with one row for each placeholder that more than one section of the skill uses, in `SKILL.md` or in a file in `skills/lets-go/references/`: the placeholder, the one thing it stands for, and where the run sets it. A section is the text under one heading of any level, up to the next heading, and a line inside a code fence is never a heading; the `## Placeholders` section itself does not count as a use. A placeholder that only one section uses SHALL have no row. That section SHALL say what the placeholder stands for, at or before its first use there. Six placeholders that one section uses SHALL keep their rows: `<word>`, `<kebab-name>`, `<one-line outcome>`, `<skill>`, `<plain-language-path>` and `<the sentence above>`. Each placeholder SHALL have at most one row, and SHALL name one thing everywhere in the skill. One thing SHALL have one placeholder. The names SHALL be these:

- `<i>` is the run's issue, as its key: the key the user named, the issue `next` or *Run the epic* picked, or the issue or parent a shape step shaped. `<issue-url>` is its URL.
- `<parent>` is a parent issue: an epic that discovery filed, or a discovery in progress.
- `<story>` is one story that a shape step's report names.
- `<pr>` is the change's pull request.
- `<name>` is the change's name, the part of `<i>`'s title before ` — `. On a change's branch it is `<branch>`. *Check the issue* sets it from the blocker read's title, so after a shape step it is set again from the shaped issue's title.
- `<shape-name>` is the shape step's name: the `name` that `lets go shape-name` prints for the step's input.
- `<session>` is a session label: for each step of the loop, the `session` key of the step's entry in the `steps` key of `lets go records <name>`; `<shape-name>-shape` for shape; and the label that *Run a dispute round* and *Start the story run* give their sessions.
- `<assignment>` is the work that one assignment line names: a step or a build round in plain words, as its `Done` line names it, `dispute round`, or `story #<i>`.
- `<models>` is the models that one assignment line names: the ranked models of the session, best first, joined with `, `, or `a subagent of this session` for the subagent step.
- `<claim>` is the unique session token returned by `lets backlog claim <i>`, kept by *Claim* for release.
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
- **THEN** the rows are those of `<word>`, `<kebab-name>`, `<one-line outcome>`, `<skill>`, `<plain-language-path>` and `<the sentence above>`, and no other

#### Scenario: A placeholder with no row
- **WHEN** an edit adds `<base>` to *Claim* in `SKILL.md` and to *Stack the story* in `skills/lets-go/references/epic-run.md`, and adds no row for it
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
- **THEN** it runs `lets backlog claim 197`, and no placeholder stands for the Project

#### Scenario: The change's name after shape
- **WHEN** the shape step ran as `issue-180-shape` and reported `done` with `issue #181: lets-sync-quiet — lets sync takes a --quiet flag`
- **THEN** `<name>` is `lets-sync-quiet`, and *Claim* creates the branch `lets-sync-quiet`, not `issue-180`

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

### Requirement: Every link inside lets-go names one of its headings
This holds for `skills/lets-go/SKILL.md` and for each file in `skills/lets-go/references/`. A link to a place in the same file is written `](#<anchor>)`. Outside code, each such link SHALL match the anchor GitHub makes from one of that file's own headings. GitHub makes it from the heading's text: in lower case, with each space made a hyphen and punctuation dropped. A link to another file is written with a path relative to the linking file, such as `](references/records.md#records-that-disagree)` or `](../SKILL.md#give-out-the-work)`. Outside code, the path SHALL name a file that exists, and an anchor after it SHALL match one of that file's headings. A link SHALL not leave the skills folder: the skill is installed without the rest of the repository. A link that starts with a URL scheme such as `https:`, or whose target holds a placeholder, is not checked here. The Node link check, `tests/contracts/links.test.ts`, SHALL fail on a link that matches no file or no heading, or that leaves the skills folder, and SHALL name the linking file and the link. It SHALL run on the source skills, and on `lets-go` as the release build installs it in each published flow, `standard` and `minimal`.

#### Scenario: Every link resolves
- **WHEN** the Node link check reads `skills/lets-go/SKILL.md`
- **THEN** every `](#...)` link outside code matches one of its headings, such as `#enter-the-branch` for `## Enter the branch` and `#run-a-dispute-round` for `## Run a dispute round`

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

A rule written once MAY run more than once. `next` runs *Check the prerequisite* and *Confirm the packet* on each candidate, and *Check the issue* runs both again for the picked issue. *Claim*'s *Glossary preflight* SHALL run only *Check the checkpoint*, which runs *Check the prerequisite* again only when the owner of the glossary definitions or the proposed base has changed. *Find the source of demand* SHALL not say that it returns to *Claim*, because *Claim* never runs it.

#### Scenario: Each line form is written once
- **WHEN** a reader reads `lets-go`
- **THEN** the reader finds `Done shape: <date>. <evidence>` and `Skipped shape: #<i>'s packet is complete, last edited <date>.` once each

#### Scenario: Each preflight result is described once
- **WHEN** a reader reads `skills/lets-go/references/glossary-handoff.md` and *Claim*
- **THEN** the reader finds what `verified` and `checkpoint-failed` carry once, in the closing list of *Check the checkpoint*, and what `unresolved` carries once, in the closing list of *Check the prerequisite*

#### Scenario: No done test is restated
- **WHEN** a reader reads *Give out the work* and *Read the report*
- **THEN** the reader finds `lets go records <name>` and no ordered list of the tests that say when plan, review plan, build or review build is done

#### Scenario: Claim looks for no branch
- **WHEN** a reader reads *Claim* in `lets-go`
- **THEN** the reader finds no `branch-exists`, and no branch lookup

#### Scenario: The preflight in Claim checks no prerequisite first
- **WHEN** `lets-go` runs *Claim* for #152, whose **Glossary handoff** names #150 as the owner of its definitions, #150's pull request has merged, and neither the owner nor the base has changed since *Check the issue*
- **THEN** *Claim* runs *Check the checkpoint* only when #152 owns the edits, and does not run *Check the prerequisite* again

#### Scenario: No return to Claim
- **WHEN** a reader reads *Find the source of demand*
- **THEN** it does not say `When *Claim* ran it, return to *Claim*`

### Requirement: lets-go keeps what only some runs need in reference files
`skills/lets-go/references/` SHALL hold these seven files, and no other. Each SHALL open with a `#` title and one line that says when a run reads it.

| File | What it holds |
|---|---|
| `epic-run.md` | The part *Run the epic*: how an epic run starts, picks each story, records each story's line and ends |
| `glossary-handoff.md` | *Glossary preflight*, with *Check the prerequisite*, *Check the checkpoint* and *What the preflight returns*, and *Import the glossary checkpoint*, with *Import the commits*, *Recover from a failed import* and *What the import returns* |
| `shape.md` | The steps of *Start from an idea* and *Run the shape step*, *Find the input's discovery* and *Commit the discovery map* |
| `story-run.md` | A story run's child session: how the child takes what the story prompt gives, gives out the work that is due, passes its steps' questions up, and ends with one step report |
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

#### Scenario: A section left behind
- **WHEN** an edit makes `skills/lets-go/SKILL.md` hold a heading `Records that disagree`
- **THEN** the edit breaks this requirement, because that section belongs in `references/records.md`

#### Scenario: The child's part is in its file
- **WHEN** a reader lists the headings of each file of `lets-go`
- **THEN** `references/story-run.md` opens with a `#` title and a line that says a run reads it only in a story run's child session, and `SKILL.md` holds none of its headings

### Requirement: lets-go links each glossary term at its first use
In `skills/lets-go/SKILL.md`, the first mention of each of *Packet*, *Step*, *Build round*, *Step report*, *Question mode*, *Checkout at the default branch*, *Assignment* and *Delegate*, in any case and outside the frontmatter and code, SHALL sit in a link to that term's heading in `references/terms.md`, such as `[step report](references/terms.md#step-report)`. A mention of *Step report* SHALL not count as a mention of *Step*. The skill SHALL not repeat a definition that `terms.md` holds, so the opening paragraphs of `SKILL.md` SHALL link *Build round* and SHALL not say again what a build round is. The skill SHALL use the word assignment only in the sense of the glossary's *Assignment*. For an issue that lists this session's user, it SHALL say assignee, such as `the issue may still list you as an assignee`.

#### Scenario: Each term links at its first mention
- **WHEN** a reader finds, in `SKILL.md` outside the frontmatter and code, the first line that mentions each of `packet`, `step`, `build round`, `step report`, `question mode`, `checkout at the default branch`, `assignment` and `delegate`
- **THEN** that line holds a link to `references/terms.md#packet`, `#step`, `#build-round`, `#step-report`, `#question-mode`, `#checkout-at-the-default-branch`, `#assignment` or `#delegate`, as the term is

#### Scenario: A term used before its link
- **WHEN** an edit makes `SKILL.md` say `the issue's packet` on one line, and link `[packet](references/terms.md#packet)` only on a later line
- **THEN** the edit breaks this requirement, because the first line that mentions `packet` has no link

#### Scenario: An issue's assignee is not an assignment
- **WHEN** a reader reads *Backlog errors* and the `claim-failed` and `branch-failed` results in `SKILL.md`
- **THEN** none of them holds `your assignment` or `assignment of yours`, and each says `assignee` where it names what the issue may still hold

#### Scenario: The step table's intro
- **WHEN** a reader reads the opening paragraphs of `SKILL.md`, before the overview table
- **THEN** it links `[build rounds](references/terms.md#build-round)` or `[build round](references/terms.md#build-round)`, and does not hold `commits the shared contracts only and ticks no task`, a phrase of the *Build round* entry in `terms.md`

### Requirement: lets-go links each section it names
`skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/` SHALL name a section of a file by a link to its heading, every time, in prose and in table cells, the overview's *Next* column included. A link to a section of another `lets-go` file, or of another skill, SHALL use a path relative to the linking file, as *Every link inside lets-go names one of its headings* says. A section of another skill that a published flow does not install, such as *Check an earlier review* in `lets-review-plan`, which the `minimal` flow leaves out, SHALL stay in italics, so that every link resolves in both flows. A heading inside a step's prompt or a story prompt, which is not a heading of the file, SHALL be written as it is typed, in a code span, such as `## Stack`. `references/terms.md` is exempt: it copies `openspec/glossary.md` word for word, and the glossary names sections such as *Route* and *Claim* in italics.

#### Scenario: Every section reference is a link
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`, outside code
- **THEN** the reader finds no italic text that equals a heading of those files, such as `*Claim*` or `*Check the issue*`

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

### Requirement: An epic run picks each story as next picks it
An epic run SHALL pick its stories one at a time with the `next` case of *Find the source of demand*, and SHALL start each picked story's run before it picks again, so the stories of one wave run at the same time. The current wave SHALL be the earliest wave, as *An epic run prints its waves before the first pick* found them, that holds a story not settled yet. The candidates SHALL be the current wave's stories that are not settled yet and whose run has not started in this epic run, and no other issue. `lets-go` SHALL pass the current wave's stories to `lets backlog ready` as `--only`, every story already settled or started in this epic run as `--exclude`, every met story as `--met-blockers`, as *An epic run counts a blocker as met when its story's pull request is ready* says, and every story not settled yet that has its change's branch as `--started`, as *An epic run resumes the stories this user started* says, such as `lets backlog ready --only 280,281 --exclude 279 --met-blockers 279 --started 281`. With no story settled or started it SHALL pass no `--exclude`, with no met story no `--met-blockers`, and with no such branch no `--started`. A story is settled once the epic run has given it its line. The rank, *Check the prerequisite* and *Confirm the packet* on each candidate SHALL be those of `next`, so a story of a later wave SHALL not be picked while the current wave has a story not settled, whatever its Priority. Every story of the current wave that is ready and passes those checks SHALL start, with no limit on how many run at once. A sub-issue in another repository SHALL not be passed in `--only`: its number can name an issue of this repository.

When the case returns `picked`, `lets-go` SHALL print `Picked #<i>: <title>, the next ready story under #<parent>.`, or the `Resumed` line for a story passed in `--started`. It SHALL then go on from the blocker read in *Check the issue* with that story as `<i>`, as for an issue number: *Check the issue*, *Route*, *Enter the branch* and *Set the question mode*, in this session. It SHALL then start the story's run in a child session, in the story's worktree, as *An epic run runs each story in a child session* says, and pick again without waiting for it to end. It SHALL rank the stories again for every pick, because a story settled in this run can change what is ready. It SHALL run no `git switch <default>` between picks: its checkout stays on the default branch.

When the case returns `nothing-ready`, every story of the current wave not settled yet and not started SHALL get its `not built` line, in the epic's order. The epic run SHALL then wait for the wave's children, as *An epic run waits for the children of a wave* says. When a later wave holds a story not settled yet, `lets-go` SHALL then pick again, from that wave. Otherwise the epic run SHALL end as *An epic run ends with one line per story* says.

#### Scenario: The first pick
- **WHEN** an epic run on #278 starts, nothing is settled, wave 1 holds only #279, `lets backlog ready --only 279` lists #279, and its prerequisite and packet pass
- **THEN** `lets-go` prints `Picked #279: epic-run-skeleton — lets-go on an epic with open stories builds each ready story in turn, and ends with one line per story, the next ready story under #278.`, reads #279's blockers, and runs *Claim* for it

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
- **WHEN** *Claim* for #391 returns `claim-failed`
- **THEN** `lets-go` shows what *Claim* says for `claim-failed`, settles #391 with `#391 <story-name>: stopped: ` followed by the reason, and picks again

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

### Requirement: A resumed story's pull request sets its stack
When the story the epic run picked is a started story with an open pull request, *Check the issue* SHALL decide its stack from that pull request's base, before the walk, and SHALL not run *Stack the story*. The story's pull request SHALL be chosen as at the start of the epic run, from `gh pr list --head <name> --state all`, with every pull request from a fork dropped:

- The base is not the default branch, and it is the head branch of a pull request of this repository that merged into the default branch: `lets-go` SHALL run `gh pr edit <story-pr> --base <default>`, by the pull request's number, rebase nothing, and the story SHALL not be stacked. Its line SHALL have no `, stacked on`. This holds even when the merged pull request's story is still one of the epic's stories, because it merged during the epic run.
- Otherwise, the base is the branch of a met story, as *An epic run counts a blocker as met when its story's pull request is ready* says: the story SHALL stay stacked on that story, as `<blocker>`, with that story's branch and pull request. Its step prompts SHALL hold the `## Stack` section, as *A stacked story's pull request targets its blocker's branch* says, and its line SHALL end `, stacked on #<blocker>`.
- Any other base SHALL be left as it is, and the story SHALL not be stacked.

When the started story has no pull request and an open blocker, *An epic run stacks a story on its met blocker* SHALL decide its stack. When its pull request merged or was closed during the epic run, the story SHALL not be stacked, and *Give out the work* SHALL act on the pull request's state as for any run. Restacking a story after a lower pull request changes in review is out of scope.

#### Scenario: A resumed story stacked on an open story
- **WHEN** the epic run resumes #281, whose draft pull request #292 has the base `epic-run-stacks`, and #280's pull request #291 from `epic-run-stacks` is open and ready for review
- **THEN** each step prompt of #281 holds a `## Stack` section naming #280, `epic-run-stacks` and #291, and #281's line ends `, stacked on #280`

#### Scenario: A resumed story whose blocker has merged
- **WHEN** the epic run resumes #281, whose draft pull request #292 has the base `epic-run-stacks`, #280 is closed, and #291 from `epic-run-stacks` has merged into the default branch
- **THEN** `lets-go` runs `gh pr edit 292 --base <default>` before the walk, rebases nothing, no step prompt of #281 holds a `## Stack` section, and #281's line has no `, stacked on`

#### Scenario: A resumed story whose blocker merged during the epic run
- **WHEN** the epic run started with #280 open and its pull request #291 from `epic-run-stacks` ready for review, #291 then merged into the default branch while the run built another story, and the run resumes #281, whose draft pull request #292 has the base `epic-run-stacks`
- **THEN** `lets-go` runs `gh pr edit 292 --base <default>` before the walk, and no step prompt of #281 holds a `## Stack` section

#### Scenario: A resumed story on the default branch
- **WHEN** the epic run resumes #282, whose draft pull request has the default branch as its base
- **THEN** `lets-go` edits no base, and no step prompt of #282 holds a `## Stack` section

### Requirement: With no child session, the epic run walks the story itself
When `lets delegate step wait` names a story's child with exit 3, the epic run SHALL keep the story until no other child of the wave runs. It SHALL then print `No child session could start for #<i>, so this session walks its steps.` and give out the story's work in its own session, with the story's worktree as the repository root, as *Give out the work* says, with each step in a fresh session or a subagent, as *Run a step* says. It SHALL walk such stories one at a time, in the order their children ended, and settle each as *Run the epic* does when its walk ends, removing its worktree when it is built. It SHALL NOT run the story prompt in a subagent, even when the meta file names a saved prompt.

When the child that `lets delegate step wait` names with exit 3 had been started again after the epic run relayed its questions, the epic run SHALL first give the pairs of `.workspace/lets-go/<name>-story-answers.yaml` in the epic run's checkout to the step that asked, as the child does with an `## Answers` section: at the first entry of the `steps` key whose `done` is `false`, it SHALL check the step's last report and append the pairs to `.workspace/lets-go/<session>-answers.yaml` in the story's worktree, or stop the story's run when a pair matches none of its questions. That step's count of `needs-input` reports SHALL start from the lines in its `.workspace/lets-go/<session>-rounds.txt` in the story's worktree.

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

### Requirement: A needs-input report is checked against the records
After a `needs-input` report from plan, review plan, build contracts, test, build or review build, `lets-go` SHALL check the report before it acts on the questions. It SHALL run `lets go records <name>` again, because the step may have changed any record, and act on its output in this order:

1. When the command exits non-zero, or its `pull-request` key is `MERGED` or `CLOSED`, `lets-go` SHALL stop as before the first assignment.
2. When the `disagreements` key is not empty, the step has failed. Its reason SHALL be `the step reported needs-input, but lets go records <name> finds records that disagree: ` followed by each entry as its `row`, a colon, a space and its `found`, with `; ` between two entries.
3. When the `done` key maps the step's key to `true`, the step has failed: a commit finished it before it asked. Its reason SHALL be `the step reported needs-input, but lets go records <name> says it is done`.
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

### Requirement: lets-go carries the glossary's entries for its own terms
`skills/lets-go/references/terms.md` SHALL hold the entries of `openspec/glossary.md` for *Part*, *Procedure*, *Step*, *Build round*, *Step report*, *Test writer*, *Dispute round*, *Question mode*, *Packet*, *Checkout at the default branch*, *Assignment* and *Delegate*. Each entry SHALL be a `##` heading with the term, as in the glossary, and its text SHALL be the glossary entry's text, word for word. The file SHALL hold no other entry. An installed skill cannot link `openspec/glossary.md`: in a project that installs `lets-go`, that path is the project's own glossary. So this file is how the definitions travel with the skill. The Node terms check, `tests/contracts/terms.test.ts`, SHALL fail when an entry's text differs from the glossary's, or when the glossary has no entry for a term that `terms.md` holds, and SHALL name the term. It SHALL read the terms from the `##` headings of `terms.md`, not from a list typed into the test. An entry missing from `terms.md` that `lets-go` links fails the Node link check instead.

#### Scenario: The copy matches the glossary
- **WHEN** the Node terms check reads `skills/lets-go/references/terms.md` and `openspec/glossary.md`
- **THEN** each of the twelve terms has a `##` heading in both files, the text under each heading is the same once whitespace is collapsed, and the check passes

#### Scenario: The glossary changes and the copy does not
- **WHEN** a small glossary written for the test has a *Procedure* entry that says `run by a part`, and a small `terms.md` says `run by a part or another procedure`
- **THEN** the check fails, and its output names `Procedure`

#### Scenario: A term missing from the glossary
- **WHEN** a small `terms.md` written for the test has a `## Packet` entry, and the small glossary beside it has no `## Packet` heading
- **THEN** the check fails, and its output names `terms.md` and `Packet`

#### Scenario: A term missing from the copy
- **WHEN** an edit takes the `## Step report` entry out of `terms.md`, and `SKILL.md` still links `references/terms.md#step-report`
- **THEN** the Node link check fails, and its output names `SKILL.md` and the link

### Requirement: Review plan runs as a step, or is not in the route
When the schema is `lets-minimal`, review plan never runs. `lets-go` SHALL print `Skipped review plan: not in the lets-minimal route.` after the plan step is done, and before the build step. That line SHALL carry no date. When the schema is not `lets-minimal`, review plan SHALL be a step of its own. It SHALL run as *Each step runs through lets delegate step* says, with `--for plan` and `--name <name>-review-plan`. Its prompt SHALL say to invoke the `lets-review-plan` skill for the change, as *lets go step-prompt prints a walk step's prompt* in the `go-step-prompt` capability says. That skill reviews the plan, or lets its *Check an earlier review* decide, runs its own rounds, and records the review in the pull request description under **Plan review**. When the walk reaches review plan, `lets-go` SHALL take whether it is done from the `review-plan` key of the `done` key that `lets go records <name>` prints. The command applies *Check an earlier review*, as *go-records* says, and `lets-go` SHALL not apply its rules itself. When the answer is `false`, review plan SHALL run, whatever the change's `state`. So a `ready` change with no covering review goes to review plan, not build. The answer SHALL come from the command's latest output, so a pull request that a step in this run opened or changed is read after that step. When review plan was done before this run, `lets-go` SHALL print `Skipped review plan: the Plan review in pull request #<pr> says <verdict> for <sha>, committed <date>.`, the `line` of review plan's entry in the `steps` key, which *go-records* fills from the `review-plan` record, as *lets-go prints a done step's line as lets go records gives it* says. `lets-go` SHALL not cut the **Plan review** section out of the body to fill the line, and SHALL not run `git log` for its date. When the review plan step reports `done` in this run, `lets-go` SHALL print `Done review plan: <date>. <evidence>`, with the report's `date` and its `evidence` joined with `; `, as for any other step. The schema that picks the line SHALL be the `schema:` line of the first of these files that exists: the change's `openspec/changes/<name>/.openspec.yaml`, then the archived change's `openspec/changes/archive/<YYYY-MM-DD>-<name>/.openspec.yaml`. When neither exists, it SHALL be the route's schema. So an archived change keeps the schema it was built with, even when the route would now pick another.

#### Scenario: A chore's route
- **WHEN** the schema is `lets-minimal` and the plan step reports `done`
- **THEN** `lets-go` prints `Skipped review plan: not in the lets-minimal route.` and goes on to build

#### Scenario: A review that ran in this run
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the walk reached review plan with no **Plan review** section in pull request #167, and the review plan step reported `done` with the date `2026-11-05T10:00:00Z` and the evidence `Plan review: APPROVE for 7d16565` and `pull request #167`
- **THEN** `lets-go` prints `Done review plan: 2026-11-05T10:00:00Z. Plan review: APPROVE for 7d16565; pull request #167` before it runs build

#### Scenario: A schema with a review
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `lets go records lets-go-chore` maps `review-plan` to `true` under `done` and prints the `review-plan` record `{"commit":"7d16565","date":"2026-11-03","pr":167,"verdict":"APPROVE"}`
- **THEN** `lets-go` prints `Skipped review plan: the Plan review in pull request #167 says APPROVE for 7d16565, committed 2026-11-03.` and runs no review plan step

#### Scenario: A ready change with no review
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `lets go records lets-go-chore` maps `plan` to `true` and `review-plan` to `false` under `done`
- **THEN** the next step to run is review plan, with `--for plan` and `--name <name>-review-plan`, and build runs only after it reports `done`

#### Scenario: A stale review
- **WHEN** the **Plan review** section says `Reviewed: 7d16565` and `- **Verdict:** APPROVE`, a later commit changed `design.md` that no rebuttal names, and so `lets go records lets-go-chore` maps `review-plan` to `false`
- **THEN** `lets-go` runs the review plan step, whose `lets-review-plan` runs a new round

#### Scenario: The body is read when the row is reached
- **WHEN** the plan step reported `done` in this run, and its brainstorm opened the pull request
- **THEN** `lets-go` takes review plan's answer from the output of `lets go records <name>` that it ran after the plan step's `done` report, not from the output before the walk

#### Scenario: An archived change on lets-minimal
- **WHEN** `openspec/changes/archive/2026-11-04-lets-go-chore/.openspec.yaml` says `schema: lets-minimal`, the issue's Size has since changed to M so that the route would pick `lets-standard`, and pull request #167's body has no **Plan review** section
- **THEN** `lets-go` prints `Skipped review plan: not in the lets-minimal route.`, and prints no `Records disagree:` line, because `lets go records lets-go-chore` reports no disagreement

### Requirement: Review build ends the run
The review build step SHALL run the `lets-review-build` skill. When the flow's schema, the `schema:` line of `openspec/config.yaml`, is `lets-standard`, that skill reviews the code first, whatever the change's schema is. *Start* in `skills/lets-review-build/SKILL.md` SHALL say that only the flow's schema decides the code review, and that the change's schema and the route line in a `lets-go` step prompt do not. On every flow it then follows the project's finishing rules, verifies, archives, and marks the pull request ready. When it reports `done` and the check that *A done report is checked against its record* sets passes, or when the loop of *lets-go gives out the work that is due* found every step done, the run SHALL have printed one line for shape and one for each entry of the `steps` key, in order. A step done before this run prints its entry's `line`, as *lets-go prints a done step's line as lets go records gives it* says. A done step prints `Done`, the step's spoken name, a colon, the report's `date` and its evidence: `Done build: <date>. <evidence>`. Review plan prints the line *Review plan runs as a step, or is not in the route* sets. A failed step prints `Failed`, the spoken name, a colon and the reason: `Failed review build: <reason>`. The spoken name has a space, never a hyphen. `lets-go` SHALL then print the pull request's URL and stop. In an epic run, it SHALL instead settle the story with its line and go on, as *An epic run picks each story as next picks it* says. It SHALL keep no state of its own outside `.workspace/`, and SHALL need none: without its files in `.workspace/lets-go/`, a run reaches the same step.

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
- **WHEN** Start finds the archive folder `openspec/changes/archive/2026-11-04-lets-go-chore`, and pull request #167 is ready for review with a `Code review` section
- **THEN** `lets-go` runs no step, prints seven `Skipped` lines, then the pull request's URL

#### Scenario: A lets-minimal change on a lets-standard flow
- **WHEN** a reader reads *Start* in `skills/lets-review-build/SKILL.md`
- **THEN** it says that only the flow's schema, the `schema:` line of `openspec/config.yaml`, decides the code review, and that neither the change's schema nor the route line in a `lets-go` step prompt does

### Requirement: lets-go commits the discovery map on the story's branch
Discovery edits the discovery maps in the working tree on the default branch: `openspec/discovery.md`, and in a repository with several products the files under `openspec/discovery/`. Before it runs the shape step, `lets-go` SHALL run `git status --porcelain -uall -- openspec/discovery.md openspec/discovery`, which names each changed file and works when the folder does not exist. When that lists a path, `lets-go` SHALL look for this input's discovery, for an idea or an issue `#<i>`, as *A stopped discovery resumes from its parent issue* says. For an idea, it SHALL use what *Start from an idea* found. When this input has a discovery, the edits are that discovery's confirmed phases, and `lets-go` SHALL go on and run the shape step, which resumes the discovery or finishes its Finalize. When it has none, `lets-go` SHALL say the maps have uncommitted edits, name each path, say to commit or discard them, and stop. When the check went on only because one or more parents with no status line were this input's discovery, and the shape step then shaped none of those parents: the one issue it reports, or the parent it reports, is not one of them, the edits may be another discovery's: `lets-go` SHALL print the `Done shape` line, name each path the status command lists, say to commit or discard them, and stop in *Run the shape step*, before *Check the issue*. It SHALL claim nothing and create no branch. The shape step SHALL end on the default branch with the tree clean, except the discovery maps when discovery ran. When the shape step ran in this run and *Claim* created the branch of the issue it shaped, outside an epic run, `lets-go` SHALL run that status command again, on the branch, before *lets-go gives out the work that is due* reads the tree. A shape step that files a parent and its stories starts an epic run, as *A shape step that files a parent goes on as an epic run* says. In an epic run, the story's branch is in its own worktree, and `lets-go` SHALL commit the maps as *An epic run commits the discovery map on the first story it claims* says instead. It SHALL commit each path it lists, new files included. The commit is `git add -- <paths>`, then `git commit -m "docs: the discovery map from #<parent>" -- <paths>`. It SHALL never pass `openspec/discovery` itself to `git add` or `git commit`, because both fail on a path that matches no file. `<parent>` is the parent's number, or the story's when the parent became the one story. It SHALL commit no other path. When no discovery map changed, or no shape step ran in this run, it SHALL make no commit. When the run stops after discovery and before *Claim*, `lets-go` SHALL say that the discovery maps it names hold the discovery's edits, uncommitted on the default branch. While *Find the input's discovery* still takes the parent as this input's discovery, it SHALL say to leave the maps as they are, because running `lets-go` again with the same input resumes the discovery and keeps its edits. Otherwise, it SHALL say to commit or discard them before the next run, because a run stops on a dirty tree.

#### Scenario: The map is committed
- **WHEN** discovery changed `openspec/discovery.md`, the parent #190 became the one story `plugin-contract — ...`, and *Claim* created the branch `plugin-contract`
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
- **THEN** `lets-go` runs the shape step, which resumes the parent at the journey map, and the map commit after *Claim* takes the edits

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
- **WHEN** the user runs `lets-go #191` after the map was committed by hand, #191's packet is complete, and *Claim* creates the branch
- **THEN** `lets-go` makes no map commit

#### Scenario: A discovery that fits one story
- **WHEN** discovery edited the map and the parent became story #190, and *Claim* created #190's branch
- **THEN** `lets-go` commits the map as `docs: the discovery map from #190`

#### Scenario: A product's map and the root
- **WHEN** discovery moved the old map to `openspec/discovery/web-shop.md`, rewrote `openspec/discovery.md` as the root, and created `openspec/discovery/warehouse.md`, the parent became the one story `stock-alerts — ...`, and *Claim* created the branch `stock-alerts`
- **THEN** `lets-go` commits those three paths, and no other, on `stock-alerts` in one commit, `docs: the discovery map from #<parent>`

#### Scenario: A dirty product map before the shape step
- **WHEN** `git status --porcelain` lists ` M openspec/discovery/warehouse.md` before the shape step runs, and this input has no discovery
- **THEN** `lets-go` names `openspec/discovery/warehouse.md`, says to commit or discard it, and runs no step

### Requirement: lets-go gives a whole printed line in a text block
`skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/` SHALL give each whole line the run prints in a fenced `text` block. A part of a line, such as the `Records disagree:` prefix, a line named in passing, and a line in a table cell SHALL be an inline code span.

#### Scenario: The Picked line of next
- **WHEN** a reader reads *Read the request* in `skills/lets-go/SKILL.md`
- **THEN** `Picked #<i>: <title>, the next ready issue.` is a line of a `text` block

#### Scenario: The Failed examples
- **WHEN** a reader reads *The step lines*
- **THEN** `Failed review build: <reason>` and `Failed shape: <reason>` are lines of a `text` block

### Requirement: An epic run runs each story in a child session
After *Set the question mode* has set `<mode>` for the story the epic run picked, with the story's branch `<name>` checked out in its worktree `<path>`, `lets-go` SHALL start the story's run in a child `lets-go` session, in the background, in this order:

1. Write the story prompt to `.workspace/lets-go/<name>-story-prompt.md` in the epic run's checkout, by running `lets go step-prompt --for story --name <name> --issue <i> --issue-url <issue-url> --parent <parent> --checkout <path> --schema <schema> --route <route line> --questions <mode>` and sending its stdout to that file. The `go-step-prompt` capability says what the story prompt holds. For a stacked story, the command SHALL carry the same `--blocker`, `--blocker-branch` and `--blocker-pr` as the story's step prompts. For a story that is not stacked, it SHALL carry none of them. When the command exits non-zero, the epic run SHALL stop the story's run, with the command's stderr as the story's reason.
2. Remove `.workspace/lets-go/<name>-story-answers.yaml` in the epic run's checkout, and each `.workspace/lets-go/<name>-<step>-rounds.txt` in the worktree, where the child keeps them, so the story run starts with no answers and no counted rounds. Do this only before the story's first child session in this run, never when relaying its questions.
3. Get the story run's models from the `lets-choose-model` skill, for `--for story`, naming no author family, as *Run a step* gets a step's. When the skill returns `none-listed`, pass its own family as the one model. When it returns `none-allowed`, act as *lets-go asks which model to allow when the guidance allows none* says for the epic run. When it returns `failed`, stop the story's run, with the stderr as the story's reason.
4. Run `lets delegate step start --for story --name <name>-story --checkout <path> --prompt-file .workspace/lets-go/<name>-story-prompt.md --report-file .workspace/lets-go/<name>-story-report.json --meta-file .workspace/lets-go/<name>-story-meta.txt --effort high`, with one `--model` per ranked option, best first. Before it, print the story run's assignment line, as *lets-go prints an assignment line before each session* says. The command returns once the child has started, and the epic run goes on without waiting for it.

While children run, the epic run SHALL print only its own lines: the `Picked` or `Resumed` lines, the `Stacks on` lines, the `Questions` lines, the questions it relays and their answers, the `Assigning` line of each story run it starts, and the stories' lines. It SHALL NOT print a child's `Skipped`, `Done`, `Failed` or `Assigning` lines.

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

### Requirement: A story run's child passes its steps' questions up
A story run's child SHALL answer no step's question, at either question mode. When a step reports `needs-input`, the child SHALL first check the report against the records, as *A needs-input report is checked against the records* says, and end as that requirement says when the check fails. Then it SHALL apply the settled-question stop of *Relay the questions*, and end with a `failed` report whose reason is `stopped: the <step name> session asked a settled question again` when it stops there. Otherwise it SHALL append one line to `.workspace/lets-go/<session>-rounds.txt`, and count the step's rounds in this story run as the lines in that file. It SHALL end with a `needs-input` report that holds the step's questions, in the step's order, each with the step's `recommendation` when it has one. From the step's sixth round, each question SHALL also hold `ask: true`.

When the story prompt ends with an `## Answers` section, the child SHALL give those answers to the step they answer: at the first entry of the `steps` key whose `done` is `false`, as *lets-go gives out the work that is due* finds it, when that step's `.workspace/lets-go/<session>-report.json` holds a `needs-input` report, it SHALL append each answer pair whose question is one of that report's questions to `.workspace/lets-go/<session>-answers.yaml`, as *Relay the questions* writes pairs, then run the step with `--answers-file` that file, in place of giving the step out as that loop does, and read its report. Before it writes any pair, it SHALL check that report. When the report is not `needs-input`, or a pair matches no question of that report, the child SHALL write nothing, run no step, and end with a `failed` report whose reason is `stopped: the answers match no question the <step name> session asked`. A stop reason SHALL say "the <step name> session", never "the <step name> step": `<step name>` can be build contracts, which is a build round and not a step.

#### Scenario: A question with a recommendation at auto
- **WHEN** the story prompt says the question mode is `auto`, and the plan step reports `needs-input` with one question that has a recommendation
- **THEN** the child answers nothing, appends a line to `.workspace/lets-go/<name>-plan-rounds.txt`, and ends with a `needs-input` report holding that question and its recommendation, with no `ask`

#### Scenario: The sixth round
- **WHEN** `.workspace/lets-go/<name>-plan-rounds.txt` holds five lines, and the plan step reports `needs-input` again
- **THEN** the child ends with a `needs-input` report each of whose questions holds `ask: true`

#### Scenario: The answers reach the step
- **WHEN** the child starts with a story prompt whose `## Answers` section holds the answer to `Which schema?`, plan is the first entry not done, and `.workspace/lets-go/<name>-plan-report.json` holds a `needs-input` report asking `Which schema?`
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

## ADDED Requirements

### Requirement: lets-go prints a done step's line as lets go records gives it
Each step that was done before this run SHALL print one line when the loop of *lets-go gives out the work that is due* reaches its entry. The line SHALL be the entry's `line`, from the `steps` key of the latest output of `lets go records <name>`, printed as it is. *go-records* says what each line holds and which record fills it. The latest output is the one from before the first assignment, or from after the last `done` or `needs-input` report, so it holds the records as they are when the loop reaches the entry. `lets-go` SHALL fill no Skip line itself: it SHALL not run `git log`, cut a section out of the pull request's body, or read a record's `commit`, `date`, `pr` or `verdict` to make a line. A `null` record for a step that is done, other than build contracts and test, is a disagreement that the command reports, as *Records that disagree stop the run* says, so the loop stops before it reaches the entry. The shape line is set by its own requirement.

#### Scenario: A skipped plan
- **WHEN** `lets go records lets-go-chore` prints the `steps` entry for plan with `"done":true` and `"line":"Skipped plan: the plan is ready, tasks.md committed 2026-11-03 (2bbc7d0)."`
- **THEN** `lets-go` prints `Skipped plan: the plan is ready, tasks.md committed 2026-11-03 (2bbc7d0).`

#### Scenario: A skipped review build
- **WHEN** the `steps` entry for review build has `"done":true` and `"line":"Skipped review build: archived 2026-11-04 (1d253bd); pull request #167 is ready for review."`
- **THEN** `lets-go` prints that line, unchanged

#### Scenario: Each entry reads the records again
- **WHEN** the loop prints plan's line, then gives out the review plan step in this run, then reaches build's entry with `"done":true`
- **THEN** `lets-go` runs `lets go records <name>` twice, before the first assignment and after review plan's `done` report, prints build's `line` from the second output, and runs no `git log` command for either line

#### Scenario: The command fails
- **WHEN** `lets go records lets-go-chore` exits 4 before the first assignment, with `lets go: gh pr view: HTTP 502` on stderr
- **THEN** `lets-go` shows that stderr, stops, and gives out no step

### Requirement: lets-go gives out the work that is due
After *Set the question mode*, on the change's branch, `lets-go` SHALL run `lets go records <name>` from the repo root, once, before the first assignment. It SHALL act on what the command prints, in this order:

1. When the command exits non-zero, `lets-go` SHALL show the user its stderr, stop, and run no step.
2. When the `pull-request` key is `MERGED` or `CLOSED`, `lets-go` SHALL stop as *A closed pull request ends the run* says.
3. When the `disagreements` key is not empty, `lets-go` SHALL stop as *Records that disagree stop the run* says.

Then `lets-go` SHALL go through the entries of the `steps` key of the latest output, in their order, and pass over each entry whose step already has a line in this run: a `Skipped` line or a `Done` line. For an entry whose `done` is `true`, it SHALL print the entry's `line`, as *lets-go prints a done step's line as lets go records gives it* says. At the first entry whose `done` is `false`, it SHALL give the step to a delegate, as *Each step runs through lets delegate step* says, with the entry's `step` as `<step>`, its `for` as `<for>` and its `session` as `<session>`. It SHALL read the step's report as *A run ends on done, failed, or a repeated question* says. After a `done` report, it SHALL run `lets go records <name>` again and check the report, as *A done report is checked against its record* says. When that check passes, it SHALL print the step's `Done` line and go through the entries of that newer output from the first entry again, because the step changed the records. After a `needs-input` report, it SHALL run the command again and check the report, as *A needs-input report is checked against the records* says. When that check passes, that newer output becomes the latest output, and `lets-go` SHALL act on the questions as that requirement says: relay them, or in a story run's child, pass them up. It SHALL not go through the entries again until the step's next round reports. The loop SHALL end when every entry has a line in this run.

The latest output is the one from before the first assignment, or the one from after the last `done` or `needs-input` report. `lets-go` SHALL make no other read to decide which step is due or what a line says. It SHALL not run `git status`, `gh pr view` or `openspec instructions apply` to decide whether a step is done, and SHALL not restate a done test: *go-records* says each one. `lets-go` SHALL hold no table of the steps and no list of their order: the order of the entries is the order of the steps. An entry whose step already has a line in this run SHALL never run again in this run, even when a later output says that it is not done. So a run gives out the same steps, in the same order, as the walk of the step table did. The loop SHALL be the part *Give out the work* of `skills/lets-go/SKILL.md`. For review plan, `lets go records` applies *Check an earlier review* in the `lets-review-plan` skill, so the loop SHALL not apply that rule itself.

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

### Requirement: A story run's child gives out only its story's work
When the request starts with `You run a story run of a lets-go epic run:`, `lets-go` SHALL run as a story run's child. It SHALL take `<i>`, `<name>`, `<parent>`, `<schema>`, the route line, `<mode>` and any stack from the story prompt. It SHALL take `<schema>`, the change's schema, from the `Change schema:` label on the story prompt's second line, never from `Flow schema:`. When the current branch is not `<name>`, it SHALL end with a `failed` report whose reason is `stopped: the story run is on <branch>, not <name>`. Otherwise it SHALL run none of *Read the request*, *Check the issue*, *Route*, *Enter the branch* and *Set the question mode*, and SHALL claim nothing. It SHALL give out the work that is due on the branch `<name>`, as *lets-go gives out the work that is due* says, and run each step that is due as *Run a step* says, the subagent step on exit 3 included. Each step's prompt SHALL hold `<mode>` from the story prompt, and the story prompt's `## Stack` section when it has one.

The child's part SHALL be written in `skills/lets-go/references/story-run.md`, whose first lines say to read it only in a story run's child session. *Read the request* in `SKILL.md` SHALL link it for a request that starts with the story prompt's first line. `story-run.md` SHALL link *Give out the work* for the loop, and SHALL not restate it.

#### Scenario: A child on its branch
- **WHEN** a child session starts on the branch `story-run-child-sessions` with a story prompt for #284
- **THEN** it runs no `lets backlog claim`, no *Route* and no *Set the question mode*, and runs `lets go records story-run-child-sessions` before it gives out any step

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

- `<assignment>` is the work, in plain words: the step or the build round as its `Done` line names it, such as `plan`, `review plan` or `build contracts`; `dispute round` for a dispute round; or `story #<i>` for a story run.
- `<session>` is the session label that the command passes as `--name`.
- `<for>` is the `--for` value that the command passes. It is the delegate's role.
- `<models>` is the models that the command passes as `--model`, in the same order, best first, joined with `, `.

`lets-go` SHALL print the line after it has the session's models and before the command that starts the session. That command is `lets delegate step run` for the shape step, each step and build round of the loop, each later round of a step, and each dispute round, and `lets delegate step start` for each start of a story run's child, the start with answers included. A later round of a step is a new delegate, so it SHALL get a line of its own. When `lets delegate step run` exits 3 and `lets-go` takes the subagent step, it SHALL print the line again before the subagent starts, with `a subagent of this session` as `<models>`. `lets-go` SHALL print no line for a session that it does not start: a session that a step's own skill starts, such as a reviewer, or a session that a story run's child starts, which the child's own lines name. When `lets go step-prompt` exits non-zero, or the `lets-choose-model` skill returns `failed`, or it returns `none-allowed` and the user allows no model, no session starts, and `lets-go` SHALL print no line.

The rule SHALL be written once, in *Run a step*. *Start the story run* and *Relay a story run's questions* in `references/epic-run.md`, *Run a step in a subagent* in `references/subagent.md` and *Run a dispute round* SHALL link it, and SHALL not restate the line. Each of them SHALL name the value it gives the line: `story #<i>` as `<assignment>` in the two sections of `epic-run.md`, `a subagent of this session` as `<models>` in `subagent.md`, and `dispute round` as `<assignment>` in *Run a dispute round*. So `<step>`, `<for>`, `<session>`, `<assignment>` and `<models>` are each used in two or more sections, and keep their rows under `## Placeholders`.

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
- **WHEN** the code round of `lets-go-chore` disputes a test, and the skill returns `ranked` with `gpt/gpt-6-luna` for `--for test`
- **THEN** `lets-go` prints `Assigning dispute round to lets-go-chore-test-dispute: role test; models gpt/gpt-6-luna.` before `lets delegate step run --for test --name lets-go-chore-test-dispute`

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
- **THEN** the reader finds `Assigning <assignment> to <session>: role <for>; models <models>.` once, in *Run a step*, and finds a link to `#run-a-step` or `../SKILL.md#run-a-step` in *Start the story run*, *Relay a story run's questions*, *Run a step in a subagent* and *Run a dispute round*

## REMOVED Requirements

### Requirement: A skipped step's line carries its evidence and date
**Reason**: `lets-go` no longer fills a Skip line. The `line` key of each entry of the `steps` key of `lets go records <name>` holds it, filled from the step's record, as *go-records* says in *A done step's line is its Skipped line*.
**Migration**: Read *lets-go prints a done step's line as lets go records gives it* for what `lets-go` prints, and *A done step's line is its Skipped line* in *go-records* for each line and its record. The lines' text is the same.

### Requirement: lets-go walks the step table
**Reason**: The step table leaves the skill. `lets go records <name>` prints the steps in its `steps` key, and *lets-go gives out the work that is due* runs a loop on that key.
**Migration**: Read *lets-go gives out the work that is due*. The part *Walk the step table* is now *Give out the work*. Its three stops, its record checks after each report and its order of steps are the same.

### Requirement: A story run's child walks only the step table
**Reason**: The child no longer walks a table in the skill. It runs the same loop as a plain run.
**Migration**: Read *A story run's child gives out only its story's work*, which keeps every rule of this requirement and names the loop.

### Requirement: lets-go keeps its steps in one table
**Reason**: `lets-go` keeps no table of its steps. The order of the steps, and each step's skill, `--for` value, session label and Skip line, are in the `steps` key of `lets go records <name>`, as *go-records* says, where a test checks them.
**Migration**: Read the `steps` key. A reader who looked for a step's row reads that step's entry.
