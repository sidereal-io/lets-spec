## ADDED Requirements

### Requirement: The checks key reports what the change touched after each review
The `checks` key SHALL hold facts about the plan review and the code review, and SHALL name no check pattern and give no verdict. It SHALL be `null` unless all of these hold:

- the flow's schema, the `schema:` line of `openspec/config.yaml`, is `lets-standard`;
- the branch has a pull request, and its `state` is `OPEN`;
- `openspec/changes/<name>/` exists, and no archive folder does;
- the change state is `ready` or `all_done`.

Otherwise it SHALL be an object with the keys `plan-review` and `code-review`, in this order. Each SHALL hold an object with these keys, in this order:

- `covered`: the short hash, as `git log`'s `%h` prints it, of the commit that the review last covered. For the plan review, this is the commit that the `review-plan` record names. For the code review, it is `<head-sha>` of the first line in the **Code review** section that starts `Reviewed: ` and has the form `Reviewed: <base> <base-sha>..<head-sha>`. It SHALL be `null` when there is no such record or line, when `<head-sha>` is not 4 to 40 lowercase hexadecimal characters, when git finds no such commit, and when the commit is not an ancestor of `HEAD`.
- `since`: the short hash, in the same form, of the commit that the two lists below count from. It is `covered`, or, when `covered` is `null`, the commit where the branch started: the merge base of `HEAD` and the pull request's base branch.
- `planning`: each path under `openspec/changes/<name>/` or `docs/decisions/` that a commit after `since` touched. Once a task is ticked, as *Review plan's done answer applies Check an earlier review* defines it, `openspec/changes/<name>/tasks.md` SHALL not be in the list.
- `other`: each other path that a commit after `since` touched.
- `choice`: the recorded choice, as *The checks key holds a recorded choice while it stands* says, or `null`.
- `due`: `true` when a choice is due, as *The checks key says when a choice is due* says, else `false`.

Each list SHALL hold each path once, sorted, relative to the repository root. A commit that moves a file touches both its old and its new path. A commit that a review asked for SHALL not count: a fix, as *Review plan's done answer applies Check an earlier review* defines it. The archive commit and its exact revert SHALL not count, as *An archive commit and its exact revert change no plan* says.

The command SHALL find the base branch as `origin/<base>`, or as the local branch `<base>` when `origin/<base>` does not exist. When it needs the base branch and finds neither, or finds no merge base of it and `HEAD`, as in a shallow clone, it SHALL exit 4, print nothing on stdout, and name `<base>` and the cause on stderr. The command SHALL not run `git fetch`.

#### Scenario: A ready plan that no review saw
- **WHEN** `openspec/config.yaml` says `schema: lets-standard`, the branch started from `main` at `1a2b3c4`, its commits add `openspec/changes/lets-go-chore/brainstorm.md` and `openspec/changes/lets-go-chore/tasks.md`, the change state is `ready`, and open pull request #167 has neither a **Plan review** nor a **Code review** section
- **THEN** `checks` maps `plan-review` to `{"covered":null,"since":"1a2b3c4","planning":["openspec/changes/lets-go-chore/brainstorm.md","openspec/changes/lets-go-chore/tasks.md"],"other":[],"choice":null,"due":true}`

#### Scenario: A build that edits the design
- **WHEN** the **Plan review** section says `Reviewed: 7d16565` and `- **Verdict:** APPROVE`, a later commit ticks a task and changes `lets/src/go/records.ts`, and a later commit changes `openspec/changes/lets-go-chore/design.md`, which neither review names as a fix
- **THEN** the `plan-review` entry holds `"covered":"7d16565"`, `"since":"7d16565"`, `"planning":["openspec/changes/lets-go-chore/design.md"]` and `"other":["lets/src/go/records.ts"]`

#### Scenario: A plan file that a commit moves
- **WHEN** the **Plan review** section covers `7d16565`, and the only later commit moves `openspec/changes/lets-go-chore/design.md` to `docs/design.md` with no change to its content
- **THEN** the `plan-review` entry holds `"planning":["openspec/changes/lets-go-chore/design.md"]`, `"other":["docs/design.md"]` and `"due":true`

#### Scenario: A plan file with a non-ASCII name
- **WHEN** the **Plan review** section covers `7d16565`, and the only later commit adds `openspec/changes/lets-go-chore/specs/café/spec.md`
- **THEN** the `plan-review` entry holds `"planning":["openspec/changes/lets-go-chore/specs/café/spec.md"]` and `"other":[]`

#### Scenario: A full hash in the review's section
- **WHEN** the `Reviewed: ` line of the **Plan review** section holds the 40 characters of the commit whose short hash is `7d16565`
- **THEN** the `plan-review` entry holds `"covered":"7d16565"` and `"since":"7d16565"`

#### Scenario: A fix that a review asked for
- **WHEN** the **Code review** section says `Reviewed: main 1a2b3c4..9c0ffee` and holds `1. CONFIRMED. Fixed in c0de0001: records.ts reads the section.`, and `c0de0001` is the only commit after `9c0ffee`
- **THEN** the `code-review` entry holds `"covered":"9c0ffee"`, `"planning":[]` and `"other":[]`

#### Scenario: A rebased branch
- **WHEN** the **Code review** section says `Reviewed: main 1a2b3c4..9c0ffee`, and `9c0ffee` is not an ancestor of `HEAD`
- **THEN** the `code-review` entry holds `"covered":null`, and its `since` is the merge base of `HEAD` and `origin/main`

#### Scenario: A stacked change
- **WHEN** the pull request's base is `delegate-limit`, and no review covered a commit of the branch
- **THEN** each entry's `since` is the merge base of `HEAD` and `origin/delegate-limit`, and no list holds a path that only a commit of `delegate-limit` touched

#### Scenario: The minimal flow
- **WHEN** `openspec/config.yaml` says `schema: lets-minimal`, the change state is `ready`, and the branch has an open pull request
- **THEN** `checks` is `null`

#### Scenario: A plan in progress
- **WHEN** the change state is `blocked`
- **THEN** `checks` is `null`

#### Scenario: No base branch
- **WHEN** the pull request's base is `gone-base`, no review covered a commit of the branch, and the repository has neither `origin/gone-base` nor a branch `gone-base`
- **THEN** the command exits 4, stdout is empty, and stderr starts `lets go: ` and names `gone-base`

#### Scenario: No merge base
- **WHEN** no review covered a commit of the branch, and `origin/main` exists but shares no commit with `HEAD`
- **THEN** the command exits 4, stdout is empty, and stderr starts `lets go: `, names `main` and says that there is no merge base

### Requirement: The checks key holds a recorded choice while it stands
The recorded choice of a review SHALL come from the **Check choices** section of the pull request's body, which runs from the first line that is `## Check choices` to the next line that starts `## `, or to the end of the body. It SHALL be the first line of that section with the form `- **Plan review:** <run or omitted>, chosen at <sha>. <reason>` for the plan review, or `- **Code review:** <run or omitted>, chosen at <sha>. <reason>` for the code review. `<sha>` is 4 to 40 lowercase hexadecimal characters, and `<reason>` is not empty. A line in any other form SHALL record no choice. A line that ends with a carriage return and a line feed SHALL read the same as one that ends with a line feed.

`choice` SHALL be an object with the keys `choice`, `commit` and `reason`, in this order: `run` or `omit`, `<sha>` as written, and `<reason>` as written. It SHALL be `null` in each of these cases, because the choice then no longer stands:

- there is no recorded choice;
- git finds no commit by `<sha>`, or that commit is not an ancestor of `HEAD`;
- a commit after `<sha>` touched a path that the review covers. The plan review covers each path under `openspec/changes/<name>/` and `docs/decisions/`, without `tasks.md` once a task is ticked. The code review covers every path outside `openspec/changes/`. The commits that do not count for `planning` and `other` SHALL not count here either;
- the choice is `omitted`, the review is the plan review, and the last plan review is not finished.

The last plan review is the one that the **Plan review** section records, with its `Reviewed: ` line and its `- **Verdict:** ` line. Rules 2 and 5 below are those of *Review plan's done answer applies Check an earlier review*. The plan review is not finished in each of these cases:

- rule 2 fails for the verdict of the section, whatever git finds for the reviewed commit;
- the verdict is `APPROVE_WITH_CHANGES`, and the **Rebuttals** list holds fewer fix items than the **Required changes** list holds items, whatever git finds for the reviewed commit;
- the reviewed commit is an ancestor of `HEAD`, and rule 5 fails.

#### Scenario: A choice that stands
- **WHEN** the section holds `- **Plan review:** run, chosen at 7d16565. requirement: the change adds a requirement to go-records.`, and no commit comes after `7d16565`
- **THEN** the `plan-review` entry holds `"choice":{"choice":"run","commit":"7d16565","reason":"requirement: the change adds a requirement to go-records."}` and `"due":false`

#### Scenario: Code after an omitted code review
- **WHEN** the section records the code review as omitted at `9c0ffee`, and a later commit changes `lets/src/go/records.ts`
- **THEN** the `code-review` entry holds `"choice":null` and `"due":true`

#### Scenario: A decision record after a chosen code review
- **WHEN** the section records the code review as `run` at `9c0ffee`, and a later commit that no review names changes only `docs/decisions/ADR-066-a-new-decision.md`
- **THEN** the `code-review` entry holds `"choice":null`

#### Scenario: A tick after a choice
- **WHEN** the section records the plan review as omitted at `7d16565`, and each later commit changes only code and ticks a task in `openspec/changes/lets-go-chore/tasks.md`
- **THEN** the `plan-review` entry's `choice` holds `"choice":"omit"`, and `done` maps `review-plan` to `true`

#### Scenario: A line in another form
- **WHEN** the section holds only ``- **Code review:** omitted, chosen at `9c0ffee`. dependencies.``
- **THEN** the `code-review` entry holds `"choice":null`

#### Scenario: Line ends from a web form
- **WHEN** each line of the body ends with a carriage return and a line feed, and the section records the plan review as `run` at `7d16565` with the reason `requirement: the change adds a requirement.`, and no commit comes after `7d16565`
- **THEN** the `plan-review` entry's `choice` holds `"reason":"requirement: the change adds a requirement."`, with no carriage return

#### Scenario: Two lines for one review
- **WHEN** the section holds a line that records the code review as `run` at `9c0ffee`, then a line that records it as omitted at `9c0ffee`, and no commit comes after `9c0ffee`
- **THEN** the `code-review` entry's `choice` holds `"choice":"run"`

#### Scenario: An omitted review after a REVISE verdict
- **WHEN** the **Plan review** section says `Reviewed: 7d16565` and `- **Verdict:** REVISE`, and the **Check choices** section records the plan review as omitted at `8e27676`, a commit after `7d16565`
- **THEN** the `plan-review` entry holds `"choice":null`, and `done` maps `review-plan` to `false`

#### Scenario: A REVISE verdict for a commit that git does not find
- **WHEN** the **Plan review** section says `Reviewed: 7d16565` and `- **Verdict:** REVISE`, git finds no commit `7d16565`, and the **Check choices** section records the plan review as omitted at `HEAD`
- **THEN** the `plan-review` entry holds `"covered":null`, `"choice":null` and `"due":false`, and `done` maps `review-plan` to `false`

### Requirement: The checks key says when a choice is due
`due` SHALL be `true` when `choice` is `null`, except in these two cases, where it SHALL be `false`:

- `covered` is not `null`, and no commit after it touched a path that the review covers, as *The checks key holds a recorded choice while it stands* defines the paths and the commits. The review still covers the change, so no second review is needed.
- The review is the plan review, and the last plan review is not finished, as that requirement defines it. The review goes on, and there is nothing to choose.

`due` SHALL be `false` when `choice` is not `null`.

#### Scenario: A review that still covers the change
- **WHEN** the **Code review** section says `Reviewed: main 1a2b3c4..9c0ffee`, no commit comes after `9c0ffee`, and the body has no **Check choices** section
- **THEN** the `code-review` entry holds `"choice":null` and `"due":false`

#### Scenario: A plan edit after an approved review
- **WHEN** the **Plan review** section says `Reviewed: 7d16565` and `- **Verdict:** APPROVE`, the **Check choices** section records the plan review as `run` at `2bbc7d0`, a commit before `7d16565`, and a later commit that no review names changes `openspec/changes/lets-go-chore/design.md`
- **THEN** the `plan-review` entry holds `"choice":null` and `"due":true`

#### Scenario: A review that asked for a new round
- **WHEN** the **Plan review** section says `Reviewed: 7d16565` and `- **Verdict:** REVISE`, and a later commit changes `openspec/changes/lets-go-chore/design.md`
- **THEN** the `plan-review` entry holds `"due":false`, and `done` maps `review-plan` to `false`

### Requirement: An archive commit and its exact revert change no plan
The archive commit of a change SHALL be a commit that deletes `openspec/changes/<name>/tasks.md` and adds `tasks.md` in a folder of `openspec/changes/archive/` whose whole name is a date as `YYYY-MM-DD`, a hyphen, and `<name>`. Its exact revert SHALL be the first later commit that undoes it: both commits change the same paths, and for each path the content before and after is swapped.

- **For the plan:** the two commits are compared only on the paths under `openspec/changes/<name>/` and `docs/decisions/`. When the revert is exact there, neither commit SHALL count as a change to the plan. This holds for review plan's `done` answer, for the `build-contracts` record, for the `test` record, for `planning`, and for the recorded choice of the plan review.
- **For the other paths:** the two commits are compared on every path. When the revert is exact there, neither commit SHALL count for `other` or for the recorded choice of the code review.

A revert that also changes a file of the plan is not exact for the plan, so both commits SHALL count. An archive commit with no exact revert SHALL count. A change can be archived and reopened more than once: each revert SHALL belong to one archive commit only.

#### Scenario: A reopened change keeps its plan review
- **WHEN** the **Plan review** section says `Reviewed: 7d16565` and `- **Verdict:** APPROVE`, a later commit archives the change `lets-go-chore`, and `git revert` of that commit follows
- **THEN** `done` maps `review-plan` to `true`, and the `plan-review` entry holds `"planning":[]` and `"due":false`

#### Scenario: A revert that also changes the plan
- **WHEN** the revert commit of the scenario above also changes `openspec/changes/lets-go-chore/design.md`
- **THEN** `done` maps `review-plan` to `false`, and `planning` holds `openspec/changes/lets-go-chore/design.md`

#### Scenario: A revert that also changes a plan file with a non-ASCII name
- **WHEN** the change holds `openspec/changes/lets-go-chore/specs/café/spec.md`, and the revert commit of the archive also changes that file and no other file of the plan
- **THEN** `done` maps `review-plan` to `false`, and `planning` holds `openspec/changes/lets-go-chore/specs/café/spec.md`

#### Scenario: A revert that also changes code
- **WHEN** the revert commit restores each plan file as it was, and also changes `lets/src/go/records.ts`
- **THEN** `done` maps `review-plan` to `true`, and the `other` list of `code-review` holds `lets/src/go/records.ts`

#### Scenario: A change reopened twice
- **WHEN** after the reviewed commit the change is archived, reverted, archived again and reverted again, each time with `git revert`, and no other commit follows
- **THEN** `done` maps `review-plan` to `true`

#### Scenario: A plan edit after the revert
- **WHEN** the change is archived and reverted, and a later commit that no review names changes `openspec/changes/lets-go-chore/design.md`
- **THEN** `done` maps `review-plan` to `false`, and `planning` is `["openspec/changes/lets-go-chore/design.md"]`

### Requirement: The records help describes the checks key
`lets go records --help` SHALL say that the line has eleven keys. It SHALL name the `checks` key, its entries `plan-review` and `code-review`, and their keys `covered`, `since`, `planning`, `other`, `choice` and `due`. It SHALL say when `checks` is `null`, when `due` is `true`, that `lets go choose-check` records a choice, and that an archive commit and its exact revert change no plan. Where the help explains `done`, it SHALL say that review plan is done without a review on a `lets-minimal` change only when the flow's schema is not `lets-standard`, and that it is done when the plan review is omitted. Where the help explains `archive-not-ready`, `archive-without-plan-review` and `null-record`, it SHALL say that a review that is recorded as omitted is not missing.

#### Scenario: The help names the key
- **WHEN** the user runs `lets go records --help`
- **THEN** the output names `eleven keys`, `checks`, `plan-review`, `code-review`, `covered`, `since`, `planning`, `other`, `choice`, `due`, `Check choices` and `lets go choose-check`

#### Scenario: The help knows an omitted review
- **WHEN** a reader reads the text on `done` and on `disagreements` in `lets go records --help`
- **THEN** the reader finds the word `omitted` in both, and finds no sentence that says that review plan is done on each `lets-minimal` change

## MODIFIED Requirements

### Requirement: lets go records prints one record for each step
`lets go records <name>` SHALL print one JSON line on stdout and exit 0. The line SHALL be an object with exactly eleven keys, in this order: `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `done`, `steps`, `checks`, `disagreements` and `pull-request`. Each of the first six keys SHALL hold that step's record, or `null` when the step has no record. A record SHALL hold these keys, in this order:

- every record: `commit`, the commit's short hash as `git log`'s `%h` prints it, and `date`, the commit's author date as `YYYY-MM-DD`, as `git log`'s `%as` prints it;
- `review-plan` also: `pr`, the pull request's number, and `verdict`, the plan review's verdict;
- `review-build` also: `pr`, the pull request's number, or `null`.

The `done`, `steps`, `checks`, `disagreements` and `pull-request` keys hold what the requirements below say. The command SHALL write nothing to the repository, the branch or the pull request; it writes only to the assignment record, as *A step settles once its end is confirmed* says. The six records SHALL not depend on the schema, so on a `lets-minimal` change review plan's record is `null` unless the pull request holds a **Plan review** section, and the records of build contracts and test are each `null` unless a commit carries its trailer.

#### Scenario: Every step has a record
- **WHEN** the repository's commits added and ticked `openspec/changes/lets-go-chore/tasks.md` and then archived it, and pull request #167 for the branch `lets-go-chore` has a **Plan review** section
- **THEN** `lets go records lets-go-chore` exits 0, stdout is one line, and the line parses as an object whose keys are `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `done`, `steps`, `checks`, `disagreements` and `pull-request`, in that order, and none of `plan`, `review-plan`, `build` and `review-build` is `null`

#### Scenario: A new change
- **WHEN** the branch `lets-go-chore` has a clean tree, no commit that touches `openspec/changes/lets-go-chore/`, and no pull request
- **THEN** `lets go records lets-go-chore` exits 0, and stdout is `{"plan":null,"review-plan":null,"build-contracts":null,"test":null,"build":null,"review-build":null,"done":{"plan":false,"review-plan":false,"build-contracts":false,"test":false,"build":false,"review-build":false},"steps":[{"step":"plan","done":false,"skill":"lets-plan","for":"plan","session":"lets-go-chore-plan","line":null,"settled":false},{"step":"review-plan","done":false,"skill":"lets-review-plan","for":"plan","session":"lets-go-chore-review-plan","line":null,"settled":false},{"step":"build-contracts","done":false,"skill":"lets-build","for":"build","session":"lets-go-chore-build-contracts","line":null,"settled":false},{"step":"test","done":false,"skill":"lets-test","for":"test","session":"lets-go-chore-test","line":null,"settled":false},{"step":"build","done":false,"skill":"lets-build","for":"build","session":"lets-go-chore-build","line":null,"settled":false},{"step":"review-build","done":false,"skill":"lets-review-build","for":"build","session":"lets-go-chore-review-build","line":null,"settled":false}],"checks":null,"disagreements":[],"pull-request":null}`

#### Scenario: The date is the author date
- **WHEN** the commit that added `openspec/changes/lets-go-chore/tasks.md` has the author date 2026-11-03 and the committer date 2026-11-20, as after a rebase
- **THEN** the `plan` record's `date` is `2026-11-03`

#### Scenario: The command writes nothing
- **WHEN** `lets go records lets-go-chore` runs in a repository with a clean tree and a change folder `openspec/changes/lets-go-chore/`
- **THEN** `git status --porcelain` prints nothing afterwards, `HEAD` is the same commit, the stand-in `gh` was called only with `pr view`, and the stand-in `openspec` was called only with `instructions apply`

### Requirement: Review plan's done answer applies Check an earlier review
The change's schema SHALL be the `schema:` line of `openspec/changes/<name>/.openspec.yaml`, or, when that file does not exist, of the archive folder's `.openspec.yaml`. When neither exists, the schema is unknown, and is not `lets-minimal`. The flow's schema SHALL be the `schema:` line of `openspec/config.yaml`. Review plan SHALL be done when an archive folder exists, or when the change's schema is `lets-minimal` and the flow's schema is not `lets-standard`. Review plan SHALL not be done when `openspec/changes/<name>/` does not exist and no archive folder does. Review plan SHALL be done when the `choice` of `plan-review` in the `checks` key is `omit`, as *The checks key holds a recorded choice while it stands* says. Otherwise, on either schema, the command SHALL apply the rules of *Check an earlier review* in the `lets-review-plan` skill, reading `<sha>` and `<verdict>` as *Review plan's record comes from the Plan review section only* says. Review plan SHALL then be done only when all of these hold:

1. The `review-plan` record is not `null`.
2. The verdict is `APPROVE` or `APPROVE_WITH_CHANGES`.
3. `git merge-base --is-ancestor <sha> HEAD` succeeds.
4. Each commit that `git log <sha>..HEAD -- openspec/changes/<name>/ docs/decisions/` lists is a fix, or is left out as *An archive commit and its exact revert change no plan* says. When a task is ticked, the log SHALL also leave out `openspec/changes/<name>/tasks.md`, because each task's commit ticks that file and a tick does not change the plan. A task is ticked when a line of that file in `HEAD`'s tree starts with optional spaces and `- [x] `. The `build` record does not decide this: a planning commit that edits `tasks.md` also sets it.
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
- **WHEN** `openspec/config.yaml` and `openspec/changes/lets-go-chore/.openspec.yaml` both say `schema: lets-minimal`, and the branch has no pull request
- **THEN** `done` maps `review-plan` to `true`, the `review-plan` record is `null`, and `disagreements` is `[]`

#### Scenario: A lets-minimal change on the standard flow
- **WHEN** `openspec/config.yaml` says `schema: lets-standard`, `openspec/changes/lets-go-chore/.openspec.yaml` says `schema: lets-minimal`, the change state is `ready`, and pull request #167's body has no **Plan review** section and no **Check choices** section
- **THEN** `done` maps `review-plan` to `false`

#### Scenario: A plan review that the coordinator omitted
- **WHEN** `openspec/config.yaml` says `schema: lets-standard`, the change state is `ready`, and the **Check choices** section of pull request #167 holds `- **Plan review:** omitted, chosen at 7d16565. task-list: the plan holds only a ledger and a task list.`, and no commit comes after `7d16565`
- **THEN** `done` maps `review-plan` to `true`, and `disagreements` is `[]`

#### Scenario: A plan change after an omitted review
- **WHEN** the change of the scenario above gains a commit that changes `openspec/changes/lets-go-chore/specs/go-records/spec.md`
- **THEN** `done` maps `review-plan` to `false`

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

### Requirement: The disagreements key lists the records that disagree
The `disagreements` key SHALL hold a list with one entry for each row below that matches, in this order, and SHALL be `[]` when none matches. Each entry SHALL be an object with two keys, in this order: `row`, the row's name, and `found`, a string that says what the command found. Where `found` names several things, it SHALL join them with `, `. A review is recorded as omitted when its recorded choice, as *The checks key holds a recorded choice while it stands* defines it, is `omitted`, whatever commit it names.

1. `dirty-tree`: `git status --porcelain` lists a path outside `.workspace/`. `found` names each such path.
2. `change-and-archive`: an archive folder and `openspec/changes/<name>/` both exist. `found` names `openspec/changes/<name>/` and each archive folder, as `openspec/changes/archive/<folder>/`.
3. `archive-not-ready`: an archive folder exists, and the branch has no pull request, or the pull request's `isDraft` is `true`, or the `schema:` line of `openspec/config.yaml` is `lets-standard`, the pull request's body has no line `## Code review`, and the code review is not recorded as omitted. `found` is `no pull request`, or names each of `isDraft: true` and `no Code review section` that holds.
4. `brainstorm-without-pull-request`: the tree of `HEAD` holds `openspec/changes/<name>/brainstorm.md`, and the branch has no pull request. `found` is that path.
5. `archive-without-plan-review`: an archive folder exists, the change's schema is not `lets-minimal`, the plan review is not recorded as omitted, and the `review-plan` record is `null` because the branch has no pull request or the body has no **Plan review** section with a `Reviewed: ` line and a `- **Verdict:** ` line. `found` is `no Plan review section`.
6. `null-record`: a step's `done` answer is `true` and its record is `null`. Review plan is left out when the change's schema is `lets-minimal`, when the plan review is recorded as omitted, and when row 5 matches. Build contracts and test are always left out. Build contracts' `done` answer is `true` with a `null` record when the change needs no contracts round, or when every task is ticked and no contracts commit counts. Test's is `true` with a `null` record when the change needs no test step, or when a task is ticked and no test commit counts. `found` names each such step's key, such as `plan`.

A change that is built but not archived, and whose pull request has no **Plan review** section, matches no row: review plan's answer is `false`, so `lets-go` chooses the plan review or runs it. The command SHALL not look for a branch that has diverged from `origin`: `lets-go` finds that when it fast-forwards the branch.

#### Scenario: A clean change
- **WHEN** the tree is clean, the change state is `ready`, and pull request #167 is a draft with no **Plan review** section
- **THEN** `disagreements` is `[]`

#### Scenario: A dirty tree
- **WHEN** `git status --porcelain` lists `skills/lets-go/SKILL.md` and `.workspace/`
- **THEN** `disagreements` holds `{"row":"dirty-tree","found":"skills/lets-go/SKILL.md"}`

#### Scenario: A change folder beside its archive
- **WHEN** `openspec/changes/lets-go-chore/` and `openspec/changes/archive/2026-11-06-lets-go-chore/` both exist
- **THEN** `disagreements` holds `{"row":"change-and-archive","found":"openspec/changes/lets-go-chore/, openspec/changes/archive/2026-11-06-lets-go-chore/"}`

#### Scenario: Archived, but the pull request is a draft
- **WHEN** the archive folder exists, `openspec/config.yaml` says `schema: lets-standard`, and pull request #167's `isDraft` is `true` and its body has a `## Code review` line
- **THEN** `disagreements` holds `{"row":"archive-not-ready","found":"isDraft: true"}`

#### Scenario: Archived on the standard flow with no code review
- **WHEN** `openspec/config.yaml` says `schema: lets-standard`, the archive folder exists, and pull request #167 is ready for review with no `## Code review` line
- **THEN** `disagreements` holds `{"row":"archive-not-ready","found":"no Code review section"}`

#### Scenario: Archived on the minimal flow with no code review
- **WHEN** `openspec/config.yaml` says `schema: lets-minimal`, the archived change's `.openspec.yaml` says `schema: lets-minimal`, and pull request #167 is ready for review with no `## Code review` line
- **THEN** `disagreements` is `[]`

#### Scenario: A lets-minimal change archived in a lets-standard repository
- **WHEN** `openspec/config.yaml` says `schema: lets-standard`, the archived change's `.openspec.yaml` says `schema: lets-minimal`, and pull request #167 is ready for review with no `## Code review` line
- **THEN** `disagreements` holds `{"row":"archive-not-ready","found":"no Code review section"}`, and no `archive-without-plan-review` entry

#### Scenario: Archived with no pull request
- **WHEN** the archive folder exists, the archived change's `.openspec.yaml` says `schema: lets-standard`, and `gh` finds no pull request for the branch
- **THEN** `disagreements` holds `{"row":"archive-not-ready","found":"no pull request"}`, then `{"row":"archive-without-plan-review","found":"no Plan review section"}`, and no `null-record` entry that names `review-plan`

#### Scenario: A committed brainstorm with no pull request
- **WHEN** `HEAD` holds `openspec/changes/lets-go-chore/brainstorm.md`, the change state is `blocked`, and `gh` finds no pull request
- **THEN** `disagreements` holds `{"row":"brainstorm-without-pull-request","found":"openspec/changes/lets-go-chore/brainstorm.md"}`

#### Scenario: A brainstorm not yet committed
- **WHEN** `openspec/changes/lets-go-chore/brainstorm.md` exists in the working tree but not in `HEAD`, and `gh` finds no pull request
- **THEN** `disagreements` holds a `dirty-tree` entry, and no `brainstorm-without-pull-request` entry

#### Scenario: Archived with no plan review
- **WHEN** the archived change's `.openspec.yaml` says `schema: lets-standard`, and pull request #167 is ready for review with a `## Code review` section and no `## Plan review` line
- **THEN** `disagreements` is `[{"row":"archive-without-plan-review","found":"no Plan review section"}]`

#### Scenario: A done step with no record
- **WHEN** the change state is `ready`, and the `plan` record is `null` because the clone is shallow and its history starts after the commit that added `openspec/changes/lets-go-chore/tasks.md`
- **THEN** `disagreements` holds `{"row":"null-record","found":"plan"}`

#### Scenario: A built change with no plan review
- **WHEN** the change's schema is `lets-standard`, the change state is `all_done`, and the pull request's body has no **Plan review** section
- **THEN** `disagreements` is `[]`, and `done` maps `review-plan` to `false` and `build` to `true`

#### Scenario: Archived with an omitted code review
- **WHEN** `openspec/config.yaml` says `schema: lets-standard`, the archived change's `.openspec.yaml` says `schema: lets-minimal`, and pull request #167 is ready for review, has no `## Code review` line, and its **Check choices** section holds `- **Code review:** omitted, chosen at 9c0ffee. dependencies: only package.json and the lock file changed.`
- **THEN** `disagreements` is `[]`

#### Scenario: Archived with an omitted plan review
- **WHEN** the archived change's `.openspec.yaml` says `schema: lets-standard`, and pull request #167 is ready for review, has a `## Code review` section and no `## Plan review` line, and its **Check choices** section holds `- **Plan review:** omitted, chosen at 7d16565. I ignored requirement: the delta spec only corrects a spelling.`
- **THEN** `disagreements` is `[]`

#### Scenario: Two rows in order
- **WHEN** `git status --porcelain` lists `README.md`, and `openspec/changes/lets-go-chore/` and its archive folder both exist
- **THEN** the `dirty-tree` entry comes before the `change-and-archive` entry

#### Scenario: A built change with no contracts commit
- **WHEN** the change state is `all_done`, the change's delta specs add a requirement, no commit carries a `Lets-Step: build-contracts` trailer, and the other records are not `null`
- **THEN** `disagreements` holds no `null-record` entry

#### Scenario: A built change with no test commit
- **WHEN** the change state is `all_done`, the change's delta specs add a requirement, commit `5e1f0aa` carries the trailer `Lets-Step: build-contracts`, no commit carries a `Lets-Step: test` trailer, and the other records are not `null`
- **THEN** `disagreements` holds no `null-record` entry

### Requirement: Build contracts' record is the newest contracts commit since the plan last changed
The `build-contracts` record SHALL be the most recent commit reachable from `HEAD` that meets both of these conditions:

- Its trailers hold `Lets-Step: build-contracts`, as `git interpret-trailers --parse` reads the trailers of the commit's message. So the key matches in any case, as Git matches trailer keys. A line `Lets-Step: build-contracts` in any other part of the message SHALL not count.
- Its own tree holds `openspec/changes/<name>/tasks.md`. The trailer names no change, so this is what ties the commit to this change. A contracts commit of another change, such as one merged into the default branch before this branch started, SHALL not count.

The record SHALL be `null` when no such commit exists. It SHALL also be `null` when that commit itself changes a path under `openspec/changes/<name>/` or `docs/decisions/`, `tasks.md` included, and when a commit after it reachable from `HEAD` changes the plan. A commit after it changes the plan when it changes a path under `openspec/changes/<name>/` or `docs/decisions/`. Once `openspec/changes/<name>/tasks.md` in `HEAD` holds a ticked task, a line that starts `- [x] `, a later commit's change to that file SHALL not count: a tick or a Deviations Ledger note is not a change to the plan. An archive commit and its exact revert SHALL not count either, as *An archive commit and its exact revert change no plan* says. Every other such later commit SHALL void the record, a fix commit included: a commit that a fix item of the **Plan review** section or a code review fix of the **Code review** section names still changes the plan that the contracts were written for. So this list is the one that rule 4 of *Review plan's done answer applies Check an earlier review* starts from, before rule 4 sets the fixes aside. When a Git command that the command runs to read this record fails, the command SHALL exit 4, as for any read that fails, and SHALL not treat the failure as a missing commit or file. The record holds `commit` and `date`, as every record does.

#### Scenario: A contracts commit
- **WHEN** commit `5e1f0aa`, authored 2026-12-11, carries the trailer `Lets-Step: build-contracts` in its message's last paragraph, its tree holds `openspec/changes/lets-go-chore/tasks.md`, and no later commit changes the plan
- **THEN** the `build-contracts` record is `{"commit":"5e1f0aa","date":"2026-12-11"}`

#### Scenario: No contracts commit
- **WHEN** no commit reachable from `HEAD` carries the trailer `Lets-Step: build-contracts`
- **THEN** the `build-contracts` record is `null`

#### Scenario: The line is not a trailer
- **WHEN** the only commit whose message holds the line `Lets-Step: build-contracts` holds it in a paragraph that another paragraph follows
- **THEN** the `build-contracts` record is `null`

#### Scenario: A trailer key in lower case
- **WHEN** commit `5e1f0aa` carries the trailer `lets-step: build-contracts` in its message's last paragraph, and no later commit changes the plan
- **THEN** the `build-contracts` record's `commit` is `5e1f0aa`

#### Scenario: A trailer value with a comma
- **WHEN** the only commit with a `Lets-Step` trailer carries `Lets-Step: plan, build-contracts` in its message's last paragraph, and its tree holds `openspec/changes/lets-go-chore/tasks.md`
- **THEN** the `build-contracts` record is `null`, because the trailer's one value is `plan, build-contracts`

#### Scenario: Another change's contracts commit
- **WHEN** the branch `lets-go-chore` starts from `main`, `main`'s history holds commit `5e1f0aa`, which carries the trailer `Lets-Step: build-contracts` and whose tree holds `openspec/changes/other-chore/tasks.md` but no `openspec/changes/lets-go-chore/tasks.md`, and no other commit carries the trailer
- **THEN** the `build-contracts` record of `lets go records lets-go-chore` is `null`

#### Scenario: Two contracts commits
- **WHEN** commits `5e1f0aa` and then `7c2d9b4` both carry the trailer `Lets-Step: build-contracts`
- **THEN** the `build-contracts` record's `commit` is `7c2d9b4`

#### Scenario: The design changes after the contracts commit
- **WHEN** commit `5e1f0aa` carries the trailer, and a later commit changes `openspec/changes/lets-go-chore/design.md`
- **THEN** the `build-contracts` record is `null`

#### Scenario: The contracts commit edits the plan
- **WHEN** commit `5e1f0aa` carries the trailer and also changes `openspec/changes/lets-go-chore/tasks.md`, and that file in `HEAD` holds no line that starts `- [x] `
- **THEN** the `build-contracts` record is `null`

#### Scenario: The contracts commit ticks a task
- **WHEN** commit `5e1f0aa` carries the trailer and also ticks task 1.1 in `openspec/changes/lets-go-chore/tasks.md`, so that file in `HEAD` holds a line that starts `- [x] `
- **THEN** the `build-contracts` record is `null`

#### Scenario: A decision record after the contracts commit
- **WHEN** commit `5e1f0aa` carries the trailer, and a later commit adds `docs/decisions/ADR-050-a-new-decision.md`
- **THEN** the `build-contracts` record is `null`

#### Scenario: An edit to the task list before any tick
- **WHEN** commit `5e1f0aa` carries the trailer, a later commit changes `openspec/changes/lets-go-chore/tasks.md`, and that file in `HEAD` holds no line that starts `- [x] `
- **THEN** the `build-contracts` record is `null`

#### Scenario: A tick after the contracts commit
- **WHEN** commit `5e1f0aa` carries the trailer, and a later commit ticks a task and adds a note under `## Deviations Ledger` in `openspec/changes/lets-go-chore/tasks.md`, so that file in `HEAD` holds a line that starts `- [x] `
- **THEN** the `build-contracts` record's `commit` is `5e1f0aa`

#### Scenario: A plan review fix after the contracts commit
- **WHEN** commit `5e1f0aa` carries the trailer, a later commit `8d3e2f1` changes `openspec/changes/lets-go-chore/design.md`, and the pull request's **Plan review** section has the fix item `1. Fixed in 8d3e2f1: finding 2, design.md names the seam`
- **THEN** the `build-contracts` record is `null`

#### Scenario: A second contracts round after the plan changed
- **WHEN** commit `5e1f0aa` carries the trailer, a later commit changes `openspec/changes/lets-go-chore/design.md`, and a commit after that, `7c2d9b4`, carries the trailer
- **THEN** the `build-contracts` record's `commit` is `7c2d9b4`

#### Scenario: A reopened change keeps its contracts record
- **WHEN** commit `5e1f0aa` carries the trailer, a later commit moves `openspec/changes/lets-go-chore/` to `openspec/changes/archive/2026-12-30-lets-go-chore/`, and `git revert` of that commit follows
- **THEN** the `build-contracts` record's `commit` is `5e1f0aa`

### Requirement: A done step's line is its Skipped line
When a step's entry has `"done":true`, its `line` SHALL be the step's `Skipped` line, filled from the record under the step's key in the same output: `<date>` from the record's `date`, `<sha>` from its `commit`, `<pr>` from its `pr` and `<verdict>` from its `verdict`. The lines are:

- Plan: `Skipped plan: the plan is ready, tasks.md committed <date> (<sha>).`, from the `plan` record.
- Review plan: `Skipped review plan: the Plan review in pull request #<pr> says <verdict> for <sha>, committed <date>.`, from the `review-plan` record. Two cases come before that line, in this order. When the change's schema is `lets-minimal` and the flow's schema is not `lets-standard`, the line SHALL be `Skipped review plan: not in the lets-minimal route.`, and no record fills it. When the `choice` of `plan-review` in the `checks` key is `omit`, or an archive folder exists and the plan review is recorded as omitted, as *The disagreements key lists the records that disagree* defines it, the line SHALL be `Skipped review plan: omitted at <sha>, as the Check choices of pull request #<pr> say.`, where `<sha>` is the commit of the recorded choice as written, and `<pr>` is the number of the branch's pull request. When neither case matches, the `review-plan` record is `null` and the change's schema is `lets-minimal`, as for a change archived before the coordinator chose the reviews, the line SHALL also be `Skipped review plan: not in the lets-minimal route.`
- Build contracts: `Skipped build contracts: contracts committed <date> (<sha>).`, from the `build-contracts` record. When that record is `null`, the line SHALL be `Skipped build contracts: every task is ticked, and no contracts round is on record since the plan last changed.` when the `done` key maps `build` to `true`, and `Skipped build contracts: the delta specs add, change or remove no requirement.` when it maps `build` to `false`.
- Test: `Skipped test: failing tests committed <date> (<sha>).`, from the `test` record. When that record is `null` and the `done` key maps `build` to `true`, the line SHALL be `Skipped test: every task is ticked, and no test step is on record since the contracts round.` when the `build-contracts` record names a commit, and `Skipped test: every task is ticked, and no test step is on record since the plan last changed.` when the `build-contracts` record is `null`. When that record is `null` and the `done` key maps `build` to `false`, the line SHALL be `Skipped test: no test step is due: the delta specs add, change or remove no requirement, or a task is already ticked.`
- Build: `Skipped build: every task is ticked, last task commit <date> (<sha>).`, from the `build` record.
- Review build: `Skipped review build: archived <date> (<sha>); pull request #<pr> is ready for review.`, from the `review-build` record. The line is the same on every flow.

When a value that the line needs is `null`, such as the record of a done plan, or the `pr` of the `review-build` record, the `line` SHALL be `null`. The `disagreements` key then holds the entry that names that record, so `lets-go` stops before it reads the line. A line SHALL hold no character that the record's value does not hold, so the commit is the short hash as the record writes it, and the date is the author date as `YYYY-MM-DD`.

#### Scenario: A skipped plan
- **WHEN** commit `2bbc7d0` of 2026-11-03 added `openspec/changes/lets-go-chore/tasks.md`, and the change state is `ready`
- **THEN** plan's entry holds `"line":"Skipped plan: the plan is ready, tasks.md committed 2026-11-03 (2bbc7d0)."`

#### Scenario: A skipped review plan
- **WHEN** the change's schema is `lets-standard`, review plan is done, and the `review-plan` record is `{"commit":"7d16565","date":"2026-11-04","pr":167,"verdict":"APPROVE"}`
- **THEN** review plan's entry holds `"line":"Skipped review plan: the Plan review in pull request #167 says APPROVE for 7d16565, committed 2026-11-04."`

#### Scenario: Review plan on lets-minimal
- **WHEN** `openspec/config.yaml` and the change's `.openspec.yaml` both say `schema: lets-minimal`, and the pull request has no **Plan review** section
- **THEN** review plan's entry holds `"done":true` and `"line":"Skipped review plan: not in the lets-minimal route."`

#### Scenario: An omitted review plan
- **WHEN** `openspec/config.yaml` says `schema: lets-standard`, the change state is `ready`, and the last commit is `7d16565`, for which the **Check choices** section of pull request #167 records the plan review as omitted
- **THEN** review plan's entry holds `"done":true` and `"line":"Skipped review plan: omitted at 7d16565, as the Check choices of pull request #167 say."`

#### Scenario: A reviewed lets-minimal change on the standard flow
- **WHEN** `openspec/config.yaml` says `schema: lets-standard`, the change's `.openspec.yaml` says `schema: lets-minimal`, review plan is done, the plan review is not recorded as omitted, and the `review-plan` record is `{"commit":"7d16565","date":"2026-11-04","pr":167,"verdict":"APPROVE"}`
- **THEN** review plan's entry holds `"line":"Skipped review plan: the Plan review in pull request #167 says APPROVE for 7d16565, committed 2026-11-04."`

#### Scenario: A skipped build
- **WHEN** the change state is `all_done`, and the last commit that modified `openspec/changes/lets-go-chore/tasks.md` is `3222c70` of 2026-11-03
- **THEN** build's entry holds `"line":"Skipped build: every task is ticked, last task commit 2026-11-03 (3222c70)."`

#### Scenario: A skipped review build
- **WHEN** commit `1d253bd` of 2026-11-04 added `openspec/changes/archive/2026-11-04-lets-go-chore/tasks.md`, and pull request #167 is open and not a draft
- **THEN** review build's entry holds `"line":"Skipped review build: archived 2026-11-04 (1d253bd); pull request #167 is ready for review."`

#### Scenario: A rebased branch
- **WHEN** the branch was rebased after the last task commit, so its committer date is later than its author date of 2026-11-03
- **THEN** build's `line` holds `2026-11-03`, the author date

#### Scenario: A skipped contracts round
- **WHEN** build contracts is done, and the `build-contracts` record is `{"commit":"5e1f0aa","date":"2026-12-11"}`
- **THEN** build contracts' entry holds `"line":"Skipped build contracts: contracts committed 2026-12-11 (5e1f0aa)."`

#### Scenario: A change with no requirement to build contracts for
- **WHEN** the change state is `ready`, the change's delta specs add, change or remove no requirement, and the `build-contracts` record is `null`
- **THEN** build contracts' entry holds `"line":"Skipped build contracts: the delta specs add, change or remove no requirement."`

#### Scenario: A change built before contracts rounds existed
- **WHEN** the change state is `all_done`, and the `build-contracts` record is `null`
- **THEN** build contracts' entry holds `"line":"Skipped build contracts: every task is ticked, and no contracts round is on record since the plan last changed."`

#### Scenario: A test commit on record
- **WHEN** test is done, and the `test` record is `{"commit":"9c0ffee","date":"2026-12-12"}`
- **THEN** test's entry holds `"line":"Skipped test: failing tests committed 2026-12-12 (9c0ffee)."`

#### Scenario: No test step due
- **WHEN** the change state is `ready`, test is done, and the `test` record is `null`
- **THEN** test's entry holds `"line":"Skipped test: no test step is due: the delta specs add, change or remove no requirement, or a task is already ticked."`

#### Scenario: Every task ticked with no test commit
- **WHEN** the change state is `all_done`, the `build-contracts` record is `{"commit":"5e1f0aa","date":"2026-12-11"}`, and the `test` record is `null`
- **THEN** test's entry holds `"line":"Skipped test: every task is ticked, and no test step is on record since the contracts round."`

#### Scenario: Every task ticked with no contracts round and no test commit
- **WHEN** the change state is `all_done`, and the `build-contracts` record and the `test` record are both `null`
- **THEN** build contracts' entry holds `"line":"Skipped build contracts: every task is ticked, and no contracts round is on record since the plan last changed."`, and test's entry holds `"line":"Skipped test: every task is ticked, and no test step is on record since the plan last changed."`, which names no contracts round

#### Scenario: A bug's test commit with no contracts round
- **WHEN** the change's `.openspec.yaml` holds `issue_kind: Bug`, its delta specs add no requirement, the `build-contracts` record is `null`, and the `test` record is `{"commit":"9c0ffee","date":"2026-12-12"}`
- **THEN** build contracts' entry holds `"line":"Skipped build contracts: the delta specs add, change or remove no requirement."`, and test's entry holds `"line":"Skipped test: failing tests committed 2026-12-12 (9c0ffee)."`

#### Scenario: An archived change with no pull request
- **WHEN** `openspec/changes/archive/2026-11-04-lets-go-chore/` exists, and the branch has no pull request
- **THEN** review build's entry holds `"done":true` and `"line":null`, and `disagreements` holds the entry `{"row":"archive-not-ready","found":"no pull request"}`
