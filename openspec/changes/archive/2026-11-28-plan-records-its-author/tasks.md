<!-- Plain language: Each task must make sense to an agent and reviewer without the planning conversation. Name an observable outcome, its location when needed, and how to verify it. Preserve checkbox syntax and tags. -->

## 1. The plan step's prompt names its model

Tests go in `tests/delegate/step.test.ts`, which runs `lets delegate step run` with stand-in CLIs; `inputs()` returns the prompt each stand-in received. The code is `lets/src/delegate/step.ts`, with a `withAuthor` helper beside `withAnswers` in `lets/src/delegate/report.ts`. The section's text is in design.md, Decision 4.

- [x] 1.1 [medium] `lets delegate step run --for plan --model claude/claude-opus-5-5` sends the prompt file's text, then a `## Author` section that holds the line `Co-Authored-By: claude/claude-opus-5-5`; with `--model claude` the line is `Co-Authored-By: claude`; `--for build` still sends the prompt file's text unchanged (verify: node --test --test-name-pattern="author" tests/delegate/step.test.ts) (✓ node --test --test-name-pattern="author" tests/delegate/step.test.ts passed)
- [x] 1.2 [medium] When the resolver refuses the first `--model` of a plan step, the prompt sent for the next model names only the next model in its `Co-Authored-By` line: build the section inside the `withModels` callback (verify: node --test --test-name-pattern="author" tests/delegate/step.test.ts) (✓ node --test --test-name-pattern="author" tests/delegate/step.test.ts passed)
- [x] 1.3 [easy] A plan step resumed with `--answers-file` sends the prompt file's text, then the `## Author` section, then the `## Answers` section, in that order (verify: node --test --test-name-pattern="author" tests/delegate/step.test.ts) (✓ node --test --test-name-pattern="author" tests/delegate/step.test.ts passed)
- [x] 1.4 [easy] With no lets config, a plan step with `--model claude` exits 3, and the prompt subagent saves in `.workspace/lets-delegate/<name>.prompt.md` holds `Co-Authored-By: claude` (verify: node --test --test-name-pattern="author" tests/delegate/step.test.ts) (✓ node --test --test-name-pattern="author" tests/delegate/step.test.ts passed)

## 2. The skills write and read the trailer [depends-on: 1]

- [x] 2.1 [parallel] [easy] `skills/lets-plan/SKILL.md` *Rules* says: when the prompt has an `## Author` section, put its `Co-Authored-By` line in the trailer block of every commit the step makes: the message's last paragraph, after a blank line, with any other trailers (verify: grep -n "## Author" skills/lets-plan/SKILL.md) (✓ grep -n "## Author" skills/lets-plan/SKILL.md passed)
- [x] 2.2 [parallel] [medium] `skills/lets-review-plan/SKILL.md` *Find the author* says a `Co-Authored-By` value of `<family>` or `<family>/<model>` names the family before the first `/`; every family named by a trailer is an author; the fallback that takes the session's own family, and its "author was not recorded" line in the report, applies only when no plan commit carries a trailer that names a family; with more than one author family, *Run the review* ranks families outside every author family next after the guidance and passes one author family as `--source-family`, and *Report* says `independent: yes` only for a reviewer outside every author family (verify: grep -n "<family>/<model>" skills/lets-review-plan/SKILL.md) (✓ grep -n "<family>/<model>" skills/lets-review-plan/SKILL.md passed)

## 3. Checks [depends-on: 2]

- [x] 3.1 [easy] Every project check passes: the Node tests and type check, the flake checks and OpenSpec validation (verify: pnpm test && nix flake check && mise run check) (✓ pnpm test && nix flake check && mise run check passed)

## Deviations Ledger

<!-- Dated notes on small departures from the plan, written during apply. Stop and ask the user about a large one. -->

- 2026-11-28, task 1.1: the section is built for each model inside the `withModels` callback from the start, which task 1.2 asked for. Building it once, with the first model, failed the existing background test that resumes a plan step after a refused model. Task 1.2 adds its own test for the refusal.
- 2026-11-28, task 2.2: the **Plan review** section gains an `- **Authors:** ` line, so the pull request report names every author family, as the delegate-review spec requires. The `Reviewed: ` and `- **Verdict:** ` lines that later checks read are unchanged.
- 2026-11-28, task 3.1: three tests outside `tests/delegate/` (`tests/journey/journeys.test.ts` and two in `tests/lets/delegate/cli.test.ts`) expected a plan step's prompt without the author section. Their expectations now hold it. Task 1.1 should have caught them; the full suite did.
