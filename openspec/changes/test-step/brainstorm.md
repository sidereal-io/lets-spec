## Story

#374 test-step — on lets-standard, a test writer from another model family writes a change's failing tests between its contracts and its code.
https://github.com/sidereal-io/lets-spec/issues/374

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | #355 was closed as not planned, so who starts the test writer? | `lets-go` runs the test step itself, as a row of its step table between two rounds of the build step. This story adds the second build round #355 would have added. The builder never sees or writes the test writer's prompt. | Assumption |
| D2 | How do the two build rounds appear in the step table, the printed lines and `lets go records`? | Two rows: `build-contracts` (printed "build contracts") and `build`. Both run `--for build` with the `lets-build` skill. `build` keeps today's meaning and record (every task ticked), so existing records and Skip lines stay valid. | Assumption |
| D3 | Where does the test step sit, and on which changes does it run? | Between `build-contracts` and `build`, only for a change whose schema is `lets-standard`. On `lets-minimal`, neither the test step nor the contracts round runs, and the build runs once, as today. | Evidence: #374 packet, *Scope* (out: `lets-minimal`); `lets/src/go/walk.ts` (review plan keys on the change's schema) |
| D4 | What may the test writer read? | The change's specs, the Phase 1 contracts commit, and the project's existing tests and test helpers. Not `design.md`, `tasks.md`, `brainstorm.md`, or any code beyond the contracts. | Assumption |
| D5 | What does the test writer commit? | The change's black-box and invariant tests, committed failing in one `test:` commit that credits its model with the `## Author` line. It never writes or changes code. | Evidence: #374 packet, *Scope*; `lets/src/delegate/intents.ts` (`AUTHOR_INTENTS` holds `test`); `contract-first-builds` spec, *Commit the contracts, then the failing tests, then each task's code* |
| D6 | Which skill runs the test step? | A new skill, `lets-test`, the name `lets go step-prompt --for test` already prints. | Evidence: `lets/src/go/step-prompt.ts` (`SKILL`); #373 brainstorm, D1 |
| D7 | Which model family writes the tests? | `lets-go` ranks the test step's models so that families outside the builder's come first. The builder's family is the one its contracts commit credits. When none outside it can run, a fresh session of the builder's family writes the tests, and both the step line and the pull request say so. | Evidence: #374 packet, *Scope*; ADR-044 (the build step credits its model) |
| D8 | What does the builder do when it thinks a test writer's test is wrong? | It stops with `needs-input` and never edits that test on its own judgment. | Evidence: #374 packet, *Scope* |
| D9 | If the user agrees a test is wrong, who changes it? | The resumed build round makes only the change the user's answer states, in its own `test:` commit, and records it under the Deviations Ledger. | Assumption |
| D10 | Does the `lets-build` skill, run alone outside `lets-go`, change? | No. It still writes the contracts, the failing tests and the code itself. Only `lets-go`'s step prompts split the build into a contracts round and a code round around the test step. | Assumption |
| D11 | Which wording does the glossary's *Step* entry use? | A minimal edit of its first two sentences: "One unit of work that `lets-go` runs in its own session: shape, plan, review plan, build, test or review build. `lets delegate step --for` names them as `shape`, `plan`, `review-plan`, `build`, `test` and `review-build`." The same edit goes into `skills/lets-go/references/terms.md`. | User |

## Changes from the story

- **Added:** the second build round (D1, D2). The packet assumed #355 would make `lets-go` run the build step in two rounds. #355 was closed as not planned, so this story adds the round itself.
- **Changed:** the packet's dependency on #355 no longer holds. The test step runs on today's way of running the build and review build steps.
- **Done during planning:** the *Step* entry's agreed wording (D11) is committed on this branch, in `openspec/glossary.md` and `skills/lets-go/references/terms.md`, as a `docs:` commit of its own.

Confirmed by user: yes
