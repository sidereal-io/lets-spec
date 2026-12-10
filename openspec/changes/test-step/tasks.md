<!-- Plain language: Each task must make sense to an agent and reviewer without the planning conversation. Name an observable outcome, its location when needed, and how to verify it. Preserve checkbox syntax and tags. -->

## 1. Shared contracts

- [ ] 1.1 [easy] The walk knows six rows, `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, in that order, with record types for `build-contracts` (`commit`, `date`, `pr`, `authors`) and `test` (`commit`, `date`, `pr`, `writer`, `fallback`); the pull request section reader in `lets/src/go/plan-review.ts` is shared so records can read a `## Tests` section (design decisions 3 and 4) (verify: pnpm check)

## 2. lets go records [depends-on: 1]

- [ ] 2.1 [medium] `lets go records <name>` prints the `build-contracts` record from the **Tests** section's `Contracts: ` line, with the commit's author date and its `Co-Authored-By` values as `authors`, or `null` in each case the go-records spec lists (verify: node --test tests/go/records.test.ts)
- [ ] 2.2 [medium] `lets go records <name>` prints the `test` record from the **Tests** section's `Tests: `, `- **Test writer:** ` and `- **Fallback:** ` lines, or `null` in the same cases, and prints all nine keys in the spec's order (verify: node --test tests/go/records.test.ts)
- [ ] 2.3 [medium] The `done` key answers `build-contracts` and `test`: done on `lets-minimal`, on `all_done`, with a record, or with an archive folder; and the `null-record` disagreement never names either row (verify: node --test tests/go/records.test.ts)
- [ ] 2.4 [easy] `lets go records --help` names the six record keys, the fields `authors`, `writer` and `fallback`, and says the two new records come from the **Tests** section (verify: node --test tests/go/records.test.ts)

## 3. lets go step-prompt [depends-on: 2]

- [ ] 3.1 [medium] `lets go step-prompt --for build-contracts` prints the contracts round's prompt with the same flags and rules as `--for build`, its help names the value, and `lets delegate` still refuses `build-contracts` (verify: node --test tests/go/step-prompt.test.ts tests/delegate/instructions.test.ts)

## 4. Skills, schema and docs

- [ ] 4.1 [parallel] [medium] `skills/lets-build/SKILL.md` has a contracts round section: Phase 1 only, exactly one commit (empty when nothing changes), the **Tests** section's `Contracts: ` line, a `- **Held deviation:** ` line for a held note, then a `done` report; a build without the round is unchanged (verify: node --test "tests/contracts/*.test.ts")
- [ ] 4.2 [parallel] [medium] The `lets-standard` apply instruction tells the builder, when the **Tests** section has a `Tests: ` line, to skip Phase 2, never change a test writer's test on its own judgment, stop with `needs-input` on a wrong test or an untested requirement, make only a user-approved change in its own `test:` commit, and move each held deviation into the ledger with its first Phase 3 commit; `lets-minimal` is unchanged (verify: node --test tests/openspec/compat.test.ts "tests/contracts/*.test.ts")
- [ ] 4.3 [complex] A new `skills/lets-test/SKILL.md` runs the test step as the test-step spec says (checks, what it reads, failing tests for every requirement, one `test:` commit, the **Tests** section's lines, the report's first evidence line); `flows.json` ships it in the standard flow only, and the README's step-skills table has its row (verify: node --test "tests/contracts/*.test.ts" tests/release/build.test.ts)
- [ ] 4.4 [complex] `skills/lets-go/` walks six rows: the step table's `build-contracts` and `test` rows, the two-rounds sentence, the new `Done` and `Skipped` lines with `<writer>` and `<fallback>` in *Placeholders*, `<for>` for both rows, the test step's ranking away from the builder's family in *Run a step*, and the done-report check for every row; the README's `lets-go` section names the test step (verify: node --test "tests/contracts/*.test.ts")

## 5. Integration [depends-on: 3, 4]

- [ ] 5.1 [medium] Every requirement in this change's specs has at least one black-box or invariant test, and the project's three checks pass (verify: pnpm test && nix flake check && mise run check)

## Deviations Ledger

<!-- Dated notes on small departures from the plan, written during apply. Stop and ask the user about a large one. -->
