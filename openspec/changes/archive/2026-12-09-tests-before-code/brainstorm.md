## Story

#372 tests-before-code — the build step writes a change's contracts, then its failing tests, then the code.
https://github.com/sidereal-io/lets-spec/issues/372

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What order does the build follow across the whole change? | Every task's contract first, then every task's black-box and invariant tests, committed failing, then the code task by task. This applies to the apply instruction of both schemas. | Evidence: #372 packet, *Scope* |
| D2 | When is a task ticked? | When its test passes after its code exists. The integration task still checks that every requirement has a test. | Evidence: #372 packet, *Scope* |
| D3 | Do the tasks templates, `skills/lets-build/SKILL.md` and README.md change too, though they are outside #372's Changed paths? | Yes, all three. They describe the old order (contract, code, test) and one commit per task, so leaving them would contradict the new apply instruction. | Assumption |
| D4 | What does the apply instruction call the three stages the change goes through? | The skill's own phases, with no new glossary term: Phase 1 for every task, then Phase 2 for every task, then Phase 3 task by task. "Pass" clashes with a passing test; #370 and #374 already use "round". | Assumption |
| D5 | How much of `lets-verify-contracts` changes when its phases become Constrain, Verify, Synthesize? | Only what the new order makes false: the description, the title and the Verify phase's opening. The Hard Rules and the Exit Criteria stay. The unit-test exception for a complex private function moves to Synthesize; the bug-reproduction test stays in Verify. | Assumption |
| D6 | How does the build commit across the three phases? | One commit for all Phase 1 contracts, with the ticks of shared-contract tasks. One `test:` commit for all Phase 2 failing tests. One commit per task in Phase 3, holding its code and its tick. A phase with nothing to commit makes no commit. | Assumption |
| D7 | In Phase 2, what does the builder do when a new test already passes before its code exists? | Rewrite the test until it fails because the behavior is missing. If the behavior turns out to exist already, stop and ask the user, because the plan assumed it was missing. | Assumption |
| D8 | In Phase 3, may the builder change a test it wrote in Phase 2? | Only to fix a mistake in the test itself, recorded in the Deviations Ledger on lets-standard or in the commit message on lets-minimal. Never change an expected value to match the code, and never delete or weaken a test to make it pass. | Assumption |
| D9 | What does the builder do when a commit hook that runs the tests refuses the Phase 2 commit? | Stop and tell the user. Never bypass the hook, for example with `--no-verify`. | Assumption |

## Changes from the story

- **Added:** `schemas/lets-standard/templates/tasks.md`, `schemas/lets-minimal/templates/tasks.md`, `skills/lets-build/SKILL.md` and `README.md` join the Changed paths (D3). Each still describes the old order and one commit per task.
- **Added:** the build's commits change from one per task to one for the contracts, one for the failing tests and one per task for the code (D6). The packet did not say how the build commits.

Confirmed by user: yes
