<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## MODIFIED Requirements

### Requirement: The prose holds the fixed lines the tests check
`skills/lets-go/SKILL.md`, or a file in `skills/lets-go/references/`, SHALL hold each of these strings, exactly as written: they are lines `lets-go` prints, commands it runs, and names, paths and markers that its steps and other skills read. A string may wrap across lines. `## Placeholders` SHALL be in `SKILL.md` itself, as *Each placeholder in lets-go names one thing* says:

- `Skipped shape: #<i>'s packet is complete, last edited <date>.`
- `Skipped shape: #<i>'s packet is complete; the backlog gives no edit date.`
- `Done shape: <date>. <evidence>`
- `Done plan: <date>. <evidence>`
- `Done review plan: <date>. <evidence>`
- `Done build: <date>. <evidence>`
- `Done review build: <date>. <evidence>`
- `Skipped plan: the plan is ready, tasks.md committed <date> (<sha>).`
- `Skipped review plan: not in the lets-minimal route.`
- `Skipped review plan: the Plan review in pull request #<pr> says <verdict> for <sha>, committed <date>.`
- `Skipped build: every task is ticked, last task commit <date> (<sha>).`
- `Skipped review build: archived <date> (<sha>); pull request #<pr> is ready for review.`
- `Records disagree:`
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
- `Mark these open issues as discovery parents: <list>?`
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

Below, the skill means `SKILL.md` together with its reference files. The skill SHALL not hold `review.md`, `VERDICT:`, `#152 adds`, `#153 adds` or `#154 adds`. The skill SHALL not say that `lets-go` takes chores only, or that `lets-go` needs an issue number on the default branch. The skill SHALL not say that review plan runs inside plan or inside build, or that `lets-go` reuses the `lets-build` skill. The skill SHALL not hold `Done review plan: the Plan review` or `with a Code review section`. The skill SHALL not hold the in-progress-only discovery query `gh issue list --state open --search '"Discovery status: in-progress" in:body' --json number,title,body`, which matches no parent during Finalize, and SHALL not hold the old parent query `gh issue list --state open --limit 500 --search '"Input:" in:body' --json number,title,body`, which stopped at 500 issues. The skill SHALL not say that a too-large idea ends the shape step with a `failed` report. The skill SHALL not hold `the first ready story under`, and SHALL have no heading *Pick the first ready story*. The skill SHALL not hold `--diff-filter` or `--format=%as`, and SHALL have no heading *Read the records*: `lets go records` makes those reads. The skill SHALL not hold `openspec instructions apply`, `isDraft,body`, `git merge-base --is-ancestor <sha>` or `git show`, because `lets go records` makes the done tests' reads too. The skill SHALL not hold `idea-<slug>` or `<slug>`, and SHALL have no heading *The shape step's name*: the `go-shape-name` capability holds the naming rule. The README's `lets-go` section SHALL not say that an idea too large for one issue stops the run, or that review plan runs inside build.

#### Scenario: The fixed lines
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds every string this requirement lists, and does not find `review.md`, `VERDICT:`, `#152 adds`, `#153 adds`, `#154 adds`, `reuses the \`lets-build\` skill`, `runs inside build`, `Done review plan: the Plan review` or `with a Code review section`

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
- **WHEN** an edit changes the step table's header from `| Step | Skill | Done when | Record | Skip line |`
- **THEN** the edit breaks no part of this requirement, because the header is not one of the fixed lines

#### Scenario: The slug rule is gone
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `lets go shape-name --issue <i>` and `lets go shape-name --idea`, does not find `idea-<slug>`, `<slug>` or `Join the first five words`, and no heading is `The shape step's name`

### Requirement: A stopped discovery resumes from its parent issue
A discovery can stop between rounds, or during Finalize. Finalize removes the parent's status line before it asks its own questions, so a stop during Finalize leaves a parent with no status line. To find an input's discovery, `lets-go` SHALL list the open discovery parents with `lets backlog parents`, the command `lets-shape` runs, and keep each entry of its `parents` field whose `Input:` line, read from its `body` field, names this input: the idea word for word for an idea, and `#<i>` or the issue's URL for an issue. When the input is an issue `#<i>` that is itself in that list, `lets-go` SHALL keep it too, whatever its `Input:` line names, as `lets-shape` does. A kept parent SHALL be this input's discovery when it says `Discovery status: in-progress`. It SHALL also be this input's discovery when it has no status line and an earlier shape round of this input left answers: `.workspace/lets-go/<shape-name>-shape-answers.yaml` holds at least one pair other than the answer to the marking question, `Mark these open issues as discovery parents: <list>?`. That pair settles only the marking question, and SHALL never count as a sign that a round ran. A parent in neither state, such as an open epic whose discovery finished, SHALL NOT be this input's discovery. An entry of the `unmarked` field SHALL never be this input's discovery.

When the `unmarked` field is not empty, `lets-go` SHALL first ask the user the question that `lets-shape` asks, `Mark these open issues as discovery parents: <list>?`, built the same way, with no recommendation, at `auto` as at `ask`. It SHALL ask it at most once in a run. On a yes, it SHALL run `lets backlog edit <i> --discovery-parent` for each entry, in order, then run `lets backlog parents` again and use that result; when an edit returns `result: failed`, it SHALL stop, as *A backlog error stops the run* says, and name each entry it has not marked. On a no, it SHALL mark nothing, and SHALL write nothing during the lookup. When the run then runs a shape step, it SHALL write the question and the answer `no` to that step's answers file, `.workspace/lets-go/<shape-name>-shape-answers.yaml`, before the step starts, so the step does not ask it again. The lookup compares when answers files changed, so a write during it could make an older round look like the last one.

An epic that discovery filed from another input names that input in its `Input:` line: an idea, or an issue `#<n>` that discovery split. A stop during Finalize leaves that input's answers, not the epic's. So when the input is an issue `#<i>` kept because it is itself in the list, its `Input:` line names another input, and it has no status line, `lets-go` SHALL also look for the answers of that named input: `.workspace/lets-go/<shape-name>-shape-answers.yaml` holds at least one pair other than the marking question's, where `<shape-name>` is the `name` that `lets go shape-name` prints for that input: with `--idea` and the idea, or with `--issue <n>` for `#<n>` and for an issue's URL that ends in `/issues/<n>`: `lets-go` SHALL pass the number, never the URL. When it finds them, the epic SHALL be this input's discovery, and the lookup SHALL return with it the named input, whose shape round the shape step resumes. When the epic's own answers, `.workspace/lets-go/issue-<i>-shape-answers.yaml`, also make it this input's discovery, `lets-go` SHALL take the answers file that changed last, and return the input whose answers they are: the round that stopped last is the one to resume. Otherwise the lookup SHALL return each discovery with this input. `lets-go` SHALL read no other file and run no other query for this. The answers file exists only on the machine where that round ran: on another machine, the lookup SHALL find no discovery for that epic.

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

#### Scenario: Older parents, and a yes
- **WHEN** the user runs `lets-go rewrite the backlog around a plugin model`, and `lets backlog parents` lists #52 in its `unmarked` field, whose `Input:` line names that idea and whose body says `Discovery status: in-progress`
- **THEN** `lets-go` asks `Mark these open issues as discovery parents: #52 <title>?`; on a yes it runs `lets backlog edit 52 --discovery-parent`, reads `lets backlog parents` again, and says a discovery of this idea is in progress at #52

#### Scenario: Older parents, and a no
- **WHEN** `lets backlog parents` lists #52 in its `unmarked` field, and the user says no to the marking question
- **THEN** `lets-go` marks nothing, does not take #52 as the input's discovery, and writes the question with the answer `no` to the shape step's answers file

#### Scenario: A no does not change which round resumes
- **WHEN** the lookup runs for `#190`, the open parent #190 has `Input: rewrite the backlog around a plugin model` and no status line, `.workspace/lets-go/issue-190-shape-answers.yaml` and `.workspace/lets-go/idea-rewrite-the-backlog-around-a-9f0acd9e-shape-answers.yaml` each hold a pair other than the marking question's, the idea's file changed last, and the user says no to the marking question
- **THEN** `lets-go` writes nothing to either file during the lookup, returns #190 with the idea `rewrite the backlog around a plugin model` as the input whose round resumes, and writes the question with the answer `no` to the idea's answers file before that shape step starts

#### Scenario: Only the marking answer
- **WHEN** the marked open epic `Epic: plugin backlog` has `Input: rewrite the backlog around a plugin model` and no status line, `.workspace/lets-go/idea-rewrite-the-backlog-around-a-9f0acd9e-shape-answers.yaml` holds only the marking question answered `no`, and the user runs `lets-go rewrite the backlog around a plugin model`
- **THEN** `lets-go` does not say a discovery is in progress, and runs the title search as usual

#### Scenario: The parent list fails
- **WHEN** the user runs `lets-go rewrite the backlog around a plugin model`, and `lets backlog parents` returns `"error": "backend-failed"`
- **THEN** `lets-go` shows the error's message and stops, as *A backlog error stops the run* says, and runs no title search and no shape step

### Requirement: lets-go reads and claims the backlog only through lets backlog
`lets-go` SHALL read the ready issues with `lets backlog ready`, read an issue with `lets backlog item <i>`, read an issue's comment thread with `lets backlog thread <i>`, through the *Issue comments* reference, search titles with `lets backlog find`, claim with `lets backlog claim <i>` and release with `lets backlog release <i>`. It SHALL run no `gh project` command and no Project query. It SHALL run no `gh api graphql` thread query and no `gh issue view <i> --json createdAt`: the creation date comes from `lets backlog thread <i>`. It SHALL list the discovery parents with `lets backlog parents`, and mark an older parent only with `lets backlog edit <i> --discovery-parent` on the user's yes, for *A stopped discovery resumes from its parent issue*, and SHALL run no `gh issue` and no `gh label` command. Pull request reads and edits stay as `gh pr` commands.

#### Scenario: No backlog gh in the skill
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds no `gh project`, no `projectsV2`, no `--add-assignee`, no `--remove-assignee`, no `gh issue` and no `gh label`, and finds `lets backlog ready`, `lets backlog item <i>`, `lets backlog find`, `lets backlog claim <i>`, `lets backlog release <i>` and `lets backlog parents`

#### Scenario: Why no shaped story is ready
- **WHEN** a shape step files #190 with the stories #191 and #192 in one wave, the epic run on #190 runs `lets backlog ready --only 191,192`, which returns no issues, and `lets backlog item 191` returns `"assignees": ["octocat"]`
- **THEN** the epic run settles #191 with `#191 <story-name>: not built, assigned to octocat`

#### Scenario: An epic's sub-issues
- **WHEN** the user runs `lets-go` for #52, and `lets backlog item 52` returns Kind Epic and `subIssues` #136 and #137
- **THEN** `lets-go` says that an epic is built through its stories, lists #136 and #137, and runs no other command to find them

#### Scenario: The parent's Shared decisions
- **WHEN** `lets-go` confirms the packet of a Story whose parent is #52
- **THEN** it reads the parent's **Shared decisions** from the `parent` that `lets backlog item <i>` returned, and runs no `gh issue view 52`
