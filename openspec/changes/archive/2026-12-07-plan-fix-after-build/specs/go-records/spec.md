## MODIFIED Requirements

### Requirement: Review plan's done answer applies Check an earlier review
The change's schema SHALL be the `schema:` line of `openspec/changes/<name>/.openspec.yaml`, or, when that file does not exist, of the archive folder's `.openspec.yaml`. When neither exists, the schema is unknown, and is not `lets-minimal`. Review plan SHALL be done when an archive folder exists, or when the change's schema is `lets-minimal`. Review plan SHALL not be done when `openspec/changes/<name>/` does not exist and no archive folder does. Otherwise the command SHALL apply the rules of *Check an earlier review* in the `lets-review-plan` skill, reading `<sha>` and `<verdict>` as *Review plan's record comes from the Plan review section only* says. Review plan SHALL be done only when all of these hold:

1. The `review-plan` record is not `null`.
2. The verdict is `APPROVE` or `APPROVE_WITH_CHANGES`.
3. `git merge-base --is-ancestor <sha> HEAD` succeeds.
4. Each commit that `git log <sha>..HEAD -- openspec/changes/<name>/ docs/decisions/` lists is a fix. When a task is ticked, the log SHALL also leave out `openspec/changes/<name>/tasks.md`, because each task's commit ticks that file and a tick does not change the plan. A task is ticked when a line of that file in `HEAD`'s tree starts with optional spaces and `- [x] `. The `build` record does not decide this: a planning commit that edits `tasks.md` also sets it.
5. Under `APPROVE_WITH_CHANGES`, the **Rebuttals** list holds at least as many fix items as the **Required changes** list holds items, and each commit a fix item names is listed by rule 4's `git log` without the `tasks.md` exclusion, and changes only paths under `openspec/changes/<name>/` and `docs/decisions/`.

A fix is either of these:

- a commit that a fix item names and that changes only paths under `openspec/changes/<name>/` and `docs/decisions/`;
- a commit that a code review fix item names, whatever paths it changes. `lets-review-build` already limits such a commit to what its finding names.

These words name parts of the **Plan review** section:

- An item of a list is a line that starts with optional spaces, one or more digits, a dot and a space. The **Required changes** list holds the items after the line that starts `- **Required changes:**`, up to the next line that starts `- **`, or the end of the section. The **Rebuttals** list holds the items after the line that starts `- **Rebuttals:**`, in the same way.
- A fix item is an item of the **Rebuttals** list whose text after the number starts `Fixed in `, then 4 to 40 hexadecimal characters, then `:`. It names the commit that git finds by those characters.

These words name parts of the **Code review** section:

- The **Code review** section runs from the first line of the body that is `## Code review` to the next line that starts `## `, or to the end of the body.
- A code review fix item is an item of the **Code review** section whose text after the number starts `CONFIRMED. Fixed in `, then 4 to 40 lowercase hexadecimal characters, then `:`. It names the commit that git finds by those characters. No other form names a fix: not `CONFIRMED, fixed in c1c75ea9.`, not a hash in backticks, not that text after other words of the item, and not a line of the section that is not an item.

A code review fix item SHALL not count toward rule 5. It answers no item of the **Required changes** list, so rule 5 counts only the fix items of the **Rebuttals** list.

The command SHALL not judge whether a fix's diff makes the required change or fixes its finding. The review plan step judged that when it wrote the rebuttal, and the review build step when it wrote the **Code review** section. Nor SHALL it match a fix item to a required change by number. The `lets-review-plan` skill numbers fix items by required change, but a **Plan review** section written before it did may number rebuttals by finding, and the count reads both the same way. A line of the **Rebuttals** list that is not an item, such as `- Finding 5, rebutted: out of scope for the story.`, SHALL count as no item and SHALL not end the list.

#### Scenario: A lets-minimal change
- **WHEN** `openspec/changes/lets-go-chore/.openspec.yaml` says `schema: lets-minimal`, and the branch has no pull request
- **THEN** `done` maps `review-plan` to `true`, the `review-plan` record is `null`, and `disagreements` is `[]`

#### Scenario: No Plan review section
- **WHEN** the change's schema is `lets-standard`, the change state is `ready`, and pull request #167's body has no `## Plan review` line
- **THEN** `done` maps `review-plan` to `false`

#### Scenario: A REVISE verdict
- **WHEN** the section says `Reviewed: 7d16565` and `- **Verdict:** REVISE`
- **THEN** `done` maps `review-plan` to `false`

#### Scenario: An approved plan
- **WHEN** the section says `Reviewed: 7d16565` and `- **Verdict:** APPROVE`, and the only commits after `7d16565` change `lets/src/` and tick `openspec/changes/lets-go-chore/tasks.md`
- **THEN** `done` maps `review-plan` to `true`

#### Scenario: A rebased branch
- **WHEN** the section says `- **Verdict:** APPROVE` for a commit that `git merge-base --is-ancestor` finds is not an ancestor of `HEAD`
- **THEN** `done` maps `review-plan` to `false`

#### Scenario: A plan change after the review
- **WHEN** the section says `- **Verdict:** APPROVE` for `7d16565`, and a later commit changes `openspec/changes/lets-go-chore/design.md` and neither a fix item nor a code review fix item names it
- **THEN** `done` maps `review-plan` to `false`

#### Scenario: A tick before any task is built
- **WHEN** no line of `openspec/changes/lets-go-chore/tasks.md` in `HEAD`'s tree is a ticked task, the section says `- **Verdict:** APPROVE` for `7d16565`, and a later commit changes only `openspec/changes/lets-go-chore/tasks.md`
- **THEN** `done` maps `review-plan` to `false`, because the log leaves out `tasks.md` only once a task is ticked

#### Scenario: A tasks.md edited in planning and again after the review
- **WHEN** a commit before `7d16565` edited `openspec/changes/lets-go-chore/tasks.md`, so the `build` record is not `null`, the section says `- **Verdict:** APPROVE` for `7d16565`, a later commit changes only that file, and no line of it in `HEAD`'s tree is a ticked task
- **THEN** `done` maps `review-plan` to `false`

#### Scenario: Required changes with their fixes
- **WHEN** the section says `- **Verdict:** APPROVE_WITH_CHANGES` for `1e0c374`, its **Required changes** list holds one item, its **Rebuttals** list holds `1. Rebutted: ...` and `2. Fixed in cfd377e8: design.md decision 2`, and commit `cfd377e8`, after `1e0c374`, changes only `openspec/changes/lets-go-chore/design.md`
- **THEN** `done` maps `review-plan` to `true`

#### Scenario: A required change with no fix
- **WHEN** the section says `- **Verdict:** APPROVE_WITH_CHANGES`, its **Required changes** list holds two items, and its **Rebuttals** list holds one fix item
- **THEN** `done` maps `review-plan` to `false`

#### Scenario: A fix that changes code
- **WHEN** the section says `- **Verdict:** APPROVE_WITH_CHANGES`, and the commit its one fix item names changes `openspec/changes/lets-go-chore/design.md` and `lets/src/go/records.ts`, and no code review fix item names it
- **THEN** `done` maps `review-plan` to `false`

#### Scenario: A fix from before the review
- **WHEN** the section says `- **Verdict:** APPROVE_WITH_CHANGES` for `1e0c374`, and its one fix item names a commit that is an ancestor of `1e0c374`
- **THEN** `done` maps `review-plan` to `false`, because rule 4's `git log` does not list it

#### Scenario: One commit makes every required change
- **WHEN** the section says `- **Verdict:** APPROVE_WITH_CHANGES` for `1e0c374`, its **Required changes** list holds three items, its **Rebuttals** list holds `1. Fixed in cfd377e8: finding 1, ...`, `2. Fixed in cfd377e8: finding 2, ...`, `3. Fixed in cfd377e8: finding 4, ...` and then the line `- Finding 3, rebutted: out of scope for the story.`, and commit `cfd377e8`, after `1e0c374`, changes only `openspec/changes/lets-go-chore/design.md`
- **THEN** `done` maps `review-plan` to `true`

#### Scenario: A mixed item is not a fix item
- **WHEN** the section says `- **Verdict:** APPROVE_WITH_CHANGES` for `1e0c374`, its **Required changes** list holds two items, its **Rebuttals** list holds `1. Fixed in cfd377e8: finding 1, ...` and `2. Fixed in cfd377e8 for the claim. Rebutted for the handler: ...`, and commit `cfd377e8`, after `1e0c374`, changes only `openspec/changes/lets-go-chore/design.md`
- **THEN** `done` maps `review-plan` to `false`, because the second item has no `:` straight after the commit and is not a fix item

#### Scenario: A code review fix to a delta spec
- **WHEN** the section says `- **Verdict:** APPROVE` for `7d16565`, a line of `openspec/changes/lets-go-chore/tasks.md` in `HEAD`'s tree is a ticked task, a later commit `c0de0001` changes only `openspec/changes/lets-go-chore/specs/go-records/spec.md`, and the **Code review** section holds the item `1. CONFIRMED. Fixed in c0de0001: the scenario asserts the exit code.`
- **THEN** `done` maps `review-plan` to `true`

#### Scenario: A code review fix that changes code and the plan
- **WHEN** the section says `- **Verdict:** APPROVE` for `7d16565`, a later commit `c0de0001` changes `lets/src/go/records.ts` and `openspec/changes/lets-go-chore/design.md`, and the **Code review** section holds the item `2. CONFIRMED. Fixed in c0de0001: records.ts reads the section.`
- **THEN** `done` maps `review-plan` to `true`

#### Scenario: A code review fix in another form
- **WHEN** the section says `- **Verdict:** APPROVE` for `7d16565`, a later commit `c0de0001` changes only `openspec/changes/lets-go-chore/design.md`, and the **Code review** section names it only in the items ``1. CONFIRMED, fixed in c0de0001.`` and ``2. CONFIRMED. Fixed in `c0de0001`: design.md decision 2.``
- **THEN** `done` maps `review-plan` to `false`, because neither item is a code review fix item

#### Scenario: A code review fix line that is not an item
- **WHEN** the section says `- **Verdict:** APPROVE` for `7d16565`, a later commit `c0de0001` changes only `openspec/changes/lets-go-chore/design.md`, and the **Code review** section names it only in the line `- CONFIRMED. Fixed in c0de0001: design.md decision 2.`
- **THEN** `done` maps `review-plan` to `false`

#### Scenario: A code review fix item outside the Code review section
- **WHEN** the section says `- **Verdict:** APPROVE` for `7d16565`, a later commit `c0de0001` changes only `openspec/changes/lets-go-chore/design.md`, and the item `1. CONFIRMED. Fixed in c0de0001: design.md decision 2.` is in a `## Notes` section that follows the `## Code review` section
- **THEN** `done` maps `review-plan` to `false`

#### Scenario: A code review fix answers no required change
- **WHEN** the section says `- **Verdict:** APPROVE_WITH_CHANGES` for `1e0c374`, its **Required changes** list holds one item, its **Rebuttals** list holds no fix item, a later commit `c0de0001` changes only `openspec/changes/lets-go-chore/design.md`, and the **Code review** section holds the item `1. CONFIRMED. Fixed in c0de0001: design.md decision 2.`
- **THEN** `done` maps `review-plan` to `false`, because rule 5 counts no fix item for the required change

#### Scenario: A code review fix beside a rebuttal fix
- **WHEN** the section says `- **Verdict:** APPROVE_WITH_CHANGES` for `1e0c374`, its **Required changes** list holds one item, its **Rebuttals** list holds `1. Fixed in cfd377e8: design.md decision 2`, commit `cfd377e8`, after `1e0c374`, changes only `openspec/changes/lets-go-chore/design.md`, a later commit `c0de0001` changes `lets/src/go/records.ts` and `openspec/changes/lets-go-chore/design.md`, and the **Code review** section holds the item `1. CONFIRMED. Fixed in c0de0001: records.ts reads the section.`
- **THEN** `done` maps `review-plan` to `true`

#### Scenario: The code review fix form after other words of an item
- **WHEN** the section says `- **Verdict:** APPROVE` for `7d16565`, a later commit `c0de0001` changes only `openspec/changes/lets-go-chore/design.md`, and the **Code review** section names it only in the item `1. REFUTED. The finding wanted CONFIRMED. Fixed in c0de0001: design.md decision 2.`
- **THEN** `done` maps `review-plan` to `false`, because the item's text after the number does not start `CONFIRMED. Fixed in `
