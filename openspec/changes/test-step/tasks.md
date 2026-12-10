<!-- Plain language: Each task must make sense to an agent and reviewer without the planning conversation. Name an observable outcome, its location when needed, and how to verify it. Preserve checkbox syntax and tags. -->

## 1. Shared contracts

- [ ] 1.1 [easy] The walk knows six rows, `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, in that order, with record types for `build-contracts` (`commit`, `date`, `pr`, `authors`) and `test` (`commit`, `date`, `pr`, `writer`, `fallback`); the pull request section reader and the ancestor check in `lets/src/go/plan-review.ts` are shared so records can read a `## Tests` section, and the **Tests** line starts the command reads are exported for `tests/contracts/test-step-lines.test.ts` (design decisions 3 and 4) (verify: pnpm check)

## 2. lets go records [depends-on: 1]

- [ ] 2.1 [medium] `lets go records <name>` prints the `build-contracts` record from the **Tests** section's `Contracts: ` line, with the commit's author date and its `Co-Authored-By` values as `authors`, or `null` in each case the go-records spec lists, a commit that is not an ancestor of `HEAD` included (verify: node --test tests/go/records.test.ts)
- [ ] 2.2 [medium] `lets go records <name>` prints the `test` record from the **Tests** section's `Tests: `, `- **Test writer:** ` and `- **Fallback:** ` lines, or `null` in the same cases, and also when the `build-contracts` record is `null` or the contracts commit is not an ancestor of the tests commit; it prints all nine keys in the spec's order (verify: node --test tests/go/records.test.ts)
- [ ] 2.3 [medium] The `done` key answers `build-contracts` and `test` alike: each is done on `lets-minimal`, on `all_done`, with the row's record, or with an archive folder; a rebase that leaves both records `null` keeps both rows done on `all_done` and leaves them not done on `ready`; the `null-record` disagreement never names either row (verify: node --test tests/go/records.test.ts)
- [ ] 2.4 [easy] `lets go records --help` names the six record keys, the fields `authors`, `writer` and `fallback`, and says the two new records come from the **Tests** section (verify: node --test tests/go/records.test.ts)

## 3. lets go step-prompt [depends-on: 2]

- [ ] 3.1 [medium] `lets go step-prompt --for build-contracts` prints the contracts round's prompt with the same flags and rules as `--for build`, its help names the value, and `lets delegate` still refuses `build-contracts` (verify: node --test tests/go/step-prompt.test.ts tests/delegate/instructions.test.ts)

## 4. lets-test, the apply instruction and lets-build [depends-on: 1]

- [ ] 4.1 [complex] A new `skills/lets-test/SKILL.md` runs the test step as the test-step spec says: its checks; what it reads, the change's `.openspec.yaml`, the pull request body, `AGENTS.md`, `CLAUDE.md`, the test-runner configuration, `openspec/config.yaml` and the glossaries included; failing tests for every requirement; one `test:` commit, empty on a change with `skip_specs: true`; a push; the **Tests** section's lines, with `unknown` when the prompt has no `## Author` section and a model with no `/` as its own family; the report's first evidence line. In the same task, `flows.json` ships it in the standard flow only, the `lets-standard` apply instruction names the `lets-test` skill as the one that writes a test writer's tests, and the README's *What is this thing?* says five step skills, its step-skills table has a `lets-test` row, and the `standard` flow's tables name it (verify: node --test tests/contracts/skills.test.ts tests/release/build.test.ts && node --test --test-name-pattern "skills/lets-test/SKILL.md" tests/contracts/test-step-lines.test.ts)
- [ ] 4.2 [medium] The `lets-standard` apply instruction tells the builder, when the **Tests** section has a `Tests: ` line, to skip Phase 2; to tick the shared-contracts tasks and move each `- **Held deviation:** ` note into the ledger in its first commit, a commit of its own when every task is a shared-contracts task; never to change a test writer's test on its own judgment; to stop with `needs-input` and no recommendation on a wrong test or an untested requirement; to make only a user-approved change in its own `test:` commit; and, on an answer that ends with the "lets-go accepted the step's recommendation" marker, to change no test and stop with a `failed` report that names the test. The commit rule allows the empty contracts commit, no tick in it, and no Phase 2 commit after the test step; `lets-minimal` is unchanged (verify: node --test tests/openspec/compat.test.ts tests/contracts/skills.test.ts && node --test --test-name-pattern "schemas/lets-standard/schema.yaml" tests/contracts/test-step-lines.test.ts)
- [ ] 4.3 [medium] `skills/lets-build/SKILL.md` has a contracts round section: Phase 1 only, no task ticked, exactly one commit (empty when nothing changes), a push, the **Tests** section's `Contracts: ` line with no blank line after `## Tests`, removal of the test step's four lines when it replaces a `Contracts: ` line, a `- **Held deviation:** ` line for a held note, then a `done` report; a build without the round is unchanged (verify: node --test tests/contracts/skills.test.ts && node --test --test-name-pattern "skills/lets-build/SKILL.md" tests/contracts/test-step-lines.test.ts)

## 5. lets-go walks six rows [depends-on: 4]

- [ ] 5.1 [complex] `skills/lets-go/` walks six rows: the step table's `build-contracts` and `test` rows, with `<writer>` and `<fallback>` explained in *The step table* only; the two-rounds sentence; the new `Done` and `Skipped` lines, the two `on record for this branch` lines included; *Walk the step table* pointing to *The step table* for those rows' Skip lines; review plan leading to build contracts; the `<session>` row naming the two new steps; `<for>` for both rows; the test step's ranking away from the builder's family and `delegate.test.guidance` in *Run a step*; the done-report check for every row; and *Start the story run* in `references/epic-run.md` removing `<name>-build-contracts-rounds.txt` and `<name>-test-rounds.txt`. The README's `lets-go` section names the test step (verify: node --test --test-name-pattern "skills/lets-go/SKILL.md" tests/contracts/test-step-lines.test.ts && node --test "tests/contracts/*.test.ts")

## 6. Integration [depends-on: 3, 5]

- [ ] 6.1 [medium] Every requirement in this change's specs has at least one black-box or invariant test, and the project's three checks pass (verify: pnpm test && nix flake check && mise run check)

## Deviations Ledger

<!-- Dated notes on small departures from the plan, written during apply. Stop and ask the user about a large one. -->
