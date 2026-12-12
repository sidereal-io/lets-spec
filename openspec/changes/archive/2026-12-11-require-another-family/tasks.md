<!-- Plain language: Each task must make sense to an agent and reviewer without the planning conversation. Name an observable outcome, its location when needed, and how to verify it. Preserve checkbox syntax and tags. -->

## 1. Shared contract

- [x] 1.1 [medium] `lets/src/go/records.ts` exports `stepCommits(io, root, name)`, which returns the full hashes of the change's contracts commit and test commit, each or `null`, by the same rules as the `build-contracts` record and the `test` record (design D1). `lets go records` keeps using the same helpers, and its output does not change (verify: node --test tests/go/records.test.ts) (✓ node --test tests/go/records.test.ts passed, 195 tests; tsc --noEmit passed)

## 2. The family order [depends-on: 1]

- [x] 2.1 [complex] `lets delegate step instructions --for test` lists the models outside the families of the contracts commit's `Co-Authored-By` trailers first, then the rest, each group in the resolver's order, and leaves none out. The change is the current branch (design D2 to D4). Covers the delta's scenarios *The test writer comes from outside the contracts round's family*, *Only the builder's family can run*, *Guidance leaves the order in place* and *Two trailers*, tested in a Git repository with real step commits (verify: node --test tests/delegate/instructions.test.ts) (✓ node --test tests/delegate/instructions.test.ts passed, 55 tests; tsc --noEmit passed)
- [x] 2.2 [medium] `lets delegate step instructions --for build` lists the models outside the families of the test commit's `Co-Authored-By` trailers first, by the same partition. Covers *The code round comes from outside the test writer's family* and *The contracts round runs before the test step* (verify: node --test tests/delegate/instructions.test.ts) (✓ node --test tests/delegate/instructions.test.ts passed, 57 tests; tsc --noEmit passed)
- [x] 2.3 [medium] `options` keeps the resolver's order, with exit 0 and nothing new on stderr, when there is no builder family: no record, another change's contracts commit on a stacked branch, a trailer that names no family, a detached `HEAD`, or a Git read that fails; and for every intent other than `test` and `build` (design D5, D6). Covers *No contracts round yet*, *Another change's contracts round*, *A trailer that names no family*, *Another intent keeps the resolver's order* and *Not on a branch* (verify: node --test tests/delegate/instructions.test.ts) (✓ node --test tests/delegate/instructions.test.ts passed, 59 tests)
- [x] 2.4 [easy] The help of `lets delegate step instructions` (`INSTRUCTIONS_HELP` in `lets/src/main.ts`) says that `--for test` and `--for build` list the models outside the builder's family first, read from the `Co-Authored-By` trailers of the commit `lets go records` names, and that no model is left out. Covers *The help names the order* (verify: node --test tests/delegate/instructions.test.ts) (✓ node --test tests/delegate/instructions.test.ts passed, 60 tests; tests/lets/delegate/cli.test.ts passed)

## 3. The texts [depends-on: 2]

- [x] 3.1 [parallel] [easy] In `skills/lets-go/SKILL.md`, *The change's name*, the sentence "Rank its models as for any other step: no rule here ties them to the build model's family." becomes one no longer than it, saying that `options` already lists the models outside the builder's family first (design D7). A contract test checks the delta's *The skill leaves the family order to the command* scenario (verify: node --test tests/contracts/skills.test.ts) (✓ node --test tests/contracts/skills.test.ts passed, 17 tests; the sentence went from 90 to 84 characters)
- [x] 3.2 [parallel] [easy] `README.md`, *Set up delegation*, says after the guidance table that `--for test` and `--for build` list another family's models first and that the guidance still ranks first; the `delegate.test` row's sensible value no longer asks for another family, since that is now the default. `tests/contracts/guidance-table.test.ts`'s `delegate.test` row test checks the new value (verify: node --test tests/contracts/guidance-table.test.ts) (✓ node --test tests/contracts/guidance-table.test.ts passed, 8 tests)

## 4. Integration [depends-on: 3]

- [x] 4.1 [easy] Every requirement in the change's delta specs has at least one black-box test, and the project's checks pass (verify: pnpm test && nix flake check && mise run check) (✓ pnpm test passed, 1640 tests and tsc; nix flake check passed; mise run check passed, 28 items; both delta specs' requirements have black-box tests in tests/delegate/instructions.test.ts, tests/contracts/skills.test.ts and tests/lets/delegate/cli.test.ts)

## Deviations Ledger

<!-- Dated notes on small departures from the plan, written during apply. Stop and ask the user about a large one. -->

- 2026-12-11, tasks 2.1 to 2.3: the tests run the `cli` resolver, as the design's test seam says. `cli` always lists gpt, then claude, then gemini, and lists claude bare, as `claude`. So it cannot list `claude/claude-opus-5-5` before `gpt/gpt-6-luna`, as several of the delta's scenarios assume. Each test keeps its scenario's rule but swaps the families, so that the order visibly moves: for example, the contracts round is credited to `gpt/gpt-6-luna`, and `--for test` must print `["claude","gpt/gpt-6-luna"]`. The behavior the scenarios require is unchanged.
