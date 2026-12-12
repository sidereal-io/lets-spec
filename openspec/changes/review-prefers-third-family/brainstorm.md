## Story

#379 review-prefers-third-family — code review picks a model family that wrote neither the code nor the tests, then the test writer's,
https://github.com/sidereal-io/lets-spec/issues/379

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Which skill ranks the code reviewer's models? | Only `lets-review-build`. `lets-go` never starts the reviewer, and #355, which would have moved that into `lets-go`, was closed as not planned. | Evidence: `skills/lets-go/SKILL.md` (*The change's name*); #355 |
| D2 | How does review build find the test writer's family? | From the `Co-Authored-By` trailer of the test step's commit, the one whose trailer block holds `Lets-Step: test`. | Evidence: `openspec/specs/test-step/spec.md` (*The test writer commits its tests in one test commit*) |
| D3 | Does the user's guidance still rank above the family order? | Yes. Guidance ranks and filters first; the new order applies only among what guidance leaves equal. | Evidence: `openspec/specs/delegate-review/spec.md` (*Build review evaluates the complete author family set*) |
| D4 | Do `lets-review-plan` and `lets-review-pr` change? | No. | Evidence: #379 packet, **Scope** out |
| D5 | Which commits name the builder's family? | The families on the contracts commit (`Lets-Step: build-contracts`) and on every later commit except the test commit. Families only on earlier commits wrote the plan, not the code. | Assumption |
| D6 | How does review build rank the families guidance leaves equal? | Four tiers: 1) no commit on the branch; 2) plan commits only; 3) the test writer's family; 4) the builder's family. Tiers 1 and 2 are the story's "outside both" group. Within a tier, keep the option order. A family that both built and wrote tests counts as the builder's. | Assumption |
| D7 | How does review build rank when the branch has no test commit? | The same tiers, with the test writer's tier empty: no commit, then plan only, then the builder's family. | Assumption |
| D8 | How does the Code review section record which case applied? | One new line, beside the author families and the reviewer overlap, names the answering model's tier: no author family, plan author only, the test writer's family, or the builder's family. Design picks the wording. | Assumption |
| D9 | Does `independent` change meaning when the test writer's family reviews? | No. `independent: yes` only when the reviewer's family wrote no commit on the branch. A test writer's review reports that overlap and `independent: no`; the D8 line shows it did not write the code. | Assumption |

## Changes from the story

None so far.

Confirmed by user: no
