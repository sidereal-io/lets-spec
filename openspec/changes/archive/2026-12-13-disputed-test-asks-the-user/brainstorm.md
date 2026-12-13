<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#412 disputed-test-asks-the-user — a builder that thinks a test writer's test is wrong asks the user, and changes it only on the user's answer.
https://github.com/sidereal-io/lets-spec/issues/412

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | When the code round thinks a test writer's test is wrong, what does it do instead of stopping with `failed`? | It changes nothing in the test and asks the user. In a `lets-go` step, that is a `needs-input` stop. The question carries no recommendation, so `lets-go` asks the user even at `auto`. | Evidence: #412 packet, *Scope* |
| D2 | Which untested requirements does the builder ask the user about? | Only a requirement with new or changed behavior that the test commit names in neither its `Tested:` nor its `No test:` paragraph. A `No test:` requirement keeps #374's rule: the builder writes its own failing test for it, and asks nothing. | Assumption |
| D3 | What does the builder's question hold, and what does the user's answer approve? | The question names the test and its file, the requirement, the spec scenario the test is read against, and the exact change the builder would make. Yes approves that change. An answer that names another change approves that one instead. No keeps the test, and the builder changes the code until it passes. For a requirement with no test, yes means the builder writes that test as its own. | Assumption |
| D4 | How does the resumed build make an approved change? | It makes only the change the answer states, in a `test:` commit of its own, and records it as a Deviations Ledger note. | Evidence: #412 packet, *Scope* |
| D5 | Where does that Deviations Ledger note go, given that an edit to tasks.md before any task is ticked voids the contracts record? | Before any task is ticked, in a `Deviations Ledger:` paragraph of the `test:` commit's message, which the first commit that ticks a task copies under `## Deviations Ledger`, as it copies the contracts round's notes. Once a task is ticked, the `test:` commit adds the note to tasks.md directly. In a change with no Deviations Ledger, the note stays in the commit message. No rule names a schema. | Assumption; the last two sentences are User, from what the user said earlier in epic #370 |
| D6 | What does the resumed build do with an answer that `lets-go` accepted for the user, one that ends with "(lets-go accepted the step's recommendation; the user did not decide)"? | It changes no test, and stops with `failed`. | Evidence: #412 packet, *Scope* |
| D7 | What changes in lets-go? | No new behavior: *Relay the questions* already asks the user any question with no recommendation, even at `auto`. It gains one sentence naming the builder's question about a test writer's test as such a question. `tests/contracts/skills.test.ts` checks that lets-build and lets-go use the same marker text. | Assumption |
| D8 | When someone runs lets-build by hand, outside `lets-go`, how does the builder ask? | The same question, asked of the user in the builder's own session. Only a `lets-go` step turns the question into a `needs-input` report, through its prompt's *Questions* section. | Evidence: the step prompt's *Questions* section, from `lets go step-prompt` |
| D9 | The glossary's Test writer entry says the builder never edits its tests. What does it say now? | "It writes tests only, never the code they test. The builder never changes its tests on its own judgment, only as the user's answer to the builder's question says." Committed to `openspec/glossary.md`. | User |
| D10 | Does a disputed test go back to the test writer before the user? | No. That dispute round is #378. | Evidence: #412 packet, *Scope* |
| D11 | For a requirement with new or changed behavior that the test commit names in neither `Tested:` nor `No test:`, what happens when the user answers no to writing a test for it? | The builder writes no test for it. It records a Deviations Ledger note, placed as D5 says, that the user chose to leave it untested, and the integration task's coverage check counts the requirement as covered by that note. | Assumption |

## Changes from the story

- **Narrowed:** the packet asks about any requirement with new or changed behavior and no test. D2 keeps #374's rule for a requirement in the `No test:` paragraph, so the builder asks only about a requirement the test commit does not name at all.
- **Added:** `openspec/glossary.md` (D9) and the `contract-first-builds` spec join the changed paths. The spec's requirement *The code round keeps the test writer's tests* says the builder stops with `failed`, and this change replaces that rule.
- **Changed from the closed plan (`3d0dcca`, row D9):** a note held before the first tick goes in the `test:` commit's message, not in a `Held deviation` line of tasks.md, because that line would be an edit to tasks.md before the first tick.

Confirmed by user: yes
