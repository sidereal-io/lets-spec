## ADDED Requirements

### Requirement: Plan is not done while the plan review waits for its author
For a change whose folder `openspec/changes/<name>/` exists, with no archive folder, on a schema other than `lets-minimal`, the plan review SHALL wait for its author in each of these cases:

1. **Findings with no verdict.** The **Plan review** section, read as *Review plan's record comes from the Plan review section only* says, has a `Reviewed: ` line whose value is 4 to 40 hexadecimal characters that git finds as a commit, and no `- **Verdict:** ` line that holds anything after its start. That commit is an ancestor of `HEAD`, as rule 3 of *Review plan's done answer applies Check an earlier review* reads it, and each commit that rule 4's `git log` lists, with the `tasks.md` exclusion once a task is ticked, is one that a code review fix item names. No fix item can name one, because the section has no **Rebuttals** list yet. This is the section the plan reviewer's findings leave before the author's round adds the verdict.
2. **A required change with no fix that holds up.** Rules 1 to 4 of *Review plan's done answer applies Check an earlier review* hold, the verdict is `APPROVE_WITH_CHANGES`, and rule 5 does not hold.

In every other case where review plan is not done, the plan review SHALL not wait for its author: it waits for a new review. While the plan review waits for its author, `done` SHALL map `plan` to `false`, whatever the change state is. The `review-plan` record SHALL stay as *Review plan's record comes from the Plan review section only* says, so a section with no verdict leaves it `null`. The command SHALL decide this from the same reads it makes for review plan's answer, and SHALL make no other read.

#### Scenario: Findings with no verdict
- **WHEN** the change's schema is `lets-standard`, the change state is `ready`, and pull request #167's **Plan review** section holds `Reviewed: 7d16565`, a **Findings** list of two items and no `- **Verdict:** ` line, and commit `7d16565` exists
- **THEN** `done` maps `plan` to `false` and `review-plan` to `false`, the `review-plan` record is `null`, and `disagreements` is `[]`

#### Scenario: A finding that quotes a verdict line
- **WHEN** the change state is `ready`, the section holds `Reviewed: 7d16565` and a **Findings** item whose second line is `   - **Verdict:** APPROVE`, indented by three spaces, and no line that starts `- **Verdict:** `, and commit `7d16565` exists
- **THEN** `done` maps `plan` to `false` and `review-plan` to `false`, and the `review-plan` record is `null`

#### Scenario: Findings on a rebased branch
- **WHEN** the change state is `ready`, the section holds `Reviewed: 7d16565` and no `- **Verdict:** ` line, and commit `7d16565` exists but is not an ancestor of `HEAD`
- **THEN** `done` maps `plan` to `true` and `review-plan` to `false`

#### Scenario: A plan commit after the findings
- **WHEN** the change state is `ready`, the section holds `Reviewed: 7d16565` and no `- **Verdict:** ` line, and a later commit changes `openspec/changes/lets-go-chore/design.md`
- **THEN** `done` maps `plan` to `true` and `review-plan` to `false`

#### Scenario: A required change with no fix
- **WHEN** the change state is `ready`, the section says `- **Verdict:** APPROVE_WITH_CHANGES` for `1e0c374`, rules 1 to 4 hold, its **Required changes** list holds two items, and its **Rebuttals** list holds one fix item
- **THEN** `done` maps `plan` to `false` and `review-plan` to `false`

#### Scenario: A REVISE verdict waits for a new review
- **WHEN** the change state is `ready`, and the section says `Reviewed: 7d16565` and `- **Verdict:** REVISE`
- **THEN** `done` maps `plan` to `true` and `review-plan` to `false`

#### Scenario: A plan change after an approved review waits for a new review
- **WHEN** the change state is `ready`, the section says `- **Verdict:** APPROVE_WITH_CHANGES` for `1e0c374`, and a later commit changes `openspec/changes/lets-go-chore/design.md` that no fix item names
- **THEN** `done` maps `plan` to `true` and `review-plan` to `false`, because rule 4 fails before rule 5 is read

#### Scenario: No Plan review section
- **WHEN** the change state is `ready`, and pull request #167's body has no `## Plan review` line
- **THEN** `done` maps `plan` to `true` and `review-plan` to `false`

#### Scenario: A reviewed value git does not have
- **WHEN** the change state is `ready`, and the section holds `Reviewed: 0000000` and no `- **Verdict:** ` line, and no commit starts with `0000000`
- **THEN** `done` maps `plan` to `true` and `review-plan` to `false`

#### Scenario: A lets-minimal change
- **WHEN** the change's schema is `lets-minimal`, the change state is `ready`, and the section holds `Reviewed: 7d16565` and no `- **Verdict:** ` line
- **THEN** `done` maps `plan` and `review-plan` to `true`

## MODIFIED Requirements

### Requirement: The done key says whether each step is done
The `done` key SHALL hold an object with the keys `plan`, `review-plan`, `build` and `review-build`, in this order. Each SHALL be `true` when that step is done and `false` when it is not. In these requirements, an archive folder is a folder in `openspec/changes/archive/` in the working tree whose whole name is a date as `YYYY-MM-DD`, a hyphen, and `<name>`. One such folder or more counts. The change state is the `state` that `openspec instructions apply --change <name> --json` prints. The command SHALL run that command at most once, and only when `openspec/changes/<name>/` exists and no archive folder does. The first of these that matches SHALL decide:

1. When an archive folder exists, every step SHALL be done.
2. When `openspec/changes/<name>/` does not exist, plan, review plan, build and review build SHALL not be done.
3. Otherwise plan SHALL be done when the change state is `ready` or `all_done` and the plan review does not wait for its author, as *Plan is not done while the plan review waits for its author* says. Plan SHALL not be done when the change state is `blocked`, or when the plan review waits for its author. Build SHALL be done when the change state is `all_done`, and not done when it is `blocked` or `ready`. Review build SHALL not be done.

Review plan's answer SHALL follow *Review plan's done answer applies Check an earlier review* after rules 1 and 2.

#### Scenario: No change folder
- **WHEN** the branch `lets-go-chore` has no `openspec/changes/lets-go-chore/` folder and no archive folder
- **THEN** `done` maps `plan`, `review-plan`, `build` and `review-build` to `false`, and the stand-in `openspec` was not called

#### Scenario: A plan in progress
- **WHEN** `openspec/changes/lets-go-chore/` exists and the change state is `blocked`
- **THEN** `done` maps `plan` and `build` to `false`

#### Scenario: A ready plan
- **WHEN** the change state is `ready`, and the branch has no pull request
- **THEN** `done` maps `plan` to `true`, and `build` and `review-build` to `false`

#### Scenario: A ready plan whose review waits for its author
- **WHEN** the change state is `ready`, the change's schema is `lets-standard`, and the **Plan review** section holds `Reviewed: 7d16565` and no `- **Verdict:** ` line
- **THEN** `done` maps `plan` to `false`

#### Scenario: Every task ticked
- **WHEN** the change state is `all_done`, and no archive folder exists
- **THEN** `done` maps `plan` and `build` to `true`, and `review-build` to `false`

#### Scenario: An archived change
- **WHEN** `openspec/changes/archive/2026-11-04-lets-go-chore/` exists, and `openspec/changes/lets-go-chore/` does not
- **THEN** `done` maps all four steps to `true`, and the stand-in `openspec` was not called

#### Scenario: A name that ends another change's name
- **WHEN** the change is `go-chore`, the archive holds `2026-11-04-lets-go-chore` and no folder `<YYYY-MM-DD>-go-chore`, and `openspec/changes/go-chore/` does not exist
- **THEN** `lets go records go-chore` maps `plan` to `false`

#### Scenario: Two archive folders
- **WHEN** the archive holds both `2026-11-06-lets-go-chore` and `2026-11-09-lets-go-chore`
- **THEN** `done` maps all four steps to `true`, the `review-build` record is `null`, and `disagreements` holds a `null-record` entry whose `found` names `review-build`

### Requirement: The help says what each record holds
`lets go --help` SHALL name `records`. `lets go records --help` SHALL name the four record keys `plan`, `review-plan`, `build` and `review-build`; say which commit each record names; name the fields `commit`, `date`, `pr` and `verdict`; and say that a record is `null` when the step left none. It SHALL also name the keys `done`, `disagreements` and `pull-request`; say that `done` maps each step to `true` or `false`; say that plan is not done while the plan review waits for its author, with findings and no verdict, or with a required change that has no fix that holds up; name the entry keys `row` and `found` and the six rows `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review` and `null-record`; cite *Check an earlier review* in the `lets-review-plan` skill as the rule review plan's answer applies; and name the exit codes 0, 2 and 4.

#### Scenario: The group's help
- **WHEN** the user runs `lets go --help`
- **THEN** the output names `questions` and `records`

#### Scenario: The command's help
- **WHEN** the user runs `lets go records --help`
- **THEN** the output names `plan`, `review-plan`, `build`, `review-build`, `commit`, `date`, `pr`, `verdict`, `null`, `tasks.md`, `Plan review`, `done`, `disagreements`, `pull-request`, `row`, `found`, `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review`, `null-record`, `Check an earlier review`, `lets-review-plan`, `waits for its author`, and the exit codes `0`, `2` and `4`
