## ADDED Requirements

### Requirement: The entry table acts on the result of lets go request
`lets go request` SHALL decide where the run goes from the checkout the run started in and the request, as the `go-request` capability says. *Read the request* SHALL hold a table that names, for each result of that command, the part the run goes to next, or the stop. Its rows SHALL be these, and the first that matches SHALL win:

- The result holds a `stop`: `lets-go` shows the stop's `message`, and stops, claiming nothing.
- `request: issue`, or `request: next` with an issue in `issue`: the run goes to *Check the issue*.
- `request: idea`: after the question about the question mode word, when there is one, the run names the shape step with `lets go shape-name --idea`, and goes to *Start from an idea*.
- `request: next` with `candidates`: the run takes `next`. A pick prints `Picked #<i>: <title>, the next ready issue.`, runs `lets go request` again for the picked key, and goes to *Check the issue*. An empty list, or no candidate left, stops.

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

## MODIFIED Requirements

### Requirement: Start finds, confirms, routes and claims the issue
`lets-go` SHALL hold *Find the source of demand*, *Confirm the packet*, *Route*, *Glossary preflight*, *Claim* and *Import the glossary checkpoint* as sections of its own. They SHALL sit under no `## Start` heading: the parts that *lets-go opens with an overview of its parts* lists call them. It SHALL name no section of `lets-build`. It SHALL run *Find the source of demand*, *Confirm the packet* and *Route* in its own session on every run. It SHALL run *Claim* only when no branch with the change's name exists, locally or on `origin`. *Check the issue* SHALL be the only part that looks for the branch, through the `change-branch` key of `lets go request`: *Claim* SHALL not look again, and SHALL have no `branch-exists` result. When a local branch with the change's name appears after *Check the issue* looked, creating it fails, and *Claim* SHALL release the claim and return `branch-failed`. A branch that appears only on `origin` does not make it fail: the plan step's first push is rejected, and that step fails. *Claim* claims the issue with `lets backlog claim <i>`, and releases it with `lets backlog release <i>`. It runs no `gh` command on the backlog. When the change's branch exists and `lets-go` is on the default branch, it SHALL run `git switch <name>`, and go on as on a change's branch. In an epic run it SHALL instead check the branch out in the story's own worktree, and stay on the default branch, as *An epic run gives each story run a worktree of its own* says. On a change's branch that `origin` has, it SHALL run `git fetch origin <name>` before it reads any record. A local branch behind `origin/<name>` SHALL be fast-forwarded with `git merge --ff-only origin/<name>`. A local branch that has diverged from `origin/<name>` is a disagreement. `lets-go` SHALL read the issue's blockers, and decide on an open one, before it runs *Find the source of demand* for that issue. The skill SHALL state this rule before that call, so that an agent that follows it in reading order decides on an open blocker before it reaches the section. The blocker read SHALL be `lets go request`, whose `issue`, `name` and `blockers` keys it uses, so the change's name is known as *Claim* names it, before *Confirm the packet* reads the title. *Confirm the packet* SHALL use that `issue` for the run's issue, and run no `lets backlog item <i>` for it. `lets-go` SHALL look for the change's branch as *lets-go looks for the change's branch before the packet check* says. When a blocker is open and the branch exists, locally or on `origin`, it SHALL name the open blockers and go on: the user has stacked the branch by hand. *Find the source of demand* SHALL still run *Check the prerequisite* for the issue. When it returns `unresolved`, `lets-go` SHALL report the unresolved owner or checkpoint, and stop, even on a stacked branch. When a blocker is open and no such branch exists, `lets go request` stops with `blocked`, and `lets-go` SHALL show the stop's `message`, and stop. In an epic run, for the story the epic run picked, *An epic run stacks a story on its met blocker* decides instead of that stop. The first case of *Find the source of demand*, for an issue the run already has, SHALL make no blocker decision of its own, because the blocker read has decided. That case SHALL cover an issue the user named, and an issue the run picked or shaped. Its heading SHALL not say the user named it: whether the user named it matters only to the shape step. Each procedure returns a result, and the part that ran it decides what comes next, as *Each lets-go procedure returns a result* says. *Check the issue* holds the blocker read. For an idea, `lets-go` SHALL run that section's second case, described work with no issue: the search for an existing issue. It SHALL show the user the matches and ask, in either mode, whether one is the same work. A yes SHALL make that issue `<i>`. On a no, or when the case returns `no-match`, `lets-go` SHALL run the shape step for the idea. With no number and no idea, `lets-go` SHALL run that section's third case, `next`, as *lets-go takes one issue number or an idea* says. After a shape report that names a parent and stories, `lets-go` SHALL go on as an epic run on that parent, as *A shape step that files a parent goes on as an epic run* says. It SHALL not run that third case again for the report's stories. When *Claim* returns `taken`, `lets-go` SHALL go on as *A lost claim drops the issue, and three lost claims stop the run* says. When *Confirm the packet* returns `needs-shape`, `lets-go` SHALL go on as *Only an idea or a named issue goes to the shape step* says. When it returns `epic`, `lets-go` SHALL shape the epic when it is empty, as *An epic run shapes an empty epic first* says; stop when it is finished, as *A finished epic stops the run* says; shape it when its discovery stopped partway, as *An epic run finishes a stopped discovery before it builds* says; and otherwise start an epic run, as *An epic run starts on an epic with open stories* says. Beside the commands those sections hold, the parts before *Give out the work* SHALL run only:

- `lets go questions`, run once when it reads the request, as *lets-go picks the question mode and says why* says;
- `lets go request`, run after it, as *lets-go takes one issue number or an idea* says, and again for each issue that `next` picks, after a lost claim, for each story that an epic run picks, for an issue the user confirms as the same work as an idea, and after a shape step for the issue or parent it shaped. Each of these later calls SHALL carry `--start <start>` when `<start>` is not `null`. It finds the default branch and the current one, decides whether the checkout is at the default branch, and makes the blocker read above, the branch lookup and the ready listing of `next`;
- `git branch --show-current`, in a story run's child only, which runs no `lets go request`;
- the issue search of *lets-go takes one issue number or an idea*, for an idea;
- `lets go shape-name`, run for each input whose shape step's name the run needs, as *The shape step shapes an idea or an unshaped issue* and *A stopped discovery resumes from its parent issue* say;
- the fetch, switch and fast-forward above;
- `lets go records <name>`, run before the walk, after each `done` report, and after each `needs-input` report from any step but shape, as *lets-go gives out the work that is due* and *A needs-input report is checked against the records* say. It makes the loop's reads of Git, GitHub and the change state, the reads of `lets-review-plan`'s *Check an earlier review* among them;
- the parent query of *A stopped discovery resumes from its parent issue*, and its read of the answers files, run for an idea; for an issue `#<i>` when the discovery maps have uncommitted edits before the shape step, as *lets-go commits the discovery map on the story's branch* says; for an epic with open sub-issues, as *An epic run finishes a stopped discovery before it builds* says; and for a `complete` issue whose `Input:` line names the issue itself, as *An epic run shapes an empty epic first* says;
- in an epic run only, the reads of *An epic run picks each story as next picks it*, the worktree commands and `lets sync` of *An epic run gives each story run a worktree of its own* and *An epic run reuses a story's clean worktree*, and the fetches and ancestry checks of *An epic run stacks a story on its met blocker*;
- the `git status --porcelain -uall -- openspec/discovery.md openspec/discovery` before the shape step and after *Claim*, and the commit of the discovery maps it lists, that *lets-go commits the discovery map on the story's branch* says. In an epic run, these include the copy into the story's worktree and the restore of the epic run's checkout that *An epic run commits the discovery map on the first story it claims* says.

No part SHALL be a step: the parts before the walk SHALL run no `lets delegate step` command of their own, beside *Run the shape step*, and SHALL produce no step report. The shape step that *Run the shape step* runs is a step, and has a report.

#### Scenario: The skill names the sections
- **WHEN** a reader reads `skills/lets-go/SKILL.md`
- **THEN** the reader finds *Find the source of demand*, *Confirm the packet*, *Route*, *Glossary preflight*, *Claim* and *Import the glossary checkpoint* as headings of `lets-go`. The reader also finds `lets go request` and `lets backlog claim <i>`, no `gh repo view`, no `git ls-remote --heads origin refs/heads/<name>`, no `gh issue view <i> --json createdAt`, no `gh project` and no `gh api graphql`, and no section named as `lets-build`'s

#### Scenario: A lost race on next
- **WHEN** `lets-go` ran alone, `next` picked #149, and *Claim* finds that #149 has an assignee
- **THEN** `lets-go` leaves #149 out, runs `lets go request --exclude 149`, prints a new `Picked` line, and runs the blocker read, *Confirm the packet* and *Route* for the new issue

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
- **WHEN** *Check the issue* found no branch `lets-go-chore` for #149, and someone creates a local branch `lets-go-chore` before *Claim* creates it
- **THEN** *Claim* fails to create the branch, removes its assignment, sets #149's Status back to Todo and returns `branch-failed`, and `lets-go` shows the error and stops

#### Scenario: An epic run checks a started story out in a worktree
- **WHEN** an epic run on #278 picks #280, whose branch `epic-run-stacks` is on `origin` and is not checked out anywhere
- **THEN** `lets-go` does not run *Claim* or `git switch`, runs `git fetch origin epic-run-stacks`, then `git worktree add .workspace/lets-go/worktrees/epic-run-stacks epic-run-stacks`, and the epic run's checkout stays on the default branch

### Requirement: lets-go takes one issue number or an idea
`lets-go` SHALL take one issue number, or an idea in words, or nothing. An issue number here is any item key of the backlog provider. A leading or trailing `ask` or `auto` may name the question mode. `lets-go` SHALL take that word off, and pass the rest of the request to `lets go request` as one argument in single quotes, after `--`, with each `'` in it written as `'\''`. With no such word, it SHALL pass the whole request. `lets go request` decides what the rest is, as the `go-request` capability says: `request: issue` when it is one word that is one of the backlog provider's keys, `request: next` when it is nothing, and `request: idea` otherwise. `lets-go` SHALL run no `lets backlog key`. With the GitHub backlog provider, `#149` and `149` name the issue whose key is `149`. For `request: issue` and `request: next`, the word SHALL name the question mode. For `request: idea` with no `stop`, the checkout is at the default branch, and `lets-go` SHALL ask the user whether that word names the question mode or is part of the idea, and show both readings. It SHALL ask in either mode, before *Start from an idea* runs. Only when the user says the word names the question mode SHALL `lets-go` take it off, as the question mode. Otherwise the word SHALL stay in the idea, and *Set the question mode* SHALL take the question mode from its next source. Every other request with words SHALL be the idea, kept word for word. For an idea in a checkout at the default branch, `lets-go` SHALL first run `lets go shape-name --idea` with the idea as one argument in single quotes, with each `'` in it written as `'\''`. When the command exits non-zero, `lets-go` SHALL show the user its stderr, which for an idea with no letter or digit in any script says that an idea needs at least one letter or digit, and stop. It SHALL stop before the discovery query and the title search, claiming nothing and running no step. Otherwise the `name` it prints SHALL be the idea's `<shape-name>`, and its `answers` the idea's answers file. In a checkout at the default branch, for `request: next`, `lets-go` SHALL take `next`: the third case of *Find the source of demand*, over the candidates in the `candidates` key. That case keeps their rank, and its *Check the prerequisite* and *Confirm the packet* on each candidate, as *Only an idea or a named issue goes to the shape step* says. `lets-go` SHALL print `Picked #<i>: <title>, the next ready issue.` and run `lets go request` again with that key, then go on from the blocker read with that issue as `<i>`. When the case returns `nothing-ready`, `lets-go` SHALL say the backlog has nothing ready, suggest the `lets-shape` skill, and stop, claiming nothing. On another branch, `lets go request` finds the issue by the branch name, or stops with a reason. When the result holds a `stop`, `lets-go` SHALL show the stop's `message`, and stop, claiming nothing and running no step. It SHALL take an issue number as *Find the source of demand* takes a named issue. It SHALL take an idea as that section takes described work.
#### Scenario: Neither a number nor words
- **WHEN** the user runs `lets-go` alone on the default branch, and `next` finds `#149 lets-go-chore — ...` as the first ready issue
- **THEN** `lets-go` prints `Picked #149: lets-go-chore — ..., the next ready issue.`, runs `lets go request -- '149'`, and goes on to its blocker read with #149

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

### Requirement: A closed pull request ends the run
`lets go request` SHALL stop the run before *Claim* on a merged or closed pull request for the change's name, as the `go-request` capability says, whether the change's branch still exists or not. `lets-go` SHALL show the stop's `message` and stop, claiming nothing and running no step: for `merged`, that the change is merged and the run is finished; for `rejected`, that the change was rejected and there is nothing to resume; for `reshaped`, that the story was shaped again after its pull request closed, and that it needs a new change name. Later in the run, when the `pull-request` key of `lets go records <name>` is `MERGED`, `lets-go` SHALL say the change is merged and the run is finished, and stop. When it is `CLOSED`, `lets-go` SHALL say the change was rejected and there is nothing to resume, and stop. Neither SHALL count as a disagreement, and neither SHALL run a step. `lets-go` SHALL check the `pull-request` key before the `disagreements` key, so a merged or closed change that also has a disagreement ends with this stop. The skill SHALL say when the `lets go records` stops run: when a pull request merges or closes while the run gives out the work, after `lets go request` has read it.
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
- **THEN** `lets go request` stops with `rejected`, `lets-go` says the change was rejected, runs no `lets backlog claim 149`, and creates no branch

#### Scenario: A story shaped again after its pull request closed
- **WHEN** the user runs `lets-go 149` on the default branch, pull request #170 for `lets-go-chore` closed on 2026-12-10, and #149's body was last edited on 2026-12-12
- **THEN** `lets go request` stops with `reshaped`, `lets-go` shows its message, which names pull request #170 and says to give the story a new change name, and claims nothing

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
- **THEN** the rows are those of `<request>`, `<kebab-name>`, `<one-line outcome>`, `<skill>`, `<plain-language-path>` and `<the sentence above>`, and no other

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

### Requirement: lets-go looks for the change's branch before the packet check
*Check the issue* SHALL look for the change's branch once for each issue it checks, through the `change-branch` key of the `lets go request` that read the issue. That read SHALL come before *Find the source of demand* and *Confirm the packet*, whether a blocker is open or not. `lets-go` SHALL run no `git branch --list <name>` and no `git ls-remote --heads origin refs/heads/<name>` itself. On a change's branch, the branch exists. *Enter the branch* SHALL use what *Check the issue* found, and SHALL not look again. After a shape step, *Check the issue* SHALL run `lets go request` again for the shaped issue, whose title gives the name. Sometimes the branch exists and *Confirm the packet* returns `needs-shape`. Then `lets-go` SHALL say that the change has started on `<name>`, and why the packet needs shaping. It SHALL say to run `lets-shape` on `#<i>`, and stop. It SHALL do the same on the default branch and on the change's branch.

#### Scenario: The lookup comes before the packet check
- **WHEN** a reader reads *Check the issue*
- **THEN** `lets go request` and its `change-branch` key come before the link to `#confirm-the-packet`, and the section holds no `git ls-remote`

#### Scenario: A started change with a new comment, on the default branch
- **WHEN** the user runs `lets-go 123` on the default branch, `origin` has the branch `lets-go-chore`, and *Confirm the packet* returns `needs-shape` because #123 has a comment after the watermark
- **THEN** `lets-go` says the change has started on `lets-go-chore`, says to run `lets-shape` on #123, stops, and runs no shape step

#### Scenario: The same change, on its branch
- **WHEN** the user runs `lets-go` on the branch `lets-go-chore`, whose issue #123 has the same comment
- **THEN** `lets-go` says the same, and stops

### Requirement: A lost claim drops the issue, and three lost claims stop the run
When *Claim* returns `taken` for an issue the user named or confirmed as the same work, `lets-go` SHALL say who has it, and stop. In an epic run, the epic run picked each story, whether the user named the epic or the shape step filed it. When *Claim* returns `taken` for such a story, `lets-go` SHALL settle the story with the line `#<story> <story-name>: not built, taken by <login>`, naming each assignee *Claim* returns. It SHALL count no lost claim, and SHALL pick again as *An epic run picks each story as next picks it* says. The three-lost-claims stop SHALL not apply in an epic run: the epic's stories are a fixed set, so the run always ends. When `next` picked the issue, `lets-go` SHALL leave out every issue lost in this run. It SHALL run `lets go request` again with no request, with every lost issue in `--exclude`, and take the first ready candidate that is left. It SHALL print the `Picked` line in the same form as the first pick: `Picked #<i>: <title>, the next ready issue.` It SHALL keep the lines it printed already. It SHALL go on from the blocker read with the new issue. When no candidate is left, it SHALL stop as when nothing is ready. Outside an epic run, after the third lost claim in one run, `lets-go` SHALL say that other sessions keep taking the picked issues, say to run `lets-go` again, and stop, claiming nothing.

#### Scenario: The lost issue is not picked again
- **WHEN** `next` picked #149, *Claim* returns `taken` for it, and the candidate list read before the claim still holds #149
- **THEN** `lets-go` leaves #149 out, runs `lets go request --exclude 149`, and picks another issue

#### Scenario: A lost story under a parent
- **WHEN** discovery filed #190 with the stories #191 and #192, the epic run on #190 picked #191, and *Claim* returns `taken` for it with the assignee `octocat`
- **THEN** `lets-go` settles #191 with `#191 plugin-contract: not built, taken by octocat`, picks #192 next, and picks no issue outside #190's stories

#### Scenario: Three lost claims
- **WHEN** *Claim* returns `taken` for three picked issues in one run
- **THEN** `lets-go` says other sessions keep taking the picked issues, says to run `lets-go` again, claims nothing and stops

#### Scenario: A lost story in an epic run
- **WHEN** an epic run on #278 picked #279, and *Claim* returns `taken` for it with the assignee `octocat`
- **THEN** `lets-go` settles #279 with `#279 epic-run-skeleton: not built, taken by octocat`, runs `lets backlog ready` again with `--exclude 279`, and does not stop

#### Scenario: Three lost stories in an epic run
- **WHEN** an epic run on #278 has five stories, and *Claim* returns `taken` for three of them in turn
- **THEN** `lets-go` does not say that other sessions keep taking the picked issues, and goes on to pick from the two stories left

### Requirement: lets-go reads and claims the backlog only through lets backlog
`lets-go` SHALL read the run's issue, its blockers, the ready issues of `next` and the issues whose title starts with the branch's name through `lets go request`, which reads them as `lets backlog item <i>`, `lets backlog ready` and `lets backlog find` do. In an epic run it SHALL read the ready issues with `lets backlog ready`. It SHALL read a candidate's packet with `lets backlog item <i>`, read an issue's comment thread with `lets backlog thread <i>`, through the *Issue comments* reference, search titles with `lets backlog find`, claim with `lets backlog claim <i>` and release with `lets backlog release <i>`. It SHALL run no `gh project` command and no Project query. It SHALL run no `gh api graphql` thread query and no `gh issue view <i> --json createdAt`: the creation date comes from `lets backlog thread <i>`. It SHALL list the discovery parents with `lets backlog parents`, for *A stopped discovery resumes from its parent issue*, and SHALL run no `lets backlog unmarked`, no `gh issue` and no `gh label` command. Pull request reads and edits stay as `gh pr` commands.

#### Scenario: No backlog gh in the skill
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds no `gh project`, no `projectsV2`, no `--add-assignee`, no `--remove-assignee`, no `gh issue`, no `gh label`, no `lets backlog key` and no `lets backlog unmarked`, and finds `lets go request`, `lets backlog ready`, `lets backlog item <i>`, `lets backlog find`, `lets backlog claim <i>`, `lets backlog release <i>` and `lets backlog parents`

#### Scenario: Why no shaped story is ready
- **WHEN** a shape step files #190 with the stories #191 and #192 in one wave, the epic run on #190 runs `lets backlog ready --only 191,192`, which returns no issues, and `lets backlog item 191` returns `"assignees": ["octocat"]`
- **THEN** the epic run settles #191 with `#191 <story-name>: not built, assigned to octocat`

#### Scenario: An epic's sub-issues
- **WHEN** the user runs `lets-go` for #52, and `lets backlog item 52` returns Kind Epic and `subIssues` #136 and #137
- **THEN** `lets-go` says that an epic is built through its stories, lists #136 and #137, and runs no other command to find them

#### Scenario: The parent's Shared decisions
- **WHEN** `lets-go` confirms the packet of a Story whose parent is #52
- **THEN** it reads the parent's **Shared decisions** from the `parent` that `lets backlog item <i>` returned, and runs no `gh issue view 52`

### Requirement: A backlog error stops the run
When a `lets backlog` command or `lets go request` returns an `error`, `lets-go` SHALL stop, claim nothing more and run no step. For `no-backlog` it SHALL say to run the `lets-setup-backlog` skill. For `several-backlogs` it SHALL list each Project's title and URL, ask the user to unlink the extras, and never pick one. For any other error it SHALL show the error's `message`. The one exception is `error: unsupported` from `lets backlog thread <i>`: the backlog keeps no comments, so `lets-go` SHALL read it as an issue with no comments and go on, as the `issue-comments` capability says. *Backlog errors* SHALL hold this rule and its exception, and every part that runs a `lets backlog` command or `lets go request` SHALL link to it. When `lets go request` exits 4, `lets-go` SHALL show its stderr, and stop, claiming nothing and running no step.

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
The first `lets go request` of the run, in *Read the request*, SHALL decide whether the run starts in a checkout at the default branch, as the glossary's *Checkout at the default branch* defines it and the `go-request` capability says. `lets-go` SHALL keep its `default`, `branch`, `at-default` and `start` keys to the end of the run as `<default>`, `<start-branch>`, the answer and `<start>`. When `branch` is `null`, on a detached HEAD, `<start-branch>` SHALL be `HEAD`. Edits that a shape step makes during the run SHALL not change the answer. Each later `lets go request` of the run SHALL carry `--start <start>` when `<start>` is not `null`, so that it runs none of the three checks again. `lets-go` SHALL run none of the three checks itself: no `lets backlog find <branch>`, no `git status --porcelain` for this decision, and no `git fetch origin <default>`.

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
A run that starts in a checkout at the default branch SHALL act as a run on the default branch does, wherever these requirements say what a run does on the default branch or that something needs the default branch: the entry table, the shape step, the `epic` case of *Check the issue*, *Enter the branch*, *Claim* and the epic run. On the default branch itself, `lets-go` SHALL create each change's branch and each story's worktree from `<default>`. In a checkout at the default branch on a branch of its own, it SHALL create each of them from `<start>`: the commit that the first `lets go request` of the run printed in its `start` key, which HEAD and `origin/<default>` shared after the fetch. It SHALL keep that commit for the whole run, so a later fetch that moves `origin/<default>` does not change where a new branch starts, and it SHALL give the new branch no upstream, so a plain `git push` never targets the default branch. There, *Glossary preflight*'s proposed base SHALL be that same commit. Uncommitted edits to the discovery maps SHALL then move to the new branch unchanged, even when the local `<default>` branch is behind `origin/<default>`. A stacked story SHALL start from `origin/<blocker-branch>`, wherever the run started, as *An epic run stacks a story on its met blocker* says. Outside an epic run, the run SHALL switch its checkout to the change's branch, as on the default branch, and leave the branch it started on as it was. A run on any other branch SHALL act as it does on a change's branch.

#### Scenario: A story from a T3 Code worktree
- **WHEN** the user runs `lets-go 308` in a checkout at the default branch on `t3/d0dcada9`, and #308, titled `step-strategy — ...`, has no branch here or on `origin`
- **THEN** *Claim* claims #308 and creates `step-strategy` off the commit that `lets go request` printed as `start`, the run goes on with `git branch --show-current` printing `step-strategy`, `git rev-parse --abbrev-ref step-strategy@{upstream}` fails because the branch has no upstream, and `t3/d0dcada9` still points at the commit it started on

#### Scenario: A story from a T3 Code worktree whose local default branch is behind
- **WHEN** the user runs `lets-go` with an idea in a checkout at the default branch on `t3/d0dcada9`, local `main` is at commit `C1`, HEAD and `origin/main` are at `C2`, the commits `C1..C2` changed `openspec/discovery.md`, and the shape step's discovery left that file edited and turned the idea into the one story #362, titled `fresh-start-point — ...`
- **THEN** *Claim* runs `git switch --no-track -c fresh-start-point <C2>`, with the full commit of `C2`, and it succeeds; the map commit `docs: the discovery map from #362` on `fresh-start-point` holds the discovery's edits and none of the `C1..C2` changes; and that commit's parent is `C2`

#### Scenario: A story on the default branch itself
- **WHEN** the user runs `lets-go 308` on `main`, and #308, titled `step-strategy — ...`, has no branch here or on `origin`
- **THEN** *Claim* runs `git switch -c step-strategy main`, as before this change

#### Scenario: An epic from a T3 Code worktree
- **WHEN** the user runs `lets-go #278` in a checkout at the default branch on `t3/d0dcada9`, and #278's Kind is Epic with open sub-issues
- **THEN** `lets-go` starts an epic run on #278, and does not say that an epic run needs the default branch

#### Scenario: Nothing from a T3 Code worktree
- **WHEN** the user runs `lets-go` with nothing in a checkout at the default branch on `t3/d0dcada9`, and `next` picks #149
- **THEN** `lets-go` prints `Picked #149: lets-go-chore — ..., the next ready issue.` and goes to *Check the issue* with #149

#### Scenario: An epic on a change's branch
- **WHEN** the user runs `lets-go #278` on `lets-go-chore`, a branch the open issue #149's title starts with
- **THEN** the checkout is not at the default branch, and `lets-go` says that the issue and the branch do not match, starts no epic run and claims nothing

### Requirement: A resumed story's pull request sets its stack
When the story the epic run picked is a started story with an open pull request, *Check the issue* SHALL decide its stack from that pull request's base, before the walk, and SHALL not run *Stack the story*. The story's pull request SHALL be chosen as at the start of the epic run, from `gh pr list --head <name> --state all`, with every pull request from a fork dropped:

- The base is not the default branch, and it is the head branch of a pull request of this repository that merged into the default branch: `lets-go` SHALL run `gh pr edit <story-pr> --base <default>`, by the pull request's number, rebase nothing, and the story SHALL not be stacked. Its line SHALL have no `, stacked on`. This holds even when the merged pull request's story is still one of the epic's stories, because it merged during the epic run.
- Otherwise, the base is the branch of a met story, as *An epic run counts a blocker as met when its story's pull request is ready* says: the story SHALL stay stacked on that story, as `<blocker>`, with that story's branch and pull request. Its step prompts SHALL hold the `## Stack` section, as *A stacked story's pull request targets its blocker's branch* says, and its line SHALL end `, stacked on #<blocker>`.
- Any other base SHALL be left as it is, and the story SHALL not be stacked.

When the started story has no pull request and an open blocker, *An epic run stacks a story on its met blocker* SHALL decide its stack. When its pull request merged or was closed during the epic run, the `lets go request` that *Check the issue* runs for the story SHALL stop it with `merged`, `reshaped` or `rejected`, before *Take up a started story*, and the stop SHALL end only that story's run, as *A stop in an epic run* says. Restacking a story after a lower pull request changes in review is out of scope.

#### Scenario: A resumed story stacked on an open story
- **WHEN** the epic run resumes #281, whose draft pull request #292 has the base `epic-run-stacks`, and #280's pull request #291 from `epic-run-stacks` is open and ready for review
- **THEN** each step prompt of #281 holds a `## Stack` section naming #280, `epic-run-stacks` and #291, and #281's line ends `, stacked on #280`

#### Scenario: A resumed story whose blocker has merged
- **WHEN** the epic run resumes #281, whose draft pull request #292 has the base `epic-run-stacks`, #280 is closed, and #291 from `epic-run-stacks` has merged into the default branch
- **THEN** `lets-go` runs `gh pr edit 292 --base <default>` before the walk, rebases nothing, no step prompt of #281 holds a `## Stack` section, and #281's line has no `, stacked on`

#### Scenario: A resumed story whose blocker merged during the epic run
- **WHEN** the epic run started with #280 open and its pull request #291 from `epic-run-stacks` ready for review, #291 then merged into the default branch while the run built another story, and the run resumes #281, whose draft pull request #292 has the base `epic-run-stacks`
- **THEN** `lets-go` runs `gh pr edit 292 --base <default>` before the walk, and no step prompt of #281 holds a `## Stack` section

#### Scenario: A resumed story whose own pull request merged during the epic run
- **WHEN** the epic run started with #281's pull request #292 open, #292 then merged while the run built another story, and the epic run picks #281
- **THEN** the `lets go request` of *Check the issue* for #281 stops with `merged`, `lets-go` runs no *Take up a started story* for #281, and the stop ends only #281's run

#### Scenario: A resumed story on the default branch
- **WHEN** the epic run resumes #282, whose draft pull request has the default branch as its base
- **THEN** `lets-go` edits no base, and no step prompt of #282 holds a `## Stack` section

## REMOVED Requirements

### Requirement: An entry table says where the run goes after the request
**Reason**: `lets go request` now decides the six cells of that table, from the checkout and the request, as the `go-request` capability says. *Read the request* keeps only a table of the command's results.
**Migration**: Read *The entry table acts on the result of lets go request*, in this spec, for what the skill does with each result, and the `go-request` capability for how the command decides it.
