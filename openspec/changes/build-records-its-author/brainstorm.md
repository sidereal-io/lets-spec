**Why:** Code review, and soon the test step, must pick a model family other than the one that wrote the code, but today nothing records which family the build step ran on, so review build reads whatever trailers a harness added or asks the user.

## Story

#371 build-records-its-author — the build step records its model family on its commits, so code review picks a reviewer outside it on evidence. https://github.com/sidereal-io/lets-spec/issues/371

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Which `--for` values get the `## Author` section? | `plan` and `build`; `shape`, `story` and the two reviewers still get none. | Evidence: #371 packet, *Scope* |
| D2 | What does the build step's section say? | The same text as the plan step's: the `--model` value `lets` asked for, and `Co-Authored-By: <model>` for every commit. A refused model is never named. | Evidence: `lets/src/delegate/report.ts` (`withAuthor`), ADR-032 |
| D3 | Does the subagent path need its own change? | No. `lets` adds the section before any resolver runs, so the prompt the `subagent` resolver saves already holds it, naming the model the caller passed. A spec scenario covers it for build. | Evidence: `lets/src/delegate/step.ts` (`promptFor`), delegate-step spec, *No resolver starts a session* |
| D4 | Does a resumed build step keep the section before the answers? | Yes, as a resumed plan step does. | Evidence: delegate-step spec, *Answers resume a step* |
| D5 | Does the review build step's own session, which also runs with `--for build`, get the section? | Yes, as the review plan step's session does with `--for plan`. The line is accurate, because that session writes the fix and archive commits. No new flag. | Assumption |
| D6 | How does the decision record say the build step records its author? | A new record, ADR-044, that amends ADR-032, and an *Amended by ADR-044* note at the top of ADR-032. | Assumption |
| D7 | What changes in `skills/lets-build/SKILL.md`? | A *Rules* line copied from `lets-plan`: when the prompt has an `## Author` section, put its `Co-Authored-By` line in the trailer block of every commit. | Evidence: `skills/lets-plan/SKILL.md`, *Rules* |
| D8 | Do `lets-review-build`'s *Find the author* or the family ranking change? | No. Ranking is the `review-prefers-third-family` story; the test step's author is the `test-step` story. | Evidence: #371 packet, *Scope* (out) |
| D9 | Which existing delegate-step scenarios change? | *Another step* and *No answers file* use `--for build` as the case with no section; they move to another `--for` value, such as `shape`. | Evidence: delegate-step spec |

## Changes from the story

None. The pull request also carries the two commits from `shape-370-glossary` (the *Test step* and *Test writer* terms, and the discovery map's update), as #370's glossary handoff records; they are already on this branch.

Confirmed by user: yes
