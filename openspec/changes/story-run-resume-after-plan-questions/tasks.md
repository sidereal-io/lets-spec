<!-- Each task must make sense to an agent and reviewer without the planning conversation. Name an observable outcome, its location when needed, and how to verify it. Preserve checkbox syntax and tags. -->

<!-- Design: design.md, decisions 1 to 6. Rule: docs/decisions/ADR-056. Specs: specs/go-step-prompt/spec.md and specs/lets-go/spec.md. -->

## 1. The step prompt states the rule

- [ ] 1.1 [medium] `lets go step-prompt --for <step> --name <name>` for `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build` prints a `## Questions` section that states the rule of *The step prompt says what a step leaves when it stops to ask*: before a `needs-input` report, commit what the step wrote outside `.workspace/` or discard what its own skill says to discard; when `brainstorm.md` is committed and the branch has no pull request, push and open the draft pull request as the brainstorm instruction and any `## Stack` section say; then run `lets go records <name>`, with the real name, and check that `disagreements` is empty. The text comes from `questions()` in `lets/src/go/step-prompt.ts` (design decision 1) (verify: node --test tests/go/step-prompt.test.ts)
- [ ] 1.2 [easy] The rule's text is the same at `--questions ask` and `--questions auto`, and with the three stack flags, and the prompts of `--for shape`, for an issue and for an idea, and of `--for story` do not name `lets go records` (verify: node --test tests/go/step-prompt.test.ts)

## 2. lets-go checks a needs-input report

- [ ] 2.1 [medium] In `skills/lets-go/SKILL.md`, *Read the report*, a `needs-input` report from any step but shape is checked against the records, as *A needs-input report is checked against the records* says: `lets go records <name>` runs again; a non-zero exit, or a `MERGED` or `CLOSED` pull request, stops as before the walk; a non-empty `disagreements` makes the report `failed`, with the reason `the step reported needs-input, but lets go records <name> finds records that disagree: ` followed by each entry as `<row>: <found>`, joined with `; `. The check runs before *Relay the questions* and before *Pass the questions up*, so it writes no answers pair and adds no rounds line. Say it in the paragraph that already checks a `done` report, so the shared part is written once, and fix the *Walk the step table* sentence that names only the `done` check (design decisions 2 and 3). A contract test under `tests/contracts/` finds the reason's fixed part in the skill, with line breaks read as spaces (verify: node --test tests/contracts/needs-input-check.test.ts)
- [ ] 2.2 [easy] In `skills/lets-go/references/story-run.md`, *End the story run*, the bullet for a failed step names a `needs-input` report that the records do not bear out beside the `done` report it already names, so a story run's child ends with `failed at <step name>: ` and the reason of task 2.1. The contract test of task 2.1 checks that the bullet names `needs-input` (verify: node --test tests/contracts/needs-input-check.test.ts)
- [ ] 2.3 [easy] Only `skills/lets-review-build/SKILL.md`, of the files under `skills/`, holds `gh pr ready`, as *A pull request that holds only the plan stays a draft* says. No skill text changes for it (design decision 6); the contract test of task 2.1 adds the check (verify: node --test tests/contracts/needs-input-check.test.ts)

## 3. The records a broken round leaves

- [ ] 3.1 [parallel] [complex] A journey test in `tests/journey/journeys.test.ts` runs `lets delegate step run --for plan` with a stand-in session that ends with a `needs-input` report, then `lets go records <name>`, in three cases: the session leaves `openspec/changes/<name>/` untracked, and the records print a `dirty-tree` entry for it; the session commits `brainstorm.md` and opens no pull request, and the records print a `brainstorm-without-pull-request` entry for it; the session commits and the stand-in `gh` has the draft pull request, and the records print `"disagreements":[]`. Reuse the stand-ins and helpers in `tests/delegate/steps.ts` and `tests/support/lets.ts` (verify: node --test tests/journey/journeys.test.ts)

## 4. Integration [depends-on: 1, 2, 3]

- [ ] 4.1 [medium] Every requirement in the change's two delta specs has at least one black-box or contract test, and the project's three checks pass: `pnpm test`, `nix flake check` and `mise run check`, as the repository's `CLAUDE.md` says (verify: pnpm test)

## Deviations Ledger

<!-- Dated notes on small departures from the plan, written during apply. Stop and ask the user about a large one. -->
