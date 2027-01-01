## Story

#439 checks-fit-the-change — lets-go chooses the checks a change needs from what it touched, and says why
https://github.com/sidereal-io/lets-spec/issues/439

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What must the change deliver? | A report from `lets` of what the change touched after each check last ran; a short list of patterns in one place; a choice of the checks by `lets-go` from both, printed with its reason, also when it omits a check; and a record in the pull request of the checks that ran and the checks that were omitted, with the reason. | Evidence: #439 packet, **Scope** in |
| D2 | What stays out? | Patterns that the operator writes in the lets config ([#445 operator-check-patterns](https://github.com/sidereal-io/lets-spec/issues/445)), and a complete, fixed list of the checks for each change. | Evidence: #439 packet, **Scope** out |
| D3 | Which work do the patterns choose? | The plan review and the code review. The schema sets only these two today. The test step, the test ownership report, the OpenSpec verify and the project's own checks stay as they are. | Assumption |
| D4 | What does the schema of the change still decide? | The planning artifacts. It no longer decides the plan review by itself. | Evidence: #439 packet, **Why this story / why now** |
| D5 | When does the coordinator choose? | The plan review: when the plan is ready, before the build starts. The code review: when every task is ticked, before review build starts. Before that, there is nothing to look at. | Assumption |
| D6 | What does the report of `lets` hold? | For each of the two reviews: the commit that it last covered, and the paths that the change touched after that commit, with the planning artifacts apart from the other files. For a review that did not run, the paths since the branch started. A fix that a review asked for does not count as touched. The report names no pattern and gives no verdict. It is part of the output of `lets go records`, so the loop still makes one read (ADR-057). | Assumption |
| D7 | Where does the pull request record the choices? | In one new section of the description, with one line for each of the two reviews: it ran or it was omitted, the reason, and the commit that the choice was made for. The **Plan review** and **Code review** sections stay the records of the reviews themselves (ADR-019). An omitted review is then not a record that disagrees. | Assumption |
| D8 | Does a new run choose again? | It reads the earlier choice from the pull request. It chooses again only when the change touched something after that choice. | Assumption |
| D9 | Does a new session know which steps the session before it finished? | Yes, while the run is unfinished. The assignment record holds them, and the new run passes over them as the earlier run would have. This plan keeps that rule. | Evidence: `openspec/changes/archive/2026-12-30-assignment-record/brainstorm.md`, D8 |
| D10 | Who chooses in an epic run? | The child session of each story run, for its own story, because it gives out the steps of that story. | Assumption |
| D11 | What does a review skill do when a person runs it alone, without `lets-go`? | The same as today. | Assumption |
| D12 | Does this story fix [#467 planned-adr-edit-resets-records](https://github.com/sidereal-io/lets-spec/issues/467), where a planned edit of a decision record in the build resets the records of earlier steps? | No. The coordinator can omit a second plan review after such an edit, with its reason. But the records of the contracts round and of the test step still reset, so #467 stays open. | Assumption |

## Changes from the story

None yet.

Confirmed by user: no
