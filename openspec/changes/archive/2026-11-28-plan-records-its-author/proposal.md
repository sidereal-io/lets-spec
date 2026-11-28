<!-- Plain language: Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

Review plan must pick a reviewer from a family other than the plan's
author, but a plan step that `lets-go` runs leaves no record of its
family. So review plan guesses: it takes its own family and says the
author was not recorded. Both plan reviews in #308's run did this. A
review plan step on another family would guess wrong, and could pick the
author's own family as the reviewer.

## What Changes

- `lets delegate step run --for plan` adds an author section to the
  prompt it sends. The section names the family and model that `lets`
  asked the resolver for, and gives the exact `Co-Authored-By` trailer
  the session adds to every commit it makes (D2, D3). `lets` already
  knows this model: the step's record line on stderr names it. Other
  steps' prompts do not change (D1).
- When `lets` asks for the next model after a refusal, the section names
  that model, so the prompt always matches the model asked for.
- `lets-plan` tells the plan session to add the trailer from the author
  section to every commit it makes.
- `lets-review-plan` reads the family from that trailer. When at least
  one plan commit carries one, it no longer takes its own family, and its
  report does not say the author was not recorded. With no trailer, it
  keeps its current fallback (D5).
- `lets-go` does not compare the trailers' families with the step's
  record line (D4).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delegate-step`: a plan step's prompt gains an author section; the
  order of the prompt file's text, the author section and the answers
  section is set.
- `delegate-review`: plan review takes the author's family from the
  plan step's trailer before it falls back to its own family.

## Impact

- Code: `lets/src/delegate/step.ts` builds the prompt for each model it
  asks for. A small helper, beside `withAnswers` in
  `lets/src/delegate/report.ts`, writes the author section.
- Tests: `tests/delegate/step.test.ts` and
  `tests/lets/delegate/step.test.ts`.
- Skills: `skills/lets-plan/SKILL.md` and
  `skills/lets-review-plan/SKILL.md`. Other projects get them at the
  next release, through `lets sync`.
- The subagent fallback is unchanged: it saves the prompt `lets`
  composed, now with the author section for a plan step.
- No new command, option or output field.
