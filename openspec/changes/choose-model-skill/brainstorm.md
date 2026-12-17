<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#379 choose-model-skill — one small skill picks the models for any delegated session, and code review prefers a family that wrote neither the code nor the tests,
https://github.com/sidereal-io/lets-spec/issues/379

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Where does the new skill live, and in which flows? | `skills/lets-choose-model/SKILL.md`, listed in both flows of `flows.json` and in the README's skill lists, because `lets-go` and `lets-review-build`, which use it, ship in both flows. | Evidence: #379 packet, **Changed paths**; `flows.json` |
| D2 | Which texts rank models today, and so change to use the skill? | `lets-go`'s *Run a step*, action 3, which its dispute round, its resumed rounds and the epic run's story ranking (`skills/lets-go/references/epic-run.md`) all follow; `lets-review-plan` and `lets-review-build`, *Run the review*, step 3; `lets-review-pr`, *Select models from attributed provenance*. | Evidence: `skills/lets-go/SKILL.md`, `skills/lets-review-*/SKILL.md` |
| D3 | Does any caller get other models than today? | No, for the same input, except code review's new family order. The skill names no calling skill. | Evidence: #379 packet, **Scope** in |
| D4 | What stays out of scope? | Structured guidance in the `lets` config, and any change to what `lets delegate` prints. | Evidence: #379 packet, **Scope** out |
| D5 | Does the user's guidance still come first? | Yes. Guidance ranks and filters the listed models first; every family rule applies only among the models the guidance leaves equal. | Evidence: `openspec/specs/delegate-review/spec.md`; `openspec/specs/lets-go/spec.md` |
| D6 | Does the skill add a family rule for the test step and the build step? | No. `lets delegate step instructions` already lists the models outside the builder's or the test writer's family first for `--for test` and `--for build`, and the skill keeps the option order as its last key. | Evidence: `openspec/specs/delegate-instructions/spec.md` (*Options from another family come first for the test step and the build step*) |
| D7 | Where does code review find the test writer's family? | In the `Co-Authored-By` trailer of the test commit: the one whose trailer block holds `Lets-Step: test`. | Evidence: `openspec/specs/test-step/spec.md` (*The test writer commits its tests in one test commit*) |
| D8 | With only two families, which one reviews the code? | The test writer's family, ahead of the builder's. | Evidence: #370 **Shared decisions** |

## Changes from the story

None so far.

Confirmed by user: no
