<!-- Plain language: Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

Since #374, a test writer writes a change's tests before its code, but nothing steers it away from the builder's model family. When the guidance is silent, the same family can write the contracts, the tests and the code, and the tests can share the code's blind spots. The fix must not lengthen the skills or stop a run (D1, D2).

## What Changes

- `lets delegate step instructions --for test` lists the models outside the contracts round's family first. The family comes from the `Co-Authored-By` trailer of the change's `Lets-Step: build-contracts` commit (D4, D5).
- `lets delegate step instructions --for build` lists the models outside the test writer's family first. The family comes from the `Co-Authored-By` trailer of the change's `Lets-Step: test` commit. This order also reaches the review build step's own session, which runs `--for build` too (D4, D5, D7).
- The order applies whether or not the step has guidance. `lets-go` still ranks the guidance first, then the order the options came in, so the family order only decides between models the guidance leaves level (D3).
- No model is left out, and no run stops for lack of another family. When the commit or its trailer is missing, or names no known family, the options keep the resolver's order (D1, D6).
- No new setting, value, output field or report line (D1, D8).
- `lets-go` rewrites one sentence: the one that says no rule ties the test step's models to the build model's family (D11).
- The README's *Set up delegation* section documents the order, and the `delegate.test` row's "sensible value" changes (D10).
- The glossary's *Test writer* entry already says the new rule (D9, commit 864cedfb).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delegate-instructions`: `options` comes in a family order for `--for test` and `--for build`, not only the resolver's order.
- `lets-go`: the test step's models are no longer ranked with "no rule about the build model's family"; the command's order brings another family first.

## Impact

- **Code:** `lets/src/delegate/instructions.ts` reorders `options`; a helper reads the two step commits' trailers, reusing what `lets/src/go/records.ts` already does to find them. The help text of `lets delegate step instructions` in `lets/src/main.ts`.
- **Skills:** one sentence in `skills/lets-go/SKILL.md` (*The change's name*). No skill gets longer.
- **Docs:** `README.md` (*Set up delegation*).
- **Tests:** `tests/delegate/instructions.test.ts`, run in a Git repository with real step commits.
- **Out of scope:** the reviews' own rules for picking another family (D12).
