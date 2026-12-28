<!-- Each task must make sense to an agent and reviewer without the planning conversation. Name an observable outcome, its location when needed, and how to verify it. Preserve checkbox syntax and tags. -->

<!-- Design: design.md, decisions 1 to 6. Rule: docs/decisions/ADR-056. Specs: specs/go-step-prompt/spec.md and specs/lets-go/spec.md. -->

## 1. The step prompt states the rule

- [x] 1.1 [medium] `lets go step-prompt --for <step> --name <name>` prints a `## Questions` section that states the rule of *The step prompt says what a step leaves when it stops to ask*, for `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`. The rule tells the step to discard work that would finish it: `tasks.md` for plan, and the edits of the `Lets-Step` commit for build contracts and test. It tells the step to commit each other file it wrote outside `.workspace/`, or discard what its own skill says to discard. It tells the step to commit `brainstorm.md` on its own as `docs:` with the `issue_kind` line, and to open the draft pull request only when the branch has none. It ends with `lets go records <name>`, with the real name, and a check that `disagreements` is empty and that the step's key under `done` is `false`. The text comes from `questions()` in `lets/src/go/step-prompt.ts` (design decisions 1, 4 and 5) (verify: node --test tests/go/step-prompt.test.ts) (✓ node --test tests/go/step-prompt.test.ts passed)
- [x] 1.2 [easy] The rule's text is the same for the six steps, at `--questions ask` and `--questions auto`, and with the three stack flags. The prompts of `--for shape`, for an issue and for an idea, and of `--for story` do not name `lets go records` (verify: node --test tests/go/step-prompt.test.ts) (✓ node --test tests/go/step-prompt.test.ts passed)

## 2. lets-go checks a needs-input report

- [x] 2.1 [medium] In `skills/lets-go/SKILL.md`, *Read the report* checks a `needs-input` report from any step but shape, as *A needs-input report is checked against the records* says. Say the check in the paragraph that already checks a `done` report, so the shared part is written once (design decision 2):
  - `lets go records <name>` runs again. A non-zero exit, or a `MERGED` or `CLOSED` pull request, stops the run as before the walk.
  - When `disagreements` is not empty, the report becomes `failed`. Its reason is `the step reported needs-input, but lets go records <name> finds records that disagree: `, then each entry's row, a colon, a space and its found, with `; ` between two entries.
  - When the `done` key maps the step to `true`, the report becomes `failed`. Its reason is `the step reported needs-input, but lets go records <name> says it is done`.
  - Before the word that a new run carries on, the check says what that run finds. For records that disagree, it prints each row's fix from `references/records.md` and says to make it first. For a step that is done, it says that the questions have no answers, and that the next run treats the step as done unless the user takes the commit off the branch.
  - The check runs before *Relay the questions* and *Pass the questions up*. So it writes no answers pair, adds no rounds line and runs no dispute round (design decision 3).
  - A contract test under `tests/contracts/`, modelled on `tests/contracts/review-plan-rule.test.ts`, finds both reasons' fixed parts in the skill, with line breaks read as spaces.
  (verify: node --test "tests/contracts/*.test.ts") (✓ node --test "tests/contracts/*.test.ts" passed for the tests of 2.1; those of 2.2 and 2.3 still fail)
- [x] 2.2 [easy] In `skills/lets-go/SKILL.md`, *Walk the step table*, two sentences name only the `done` report. The first says which output of `lets go records <name>` is the latest: the one from before the walk, or from after the last `done` report. The second says that after a `done` report, the walk runs `lets go records <name>` again. Each also names the `needs-input` report, as *Start finds, confirms, routes and claims the issue* and *A skipped step's line carries its evidence and date* now say. So do two summaries: the *Stops when* cell of *Walk the step table* in *The run at a glance*, and the `<reason>` row of *Placeholders* (design decision 2). The contract test of task 2.1 checks that *Walk the step table* names the `needs-input` report (verify: node --test "tests/contracts/*.test.ts") (✓ node --test "tests/contracts/*.test.ts" passed for the tests of 2.1 and 2.2; that of 2.3 still fails)
- [x] 2.3 [easy] In `skills/lets-go/references/story-run.md`, *End the story run*, the bullet for a failed step names a `needs-input` report that the records do not bear out, beside the `done` report it already names. So a story run's child ends with `failed at <step name>: ` and the reason of task 2.1. The contract test of task 2.1 checks that the bullet names `needs-input` (verify: node --test "tests/contracts/*.test.ts") (✓ node --test "tests/contracts/*.test.ts" passed)

## 3. Integration [depends-on: 1, 2]

- [x] 3.1 [medium] Every requirement in the change's two delta specs has at least one black-box or contract test, and the project's three checks pass: `pnpm test`, `nix flake check` and `mise run check`, as the repository's `CLAUDE.md` says (verify: pnpm test) (✓ pnpm test, nix flake check and mise run check passed; every requirement of the two delta specs has a test in tests/go/step-prompt.test.ts, tests/contracts/skills.test.ts or tests/contracts/needs-input-check.test.ts)

## Deviations Ledger

<!-- Dated notes on small departures from the plan, written during apply. Stop and ask the user about a large one. -->

- No code contract in the contracts round: the new parameter of the internal questions() in lets/src/go/step-prompt.ts (design decision 1) is not a public boundary, so the code round adds it.
- Tasks 1.1 and 1.2 share one commit: the code of 1.1 is the same for every walk step and mode, so 1.2 needed no code of its own.
