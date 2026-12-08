## ADDED Requirements

### Requirement: Plan review's Rebuttals list holds one fix item for each required change

The `lets-review-plan` skill SHALL state one form for the **Rebuttals** list of a **Plan review** section, the form that `lets go records` counts. It SHALL state it in its *Rebuttals* section, its *Report* template and its *Check an earlier review* section.

Under `APPROVE_WITH_CHANGES`, the list SHALL hold one numbered fix item for each item of the **Required changes** list, in the same order. Each fix item SHALL have the form `1. Fixed in <commit>: finding <n>, <what changed>`, numbered from 1, with the colon straight after the commit, and SHALL name the finding or findings that its required change fixes. When one commit makes several required changes, each of those fix items SHALL name that commit.

A finding, or part of one, that no required change covers SHALL be rebutted on an unnumbered line after the fix items, as `- Finding <n>, rebutted: <the evidence>.` or `- Finding <n>, rebutted in part (<the part>): <the evidence>.`. Such a line SHALL not start with `- **`, because that ends the list. Every finding SHALL be named by a fix item or by a rebuttal line.

#### Scenario: One commit makes six required changes
- **WHEN** a review has 7 findings and 6 required changes, commit `704b1a5` makes all 6 changes, and the author rebuts finding 5
- **THEN** the skill tells the author to write 6 items numbered 1 to 6, each of the form `1. Fixed in 704b1a5: finding <n>, <what changed>`, in the order of the required changes, then the line `- Finding 5, rebutted: <the evidence>.`

#### Scenario: A required change fixes part of a finding
- **WHEN** a required change fixes the claim in finding 4, and the author rebuts the rest of that finding
- **THEN** the skill tells the author to write a fix item that names finding 4, and the line `- Finding 4, rebutted in part (<the part>): <the evidence>.` after the fix items, not one mixed item such as `4. Fixed in <sha> for the claim. Rebutted for the handler: ...`

#### Scenario: The template shows the form
- **WHEN** an agent reads the *Report* template in `skills/lets-review-plan/SKILL.md`
- **THEN** its **Rebuttals** list shows the item `1. Fixed in <commit>: finding <n>, <what changed>` and the line `- Finding <n>, rebutted: <the evidence>.`, and says that the fix items are counted

### Requirement: Check an earlier review counts fix items as lets go records does

The *Check an earlier review* section of the `lets-review-plan` skill SHALL say that a review under `APPROVE_WITH_CHANGES` is finished only when the **Rebuttals** list holds at least as many fix items as the **Required changes** list holds items, a fix item names each commit after the review that changes the plan, and each fix commit holds up. A fix item SHALL be a numbered item whose text after the number starts `Fixed in <commit>:`. A commit after the review that changes the plan and is named by any line of the **Rebuttals** list, a fix item or not, SHALL not call for a new round. When the list holds too few fix items, or names such a commit only in a line that is not a fix item, but each required change has a fix commit that holds up, the step SHALL rewrite the list in the form of *Plan review's Rebuttals list holds one fix item for each required change*, and SHALL not run the reviewer again.

#### Scenario: A list of mixed items
- **WHEN** a **Plan review** section says `- **Verdict:** APPROVE_WITH_CHANGES` with 6 required changes, and its **Rebuttals** list holds 3 items that start `Fixed in 704b1a5:`, 3 mixed items such as `4. Fixed in 704b1a5 for the claim. Rebutted for the handler: ...` and one item `5. Rebutted: ...`
- **THEN** a second run of the step finds the review not finished, rewrites the list as 6 fix items, then a `rebutted in part` line for each of the 3 mixed items and a `rebutted` line for finding 5, and does not run the reviewer

#### Scenario: A fix named only in a mixed item
- **WHEN** a **Plan review** section says `- **Verdict:** APPROVE_WITH_CHANGES` with 2 required changes, plan-only commits `aaa1111` and `bbb2222` make them, and its **Rebuttals** list holds `1. Fixed in aaa1111: finding 1, ...` and `2. Fixed in bbb2222 for the claim. Rebutted for the handler: ...`
- **THEN** a second run of the step treats `bbb2222` as a fix, so it runs no new round, finds the review not finished, and rewrites the list as 2 fix items and a `rebutted in part` line

#### Scenario: A list in the counted form
- **WHEN** the **Rebuttals** list holds one fix item for each required change, and each commit they name holds up
- **THEN** a second run of the step says the review is finished and changes nothing
