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
| D7 | Glossary entry: **Coordinator** | "The `lets-go` session that the user starts. It decides what work the goal needs, gives out the assignments and tracks progress until the goal is delivered. A story run's child `lets-go` session is a delegate, not a coordinator." | User |
| D8 | Glossary entry: **Team** | "Every delegate for one goal, over the whole run, including the delegates that are finished. The team holds every delegate of the run, not only the delegates that the coordinator starts itself." | User |
| D9 | Glossary entry: **Delegate** | "A session that `lets delegate` starts, in a subagent or a thread, for the coordinator or for another delegate. A subagent that the `lets-go` session starts from a prompt that `lets delegate` saved, when `lets delegate step run` exits 3, is a delegate too. A step's session, a build round, a dispute round, a story run's child and a reviewer are each a delegate. One session is one delegate: a later round of a step, with answers, is a new delegate. A session that `lets delegate` starts outside a `lets-go` run, such as the reviewer of `lets-review-plan` run alone, is not a delegate." | User |
| D10 | Glossary entry: **Assignment** | "The work that the coordinator gives one delegate: one step, several steps, or work that is no step. The coordinator gives every assignment, directly or through another delegate: a story run's child passes on the assignments of its story, and a step passes on its reviewer's review. Every delegate has an assignment. An assignment is not a task." | User |
| D11 | Glossary entry: **Goal** | "What the user asks the coordinator to deliver: an idea, an epic, a story, a bug or a chore. One run serves one goal." | User |
| D12 | What moves from *The step table* into `lets`? | The sequence of the due steps, and for each due step its skill, its `--for` value and its session label, and the `Skipped` line of each done step, filled from the records. *The step table* and *The change's name* then go from the skill. | Assumption |
| D13 | Where does `lets` print the work that is due? | In a new key of the `lets go records` output, such as `due`: the steps that are not done, in the order in which they can start. | Assumption |
| D14 | Which sessions get the assignment line? | Every session that `lets-go` starts: the shape step, each step and build round of the loop, each dispute round, each story run of an epic run, and the subagent fallback. One rule in *Run a step* covers most of them; `epic-run.md` links to it. | Assumption |
| D15 | What is the role in the assignment line? | The `--for` value that starts the session, such as `plan`, `build`, `test` or `story`. | Assumption |
| D16 | Which model does the assignment line name? | Every ranked model, best first, as known before the session starts. | Assumption |

## Changes from the story

- Added `skills/lets-go/references/epic-run.md` and `skills/lets-go/references/story-run.md` to the changed paths: the story runs get the assignment line (D14), and a story run's child uses the loop (D2).

Confirmed by user: yes
