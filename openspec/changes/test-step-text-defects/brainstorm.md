**Why:** Five texts of the test step and the dispute round state something false in one case each, so an agent can name a commit that does not exist, print a wrong story line, or apply a rule with no exception; the final review of epic #370 found them, and each is a small fix.

## Story

#427 test-step-text-defects — five texts of the test step and the dispute round say what is true
https://github.com/sidereal-io/lets-spec/issues/427

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What must the change deliver? | The fix of the five defects of **Expected**, in each skill, `lets` file, spec, test and README section that **Actual** names. Each requirement that changes gets a delta spec. The Purpose of `openspec/specs/test-ownership/spec.md` is edited in the main spec, because a delta spec cannot change a Purpose. | Evidence: #427 packet, **Scope** in |
| D2 | What stays out? | #425, #426, and the Context of `docs/decisions/ADR-052-a-dispute-rounds-outcome-reaches-the-builder-as-a-marked-answer.md`: a decision record keeps its text. | Evidence: #427 packet, **Scope** out |
| D3 | When is the `test` record `null` after a dispute round? | When a commit of the round changes a path under `openspec/changes/<name>/` or `docs/decisions/`. That commit voids the `build-contracts` record, and the `test` record then counts from the last change to the plan, so it is `null`. The round's report can still be `done`. | Evidence: `lets/src/go/records.ts`, `sincePlanRecord` and `testRecord` |
| D4 | Does `lets-test` change for defect 1? | No. *End the round* already lets a round change only the disputed test, helper or fixture, so a commit that changes the plan already breaks its rule. Only `lets-go` must say what is true when it happens. | Evidence: `skills/lets-test/SKILL.md`, *End the round* |
| D5 | How does a story run's child state the stop of defect 1? | It links to action 2 of *Act on the round's outcome* in `skills/lets-go/SKILL.md`, and does not repeat its instruction. This removes text, as `AGENTS.md`, *Changes to a skill*, asks. | Evidence: `AGENTS.md`, *Changes to a skill*; `skills/lets-go/references/story-run.md`, *Pass the questions up*, action 3 |
| D6 | Where is defect 2 still open on this branch's base? | In the epic run's own session only. `lets go epic settle --child` already keeps a child's reason that starts `failed at dispute round: ` as it is, because its rule matches any `failed at <name>: `. *A stop in an epic run*, action 2, names only "a failed step" and "any other stop", so a walked story's failed dispute round can get `--stopped`, or `build` as its step name. The fix names the dispute round there, with `dispute round` as `<step name>`, so both paths give `failed at dispute round: <reason>`. The requirement *The epic run settles a story from its child's report* gets a scenario for a child's failed dispute round. | Evidence: `lets/src/go/epic.ts`, `child`; `skills/lets-go/references/epic-run.md`, *A stop in an epic run* |
| D7 | How is defect 3 fixed? | The four whole lines of *Act on the round's outcome* each move into a fenced `text` block. The test `lets-go gives each whole printed line in a text block` also checks the five lines of *Run a dispute round*. This adds lines to `skills/`: the requirement *lets-go gives a whole printed line in a text block* asks for a block, and no shorter form meets it. | Evidence: `openspec/specs/lets-go/spec.md`, *lets-go gives a whole printed line in a text block* |
| D8 | How is defect 4 fixed? | At each of the six places, remove the rule's absolute words, or state the exception in the glossary's words: the builder changes a test writer's test only as the user's answer to its question says. In skill text, link to the *Test writer* entry of `skills/lets-go/references/terms.md` in place of a second statement of the rule where a link is shorter. | Assumption |
| D9 | Defect 1: when the `test` record is `null` after a dispute round, what reason and instruction does `lets-go` give? | Keep the one reason `the dispute round moved the test record` for any change of the record's `commit`, `null` included, and remove the clause that the round's commit carries a `Lets-Step: test` trailer. When the record names a commit, the stop names it, as today. When it is `null`, the stop says that a commit of the round changed a path under `openspec/changes/<name>/` or `docs/decisions/`. Both say to take the round's commit off the branch before running `lets-go` again. The story run's child links to this rule and does not repeat it. | Assumption (the plan step recommended it, and lets-go accepted the recommendation; the user did not decide) |
| D10 | Defect 5: what are the words of the `Skipped test` line when every task is ticked and the `test` record is `null`? | When the `build-contracts` record is `null`: `Skipped test: every task is ticked, and no test step is on record since the plan last changed.` When it names a commit, the line stays `Skipped test: every task is ticked, and no test step is on record since the contracts round.` `skippedLine` in `lets/src/go/walk.ts` picks the line. | Assumption (the plan step recommended it, and lets-go accepted the recommendation; the user did not decide) |

## Changes from the story

None. The story stands as written, with no split.

Confirmed by user: yes
