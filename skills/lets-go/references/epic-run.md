# Epic run

Read this file only in an epic run: a run of `lets-go` whose issue is
an epic.

An epic run first sorts its stories into waves and prints them, with
why each story waits. It then builds the stories of one wave at the
same time, each in a git worktree of its own, and starts the next wave
once every story of this one is settled. Each story ends at a pull
request ready for review, and the epic run ends with one line per
story. The epic run routes each story, and claims it and creates or
reuses its worktree with `lets go enter`, and its own checkout stays
where it is. A
child `lets-go` session then walks the story's steps in its worktree,
in the background, so the epic run's context grows by a few lines per
story. When no child session can start, the epic run walks the story's
steps in its own session, once the wave's children have ended.
[Check the issue](../SKILL.md#check-the-issue) sends an epic here only
when it has open stories.

## Run the epic

`#<parent>` is the epic. Its stories are its open sub-issues when the
epic run starts, in the epic's order. They stay the same set for the
whole epic run: a sub-issue added or closed during the run does not
change it. Claim nothing on the epic, and create no branch for it. The
epic run claims each story it builds, as for any picked issue.

The epic run keeps its record through its epic calls, one for each
event of the run, from the first one in action 1. Each call prints one
JSON line. When it returns, print each line of its `print` key as it
is, in order: the waves, the `Picked` and `Resumed` lines and every
story's line come from there.
When a call exits 1, 2 or 4, act as
[Backlog errors](../SKILL.md#backlog-errors) says: it ends the epic
run.

1. **Start the epic run,** the first time the run reaches this part.
   Write `.workspace/lets-go/epic-<parent>-children.txt` afresh, empty,
   so that no child of an earlier epic run mixes into this one. It
   lists each child this run waits for, as
   [Wait for the wave](#wait-for-the-wave) says. Then start the
   record, which settles each story an earlier run finished and sorts
   the rest into waves:

   ```bash
   mkdir -p .workspace/lets-go
   : > .workspace/lets-go/epic-<parent>-children.txt
   lets go epic start <parent>
   ```

   Print its `print`. Each entry of its `base-moves` key is a story
   whose pull request targets the branch of a blocker that has merged
   into the default branch. For each entry, in order, `<story>` is its
   `key` and `<story-pr>` its `pull-request`. Move the pull request to
   the default branch, and rebase nothing: only its target changes.

   ```bash
   gh pr edit <story-pr> --base <default>
   ```

   When the edit succeeds, run
   `lets go epic settle <parent> <story> --done`. When it fails, say
   which pull request's base could not be moved, with gh's error, and
   run `lets go epic settle <parent> <story> --stopped '<reason>'`,
   where the reason is gh's error, quoted as
   [A stop in an epic run](#a-stop-in-an-epic-run) says. Print the
   `print` of each settle.

   Then, when the `then` of the first call is `end`, every story is
   settled: go to [End of the run](../SKILL.md#end-of-the-run), once you
   have [reported the maps' edits](#report-the-maps-edits). Otherwise
   go on to *Pick the next story*.
2. **Settle the story whose run ended,** when the run comes back to
   this part from [Wait for the wave](#wait-for-the-wave), or from
   [Give out the work](../SKILL.md#give-out-the-work) after this
   session walked the story's steps. `<path>` is the story's worktree.
   Run this part in the epic run's own checkout, not in `<path>`: the
   epic run's files in `.workspace/lets-go/` are there, and Git cannot
   remove the worktree it runs in.

   After a walk in this session, the story's pull request is ready for
   review. Run
   `lets go epic settle <parent> <story> --done --worktree <path>`.
   After a child session, run
   `lets go epic settle <parent> <story> --child <exit> --worktree <path>`,
   where `<exit>` is the exit code that `lets delegate step wait` gave
   for the child. The call reads the child's report and meta file, and
   removes the worktree of a story whose pull request is ready for
   review. Exit 3 is not settled here:
   [Wait for the wave](#wait-for-the-wave) keeps the story, walks its
   steps in this session once no child runs, and the run comes back
   here when that walk ends.

   Print the call's `print`: the story's line, then the line of each
   story that depends on it, when the story did not finish. Remove the
   story's line from the children file, as
   [Settle a story](#settle-a-story) says, and start no child session
   again for it in this run. Then go back to
   [Wait for the wave](#wait-for-the-wave).

   After a lost claim, the run comes back from
   [Enter the branch](../SKILL.md#enter-the-branch), which has settled
   the story already: go on to the next step.

   After a stop in a story run, the run comes back from
   [A stop in an epic run](#a-stop-in-an-epic-run), which has settled
   the story and its dependents, and says where the run goes on.
3. **Pick the next story.** Run this before each pick, and print its
   `print`: the waves on the first call, and the line of each story it
   settles.

   ```bash
   lets go epic next <parent>
   ```

   Act on its `then`:
   - **`pick`:** its `candidates` key holds the only candidates, in
     its order: the stories of the current wave that can start now.
     Run the third case, `next`, of
     [Find the source of demand](../SKILL.md#find-the-source-of-demand)
     on them: check the prerequisite, run `lets go request` and confirm
     the packet of each, as `next` does, with each candidate as `<i>`
     while you check it. A candidate's `stop`, such as `blocked`, waits
     for the pick. For
     each candidate it skips, run
     `lets go epic skipped <parent> <i> --why packet` for a packet that
     is not complete, or with `--why glossary` for an unresolved
     prerequisite. When every candidate is skipped, run
     `lets go epic next <parent>` again.

     For the candidate it picks, run
     `lets go epic picked <parent> <i>` first, and print its `print`:
     the `Picked` line, or the `Resumed` line for a story an earlier
     run started. That story is `<i>`, and `<story>` until it is
     settled. Go on from the blocker read in
     [Check the issue](../SKILL.md#check-the-issue) with it and the
     result of its `lets go request`, as for an issue number. The story runs through
     [Check the issue](../SKILL.md#check-the-issue),
     [Route](../SKILL.md#route),
     [Enter the branch](../SKILL.md#enter-the-branch) and
     [Set the question mode](../SKILL.md#set-the-question-mode) in this
     session, then [Start the story run](#start-the-story-run), which
     starts the story's steps in a child session, and comes back to
     *Pick the next story*. The epic run picks the next story at once,
     so the stories of one wave run at the same time.
   - **`wait`:** the call has settled each story of the current wave
     that did not start. Go to [Wait for the wave](#wait-for-the-wave).
   - **`end`:** every story is settled. Go to
     [End of the run](../SKILL.md#end-of-the-run), once you have
     [reported the maps' edits](#report-the-maps-edits).

Next: [Check the issue](../SKILL.md#check-the-issue), with the story the
epic run picked; [End of the run](../SKILL.md#end-of-the-run) when no
story is left.

### Settle a story

A story is settled once an epic call, such as `lets go epic settle`,
has given it its line.
The epic run writes no line itself: it prints the call's `print` as it
is, when the call returns, so each line comes before the next `Picked`
or `Resumed` line. When the children file lists a settled story, remove
the story's line from it, so no wait names its child again:

```bash
grep -v '^<story> ' .workspace/lets-go/epic-<parent>-children.txt > .workspace/lets-go/epic-<parent>-children.new
mv .workspace/lets-go/epic-<parent>-children.new .workspace/lets-go/epic-<parent>-children.txt
```

### Wait for the wave

*Pick the next story* runs this once `lets go epic next` has given
`then: wait`, and so has settled the stories of the wave that did not
start. It waits for the
children [Start the story run](#start-the-story-run) started for the
current wave, and acts on each one as it ends, one at a time.
`.workspace/lets-go/epic-<parent>-children.txt` lists them, one line
each: `<i> <name> running` while the child runs, and `<i> <name> walk`
for a story whose child could not start, which this session walks.

1. While the file lists a child as `running`, wait for the next one to
   end: run
   `lets delegate step wait --timeout-minutes 5 --name <name>-story`,
   with one `--name <name>-story` for each child the file lists as
   `running`, in the file's order, such as:

   ```bash
   lets delegate step wait --timeout-minutes 5 --name epic-run-stacks-story --name epic-run-failures-story
   ```

   The 5-minute limit makes the command return before an agent host
   stops a long command. On a host that lets a command set its own time
   limit, give the command more than 5 minutes, such as 6.

   On exit 0, it prints one JSON line, `{"name","exit"}`: the child that
   ended first, and the exit code its `lets delegate step run` gave.
   The story whose `<name>-story` it names is `<i>` and `<story>` from
   here on. Take its `<path>`, and its `## Stack` section when it has
   one, from its story prompt,
   `.workspace/lets-go/<name>-story-prompt.md`: later picks have set
   them for other stories since. Read its report in
   `.workspace/lets-go/<name>-story-report.json`, and act on it:
   - **Exit 0, with a `needs-input` report:** go to
     [Relay a story run's questions](#relay-a-story-runs-questions).
     It starts the child again, and comes back here. The other children
     keep running meanwhile.
   - **Exit 3:** no child session could start for the story. Keep it
     for a walk in this session, and settle nothing: move its line to
     the end of the file as `<i> <name> walk`, so the walks keep the
     order the children ended in.

     ```bash
     grep -v '^<i> ' .workspace/lets-go/epic-<parent>-children.txt > .workspace/lets-go/epic-<parent>-children.new
     echo '<i> <name> walk' >> .workspace/lets-go/epic-<parent>-children.new
     mv .workspace/lets-go/epic-<parent>-children.new .workspace/lets-go/epic-<parent>-children.txt
     ```

   - **Any other:** go to *Settle the story whose run ended*, in
     [Run the epic](#run-the-epic), which settles the story from its
     report and meta file, and comes back here.

   On any other exit of `lets delegate step wait` itself:
   - **6:** run the same command again. No child ended in 5 minutes,
     and each still runs. Settle nothing.
   - **Any other:** the epic run cannot wait for its children. Say the
     command's error, and name each child the file lists as `running`,
     with its worktree: the children go on running, and their reports
     stay in their report files. Run `lets go epic lines <parent>`, and
     print its `print`, as [End of the run](../SKILL.md#end-of-the-run)
     does. Then stop.
2. Once no child runs, walk each story the file lists as `walk`, one at
   a time, in the file's order. For each one, print:

   ```text
   No child session could start for #<i>, so this session walks its steps.
   ```

   Take the story's `<schema>`, `<route line>` and `<mode>`, and its
   `## Stack` section when it has one, from its story prompt,
   `.workspace/lets-go/<name>-story-prompt.md`, as
   [Take up the story run](story-run.md#take-up-the-story-run) does.
   Then walk the story's steps in this session, from
   [Give out the work](../SKILL.md#give-out-the-work), with
   `<path>` as the repository root: run each of the walk's commands
   from `<path>`. When the child that ended with exit 3 had been started
   again by
   [Relay a story run's questions](#relay-a-story-runs-questions), give
   its relayed answers to the step that asked first, as that section
   says. Each step runs as
   [Run a step](../SKILL.md#run-a-step) says: in a fresh session, or in
   a subagent on that step's own exit 3. The saved prompt names no
   checkout, so when a step runs in a subagent, tell the subagent that
   its checkout is `<path>`: it reads and writes files only there, and
   runs every command there. Run no subagent with the story
   prompt, even when the meta file names a saved prompt: a subagent
   cannot give each step a fresh session. When the walk ends, come back
   to the epic run's own checkout for every later command, and the run
   goes to *Settle the story whose run ended*, in
   [Run the epic](#run-the-epic), which settles the story and comes
   back here.
3. Once no child runs and the file lists no `walk` story, the current
   wave is settled. Go back to *Pick the next story*, in
   [Run the epic](#run-the-epic): `lets go epic next` picks from the
   next wave that holds a story not settled yet, or gives `then: end`.

### Report the maps' edits

Discovery's edits to the maps reach a pull request only through the
first story the epic run claims, as
[Commit the map in an epic run](shape.md#commit-the-map-in-an-epic-run)
says. Run this before [End of the run](../SKILL.md#end-of-the-run)
whenever a shape step ran in this run. Otherwise skip it. The edits are
still in the epic run's checkout when the epic run claimed no story, or
a story it claimed stopped before its map commit. When that commit
succeeded, the status command lists nothing.

Run the status command of
[Commit the map in an epic run](shape.md#commit-the-map-in-an-epic-run)
in the epic run's own checkout. When it lists a path, name each one,
and say that they hold the discovery's edits, uncommitted in the epic
run's checkout. Say to commit or discard them before the next run,
because the next run stops on them. This is what
[Name the maps' edits](shape.md#name-the-maps-edits) says
for a run that stops after discovery and before
`lets go enter`: the discovery has finished, so no later run
resumes it.

## Start the story run

In an epic run,
[Set the question mode](../SKILL.md#set-the-question-mode) sends the
story that [Run the epic](#run-the-epic) picked to this section, once
it has set `<mode>`, with the story's branch `<name>` checked out in its
worktree `<path>`. This section starts the story's steps in a child
`lets-go` session, in the background, and goes back to
[Run the epic](#run-the-epic) without waiting for the child. The child
works only in `<path>`, so the children of a wave never write in the
same checkout. The epic run's own files for the story, its prompt,
answers, report and meta files, stay in this checkout.

1. **Write the story prompt.** From the repo root, run
   `lets go step-prompt --for story` with the story's values, and send
   its stdout to `.workspace/lets-go/<name>-story-prompt.md` in this
   checkout, through a new file that moves into place only when the
   command exits 0, as [Run a step](../SKILL.md#run-a-step) does. Quote each value for the shell, as
   [Run a step](../SKILL.md#run-a-step) says. `<schema>`,
   `<route line>` and `<mode>` are the ones
   [Enter the branch](../SKILL.md#enter-the-branch),
   [Route](../SKILL.md#route) and
   [Set the question mode](../SKILL.md#set-the-question-mode) set for
   the story.

   ```bash
   lets go step-prompt --for story --name '<name>' --issue '<i>' \
     --issue-url '<issue-url>' --parent '<parent>' --checkout '<path>' \
     --schema '<schema>' --route '<route line>' --questions <mode> \
     > .workspace/lets-go/<name>-story-prompt.md.new &&
     mv .workspace/lets-go/<name>-story-prompt.md.new .workspace/lets-go/<name>-story-prompt.md
   ```

   For a stacked story only, add
   `--blocker '<blocker>' --blocker-branch '<blocker-branch>' --blocker-pr '<blocker-pr>'`,
   with the same values as the story's step prompts, so that the story
   prompt holds the same `## Stack` section. For a story that is not
   stacked, pass none of the three, and the story prompt holds no
   `## Stack` section. If the command exits non-zero, remove
   `.workspace/lets-go/<name>-story-prompt.md.new`, show the user the
   command's stderr, and stop, as
   [A stop in an epic run](#a-stop-in-an-epic-run) says: the story's
   reason is its stderr.

2. **Clear the story's answers and rounds,** so that the story run
   starts with no answers and no counted rounds. The answers file is in
   this checkout. The child keeps its rounds files in the worktree,
   which matters for a worktree an earlier run kept. Do this only
   before the story's first child session in this run, never when
   [Relay a story run's questions](#relay-a-story-runs-questions)
   starts the child again.

   ```bash
   rm -f .workspace/lets-go/<name>-story-answers.yaml \
     <path>/.workspace/lets-go/<name>-plan-rounds.txt \
     <path>/.workspace/lets-go/<name>-review-plan-rounds.txt \
     <path>/.workspace/lets-go/<name>-build-contracts-rounds.txt \
     <path>/.workspace/lets-go/<name>-test-rounds.txt \
     <path>/.workspace/lets-go/<name>-build-rounds.txt \
     <path>/.workspace/lets-go/<name>-review-build-rounds.txt
   ```

3. **Get the story run's models** from the `lets-choose-model` skill
   ([its file](../../lets-choose-model/SKILL.md)), for `--for story`,
   naming no author family, as [Run a step](../SKILL.md#run-a-step)
   gets a step's. The guidance it reads comes from
   `delegate.story.guidance` in the `lets` config. Give it the model the
   user allowed for this story's run, when the user allowed one in this
   session. Act on its result:
   - **`ranked`:** start the child with its models, as the next action
     says.
   - **`none-listed`:** pass your own family as the one model.
   - **`failed`:** show the user the stderr it carries, and stop, as
     [A stop in an epic run](#a-stop-in-an-epic-run) says: the story's
     reason is that stderr.
   - **`none-allowed`:** put the skill's question to the user, with
     `#<i>: ` before it, as for the questions you relay, at either
     question mode: it carries no recommendation. Wait for the answer,
     and start no child before it. Then get the models from the skill
     again, giving it the model the user allowed. When it returns
     `none-allowed` again, the answer named no listed model: put its
     new question, which names the rejected answer, to the user the
     same way, and wait again. The answer holds for this story's run in
     this session, so [Relay a story run's
     questions](#relay-a-story-runs-questions) gives the skill the same
     model, and does not ask again. Write it to no file and change no
     config.
4. **Start the child,** with one `--model` per ranked option, best
   first. Before it, print the assignment line, as
   [Run a step](../SKILL.md#run-a-step) says, with `story #<i>` as
   `<assignment>`, `<name>-story` as `<session>` and `story` as `<for>`:

   ```bash
   lets delegate step start --for story --name <name>-story \
     --checkout <path> \
     --prompt-file .workspace/lets-go/<name>-story-prompt.md \
     --report-file .workspace/lets-go/<name>-story-report.json \
     --meta-file .workspace/lets-go/<name>-story-meta.txt \
     --effort high --model <first> --model <second>
   ```

   It starts the child in the background, prints one JSON line with the
   child's name and process id, and returns at once. When the child
   ends, its report is in the report file, and its record line or its
   error in the meta file. If the command exits non-zero, show the user
   its stderr, and stop, as
   [A stop in an epic run](#a-stop-in-an-epic-run) says: the story's
   reason is its stderr. Otherwise list the child as running:

   ```bash
   echo '<i> <name> running' >> .workspace/lets-go/epic-<parent>-children.txt
   ```

   A story run may take up to 600 minutes. The epic run prints none of
   the child's `Skipped`, `Done`, `Failed` or `Assigning` lines: they
   stay in the child session, which is kept when it does not finish. The
   user sees only the epic run's own lines: the `Picked` or `Resumed`
   lines, the `Stacks on` lines, the `Questions` lines, the questions it
   relays and their answers, the `Assigning` line of each story run it
   starts, and the stories' lines.
5. **Go back to [Run the epic](#run-the-epic),** which picks the next
   story at once, without waiting for the child.
   [Wait for the wave](#wait-for-the-wave) acts on the child once it
   ends.

## Relay a story run's questions

[Wait for the wave](#wait-for-the-wave) runs this section when a child's
report is `needs-input`. The child answers no question itself. This
session applies `<mode>` to each one, and starts the child again with
the answers. The child gives them to the step that asked. `<mode>` is
the story's, as its story prompt,
`.workspace/lets-go/<name>-story-prompt.md`, says.

Relay one report at a time, in the order `lets delegate step wait`
names the children: finish this report, and start its child again,
before you act on another child's report. The other children keep
running meanwhile, and a child that ends meanwhile is named by a later
wait.

1. Go through the report's questions, in its order. Several stories can
   ask at once, so each time you ask the user a question, or say how
   you answered it, put `#<i>: ` before it, such as
   `#286: Which schema?`.
   - **A question whose `ask` is `true`:** the child's step has asked
     for input five times already in this story run. Ask the user that
     question, whatever `<mode>` is, with its `recommendation` as the
     suggested answer. Write the answer as the user gave it, with no
     marker. Before the first such question of the report, print the
     `Questions` line that
     [Relay the questions](../SKILL.md#relay-the-questions) prints from
     a step's sixth `needs-input` report.
   - **Any other question:** relay it as `<mode>` says, as
     [Relay the questions](../SKILL.md#relay-the-questions) does. At
     `auto`, a question with a `recommendation` takes it as the answer,
     with the marker that section writes, and a question without one
     goes to the user. At `ask`, every question goes to the user.
2. Write this report's pairs, in order, to
   `.workspace/lets-go/<name>-story-answers.yaml`, replacing what it
   held, in the format
   [Relay the questions](../SKILL.md#relay-the-questions) writes. The
   file holds only the answers to the report the child just gave: the
   child keeps the earlier answers in each step's own answers file.
   Write the child's questions as the child gave them, without the
   `#<i>: ` before them.
3. Start the child again. First get the models again, as action 3 of
   [Start the story run](#start-the-story-run) says, giving the
   `lets-choose-model` skill the model the user allowed for this story's
   run, if any, so the user is not asked again. Print the assignment
   line, as [Run a step](../SKILL.md#run-a-step) says, with `story #<i>`
   as `<assignment>`. Then start it with the same prompt file and
   `--answers-file .workspace/lets-go/<name>-story-answers.yaml` added:

   ```bash
   lets delegate step start --for story --name <name>-story \
     --checkout <path> \
     --prompt-file .workspace/lets-go/<name>-story-prompt.md \
     --report-file .workspace/lets-go/<name>-story-report.json \
     --meta-file .workspace/lets-go/<name>-story-meta.txt \
     --answers-file .workspace/lets-go/<name>-story-answers.yaml \
     --effort high --model <first> --model <second>
   ```

   Write the story prompt only once: do not write it again here.
   Remove neither the story's answers file nor its rounds files: the
   child counts each step's rounds in its rounds files. If the command
   exits non-zero, show the user its stderr, and stop, as
   [A stop in an epic run](#a-stop-in-an-epic-run) says: the story's
   reason is its stderr. Otherwise the story keeps its `running` line
   in the children file. Then go back to
   [Wait for the wave](#wait-for-the-wave).

   When [Wait for the wave](#wait-for-the-wave) later names this child
   with exit 3, no child gave these answers to the step that asked, so
   this session does, at the start of the story's walk. At the
   first entry of the `steps` key whose `done` is `false`, check and append them as the
   first two actions of
   [Give the answers to the step](story-run.md#give-the-answers-to-the-step)
   say, with the pairs of `.workspace/lets-go/<name>-story-answers.yaml`
   in place of the `## Answers` section. That file is in this checkout,
   not in `<path>`, so read it from here while the walk runs from
   `<path>`. When the check fails, the
   story's run stops with its reason, as
   [A stop in an epic run](#a-stop-in-an-epic-run) says. Otherwise the
   walk runs that step with its answers file, as
   [Run a step](../SKILL.md#run-a-step) says. The step's count of
   `needs-input` reports in
   [Relay the questions](../SKILL.md#relay-the-questions) starts from
   the lines in its `.workspace/lets-go/<session>-rounds.txt` in
   `<path>`, not from none.

## Read a pull request's base

[Take up a started story](#take-up-a-started-story) runs this procedure
for a resumed story's open pull request. It says whether the pull request
stacks the story on another story, and moves the pull request off the
branch of a blocker that has merged. `<story>` is the story,
`<story-name>` its change name, `<story-pr>` its pull request's
`number`, and `<pr-base>` its pull request's `baseRefName`. The caller
read them from this repository's pull requests, with the forks dropped.
Apply the first of these rules that matches:

1. **`<pr-base>` is `<default>`:** the story is not stacked. Return
   `not-stacked`.
2. **`<pr-base>` is the head branch of a pull request of this
   repository that merged into the default branch:** read the merged
   pull requests from that branch:

   ```bash
   gh pr list --head <pr-base> --state merged --limit 100 --json number,isCrossRepository,baseRefName
   ```

   The rule matches when an entry is one whose `isCrossRepository` is
   `false` and whose `baseRefName` is `<default>`. When none is, go on
   to the next rule. When one is, the blocker has merged: move the pull
   request to the default branch. Rebase nothing: only the pull
   request's target changes.

   ```bash
   gh pr edit <story-pr> --base <default>
   ```

   When the edit fails, return `edit-failed`. Otherwise the story is
   not stacked: return `not-stacked`.

   This rule comes before the next one because the epic's stories are
   the set read at the start: a blocker whose pull request merged
   during the epic run is still one of them, but its work is on the
   default branch.
3. **`<pr-base>` is the change name of an open story of the epic, in
   this repository,** other than `<story>`: the pull request stacks the
   story on that story. `<blocker>` is that story, and
   `<blocker-branch>` is `<pr-base>`. Return `on-story`. A blocker whose
   pull request merged into another story's branch matches here, because
   its issue is still open: its work is not on the default branch yet.
4. **Anything else:** leave the base as it is, and return
   `not-stacked`. A base whose pull request merged into a branch other
   than the default branch is one: moving the pull request to the
   default branch would add commits that are not on it.

It returns one of these results:

- `on-story`: the pull request's base is the branch of another open
  story of the epic. It carries `<blocker>` and `<blocker-branch>`.
- `not-stacked`: the story is not stacked on another story.
- `edit-failed`: the pull request's base could not be moved. It carries
  gh's error.

Return to the part or procedure that ran it, with the result.

## Take up a started story

[Check the issue](../SKILL.md#check-the-issue) runs this procedure in
an epic run, for the story the epic run picked, when its change's branch
exists, here or on `origin`, whether or not the story has an open
blocker. It decides the story's stack from what an earlier run left,
before
[Find the source of demand](../SKILL.md#find-the-source-of-demand)
runs for the story. The story is `<i>` and `<story>`, and `<name>` is
its change name. The open blockers are the entries of the story's
`blockedBy` field, from the blocker read, whose `state` is `OPEN`.

1. Read the story's pull request:

   ```bash
   gh pr list --head <name> --state all --limit 100 --json number,state,baseRefName,isCrossRepository,createdAt
   ```

   Drop each entry whose `isCrossRepository` is `true`: a pull request
   from a fork can share the name. The story's pull request is the entry
   whose `state` is `OPEN`; else the one whose `state` is `MERGED`; else
   the `CLOSED` one with the latest `createdAt`. With no entry left, the
   story has none. When the command fails, return `read-failed`.
2. With an open pull request, one whose `state` is `OPEN`, take the
   story's stack from it. `<pr-base>` is its `baseRefName`. Run no
   [Stack the story](#stack-the-story): the branch holds commits made on
   that base, and another blocker's branch may not contain them.
   `<story-pr>` is its `number`. Run
   [Read a pull request's base](#read-a-pull-requests-base) for the
   story, and act on its result:
   - **`on-story`:** read the open pull requests, and find the met
     stories, as the first action of [Stack the story](#stack-the-story)
     says. When the `<blocker>` it carries is met, the story stays stacked on
     it, with `<blocker-branch>`. `<blocker-pr>` is the number of its
     pull request. Return `stacked`. Otherwise leave the base as it is,
     and return `not-stacked`.
   - **`not-stacked`:** return `not-stacked`.
   - **`edit-failed`:** return `edit-failed`.
3. A pull request whose `state` is `MERGED` or `CLOSED` does not reach
   this procedure, even one that merged or closed during the epic run:
   [Check the issue](../SKILL.md#check-the-issue) stopped it first, on
   the `merged`, `reshaped` or `rejected` stop of the story's
   `lets go request`, and that stop ends only the story's run.
4. With no pull request and an open blocker, run
   [Stack the story](#stack-the-story), and return its result.
5. With no pull request and no open blocker, return `not-stacked`.

It returns one of these results:

- `stacked`: the story stacks on `<blocker>`. It carries `<blocker>`,
  `<blocker-branch>` and `<blocker-pr>`. Its step prompts hold the
  `## Stack` section, and its line ends `, stacked on #<blocker>`.
- `not-stacked`: the story is not stacked. When its pull request's base
  was a merged blocker's branch, the base is now `<default>`.
- `settled` and `fetch-failed`: [Stack the story](#stack-the-story)
  returned it, as that section's list says.
- `edit-failed`:
  [Read a pull request's base](#read-a-pull-requests-base) returned it,
  as that section's list says.
- `read-failed`: the story's pull request could not be read. It carries
  gh's error.

Return to [Check the issue](../SKILL.md#check-the-issue), with the
result.

## Stack the story

[Check the issue](../SKILL.md#check-the-issue) runs this procedure in
an epic run, for the story the epic run picked, when the story has an
open blocker and no change's branch, here or on `origin`.
[Take up a started story](#take-up-a-started-story) runs it too, for a
story whose change's branch exists and has no pull request. For such a
story, `lets go enter` claims nothing: the step prompts'
`## Stack` section has the plan step open its pull request on
`<blocker-branch>`. It decides whether the story stacks on a blocker's
branch, before
[Find the source of demand](../SKILL.md#find-the-source-of-demand) runs
for the story. The open blockers are the entries of the story's
`blockedBy` field, from the blocker read, whose `state` is `OPEN`.

1. Read the open pull requests, and find the met stories. A blocker's
   pull request can have become a draft since `lets go epic next` gave
   the story.

   ```bash
   gh pr list --state open --limit 1000 --json number,url,isDraft,headRefName,isCrossRepository
   ```

   A story of the epic, in this repository, is met when an entry's
   `headRefName` is the story's change name, and that entry's `isDraft`
   and `isCrossRepository` are both `false`. Its change name is the
   part of its title before ` — `, or the whole title when it has none.
   A pull request from a fork can share the name, but its branch is not
   on `origin`, so it is never met. A met story's branch is the entry's
   `headRefName`, and its pull request the entry's `number`.
2. When an open blocker is not met, run
   `lets go epic settle <parent> <story> --blocked`, and print its
   `print`. Its line names each open blocker that is not met. Return
   `settled`.
3. Otherwise every open blocker is met, and its branch is
   `<blocker-branch>`. Fetch each one's branch:

   ```bash
   git fetch origin <blocker-branch>
   ```

   When a fetch fails, return `fetch-failed`.
4. Find the base: the open blocker whose branch contains every other
   open blocker's branch. For each other open blocker, with its branch
   as `<other-branch>`, this command succeeds:

   ```bash
   git merge-base --is-ancestor origin/<other-branch> origin/<blocker-branch>
   ```

   With one open blocker, that blocker is the base. When two blockers'
   branches point at the same commit, the command succeeds both ways:
   the base is the first of them in the epic's order.
5. When no open blocker's branch contains all the others, run
   `lets go epic settle <parent> <story> --on-different-branches`, and
   print its `print`. Return `settled`.
6. With a base, `<blocker>` is the base, `<blocker-branch>` its branch
   and `<blocker-pr>` the number of its pull request. Print:

   ```text
   Stacks on #<blocker>: <blocker-branch>, pull request #<blocker-pr>.
   ```

   The story is stacked on `#<blocker>` until it is settled. Return
   `stacked`.

It returns one of these results:

- `stacked`: the story stacks on the base. It carries `<blocker>`,
  `<blocker-branch>` and `<blocker-pr>`. For a story with no branch,
  `lets go enter --base origin/<blocker-branch>` creates the story's
  branch off it.
- `settled`: `lets go epic settle` gave the story its `not built`
  line. A settle here claims nothing, counts no lost claim and does not
  end the epic run.
- `fetch-failed`: a blocker's branch could not be fetched. It carries
  `<blocker-branch>` and Git's error.

Return to [Check the issue](../SKILL.md#check-the-issue), with the
result.

## A stop in an epic run

While an epic run is on a story, from its `Picked` or `Resumed` line
to its line, a stop ends only that story's run, not the epic run. This
holds the same way for every stop of the parts and procedures the story
runs through, such as a failed step, records that disagree, a pull
request that is merged or closed, a stop of
[Check the prerequisite](glossary-handoff.md#check-the-prerequisite),
a failed claim write, a `lets backlog` error, a `fetch-failed` from
[Stack the story](#stack-the-story), an `edit-failed` or
`read-failed` from [Take up a started story](#take-up-a-started-story),
or a worktree that cannot be created or that has changes that are not
committed, except the lost claim:
[Enter the branch](../SKILL.md#enter-the-branch) settles a lost story,
and goes back to [Run the epic](#run-the-epic). A stop between stories,
such as a failed `lets go epic next`, still ends the epic run, as
[Backlog errors](../SKILL.md#backlog-errors) says. When children of the
wave run at that stop, first start no other story, and walk none: wait
for each child that runs, and settle its story, as
[Wait for the wave](#wait-for-the-wave) says. Ending at once would
leave the children with nobody to answer their questions or read their
reports.

On a stop in a story run, take these actions in order.

1. Do what the stop says first, such as print the `Failed` line and the
   pull request's URL.
2. Settle the story, as [Settle a story](#settle-a-story) says. For a
   failed step, `<step name>` is the step's name in plain words, as its
   `Failed` line names it, such as `review build`. For any other stop, pass `--stopped '<reason>'` in
   place of `--failed` and `--reason`, where the reason is what the
   stop said. Quote each value for the shell, as
   [Run a step](../SKILL.md#run-a-step) says:

   ```bash
   lets go epic settle <parent> <story> --failed '<step name>' --reason '<reason>' --worktree <path>
   ```

   Pass `--worktree <path>` only when the story's worktree exists:
   `<path>` is the `path` key that `lets go enter` printed, on a stop
   too. Pass none when `path` is `null`: the run stopped before the
   worktree existed, such as on a failed claim write, or
   `lets go enter` removed its new worktree when it undid its work. Pass
   none either for a story stopped because its worktree has changes
   that are not committed: its reason names the worktree.

   Print the call's `print`: the story's line, then the line of each
   story that depends on it, which the call settles too. Leave the
   worktree as it is, with any changes that are not committed: they are
   in the story's own worktree, and stop no other story. When the call
   itself fails, do not come back to this section:
   [Backlog errors](../SKILL.md#backlog-errors) says how the epic run
   ends.
3. Go back to where the epic run was: *Pick the next story*, in
   [Run the epic](#run-the-epic), when the stop came before the story's
   child started, or [Wait for the wave](#wait-for-the-wave) when it
   came from a child's report or a walk in this session.
   `lets go epic next` gives none of the stories settled in action 2.
   Run no `git switch`: the epic run's checkout stays where it is.

The epic run retries no failed step: running `lets-go` again on the
failed story's branch carries on, as for any run. The end of the epic
run prints no count of built, failed or skipped stories: the lines are
its summary.
