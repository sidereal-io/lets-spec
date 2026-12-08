## MODIFIED Requirements

### Requirement: Archive preserves a covering code review

`lets-review-build`'s *Check an earlier review* SHALL not call a review
stale for this change's archive commit when it moves the change folder into
`openspec/changes/archive/` and its only changes outside `openspec/changes/`
are merges into `openspec/specs/` that match its delta specs as the archive
commit's parent holds them, and each commit after `<head-sha>` that changed
a delta spec is a fix that an item of the **Code review** section names with
`CONFIRMED. Fixed in <commit>:` straight after the item's number, and that
`git show` shows touches nothing but what its finding names. With no such
commit, the delta specs in the parent are the delta specs as they stood at
`<head-sha>`.

#### Scenario: Matching archive
- **WHEN** this change's archive commit moves the change folder into the archive and only merges its delta specs as they stood at `<head-sha>` outside `openspec/changes/`
- **THEN** no new review is required for that commit

#### Scenario: Spec merge as a listed fix left it
- **WHEN** commit `c0de0001`, after `<head-sha>`, changes `openspec/changes/<name>/specs/go-records/spec.md`, the **Code review** section holds the item `1. CONFIRMED. Fixed in c0de0001: the scenario asserts the exit code.`, and the archive commit merges that delta spec as `c0de0001` left it
- **THEN** no new review is required for the archive commit

#### Scenario: Archive includes an unrelated file
- **WHEN** an archive commit also changes a source file and is not a listed fix
- **THEN** a new review is required

#### Scenario: Spec merge differs from the reviewed delta
- **WHEN** no commit after `<head-sha>` changed a delta spec, and an archive commit merges spec text that differs from the delta specs at `<head-sha>`
- **THEN** a new review is required

#### Scenario: Spec merge differs from the delta in the archive's parent
- **WHEN** an archive commit merges spec text that differs from the delta specs in its parent commit
- **THEN** a new review is required

#### Scenario: A delta spec changed by a commit the section does not name
- **WHEN** a commit after `<head-sha>` changes a delta spec, the **Code review** section names it in no item that starts `CONFIRMED. Fixed in <commit>:`, and the archive commit merges the delta spec as that commit left it
- **THEN** a new review is required

### Requirement: Check an earlier review counts fix items as lets go records does

The *Check an earlier review* section of the `lets-review-plan` skill SHALL say that a review under `APPROVE_WITH_CHANGES` is finished only when the **Rebuttals** list holds at least as many fix items as the **Required changes** list holds items, a fix item or a code review fix names each commit after the review that changes the plan, and each fix commit that a fix item names holds up. A fix item SHALL be a numbered item whose text after the number starts `Fixed in <commit>:`. A commit after the review that changes the plan and is named by any line of the **Rebuttals** list, a fix item or not, SHALL not call for a new round. The section SHALL also say that a commit after the review that changes the plan is a fix, and calls for no new round, when the text after the number of an item of the pull request's **Code review** section starts `CONFIRMED. Fixed in <commit>:` for it, whatever paths the commit changes. No other form names such a fix. Such a commit SHALL not count as a fix item of the **Rebuttals** list, and SHALL answer no required change. When the list holds too few fix items, or names such a commit only in a line that is not a fix item, but each required change has a fix commit that holds up, the step SHALL rewrite the list in the form of *Plan review's Rebuttals list holds one fix item for each required change*, and SHALL not run the reviewer again.

#### Scenario: A list of mixed items
- **WHEN** a **Plan review** section says `- **Verdict:** APPROVE_WITH_CHANGES` with 6 required changes, and its **Rebuttals** list holds 3 items that start `Fixed in 704b1a5:`, 3 mixed items such as `4. Fixed in 704b1a5 for the claim. Rebutted for the handler: ...` and one item `5. Rebutted: ...`
- **THEN** a second run of the step finds the review not finished, rewrites the list as 6 fix items, then a `rebutted in part` line for each of the 3 mixed items and a `rebutted` line for finding 5, and does not run the reviewer

#### Scenario: A fix named only in a mixed item
- **WHEN** a **Plan review** section says `- **Verdict:** APPROVE_WITH_CHANGES` with 2 required changes, plan-only commits `aaa1111` and `bbb2222` make them, and its **Rebuttals** list holds `1. Fixed in aaa1111: finding 1, ...` and `2. Fixed in bbb2222 for the claim. Rebutted for the handler: ...`
- **THEN** a second run of the step treats `bbb2222` as a fix, so it runs no new round, finds the review not finished, and rewrites the list as 2 fix items and a `rebutted in part` line

#### Scenario: A list in the counted form
- **WHEN** the **Rebuttals** list holds one fix item for each required change, and each commit they name holds up
- **THEN** a second run of the step says the review is finished and changes nothing

#### Scenario: A code review fix to the plan
- **WHEN** a **Plan review** section says `- **Verdict:** APPROVE` for `7d16565`, a later commit `c0de0001` changes `lets/src/go/records.ts` and `openspec/changes/<name>/specs/go-records/spec.md`, and the **Code review** section holds the item `1. CONFIRMED. Fixed in c0de0001: the scenario asserts the exit code.`
- **THEN** a second run of the step says the review is finished, runs no new round and changes nothing

#### Scenario: A code review fix named in another form
- **WHEN** a **Plan review** section says `- **Verdict:** APPROVE` for `7d16565`, a later commit `c0de0001` changes only `openspec/changes/<name>/design.md`, and the **Code review** section names it only as `1. CONFIRMED, fixed in c0de0001.`
- **THEN** a second run of the step runs a new round

## ADDED Requirements

### Requirement: Code review names each fix in the form lets go records reads

The *Report* section of the `lets-review-build` skill SHALL say that each finding in the **Code review** section is a numbered item, and that the item of a CONFIRMED finding fixed in a commit starts, straight after its number, with the text `CONFIRMED. Fixed in <commit>:`. `<commit>` SHALL be the fix commit's hash in 4 to 40 lowercase hexadecimal characters, with no backticks, and the colon SHALL follow it straight away. The section SHALL say why: `lets go records` reads only this form, and a fix to the plan named in any other way makes review plan run a new round.

#### Scenario: The template shows the form
- **WHEN** an agent reads the *Report* section of `skills/lets-review-build/SKILL.md`
- **THEN** it shows a numbered finding item that starts `1. CONFIRMED. Fixed in <commit>: `, and says that `lets go records` reads only that form

#### Scenario: A fix to a delta spec
- **WHEN** review build fixes a CONFIRMED finding in `openspec/changes/<name>/specs/go-records/spec.md` in commit `c0de0001`
- **THEN** the skill tells the author to write an item such as `1. CONFIRMED. Fixed in c0de0001: <file>:<line>, <the defect>`, not `CONFIRMED, fixed in c0de0001.` and not a hash in backticks
