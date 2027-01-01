## Why

Today the schema of a change sets its reviews. A `lets-standard` change always gets a plan review, a `lets-minimal` change never does, and every change on the standard flow gets a code review. So a dependency bump costs as much review as a new feature, and a small story that changes a requirement gets no plan review. [#439 checks-fit-the-change](https://github.com/sidereal-io/lets-spec/issues/439) makes the reviews follow what the change touched. This removes one rigid part of the route, as epic [#432 lets-go coordinates a team](https://github.com/sidereal-io/lets-spec/issues/432) asks.

## What Changes

- `lets go records` gets a `checks` key. For the plan review and for the code review, it gives the commit that the review last covered, and the paths that the change touched after that commit. It gives facts and no verdict (D1, D6).
- `lets-go` chooses each of the two reviews from those facts and from five check patterns (D3, D14). The patterns are in one section of its skill, *Choose the checks* (D15). It chooses the plan review when the plan is ready, and the code review when every task is ticked (D5).
- `lets-go` can ignore a pattern, in both directions. It then names the pattern and gives the reason, and asks no question (D16).
- A new command, `lets go choose-check`, writes each choice to the pull request, in a new section **Check choices**, and gives the line that `lets-go` prints. The line holds the choice, its commit and its reason, also for a review that is omitted (D7).
- A choice stays until the change touches something more. Then `lets-go` chooses again, in the same run or in a new one (D8, D19). So a build that edits `design.md` can cause a second plan review. When that review leaves an unticked task, `lets-go` gives out build again (D20).
- The prompt of a repeated build says who found the missed work, what is missing and the evidence. `lets go step-prompt` gets three flags for it, and refuses a prompt that lacks one of the three (D20).
- No number limits the passes. When the work does not converge, `lets-go` raises a flag: it tells the user what does not converge, with the evidence and its recommendation, and waits for the answer, in both question modes (D20).
- An archive commit and its exact revert count as no change to the plan. A change that is reopened with a revert keeps its plan review, which closes [#456 reopened-change-keeps-plan-review](https://github.com/sidereal-io/lets-spec/issues/456) (D18).
- On the standard flow, a `lets-minimal` change can now get a plan review. `lets-review-plan` reviews the planning files that such a change has.
- `lets-review-build` runs no code review when the step prompt says that `lets-go` omitted it. It still reports test ownership, verifies and archives.
- A plan review that runs after a task is ticked adds an unticked task for each fix that changes what must be built.

These stay as they are: the minimal flow, which has no reviews (D17); a review skill that a person runs alone (D11); and the test step, test ownership, the OpenSpec verify and the project's own checks (D3).

## Capabilities

### New Capabilities

- `go-choose-check`: `lets go choose-check` records in the pull request if a review runs or is omitted, with the commit and the reason.

### Modified Capabilities

- `go-records`: a new `checks` key; review plan's done answer, its line and the disagreements read a recorded choice; an archive commit and its exact revert change no plan.
- `go-step-prompt`: the prompt of review build can say that the code review is omitted, and the prompt of build can name the missed work.
- `lets-go`: the loop chooses the reviews, can choose the plan review again, and can give out build again with the facts of the missed work; it raises a flag when the work does not converge, and the child of a story run passes the flag up; the patterns are in one section; `terms.md` holds the term check pattern.
- `delegate-review`: review build obeys an omitted code review; plan review covers a `lets-minimal` change, and adds a task for a fix that needs a build; both review skills count an archive commit and its exact revert as no change.

## Impact

- **Code:** `lets/src/go/records.ts`, `walk.ts`, `plan-review.ts` and `step-prompt.ts`, two new files beside them, and the help in `lets/src/main.ts`.
- **Skills:** `lets-go`, `lets-plan`, `lets-review-plan` and `lets-review-build`.
- **Schema:** one sentence of the apply instruction in `schemas/lets-standard/schema.yaml`, which says today that the plan was reviewed.
- **Output:** the JSON line of `lets go records` has eleven keys, and had ten. `lets-go`, `lets-build` and `lets-test` read it, and only `lets-go` reads the new key.
- **Cost:** a small `lets-minimal` story or bug that changes a requirement now gets a plan review, which is one more session. A change can also get a second plan review after the build, and then a second build session.
- **Questions:** a run at `auto` can now stop for the user when the work does not converge. No number limits the passes before that.
- **Risk to accept:** a run can omit a review that a pattern asks for. The user sees that in the run and in the pull request, before the merge.
- **Documents:** `README.md`, where it says which flow gets which review.
