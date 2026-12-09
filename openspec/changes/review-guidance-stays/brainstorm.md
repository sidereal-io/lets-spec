**Why:** The README, the `delegate-config` spec and ADR-033 still say a review step's own session takes `delegate.plan` or `delegate.build` only until stories #354 and #355 ship, but both were closed as not planned on 2026-12-08, so the rule now stays and the docs mislead readers who wait for it to go.

## Story

#404 review-guidance-stays — a review step's own session keeps the plan or build guidance by design
https://github.com/sidereal-io/lets-spec/issues/404

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Which files change? | A new decision record (D3), a note on `docs/decisions/ADR-033-each-guidance-key-names-the-step-it-steers.md`, `README.md` and `openspec/specs/delegate-config/spec.md`. A search for "only until", "starts each reviewer" and "un-nest" finds the temporary rule nowhere else. | Evidence: #404 packet *Changed paths*; repository search |
| D2 | Does any behavior, code, key or `--for` value change? | No. `lets` code, the `lets delegate --help` sentence, `docs/resolvers.md`, the glossary's **Step** entry and the tests stay as they are. | Evidence: #404 packet *Scope* (Out) and *Relevant code* |
| D3 | What number does the new record take? | ADR-043: the highest number in `docs/decisions/` is ADR-042. | Evidence: `docs/decisions/` |
| D4 | What does the new record decide, and what does it supersede? | A review step's own session keeps taking `delegate.plan` or `delegate.build`, with no end date, because it answers the reviewer's findings for the author. It supersedes ADR-033's temporary clause: the *Decision* paragraph's "This rule is temporary" sentences and the two *Consequences* bullets that start "until #354 and #355 ship" and "until then". The read-only reviewers keep `delegate.review-plan` and `delegate.review-build`. | Evidence: #404 packet *Why* and *Scope* |
| D5 | What reasons and future does the record give? | The false `failed` reports that motivated un-nesting were fixed another way, and the un-nesting plan proved costly. It records that un-nesting may come back with the test step of epic #370. The reasons are written out in the record, so it stands alone without the issues. | Evidence: #404 packet *Why*; `lets-write-adrs` (stand alone) |
| D6 | How does ADR-033 point to the new record? | A blockquote note under its title, "Partly superseded by ADR-043", naming what no longer holds and what still does. Its `status` stays `accepted`, as ADR-011's did when ADR-033 partly superseded it. Its body stays unchanged. | Evidence: `docs/decisions/ADR-011-one-config-file-shaped-like-the-commands.md` |
| D7 | What does the README say instead? | The paragraph after the guidance table drops "only until `lets-go` starts each reviewer itself, as stories #354 and #355 plan" and the "Until then" sentence. It says plainly that one value of `delegate.plan` or `delegate.build` serves both sessions. The table rows stay. | Evidence: #404 packet *Scope* |
| D8 | How does the spec change? | OpenSpec refuses a MODIFIED requirement that renames a scenario, as the archived change retire-handoff found. So the requirement *The README explains every guidance key* is REMOVED, with a reason that says so, and ADDED back as *The README's guidance table explains every key*. The new text is the old text, except that the README states that a review step's own session takes `delegate.plan` or `delegate.build`, so one value serves both sessions, with no end date. The scenario *The shared rows say the rule is temporary* becomes *The shared rows say one value serves both sessions*. The other four scenarios stay unchanged. | Assumption (the new requirement name and the new scenario name; lets-go accepted the step's recommendations) |

## Changes from the story

None.

Confirmed by user: yes
