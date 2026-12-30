## Story

#442 assignment-record — lets records which delegate has which assignment, and a new run goes on from it.
https://github.com/sidereal-io/lets-spec/issues/442

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What must the change deliver? | `lets` records each assignment when it starts a session and when the session ends: the delegate, its role, its model, the assignment and its state. One `lets go` command prints the record for a goal. `lets-go` gives no assignment that a running delegate has. A new run reads the record, waits for a delegate that still works, and starts no delegate two times. Git and GitHub still decide which work is done. | Evidence: #442 packet, **Scope** in 1 to 5 |
| D2 | What stays out? | A live view of the team (a Could of #432), and any change to the step records in Git and in the pull request. | Evidence: #442 packet, **Scope** out |
| D3 | Who refuses an assignment that a running delegate has? | `lets` code, when it is asked to start the session. The skill only acts on the result. A test can then check the rule. | Evidence: `AGENTS.md`, *Changes to a skill* |

Open questions, not settled yet. Each goes to the user in the plan step's `needs-input` report:

- Where `lets` keeps the record, and whether GitHub holds it too (#452).
- Which sessions the record holds.
- How the record gets a subagent that the `lets-go` session starts after `lets delegate step run` exits 3.
- When a delegate counts as still running.
- Whether the record holds the steps that had a line in the run before, so that a new run passes over them.
- Whether the record replaces `.workspace/lets-go/epic-<parent>-children.txt`.
- Whether the record replaces the commit trailer that the test ownership check reads (#426).
- The meaning of the term for the record, for `openspec/glossary.md`.

## Changes from the story

None yet.

Confirmed by user: no
