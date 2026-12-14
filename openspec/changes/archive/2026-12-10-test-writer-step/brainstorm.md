<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#374 test-writer-step — a test writer writes a change's failing tests between its contracts and its code
https://github.com/sidereal-io/lets-spec/issues/374

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | On which changes does the test step run? | On any schema, for a change whose delta specs add or change at least one requirement (an ADDED or a MODIFIED requirement). Any other change, such as one that only removes or renames requirements, or has `skip_specs: true`, gets no test step: it is done without a session. | Evidence: #374 packet, *Scope* (in: "whatever its schema"; out: removed behavior, #413) |
| D2 | Where does the test step sit in the run? | As its own row in `lets-go`'s step table, between build contracts (the contracts round) and build (the code round). | Evidence: #374 packet, *Scope* |
| D3 | Which model writes the tests? | `lets-go` ranks the test step's models by `delegate.test.guidance`, like any other step's. No skill adds a rule about the builder's family. | Evidence: #374 packet, *Scope* |
| D4 | Which skill runs the test step? | A new skill, `lets-test`, the name `lets go step-prompt --for test` already prints. | Evidence: #374 packet, *Scope*; `lets/src/go/step-prompt.ts` (`SKILL`) |
| D5 | What may the test writer read? | The delta specs, the main specs they change, the contracts commit, and the project's tests and what it needs to run them. Never `design.md`, `tasks.md`, `brainstorm.md`, `proposal.md` or the pull request body. | Evidence: #374 packet, *Scope* |
| D6 | Which requirements get a failing test? | Each ADDED requirement, and each new or changed scenario of a MODIFIED requirement. | Evidence: #374 packet, *Scope* |
| D7 | What does the test writer commit? | One `test:` commit, with its model's `Co-Authored-By` trailer and a trailer that `lets go records` reads, as the contracts round's commit has. | Evidence: #374 packet, *Scope*; ADR-045 |
| D8 | What may the test writer change? | Test files, test helpers and fixtures only. Never source code, contracts, specs, `tasks.md`, or anything under `openspec/changes/<name>/` or `docs/decisions/`. | Assumption |
| D9 | What does the test writer do when it cannot test a requirement because a contract is missing? | It gives that requirement no test, and names the requirement and the reason in its commit message. The code round then tests it under today's rules. | Assumption |
| D10 | What does the test writer do when one of its tests passes before any code is written? | It rewrites the test until it fails because the behavior is missing. If the behavior already exists, it commits nothing and stops with `failed`, naming the requirement and the test, because the plan assumed the behavior was missing. | Assumption |
| D11 | What does the test writer commit when it gives no requirement a test? | One empty commit (`git commit --allow-empty`) as `test:`, with its trailers, whose message names each requirement and why it has no test. The step then has a record, and the code round runs next. | Assumption |
| D12 | How does the code round know which requirement each test checks? | The `test:` commit's message lists each requirement it tested, with the names of its tests, and each requirement it gave no test, with the reason. The code round finds that commit through `lets go records`, as it finds the contracts commit. | Assumption |
| D13 | Does the test step still run once the code round has ticked a task? | No. It runs only while no task in `tasks.md` is ticked. Once one is, it is done without a session, with a fixed Skip line, and the code round tests any requirement left without a test under today's rules. | Assumption |
| D14 | Does the test step run again when the plan changes before any task is ticked? | Yes. The test record counts only while its commit is newer than the contracts round's commit and the plan has not changed since. A revised plan reruns the contracts round, and then the test step. | Assumption |
| D15 | What does the code round do with the test writer's tests? | It writes none of them itself, ticks a task when the test writer's tests for it pass, and never edits one. When it thinks one is wrong, it stops with `failed` and names the test. | Evidence: #374 packet, *Scope* |
| D16 | Which tests count as the test writer's? | Every test, helper and fixture that the test writer's commit adds or changes. The code round may still add its own tests, even in the same files, for requirements the test writer gave no test. | Assumption |
| D17 | What about a requirement the test writer gave no test? | It keeps today's rules: the code round writes its failing test, then the code. | Evidence: #374 packet, *Scope* |
| D18 | How does the code round learn the test step's rules? | From the step prompt and `lets-build`. The schemas name neither `lets-go`, its records nor `lets-test`. | Evidence: #374 packet, *Scope* |
| D19 | Does `lets-build`, run by hand outside `lets-go`, change? | Only through what the branch holds. Run alone, it still builds in one session. When the branch has a test record, it follows the code round's rules for the test writer's tests, because it reads `lets go records` before it builds. | Assumption |
| D20 | How does the glossary's *Step* entry read? | "One unit of work that `lets-go` runs in its own session: shape, plan, review plan, build, test or review build. `lets delegate step --for` names them as `shape`, `plan`, `review-plan`, `build`, `test` and `review-build`." The same in `skills/lets-go/references/terms.md`. Committed in fc7c6977. | User: agreed in the closed plan's brainstorm (pull request #410, D11), quoted in #374's packet |
| D21 | How does the glossary's *Test writer* entry read, given that it says the writer's family "differs from the builder's whenever one can run"? | That sentence becomes: "Its model is picked by the test step's guidance, `delegate.test.guidance`, like any other step's." Committed in c4e953ef. | User |
| D22 | What stays out of this story? | Asking the user about a disputed test (#412), removed behavior and wording-only requirements (#413), and a bug's reproduction (#375). | Evidence: #374 packet, *Scope* (out) |

## Changes from the story

- **Added:** the test step runs only while no task is ticked (D13). The packet does not say what happens to a change that is mid-build when this ships, or whose plan changes mid-build. The test writer cannot read `tasks.md`, so it cannot tell which behavior is already built.
- **Added:** the glossary's *Test writer* entry changes (D21), so it no longer promises a family rule the packet drops. The packet names `openspec/glossary.md` but not this entry.
- **Done during planning:** the *Step* entry (D20, commit fc7c6977) and the *Test writer* entry (D21, commit c4e953ef) are committed on this branch as `docs:` commits of their own.

Confirmed by user: yes
