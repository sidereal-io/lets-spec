<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#378 dispute-round — a test the builder disputes goes back to the test writer once, before the user is asked.
https://github.com/sidereal-io/lets-spec/issues/378

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | #412 has the builder ask the user about a disputed test and about an unnamed requirement: one with new or changed behavior that the test commit names in neither its `Tested:` nor its `No test:` paragraph. Which of the two goes back to the test writer first? | Only a disputed test. An unnamed requirement keeps #412's question to the user. Sending it to the test writer could be a later story. | Assumption |
| D2 | When someone runs `lets-build` alone, outside `lets-go`, what does the builder do with a disputed test? | It asks the user directly, as #412 does. Outside `lets-go` no session can start the test writer, so there is no dispute round. | Assumption |
| D3 | What counts as a second dispute of the same test, and what does the user's question show? | Any later dispute of a test that has already had its round, whether the test writer changed the test or kept it. The question is #412's question, with no recommendation, plus the test writer's reason for keeping the test or the commit that changed it, so the user sees both sides. | Assumption |
| D4 | How is a gap in the specs found, and what happens next? | The test writer decides. When the requirements and scenarios do not settle what the test should expect, it changes nothing and reports the gap, naming the requirement. `lets-go` then asks the user the builder's question, with no recommendation, plus the test writer's note on the gap. This story changes no spec. The user's answer goes back to the builder, as in #412. | Assumption |
| D5 | In the dispute round, what may the test writer read, and what may it base its decision on? | What the test step allows, plus the builder's dispute: the test, the spec line and the builder's evidence. It decides only from the specs and contracts, and ignores evidence taken from the builder's code or the plan. It still changes only tests, helpers and fixtures, never code. | Assumption |
| D6 | At the `auto` question mode, what does the user see of a dispute round? | No question. `lets-go` prints one line for each disputed test when it sends the test to the test writer, and one line when the round ends: the test changed in commit `<sha>`, the test kept with its reason, or a gap in the specs sent to the user. Then it resumes the build. | Assumption |
| D7 | At the `ask` question mode, does the user see the dispute as a question before the round? | No. The round runs as at `auto`, with the same lines. The question mode governs questions to the user, and a dispute goes to the test writer first. The user is asked only on a second dispute or a gap. | Assumption |
| D8 | What does this replace? | #370's shared decision that a disputed test goes to the user until the dispute round ships, and #412's rule that the code round asks the user about every disputed test in a `lets-go` step. | Evidence: #370 *Shared decisions*; `contract-first-builds` spec, *The code round asks the user about a test writer's test* |
| D9 | Add *Dispute round* to `openspec/glossary.md`? The definition: the one round in which `lets-go` sends a test the builder disputes back to the test writer, before the user is asked. The test writer changes the test, or keeps it with a reason taken from the specs. A second dispute of the same test, or a gap in the specs, goes to the user. | Yes. Committed to `openspec/glossary.md`. | User |
| D10 | Plan review, required change 7: add to the end of the glossary's *Question mode* entry, and to its copy in `skills/lets-go/references/terms.md`, the sentence "At either mode, a question in which the builder disputes a test goes to its dispute round first."? Today the entry says `ask` puts every question to the user, which D7 contradicts. | Yes. Committed to `openspec/glossary.md` and `skills/lets-go/references/terms.md` in 0d5de018. | User |
| D11 | Plan review, required change 7: change the first sentence of the glossary's *Test writer* entry from "The session that runs the test step." to "The session that runs the test step, or a dispute round for one of its tests."? A dispute round runs `lets-test` in a session of its own. | Yes. Committed to `openspec/glossary.md` in 0d5de018. | User |

## Changes from the story

- **Added:** `openspec/glossary.md` joins the changed paths, for the *Dispute round* entry (D9).
- **Added:** `skills/lets-go/references/terms.md` joins the changed paths, and `openspec/glossary.md` changes its *Question mode* and *Test writer* entries (D10, D11).
- **Added:** the `contract-first-builds` spec joins the changed paths. Its requirement *The code round asks the user about a test writer's test* sends every disputed test to the user, and this change sends a first dispute in a `lets-go` step to the test writer instead (D8).

Confirmed by user: yes
