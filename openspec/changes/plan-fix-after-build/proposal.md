## Why

When review build fixes a CONFIRMED finding in a change's plan, such as a delta spec, `lets go records <name>` maps `review-plan` to `false` until the archive commit lands. A `lets-go` run that stops between the fix and the archive goes back to review plan on its next run, and reviews the plan again for a fix that a review already asked for. Nothing in `lets-build` or `lets-review-build` warns of this.

## What Changes

- Rule 4 of *Check an earlier review* in `lets-review-plan` counts a second kind of fix: a commit that the pull request's **Code review** section names as the fix for a CONFIRMED finding (D1, D4). Such a commit counts whatever paths it changes, code included (D8). A fix that the **Rebuttals** list names keeps the rule that it changes only `openspec/changes/<name>/` and `docs/decisions/`.
- Any other commit after the reviewed commit that changes the plan still calls for a new plan review round, apart from a `tasks.md` edit once a task is ticked (D2). This keeps the choice of commit `3f3e31aa`.
- Rule 5 does not change: under `APPROVE_WITH_CHANGES`, only the **Rebuttals** list's fix items count against the **Required changes** list. A code review fix answers no required change (D3).
- `lets-review-build` gives each fix in the **Code review** findings list one exact form: the text `CONFIRMED. Fixed in <commit>:` straight after the number of a numbered item, with a bare lowercase hash of 4 to 40 characters and the colon straight after it (D9). `lets go records` reads that form and no other.
- `lets go records <name>` reads the **Code review** section's fix items and accepts them under rule 4, so it keeps `"review-plan": true` once the section names the fix (D1).
- Rule 3 of *Check an earlier review* in `lets-review-build` accepts an archive commit whose merges into `openspec/specs/` match the delta specs as the listed fixes left them, not only as they stood at `<head-sha>` (D5).
- Out of scope: moving the answer to code review findings into the build step (#355); a new plan review for a plan edit that no review names; any change to `lets-build` (D6). When a later code review round replaces the **Code review** section, the fixes of earlier rounds are no longer named, and review plan runs a new round (D10).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `go-records`: review plan's done answer accepts a commit that the **Code review** section names as a CONFIRMED finding's fix as a fix under rule 4, and states the form it reads. Rule 5 is unchanged.
- `delegate-review`: *Check an earlier review* in `lets-review-plan` names the code review fix as a second kind of fix; `lets-review-build` writes each fix in the **Code review** findings list in the form `lets go records` reads; the archive commit may merge the delta specs as listed fixes left them.

## Impact

- Code: `lets/src/go/plan-review.ts` (reads the **Code review** section's fix items, and rule 4 accepts them), `lets/src/go/records.ts` (passes them to the rule).
- Skills: `skills/lets-review-plan/SKILL.md` (*Check an earlier review*, rule 4), `skills/lets-review-build/SKILL.md` (*Report*, the fix's form; *Check an earlier review*, rule 3).
- Specs: `openspec/specs/go-records/spec.md`, `openspec/specs/delegate-review/spec.md`.
- Tests: `tests/go/records.test.ts` (fixture repositories for each new case), `tests/contracts/review-plan-rule.test.ts` (the strings the code depends on, in both skills).
- Stacking: the branch starts from `rebuttals-match-the-parser` (pull request #392), because both changes edit `lets/src/go/plan-review.ts` and *Check an earlier review* (D7). Merge #392 first.
