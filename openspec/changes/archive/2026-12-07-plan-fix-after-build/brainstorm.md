<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#390 plan-fix-after-build — a code review fix to a change's plan does not mark review plan as not done.
https://github.com/sidereal-io/lets-spec/issues/390

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What new commit counts as a fix under rule 4 of *Check an earlier review*? | On `lets-standard`, a commit that the pull request's **Code review** section names as the fix for a CONFIRMED finding, as well as a commit that the **Plan review** rebuttals name. `lets go records <name>` then keeps `"review-plan": true` once the section names the fix. | Evidence: #390 packet, *Expected* and *Scope* |
| D2 | What still calls for a new plan review round? | Any other commit after the reviewed commit that changes `openspec/changes/<name>/` or `docs/decisions/`, apart from a `tasks.md` edit once a task is ticked. This keeps the choice of commit `3f3e31aa`. | Evidence: #390 packet, *Expected* and *Scope* (out) |
| D3 | Does a code review fix count toward rule 5 under `APPROVE_WITH_CHANGES`? | No. Rule 5 counts only the **Rebuttals** list's fix items against the **Required changes** list. A fix that only the **Code review** section names answers no required change. | Evidence: #390 packet, *Notes for the plan* (Rule 5) |
| D4 | Which findings' fixes count? | Only a CONFIRMED finding's. A REFUTED or OUT-OF-SCOPE finding has no fix commit. | Evidence: #390 packet, *Expected*; `skills/lets-review-build/SKILL.md` *Act on the findings* |
| D5 | What does rule 3 of *Check an earlier review* in `lets-review-build` accept for the archive commit? | An archive commit whose merges into `openspec/specs/` match the delta specs as the listed fixes left them, not only as they stood at `<head-sha>`. Today no code checks this rule. | Evidence: #390 packet, *Scope* and *Notes for the plan* |
| D6 | What stays out? | Moving the answer to code review findings into the build step (#355); a new plan review for a plan edit that no review names; any change to `lets-build`, which the packet's *Changed paths* does not name, because the fix removes what a warning would warn of. | Evidence: #390 packet, *Scope* (out) and *Changed paths* |
| D7 | What does this branch start from? | The branch `rebuttals-match-the-parser` (pull request #392, open), not `main`. Both changes edit `lets/src/go/plan-review.ts` and *Check an earlier review* in `skills/lets-review-plan/SKILL.md`, so this change stacks on #392 and its pull request targets that branch. | Evidence: `git log origin/main..HEAD`; pull request #392 |
| D8 | Does a code review fix that changes code as well as the plan count under rule 4? A rebuttal fix may change only `openspec/changes/<name>/` and `docs/decisions/`; a code review fix changes what its finding names, which can be code and a spec in one commit. | Yes. It counts whatever paths it changes, when the **Code review** section names it as the fix for a CONFIRMED finding. `lets-review-build` already limits such a commit to what its finding names, and a plan-only rule would make authors split one fix into two commits. Rebuttal fixes keep the plan-only rule. | Assumption |
| D9 | In what form does the **Code review** section name a fix commit, so that `lets go records` can read it? Reviews write it in several ways today, such as `CONFIRMED. Fixed in 006688d3: …` and `CONFIRMED, fixed in c1c75ea9.` | One exact form, which `lets-review-build` states and `lets go records` reads: at the start of a numbered item of the **Code review** section, straight after its number, the text `CONFIRMED. Fixed in <commit>:`, where `<commit>` is a bare lowercase hash of 4 to 40 characters and the colon follows it directly. No other form is read. Reviews in other forms exist, such as pull request #393's `**CONFIRMED, fixed in a1a86545.**`; for them `review-plan` stays `false` and review plan runs a new round, as it does today. | Assumption |
| D10 | A later code review round replaces the whole **Code review** section, so the fixes of earlier rounds are no longer named. Should this change keep them in the section? | No, it stays out of scope. Review plan then reads as not done, and the change goes back to review plan, which reviews those plan edits in a new round. That is slower but safe, and matches how a plan edit that no review names is handled today. | Assumption |

## Changes from the story

None. The story stands as written.

Confirmed by user: yes
