## Story

#442 assignment-record — lets records which delegate has which assignment, and a new run goes on from it.
https://github.com/sidereal-io/lets-spec/issues/442

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What must the change deliver? | `lets` records each assignment when it starts a session and when the session ends: the delegate, its role, its model, the assignment and its state. One `lets go` command prints the record for a goal. `lets-go` gives no assignment that a running delegate has. A new run reads the record, waits for a delegate that still works, and starts no delegate two times. Git and GitHub still decide which work is done. | Evidence: #442 packet, **Scope** in 1 to 5 |
| D2 | What stays out? | A live view of the team (a Could of #432), and any change to the step records in Git and in the pull request. | Evidence: #442 packet, **Scope** out |
| D3 | Who refuses an assignment that a running delegate has? | `lets` code, when it is asked to start the session. The skill only acts on the result. A test can then check the rule. | Evidence: `AGENTS.md`, *Changes to a skill* |
| D4 | Where does `lets` keep the record, and does GitHub hold it too (#452)? | A file that only `lets` writes, one per goal, in `.workspace/lets-go/` of the checkout where the coordinator runs, as the record of an epic run is (ADR-060: `git rev-parse --show-toplevel`). Not in the main checkout, and not found through the Git common directory: with many worktrees of one repository, one run keeps all its files in its own worktree. `lets` gives each session it starts the record's path with the goal, so a child in its own worktree writes to its coordinator's record. Working state, not a message: not in the backlog or on GitHub in this story; #452 decides what the team posts from it. A run on another machine cannot go on from it; this limit is accepted. | User |
| D5 | Which sessions does the record hold? | Every session that `lets delegate` starts while a `lets-go` run works toward the goal, at any depth: reviewers that a step starts, and the steps of a story run's child, as the glossary's Team says. `lets` passes the goal on to each session it starts, so a nested `lets delegate` call writes to the same record. | Assumption |
| D6 | How does the record get a subagent that the `lets-go` session starts after `lets delegate step run` exits 3? | `lets delegate step run` records the assignment as given to a subagent of the coordinator when it exits 3, and `lets delegate step read` records its end. The skill gets no new command and no new text. | Assumption |
| D7 | When does a delegate count as still running? | While the `lets` process that started it is alive. The record keeps the process's id and its start time, and a reader counts the assignment as running only when the live process with that id has that start time, so a later process that gets the same id does not count. Where the start time cannot be read, the pid check alone decides, as `lets delegate step wait` does today. Revised after plan review round 1 (finding 2). When the process is gone and no end is recorded, the assignment is lost, and a new run may give it again. A subagent assignment with no end is lost once its coordinator session has ended. A resolver session that outlives its `lets` process is a known risk that this story does not cover. | Assumption |
| D8 | Does the record hold which steps settled with a Done or Skipped line, so that a new run passes over them as the run before would have? | Yes, while the run is unfinished. A Failed step is not passed over. A run that reaches *End of the run* closes the record, so a reopened change, such as one with change requests, runs its steps again. | Assumption |
| D9 | Does the record replace `.workspace/lets-go/epic-<parent>-children.txt`? | Yes. *Wait for the wave* reads the running children from `lets`, and the `grep` and `echo` commands leave `epic-run.md`. | Assumption |
| D10 | Does the record replace the `Lets-Step` commit trailer that `lets go test-ownership` reads (#426)? | No. The record is local to one checkout and outside Git, and the packet keeps the step records in Git out of scope. The trailer stays, and #426 stays open. | User |
| D11 | What does the new glossary term mean? | Assignment record: the file in which `lets` keeps every assignment of one goal, with its delegate, role, models and state. Only `lets` writes it. It is not a step record, and it does not decide which work is done. Added to `openspec/glossary.md`. | User |
| D12 | Does `lets` support two `lets-go` runs in one checkout at the same time? | No, as for the epic run (ADR-060). A checkout has one pointer to the record, so `lets go assignments <goal> --start` on another goal rewrites it, and later sessions of the earlier run in that checkout go into the new goal's record. `lets` does not refuse that start: two story runs in one checkout already conflict, because `lets go enter` moves the checkout's branch, and `lets` cannot check whether a coordinator session is still alive. Added after plan review round 1 (finding 1). | Assumption |

## Changes from the story

- **Changed paths** gains `lets/src/delegate/step.ts`, which records the subagent hand-off and its end (D6). `skills/lets-go/references/epic-run.md`, already listed, loses the hand-written children file (D9). No path leaves the story.
- #426 stays a separate issue (D10).

Confirmed by user: yes
