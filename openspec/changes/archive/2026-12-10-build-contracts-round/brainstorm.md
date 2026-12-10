<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#411 build-contracts-round — lets-go builds a change with new or changed requirements in a contracts round, then a code round
https://github.com/sidereal-io/lets-spec/issues/411

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | On which schemas do the two build rounds run? | On every schema, `lets-minimal` included. Whether a change gets a contracts round depends only on its delta specs, never on the schema's name. Both schemas' apply instructions already build in the same three phases. | Evidence: #411 packet, *Scope* (out: a decision by schema name); `schemas/lets-minimal/schema.yaml` and `schemas/lets-standard/schema.yaml`, `apply` |
| D2 | What does the contracts round do? | It writes the shared contracts only (the build's Phase 1), commits them and ticks no task. The code round then goes on from the branch as the build does today: Phase 2, then Phase 3. | Evidence: #411 packet, *Scope* |
| D3 | Where does `lets go records` find the contracts round's record? | In a trailer on the contracts commit, such as `Lets-Step:`, never in the pull request body. The record counts only while the commit is an ancestor of `HEAD` and is newer than the last commit that changed the plan, so a revised plan makes the contracts round run again. | Evidence: #411 packet, *Scope*; PR #410, plan review round 6, finding 5 |
| D4 | Which commits change the plan, for D3? | The same commits as review plan's rule 4: a commit that changes `openspec/changes/<name>/` or `docs/decisions/`, leaving out `tasks.md` once a task in `HEAD` is ticked. A tick or a Deviations Ledger note in the code round never voids the contracts record. | Evidence: `lets/src/go/plan-review.ts`, `reviewPlanDone`, rule 4 |
| D5 | How does a round's session know which round it runs? | The step prompt says so. The schemas name neither `lets-go` nor its records, and this story does not edit them. | Evidence: #411 packet, *Scope* and *Relevant code* (`apply`, read only) |
| D6 | Does a change with no delta specs get a contracts round? | No. A change with `skip_specs: true`, or whose delta specs add, change or remove no requirement, builds in one round, as today. | Evidence: #411 packet, *Scope* |
| D7 | Is the test step part of this story? | No. #374 adds it between the two rounds. | Evidence: #411 packet, *Scope* (out) |
| D8 | Which delta-spec operations give a change a contracts round? | ADDED, MODIFIED or REMOVED. A removal changes behavior too, and #374's test step will test it. A change that only renames requirements gets no contracts round. | Assumption |
| D9 | What does the contracts round commit when it has no contract to write, for example when the change edits only skill text? | An empty commit (`git commit --allow-empty`) that carries the round's trailer and says the specs are the only contracts. The round then has a record, and the code round runs next. | Assumption |
| D10 | Does `lets-build`, run alone outside `lets-go`, change? | No. Run alone, it still builds contracts, failing tests and code in one session. Only the step prompt from `lets-go` splits the build into rounds. | Assumption |
| D11 | What happens to a change that is partly built, with ticked tasks but no contracts commit, when this ships? | The contracts round runs before the rest of the build. Phase 1 covers only pending tasks, so it writes their missing contracts or makes an empty commit. The same rule reruns the round after a plan changes mid-build. A change with every task ticked counts as done. | Assumption |
| D12 | Where does a Deviations Ledger note from the contracts round go? | In the contracts commit's message. The code round copies it into the Deviations Ledger in its first commit that ticks a task, so no session edits `tasks.md` before a task is ticked. | Assumption |
| D13 | Does `openspec/glossary.md` get a *Build round* entry? | Yes. The plan adds "Build round: one of the two sessions in which lets-go runs the build step, for a change whose delta specs add, change or remove a requirement. The contracts round commits the shared contracts only and ticks no task. The code round then builds the tasks, as the build step does when it runs once. A build round is not a step." The Step entry gains "The build step can run in two build rounds, each in a session of its own." | User: agreed when confirming the ledger |
| D14 | How is a contracts commit tied to its own change, so that another change's contracts commit, merged into the default branch, does not count? | By its tree. A commit with the `Lets-Step: build-contracts` trailer counts only when its own tree holds `openspec/changes/<name>/tasks.md`. `lets go records` applies the check, and `lets-build`'s code round takes the commit from its record (D15). The trailer's format does not change. | Assumption: plan review round 1, finding 1; lets-go accepted the review step's recommendation, and the user did not decide |
| D15 | How does `lets-build`'s code round find the contracts commit, and when does it hand off from it? | It takes the commit from the `build-contracts` record of `lets go records <name>`, so the plan rule applies there too, and a commit of an archived change with the same name does not count. It hands off, ticking the shared-contracts tasks and copying the notes, only while `tasks.md` is unchanged since that commit, so a resumed session does not copy the notes twice. `lets go records` reads the record with `git log -i --grep=Lets-Step:` and one `git cat-file --batch-check`. | Assumption: plan review round 2, finding 1; lets-go accepted the review step's recommendation, and the user did not decide |

## Changes from the story

- The packet says a change gets a contracts round when its delta specs "add or change at least one requirement". D8 widens this to removals as well.

Confirmed by user: yes
