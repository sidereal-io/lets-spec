**Why:** The `lets-review-plan` skill lets an author write the **Rebuttals** list in a form that `lets go records` does not count, so a finished `APPROVE_WITH_CHANGES` review reads as not done and `lets-go` stops with no way forward but a hand edit.

<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#389 rebuttals-match-the-parser — the lets-review-plan skill and lets go records agree on the form of the Rebuttals list.
https://github.com/sidereal-io/lets-spec/issues/389

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What does the skill say about the form of the **Rebuttals** list? | One form, in *Rebuttals*, the *Report* template and *Check an earlier review*: one numbered `Fixed in <commit>:` item for each required change, in the order of the required changes. A rebuttal of a finding, or of part of one, that no required change covers is written so that the command does not count it. | Evidence: #389 packet, *Scope* |
| D2 | What does a second run of the step do with a list in another form? | *Check an earlier review* counts fix items as the command does, so it finds the list unfinished and the step rewrites it in the one form. | Evidence: #389 packet, *Scope* and *Expected* |
| D3 | Does the parser change? | No. `FIX_ITEM` still needs the colon straight after the commit, a mixed item such as `Fixed in <sha> for …` is still not counted, and a **Plan review** section written before this change reads as it does today. Only the code's comment changes. | Evidence: #389 packet, *Scope*; `lets/src/go/plan-review.ts` |
| D4 | When one commit makes several required changes, how many fix items does the list hold? | One for each required change, each naming that commit. The command counts fix items against required changes, not distinct commits. | Evidence: `lets/src/go/plan-review.ts` rule 5; #389 packet, *Actual* |
| D5 | What stays out? | A parser that accepts mixed items; `lets go records` saying why review plan is not done; where the list is written once the plan step answers the findings (#354); what a plan change after the review means (#390). | Evidence: #389 packet, *Scope* |
| D6 | How is a rebuttal of a finding, or of part of one, that no required change covers written? | As an unnumbered line after the numbered fix items in the same **Rebuttals** list: `- Finding <n>, rebutted: <the evidence>.`, or `- Finding <n>, rebutted in part (<the part>): <the evidence>.`. The count ignores it, so the parser needs no change. The line must not start with `- **`, because that ends the list. | Assumption |
| D7 | Must each fix item name the finding it fixes? | Yes. Each fix item names the finding or findings its required change fixes, as `1. Fixed in <commit>: finding <n>, <what changed>`, so every finding is traced to a fix or a rebuttal in one place. A finding that a fix item covers completely needs no other line. | Assumption |
| D8 | Which specs describe the new behavior? | `go-records`: the requirement *Review plan's done answer applies Check an earlier review* says the template numbers rebuttals by required change, not by finding, and keeps the count. `delegate-review`: a new requirement states the skill's form for the **Rebuttals** list, and that *Check an earlier review* counts fix items and rewrites a list in another form. | Assumption |
| D9 | Which tests pin the change? | `tests/contracts/review-plan-rule.test.ts` checks for `Fixed in <commit>:` with the colon. `tests/go/records.test.ts` adds two cases: one commit named by N fix items for N required changes reads as done; a mixed item `N. Fixed in <sha> for …` is not counted and reads as not done. | Assumption |
| D10 | Does ADR-031 change? | No. The decision it records does not change, and its consequence that a rebuttal in another form is not counted stays true. | Assumption |

## Changes from the story

None. The story stands as written.

Confirmed by user: yes
