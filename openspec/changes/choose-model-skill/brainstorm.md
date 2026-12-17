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
| D9 | Does code review's new family order (D8, D14) apply to `lets-review-pr`, which also uses the review-build models? | No. The order applies only when the caller names the test writer's and the builder's families. `lets-review-pr` names neither, so its models stay as today. | Assumption |
| D10 | `lets-review-pr` ranks a different model of the author's family before the author's own exact model. Does the skill keep that tier? | Yes, but only when the caller passes exact author models. `lets-review-plan` and `lets-review-build` pass families only, so their order does not change. | Assumption |
| D11 | When the guidance rules out every model that `lets delegate` lists for a `lets-go` step, what does `lets-go` do? | It asks the user which listed model to allow for this run, as the review skills do, because the skill returns that question to every caller. | Assumption |
| D12 | Which commits name the builder's family? | The contracts commit, marked `Lets-Step: build-contracts`, and every later commit except the test commit. A family seen only before the contracts commit wrote the plan, not the code. With no contracts round, every commit except the test commit counts. | User |
| D13 | May this change make Let's Spec write the model family to commits? | No. The skill and its callers only read what the commits already carry. | User |
| D14 | Where does a family that wrote only plan commits rank in code review? | In its own tier: after families with no commit on the branch, before the test writer's family. | User |
| D15 | How does code review rank models when the branch has no test commit? | With the same tiers, and the test writer's tier empty. | User |
| D16 | How does the review's Code review section record which case applied? | One new line naming the reviewer's tier: no commit on the branch, plan author only, the test writer's family, or the builder's family. | User |
| D17 | When the test writer's family reviews the code, is the review independent? | No. `independent: yes` only when the reviewer's family wrote no commit on the branch; the case line (D16) shows that the reviewer did not write the code. | User |
| D18 | Does the shared glossary get a Builder entry? | Yes, in `openspec/glossary.md`; "author family" stays skill wording. Tentative wording, written after this ledger is confirmed: **Builder** — the session that writes a change's code; its commits are those D12 names. | Assumption |
| D19 | In an epic run, a story run's child cannot ask the user. When the guidance rules out every listed model for one of the story's steps, what does the child do? | It ends the story's run with a `failed` report whose reason shows the guidance and the listed models. The user changes the guidance and runs `lets-go` again; the epic run carries on with its other stories, as after any stop in a child. | Assumption |
| D20 | At the top level of a `lets-go` run, when the user picks a model to allow after the guidance ruled out every listed model, how long does that choice last? | Only for that step. `lets-go` asks again at any later step where the same thing happens, and stores nothing. | Assumption |
| D21 | A dispute round's commit is a `test:` commit with the test writer's `Co-Authored-By` line and no `Lets-Step: test`. Under D12, is it the builder's? | No. A commit whose message starts `test:` and whose `Co-Authored-By` lines name only the test writer's families is not the builder's, so D8 holds after a dispute round. The builder's own approved test changes name the builder's family, so they stay in the builder's tier. The glossary's Builder entry gains this exception. | Assumption |
| D22 | A dispute round can be run by a family other than the test writer's, for example when the test writer's model is refused. Its `test:` commit then names no test writer's family, so D21 counts it as the builder's. Does code review handle that? | No. D21 stays, and design.md's *Risks* and ADR-054 record the limitation: that family ranks in the builder's tier, which ranks it lower than it needs, the safer mistake of design.md decision 4. The other rule, exempting a `test:` commit that names no builder's family, would also exempt a review build session's own `test:` fix made on another family. | Assumption |
| D23 | Does the shared glossary's Builder entry carry D21's dispute round exception, and which contracts commit does it name? | Yes, it keeps the exception, and it names the earliest contracts commit, as the delta spec and ADR-054 do. | User |
| D24 | How long does a model the user allowed after `none-allowed` hold for an epic run's story run session and for `lets-review-pr`? | As D20 holds it for a step, and as the question's words "for this run" say: in an epic run, for that story's run, its relayed restarts included, in this session; in `lets-review-pr`, for every role of that `--for` value in this review. Nothing is written. | Evidence: D20; *choose-model*'s question text |

## Changes from the story

- Added `openspec/glossary.md` to the changed paths, for the Builder entry (D18) and its dispute round exception, which names the earliest contracts commit (D21, D23).
- Added a behavior to `lets-go`: it asks the user when the guidance rules out every listed model (D11), for that step only (D20). A story run's child, which cannot ask, ends the story's run with a `failed` report instead (D19). Its text says nothing about this case today.

Confirmed by user: yes
