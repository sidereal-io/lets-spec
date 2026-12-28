<!-- Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#433 coordinator-loop — lets-go gives out the work that is due on a change, and says who has each assignment.
https://github.com/sidereal-io/lets-spec/issues/433

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Which part of `lets-go` does the loop replace? | *Walk the step table* and *The step table*: the walk on the change's branch. Shape runs before the branch exists and has no row today, so it stays outside the loop. | Evidence: `skills/lets-go/SKILL.md` (*The step table*) |
| D2 | Does a story run's child use the same loop? | Yes. The child walks the same table today, and the packet puts it in scope. | Evidence: #433 packet, `skills/lets-go/references/story-run.md` |
| D3 | When does the loop ask `lets` again? | As the walk does today: once before the first assignment, then after each `done` or `needs-input` report, with the same checks of the report against the records. | Evidence: `skills/lets-go/SKILL.md` (*Read the report*), ADR-056 |
| D4 | Do the steps, their order, their checks or their step lines change? | No. The same steps run in the same order, with the same checks, and print the same `Done`, `Skipped` and `Failed` lines. | Evidence: #433 packet |
| D5 | Does the word task change its meaning? | No. Task still means one line of a change's `tasks.md`. | Evidence: #433 packet |
| D6 | Does the issue's thread raise a question? | No. Its one comment is the claim comment of this run. | Evidence: `lets backlog thread 433` |

## Changes from the story

None so far.

Confirmed by user: no
