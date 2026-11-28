<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- `lets delegate step run` in `lets/src/delegate/step.ts` reads the
  prompt file, adds the answers section with `withAnswers` from
  `lets/src/delegate/report.ts` when `--answers-file` is given, and then
  calls `withModels`. `withModels` (in `lookup.ts`) tries each `--model`
  in turn until a resolver accepts one. Today the prompt is built once,
  before `withModels`, so every model gets the same text.
- The record line on stderr already names the family and model, from
  `parseModel` of the `--model` value that was accepted. So `lets`
  knows the model before the session starts. The author section uses
  the same value.
- The subagent resolver starts no session. Its `step` saves the prompt
  it is given to `.workspace/lets-delegate/<name>.prompt.md` and refuses,
  so `withModels` asks it again for each model, and the file ends up
  holding the prompt for the last model. When `lets delegate step
  instructions` lists no options, `lets-go` passes its own family as
  the one model (`skills/lets-go/SKILL.md`, *Run a step*, step 3), and
  its subagent runs on that family.
- `lets-review-plan` (*Find the author*) reads
  `git log --format='%(trailers:key=Co-Authored-By,valueonly)'` over
  the plan's paths, and counts each family a trailer names. Some
  harnesses already add a trailer of their own, such as
  `Claude Opus 5.5 <noreply@anthropic.com>`. Others add none.

## Goals / Non-Goals

**Goals:**

- Every commit a plan step makes carries a trailer that `lets` wrote
  the value of, naming the family and model it asked for.
- Review plan reads the family from that trailer without guessing.

**Non-Goals:**

- Checking after the step that the session added the trailer (D4).
- Author sections for any step but plan, or for plans written by hand
  (D1).
- Changing the record line, the report, or any option of
  `lets delegate step run`.

## Test Seams

- **Primary test seam:** `tests/delegate/step.test.ts`. It runs
  `lets delegate step run` as a program, with stand-in CLIs whose
  `inputs()` return the exact prompt each one received. Every
  `delegate-step` scenario in this change can be asserted there,
  including the refused model and the prompt the subagent resolver
  saves.
- **Existing seams reused:** the `stepRun` helper in
  `tests/delegate/steps.ts`, which takes `for` and `models`, and the
  existing answers and refusal tests in the same file. The
  `delegate-review` scenarios live in skill text; `pnpm test` runs the
  contract tests that check skill text, and the task's verify reads the
  edited section.

## Scrutiny Tier & Blast Radius

- **Tier:** low
- **Blast radius:** the prompt that `lets delegate step run --for plan`
  sends, and two skills' text. No new option, output field or config
  key. A wrong section affects plan-step commits only.

## Decisions

1. **The trailer's value is the `--model` value itself:**
   `Co-Authored-By: claude/claude-opus-5-5`, or `Co-Authored-By: gemini`
   for a bare family. `parseModel` already reads this form, review plan
   can split the family off at the first `/`, and the value is exactly
   what the record line names. *Alternatives:* a `Name <email>` value,
   as GitHub expects for co-author credit. Rejected: there is no honest
   email for a model family, and a made-up address could credit a real
   GitHub account. Without an email, GitHub shows no co-author, which
   is what we want.
2. **The section is built per model, inside the `withModels` callback.**
   The prompt sent for each model names that model, so a refusal never
   leaves the wrong name in the prompt. *Alternative:* build it once
   with the first model. Rejected: after a refusal the trailer would
   name a model that never ran.
3. **The section goes after the prompt file's text and before the
   answers section.** The answers scenarios still hold: the prompt
   starts with the prompt file's text and ends with the answers. A new
   helper, `withAuthor(prompt, model)`, sits beside `withAnswers` in
   `report.ts`, and `step.ts` composes prompt file text, then
   `withAuthor` for `--for plan`, then `withAnswers`.
4. **The section's text is fixed in code:**

   ```text
   ## Author

   lets asked for this session on <model>. Put this line in the
   trailer block of every commit you make in this step: the last
   paragraph of the message, after a blank line, together with any
   other trailer you or your harness add.

   Co-Authored-By: <model>
   ```

   Git reads trailers only from the message's last paragraph. A line
   joined to the body text, or followed by a blank line and another
   trailer, is not read, and review plan would not see it.

   The section says what to do, so a session that does not run
   `lets-plan` still follows it. `lets-plan` also gets a rule that
   points at the section, because the plan skill owns its rules
   (ADR-029).
5. **Only `--for plan` gets the section.** `step.ts` already has the
   intent as `for`. A story run (`--for story`) is not a step: it runs
   a child `lets-go` session that calls
   `lets delegate step run --for plan` itself, so its plan commits get
   the section from that inner call.
6. **Review plan reads both kinds of trailer.** Its *Find the author*
   keeps the `git log` command, and says that a value of `<family>` or
   `<family>/<model>` names the family before the `/`. Other trailers,
   such as a harness's own, still count as now. Its fallback stays for
   when no plan commit carries a trailer that names a family (D5).
   When the trailers name more than one family, its *Run the review*
   ranks families outside every author family above the rest, passes
   one author family as `--source-family`, and its *Report* says
   `independent: yes` only for a reviewer outside every author family,
   as build review already does.

## Risks / Trade-offs

- [The session ignores the section and makes a commit with no trailer]
  → Review plan still counts the trailers it finds on the other plan
  commits. With none at all, it falls back as today, and the report
  says the author was not recorded. D4 keeps any check out of scope.
- [The subagent path names the family `lets-go` passed, not a model
  `lets` started] → With no options, `lets-go` passes its own family,
  and its subagent runs on that family. The trailer then names the
  family only, which is all review plan needs. This is no worse than
  today's fallback.
- [A harness adds its own trailer that names another family] → Review
  plan counts every family named, so it treats both as authors and
  picks a reviewer outside both. It may reject a reviewer it could have
  used; it never picks the author's family.

## Migration & Rollback

N/A. Plan commits made before this change have no trailer, and review
plan's fallback covers them. To roll back, revert the commits; nothing
is stored.
