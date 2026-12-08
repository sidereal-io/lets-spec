## Context

`lets go records <name>` decides whether review plan is done in `lets/src/go/plan-review.ts`. `planReview` reads only the body's `## Plan review` section and collects the rebuttal fix items, the lines that match `FIX_ITEM` (`<n>. Fixed in <commit>:`). `reviewPlanDone` applies rules 1 to 5 of *Check an earlier review*. Rule 4 lists the commits after the reviewed commit that change `openspec/changes/<name>/` or `docs/decisions/`, and needs each of them in the set of named fixes. A rebuttal fix enters that set only when `onlyPlan` finds that it changes nothing outside those two folders. Rule 5 counts the same rebuttal fixes against the **Required changes** list.

`lets/src/go/records.ts` reads the pull request body once and passes `planReview(body)` and the reviewed commit to `reviewPlanDone`. It already looks for a `## Code review` line, with `hasCodeReview`, for the walk's facts.

ADR-031 makes the skill's text the rule and the code its mechanical reader. So the rule must change in `lets-review-plan` and in `plan-review.ts` together, and `tests/contracts/review-plan-rule.test.ts` must hold each string the code depends on.

`lets-review-build` writes the **Code review** section. Its *Report* fixes the form of the `Reviewed:` line only. Its findings list has no fixed form today, so reviews write `CONFIRMED. Fixed in 006688d3: …`, `CONFIRMED, fixed in c1c75ea9.` and others.

## Goals / Non-Goals

**Goals:**

- Read the **Code review** section's fix items in one mechanical form (D9), and let rule 4 accept the commits they name, whatever paths they change (D1, D8).
- Keep rule 5 and the rebuttal fix rules exactly as they are (D3).
- Make `lets-review-build` write that one form, and state rule 3's archive check for a delta spec that a listed fix changed (D5).

**Non-Goals:**

- Judging whether a code review fix's diff fixes its finding. The review build step judged that when it wrote the section, as ADR-031 says for rebuttals.
- Keeping the fixes of earlier code review rounds when a later round replaces the section (D10).
- Code that checks rule 3 of `lets-review-build`. It stays prose that the review build step applies (D5).
- Any change to `lets-build` or to the `lets go records` help text (D6). The help already cites *Check an earlier review* without restating it.

## Test Seams

- **Primary test seam:** `tests/go/records.test.ts`. Its fixture repositories and stand-in `gh` drive `lets go records` end to end, and the `reviewPlanDone(r)` helper reads the `review-plan` key of `done`. Each new go-records scenario becomes one test there: a pull request body with a `## Code review` section, built by a small helper beside `reviewBody`.
- **Existing seams reused:** `tests/contracts/review-plan-rule.test.ts`, which reads the skill text. It gains the strings the code now reads, in `lets-review-plan` and in `lets-review-build`. The skill-text scenarios of `delegate-review` are checked there and in review, as earlier skill rules were.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** `lets go records`'s `review-plan` answer, which decides whether `lets-go` runs a plan review, and the prose of two skills. One package, on patterns that already exist. No new command, key or schema. The answer can only become `true` in more cases, and only for commits a **Code review** section names in the exact form.

## Decisions

**1. A separate reader for the Code review section.** Add `codeReviewFixes(body): string[]` to `plan-review.ts`. It finds the first line that is `## Code review`, after `trimEnd`, as `hasCodeReview` does, and reads to the next line that starts `## `. From each item line of that span (the existing `ITEM` pattern), it takes the commit of `^\s*\d+\.\s+CONFIRMED\. Fixed in ([0-9a-f]{4,40}):`, anchored after the item's number as `FIX_ITEM` is. `records.ts` passes the result to `reviewPlanDone` as a new `codeFixes` field of `ReviewPlanInput`.

- *Alternative:* add the fixes to `PlanReview`. Rejected: `PlanReview` models the Plan review section, and the record requirement says the record comes from that section only. A separate function keeps the two sections apart, as the specs do.
- *Alternative:* match anywhere in the body. Rejected: a Plan review finding can say `CONFIRMED.` too, and only the Code review section's fixes count.
- *Alternative:* match the form anywhere on an item's line. Rejected: a REFUTED or OUT-OF-SCOPE item that quotes the form would name a fix, and a code review fix skips `onlyPlan`. `lets-review-build` makes one commit per confirmed finding, so one fix per item is enough.

**2. Rule 4 takes the union of both kinds of fix.** In `reviewPlanDone`, resolve each code review fix with `resolveCommit`, drop those git cannot find, and add the rest to the `named` set beside the rebuttal fixes that pass `onlyPlan`. Code review fixes skip `onlyPlan` (D8). They need no ancestry check: rule 4 asks only whether each commit it lists is named, and it lists only commits after the review. The hash is checked by the pattern before it reaches git, and `resolveCommit` passes `--end-of-options`.

**3. Rule 5 reads only `review.fixes`.** The count and the "holds up" check stay on the rebuttal fixes alone, so a code review fix answers no required change (D3). No code there changes. One new test pins it.

**4. One exact form in `lets-review-build`.** *Report* gains: each finding is a numbered item; a CONFIRMED finding fixed in a commit starts the item, straight after its number, with `CONFIRMED. Fixed in <commit>:`, with a bare lowercase hash; an example list; and the reason, that `lets go records` reads only this form and a plan fix named any other way makes review plan run again (D9). REFUTED and OUT-OF-SCOPE items keep a free form: nothing reads them.

**5. Rule 4 of `lets-review-plan` names the second kind of fix.** *Check an earlier review* adds that a commit is also a fix when an item of the **Code review** section starts, after its number, with `CONFIRMED. Fixed in <commit>:` for it, whatever it changes, and that no other form names one; that the `git show` path check applies to rebuttal fixes only; and that such a commit counts as no fix item. The `APPROVE_WITH_CHANGES` bullets say "a fix item or a code review fix names each commit that rule 4's `git log` lists" in place of "a fix item names each commit": a commit named only by a Rebuttals line of another form calls for no new round, but the review is not finished until the list is rewritten, as `lets go records` counts it. The third bullet says "each fix commit that a fix item names holds up", and the line before the bullets says "all three hold" in place of "both hold".

**6. Rule 3 of `lets-review-build` compares with the archive commit's parent.** The archive's merges into `openspec/specs/` must match the delta specs as the archive commit's parent holds them, and each commit after `<head-sha>` that changed a delta spec must be a fix that an item of the section names in that form, and `git show` must show that it touches nothing but what its finding names, as rule 3's first bullet asks of a code fix. With no such commit, this is the old check against `<head-sha>`. To list those commits: `git log --oneline <head-sha>..<archive-sha>^ -- 'openspec/changes/<name>/specs/'`.

**7. The contract test covers both skills.** `review-plan-rule.test.ts` keeps its `RULE` list for `lets-review-plan`, adds `## Code review` and `CONFIRMED. Fixed in <commit>:` to it, and adds a second list for `lets-review-build` with the same two strings. The `missing` helper takes the list as a parameter.

**ADR.** Decisions 2 and 4 extend ADR-031's trust: the command now also trusts a **Code review** section's fix, whatever paths the commit changes. The ADR step records this, building on ADR-031.

## Risks / Trade-offs

- [A commit the **Code review** section names as a fix changes the plan beyond its finding, and no plan review sees it] → `lets-review-build` already limits a fix commit to what its finding names and calls anything else rework that needs a new review. The command trusts the section as ADR-031 trusts the rebuttals; the ADR states this.
- [Agents keep writing other forms, such as `CONFIRMED, fixed in c1c75ea9.`] → The answer stays `false` and review plan runs a new round: slow, but safe. The *Report* template and the contract test keep the form in the skill.
- [A later code review round replaces the section and drops earlier fixes] → Accepted (D10). Review plan runs a new round on those edits.
- [Rule 3 of `lets-review-build` has no code, so its new wording can drift] → The `delegate-review` scenarios state it, and review checks the skill against them.

## Migration & Rollback

N/A. No data or format changes shape. A pull request whose **Code review** section uses another form reads as it does today. Rollback is a revert of the change's commits.
