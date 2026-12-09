**Why:** The test step (#374) needs a way to start a test writer in a fresh session on a chosen model, with its own guidance and a recorded model family, as the plan and build steps already have; without it, `lets-go` cannot hand a change's tests to another family.

## Story

#373 test-delegation — lets delegate starts a test writer with --for test, and the session records its model family. https://github.com/sidereal-io/lets-spec/issues/373

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Which skill does the prompt from `lets go step-prompt --for test` tell the test writer to invoke, given that #374 creates the test step's skill? | `lets-test`, a name #374 must then use; until #374 ships, nothing runs this prompt. lets-go accepted this recommendation; the user did not decide. | Assumption |
| D2 | Which session kind does `--for test` ask a resolver for? | A step: a session that may write files, since the test writer commits its tests. | Evidence: `lets/src/delegate/intents.ts` (`kindFor`) |
| D3 | Does `--for test` add the `## Author` section? | Yes, the same section `--for plan` and `--for build` add, naming each `--model` asked for. | Evidence: #373 packet, *Scope* |
| D4 | Which guidance key does `--for test` read? | `delegate.test`, its own key, with no old key to migrate from. | Evidence: #373 packet, *Scope* |
| D5 | Does `--for test` take `--source-family`, or record whether the session is independent? | No. Only reviewers do; picking a family outside the builder's is the ranking #374 adds in `lets-go`. | Assumption |
| D6 | What time limit does a test step get? | 120 minutes at every effort, as every other step. | Assumption |
| D7 | Which flags does `lets go step-prompt --for test` take? | The same as plan and build: `--name`, `--issue`, `--issue-url`, `--schema`, `--route`, `--questions` required, and the three stack flags together or not at all. | Assumption |
| D8 | Where does `test` sit in the list of steps that help text and errors print? | After `build` and before `review-build`, the order the steps run on `lets-standard`. | Evidence: #370 body, *Scope* diagram |
| D9 | What does the README's guidance table say for `delegate.test`? | One row: the test writer's session; `lets delegate step instructions --for test`; run by `lets-go`; a sensible value is a family other than the builder's. | Evidence: `openspec/specs/delegate-config/spec.md` (*The README's guidance table explains every key*) |

## Changes from the story

None. The story stands as written: running the step from `lets-go` stays in #374 and the require setting in #376.

Confirmed by user: yes
