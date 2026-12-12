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

## Changes from the story

None so far.

Confirmed by user: no
