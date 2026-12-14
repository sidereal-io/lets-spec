<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#413 test-removed-behavior — the test writer checks that removed behavior is gone, and names the requirements no test can check
https://github.com/sidereal-io/lets-spec/issues/413

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Which requirements does the test writer now give a failing test? | Each ADDED requirement, each new or changed scenario of a MODIFIED requirement, as today, and each REMOVED requirement: its test checks that the removed behavior is gone, and fails until the code removes it. A RENAMED requirement still gets no test. | Evidence: #413 packet, *Scope* (in); `openspec/specs/test-step/spec.md` for RENAMED |
| D2 | Does a change whose delta specs only remove requirements get a test step? | Yes. A REMOVED requirement makes a test step due, as an ADDED or MODIFIED one does. Today `lets go records` says such a change needs none, so a removal-only change would leave its removal test to the builder. | Assumption |
| D3 | What else follows from D2? | A change then needs a test step exactly when it needs a contracts round: its delta specs add, change or remove a requirement. The `lets go records --help` text, the `Skipped test:` line for no due test step, the summary at the top of `lets-go` and the README say so. | Evidence: `lets/src/main.ts` (records help), `skills/lets-go/SKILL.md`, `README.md`, `openspec/specs/lets-go/spec.md`, `openspec/specs/go-records/spec.md` |
| D4 | What does the test writer do with an existing test that asserts the old behavior of a MODIFIED or REMOVED requirement? | It updates that test in its one `test:` commit, so the test fails until the code changes. The updated test counts as one of the test writer's tests, which the builder never changes. | Evidence: #413 packet, *Scope* (in) |
| D5 | May the test writer delete such a test instead of updating it? | No. It rewrites the test to check the new behavior, or that the old behavior is gone. It never deletes it: a deletion leaves no failing test, and the builder cannot tell a deleted test from a lost one. | Assumption |
| D6 | What does the test writer do when a REMOVED requirement's behavior is already gone, so its removal test passes before any code change? | It commits nothing and stops with a `failed` report that names the requirement and the test, as it does today when an ADDED requirement's behavior already exists. | Assumption |
| D7 | When is a requirement "about wording that no test can check"? | Only when its scenarios describe how a document or skill reads to a person, and name no output and no exact text a test can observe. When a scenario names exact text that a file must hold, the test writer writes a test that reads the file. | Assumption |
| D8 | What happens to a requirement about wording? | The test writer gives it no test and names it in its `test:` commit's message. The builder writes no test for it either, and its requirement-coverage checks, per task and in the integration task, skip it. | Evidence: #413 packet, *Scope* (in) |
| D9 | How does the builder tick a task whose requirements have no test from the test writer? | By the task's planned verify command. | Evidence: #413 packet, *Scope* (in) |
| D10 | What stays out of this story? | Tests for behavior the builder adds during the build (#370's Could). | Evidence: #413 packet, *Scope* (out) |

## Changes from the story

- **Added:** D2 and D3 widen the paths beyond the packet's *Changed paths*, which name only `skills/lets-test/SKILL.md` and `skills/lets-build/SKILL.md`. The change also edits `lets/src/go/records.ts`, the `lets go records` help in `lets/src/main.ts`, `tests/go/records.test.ts`, `skills/lets-go/SKILL.md`, `README.md`, and adds delta specs for `go-records` and `lets-go`. The story stays Size S.

Confirmed by user: yes
