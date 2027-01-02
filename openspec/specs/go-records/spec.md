# go-records Specification

## Purpose
Says how `lets go records <name>` reads the record each step of a change leaves in Git and in the pull request, and prints them as JSON, so that `lets-go` can fill its Skip lines without reading `git log` and the pull request's body by hand.

## Requirements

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

### Requirement: Plan's record is the commit that added the task list
The `plan` record SHALL be the most recent commit reachable from `HEAD` that added `openspec/changes/<name>/tasks.md`. It SHALL be `null` when no such commit exists. After archive, the path's history still holds the add, so the record SHALL be the same as before archive.

#### Scenario: A planned change
- **WHEN** commit `2bbc7d0`, authored 2026-11-03, added `openspec/changes/lets-go-chore/tasks.md`
- **THEN** the `plan` record is `{"commit":"2bbc7d0","date":"2026-11-03"}`

#### Scenario: No task list yet
- **WHEN** `openspec/changes/lets-go-chore/` holds `brainstorm.md` and `proposal.md`, and no commit added `tasks.md`
- **THEN** the `plan` record is `null`

#### Scenario: An archived change
- **WHEN** a later commit moved `openspec/changes/lets-go-chore/` to `openspec/changes/archive/2026-11-06-lets-go-chore/`
- **THEN** the `plan` record names the commit that added `openspec/changes/lets-go-chore/tasks.md`, not the archive commit

### Requirement: Build's record is the last commit that changed the task list
The `build` record SHALL be the most recent commit reachable from `HEAD` that modified `openspec/changes/<name>/tasks.md`, without adding or deleting it. It SHALL be `null` when no such commit exists. After archive, the record SHALL be the same as before archive.

#### Scenario: The last task tick
- **WHEN** commits `a11ce01` and then `3222c70`, authored 2026-11-05, ticked tasks in `openspec/changes/lets-go-chore/tasks.md`
- **THEN** the `build` record is `{"commit":"3222c70","date":"2026-11-05"}`

#### Scenario: No task ticked yet
- **WHEN** a commit added `openspec/changes/lets-go-chore/tasks.md`, and no later commit changed it
- **THEN** the `build` record is `null`, and the `plan` record is not

#### Scenario: The archive is not a tick
- **WHEN** the last commit that modified `openspec/changes/lets-go-chore/tasks.md` is `3222c70`, and a later commit moved the folder to the archive
- **THEN** the `build` record's `commit` is `3222c70`

### Requirement: Review build's record is the archive commit and the pull request
The command SHALL look in `openspec/changes/archive/` in the working tree for a folder whose whole name is a date as `YYYY-MM-DD`, a hyphen, and `<name>`. When exactly one such folder exists, the `review-build` record SHALL be the most recent commit reachable from `HEAD` that added that folder's `tasks.md`, and its `pr` SHALL be the number of the branch's pull request, or `null` when the branch has none. The `review-build` record SHALL be `null` when no such folder exists, when more than one exists, or when no commit added the folder's `tasks.md`. A folder whose name only ends in `-<name>` SHALL not count.

#### Scenario: An archived change with a pull request
- **WHEN** commit `1d253bd`, authored 2026-11-06, added `openspec/changes/archive/2026-11-06-lets-go-chore/tasks.md`, and pull request #167 is the branch's
- **THEN** the `review-build` record is `{"commit":"1d253bd","date":"2026-11-06","pr":167}`

#### Scenario: An archived change with no pull request
- **WHEN** the archive folder `2026-11-06-lets-go-chore` exists with its commit, and `gh` finds no pull request for the branch `lets-go-chore`
- **THEN** the `review-build` record holds the archive commit, its `date`, and `"pr":null`

#### Scenario: A name that ends another change's name
- **WHEN** the change is `go-chore`, and the archive holds `2026-11-06-lets-go-chore` and no folder `<YYYY-MM-DD>-go-chore`
- **THEN** `lets go records go-chore` prints `"review-build":null`

#### Scenario: No archive folder
- **WHEN** the repository has no folder `openspec/changes/archive/`
- **THEN** `lets go records lets-go-chore` exits 0 and prints `"review-build":null`

#### Scenario: Two archive folders
- **WHEN** the archive holds both `2026-11-06-lets-go-chore` and `2026-11-09-lets-go-chore`
- **THEN** the `review-build` record is `null`

#### Scenario: A folder that no commit added
- **WHEN** `openspec/changes/archive/2026-11-06-lets-go-chore/tasks.md` exists in the working tree but is not committed
- **THEN** the `review-build` record is `null`

### Requirement: Review plan's record comes from the Plan review section only
The command SHALL read the branch's pull request with `gh`, and take its number and body. In the body, it SHALL find the first line that is `## Plan review`, and read the section from there to the next line that starts `## `, or to the end of the body. Inside that section only, `<sha>` SHALL be the rest of the first line that starts `Reviewed: `, and `<verdict>` the rest of the first line that starts `- **Verdict:** `, each without the spaces around it. The `review-plan` record SHALL be `{"commit":<sha>,"date":<date>,"pr":<number>,"verdict":<verdict>}`. `commit` SHALL be `<sha>` exactly as written, not shortened or expanded. `verdict` SHALL be `<verdict>` exactly as written. `<date>` SHALL be the author date, as `YYYY-MM-DD`, of the commit `<sha>` names.

The `review-plan` record SHALL be `null` in each of these cases:

- the branch has no pull request;
- the body has no `## Plan review` line;
- the section has no `Reviewed: ` line, or no `- **Verdict:** ` line, or either holds nothing after its start;
- `<sha>` is not 4 to 40 hexadecimal characters, such as `HEAD` or `--all`;
- git cannot find a commit by `<sha>` in the repository.

A `Reviewed:` line outside the section, such as the one in a **Code review** section, SHALL not be read.

#### Scenario: A plan review
- **WHEN** pull request #167's body holds `## Plan review`, then `Reviewed: 7d16565` and `- **Verdict:** APPROVE`, and commit `7d16565` was authored 2026-11-04
- **THEN** the `review-plan` record is `{"commit":"7d16565","date":"2026-11-04","pr":167,"verdict":"APPROVE"}`

#### Scenario: The commit as written
- **WHEN** the section says `Reviewed: ` followed by a full 40-character hash
- **THEN** the record's `commit` is that full hash, as written

#### Scenario: A code review section first
- **WHEN** the body holds a `## Code review` section with `Reviewed: 9f00ba1` and, after it, a `## Plan review` section with `Reviewed: 7d16565`
- **THEN** the record's `commit` is `7d16565`

#### Scenario: A code review section but no plan review
- **WHEN** the body holds a `## Code review` section with `Reviewed: 9f00ba1` and `- **Verdict:** APPROVE`, and no `## Plan review` line
- **THEN** the `review-plan` record is `null`

#### Scenario: A section with no verdict line
- **WHEN** the **Plan review** section holds `Reviewed: 7d16565` and no line that starts `- **Verdict:** `
- **THEN** the `review-plan` record is `null`

#### Scenario: A reviewed commit git does not have
- **WHEN** the section says `Reviewed: 0000000` and `- **Verdict:** APPROVE`, and no commit in the repository starts with `0000000`
- **THEN** the `review-plan` record is `null`, and the command exits 0

#### Scenario: A reviewed value that looks like an option
- **WHEN** the section says `Reviewed: --all` and `- **Verdict:** APPROVE`
- **THEN** the `review-plan` record is `null`, and the command exits 0

#### Scenario: A reviewed value that names no hash
- **WHEN** the section says `Reviewed: HEAD` and `- **Verdict:** APPROVE`
- **THEN** the `review-plan` record is `null`, and the command exits 0

#### Scenario: No pull request
- **WHEN** `gh` finds no pull request for the branch `lets-go-chore`
- **THEN** the `review-plan` record is `null`, and the command exits 0

### Requirement: A bad name or a failed read stops the command
`lets go records` SHALL take exactly one argument, the change's name. It SHALL exit 2 and print nothing on stdout when the argument is missing, or when the name is not lower-case kebab-case: letters and digits in words joined by single hyphens, starting with a letter. It SHALL exit 4 and print nothing on stdout when a read fails in a way that is not one of the `null` or `false` cases these requirements give:

- the current directory is not in a Git repository, or `git`, `gh` or `openspec` cannot start;
- `gh` fails for any reason other than finding no pull request for the branch;
- `openspec instructions apply` exits non-zero, or prints something other than JSON with a string `state`;
- the change state is not `blocked`, `ready` or `all_done`;
- `openspec/config.yaml`, or a `.openspec.yaml` the command reads, exists but cannot be read.

For a missing argument, stderr SHALL say that the argument `name` is missing. In every other case, stderr SHALL be one line that starts `lets go: `, and names the bad name, or the command that failed and its error. For a change state the command does not know, the line SHALL name the state and hold the CLI's `instruction`, so that `lets-go` can show it.

#### Scenario: No name
- **WHEN** the user runs `lets go records` with no argument
- **THEN** it exits 2, stdout is empty, and stderr names the missing argument `name`

#### Scenario: A name that is a path
- **WHEN** the user runs `lets go records ../lets-go-chore`
- **THEN** it exits 2, stdout is empty, and stderr starts `lets go: ` and names `../lets-go-chore`

#### Scenario: gh is not signed in
- **WHEN** the stand-in `gh` exits 1 for `pr view` with `To get started with GitHub CLI, please run:  gh auth login` on stderr
- **THEN** `lets go records lets-go-chore` exits 4, stdout is empty, and stderr starts `lets go: ` and holds `gh auth login`

#### Scenario: Not a Git repository
- **WHEN** the user runs `lets go records lets-go-chore` in a folder outside any Git repository
- **THEN** it exits 4, stdout is empty, and stderr starts `lets go: ` and names `git`

#### Scenario: A change state the command does not know
- **WHEN** `openspec/changes/lets-go-chore/` exists, no archive folder does, and the stand-in `openspec` prints `{"state":"no_tasks","instruction":"Run openspec status first."}` for `instructions apply`
- **THEN** `lets go records lets-go-chore` exits 4, stdout is empty, and stderr is one line that starts `lets go: `, names `no_tasks` and holds `Run openspec status first.`

#### Scenario: openspec fails
- **WHEN** `openspec/changes/lets-go-chore/` exists, no archive folder does, and the stand-in `openspec` exits 1 with `Change not found` on stderr
- **THEN** `lets go records lets-go-chore` exits 4, stdout is empty, and stderr starts `lets go: ` and holds `Change not found`

### Requirement: The help says what each record holds
`lets go --help` SHALL name `records`. `lets go records --help` SHALL name the six record keys `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`; say which commit each record names, that the `build-contracts` record is the newest commit with a `Lets-Step: build-contracts` trailer whose tree holds the change's `tasks.md`, since the plan last changed, and that the `test` record is the newest commit with a `Lets-Step: test` trailer whose tree holds the change's `tasks.md`, also after the plan changed; say when a `test` record is current; say when a change needs a contracts round, and when it needs a test step, naming `issue_kind: Bug` in `.openspec.yaml` as one reason; name the fields `commit`, `date`, `pr` and `verdict`; and say that a record is `null` when the step left none. It SHALL also name the keys `done`, `steps`, `disagreements` and `pull-request`; say that `done` maps each step to `true` or `false`; name the entry keys `step`, `done`, `skill`, `for`, `session`, `line` and `settled` of the `steps` key, say that `line` is the step's `Skipped` line, or `null` when the step is not done or a value that the line needs is `null`, and say that `settled` comes from the assignment record; name the entry keys `row` and `found` and the six rows `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review` and `null-record`; cite *Check an earlier review* in the `lets-review-plan` skill as the rule review plan's answer applies; and name the exit codes 0, 2 and 4.

#### Scenario: The group's help
- **WHEN** the user runs `lets go --help`
- **THEN** the output names `questions` and `records`

#### Scenario: The command's help
- **WHEN** the user runs `lets go records --help`
- **THEN** the output names `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `Lets-Step: build-contracts`, `Lets-Step: test`, `ADDED`, `MODIFIED`, `REMOVED`, `issue_kind: Bug`, `.openspec.yaml`, `commit`, `date`, `pr`, `verdict`, `null`, `tasks.md`, `Plan review`, `done`, `steps`, `skill`, `for`, `session`, `line`, `settled`, `assignment record`, `Skipped plan:`, `disagreements`, `pull-request`, `row`, `found`, `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review`, `null-record`, `Check an earlier review`, `lets-review-plan`, and the exit codes `0`, `2` and `4`

### Requirement: The done key says whether each step is done
The `done` key SHALL hold an object with the keys `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`, in this order. Each SHALL be `true` when that step is done and `false` when it is not. In these requirements, an archive folder is a folder in `openspec/changes/archive/` in the working tree whose whole name is a date as `YYYY-MM-DD`, a hyphen, and `<name>`. One such folder or more counts. The change state is the `state` that `openspec instructions apply --change <name> --json` prints. The command SHALL run that command at most once, and only when `openspec/changes/<name>/` exists and no archive folder does. The first of these that matches SHALL decide:

1. When an archive folder exists, every step SHALL be done.
2. When `openspec/changes/<name>/` does not exist, no step SHALL be done.
3. Otherwise plan SHALL be done when the change state is `ready` or `all_done`, and not done when it is `blocked`. Build contracts SHALL be done when the change state is `all_done`; when it is `ready` and the change needs no contracts round, as *A change needs a contracts round when its delta specs add, change or remove a requirement* says; and when it is `ready` and the `build-contracts` record is not `null`. It SHALL not be done when the change state is `blocked`, or when it is `ready`, the change needs a contracts round and the record is `null`. Test SHALL be done when the change state is `all_done`; when it is `ready` and the change needs no test step, as *A change needs a test step when its delta specs add, change or remove a requirement* says; when it is `ready` and `openspec/changes/<name>/tasks.md` in `HEAD` holds a ticked task, a line that starts `- [x] `; and when it is `ready` and the `test` record is current, as *A test record is current while the plan and the contracts are the same* says. It SHALL not be done when the change state is `blocked`, or when it is `ready`, the change needs a test step, no task is ticked and the record is not current. Build SHALL be done when the change state is `all_done`, and not done when it is `blocked` or `ready`. Review build SHALL not be done.

Review plan's answer SHALL follow *Review plan's done answer applies Check an earlier review* after rules 1 and 2.

#### Scenario: No change folder
- **WHEN** the branch `lets-go-chore` has no `openspec/changes/lets-go-chore/` folder and no archive folder
- **THEN** `done` maps `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build` to `false`, and the stand-in `openspec` was not called

#### Scenario: A plan in progress
- **WHEN** `openspec/changes/lets-go-chore/` exists and the change state is `blocked`
- **THEN** `done` maps `plan`, `build-contracts`, `test` and `build` to `false`

#### Scenario: A ready plan
- **WHEN** the change state is `ready`
- **THEN** `done` maps `plan` to `true`, and `build` and `review-build` to `false`

#### Scenario: Every task ticked
- **WHEN** the change state is `all_done`, and no archive folder exists
- **THEN** `done` maps `plan`, `build-contracts`, `test` and `build` to `true`, and `review-build` to `false`, whether or not a commit carries a `Lets-Step: build-contracts` or a `Lets-Step: test` trailer

#### Scenario: An archived change
- **WHEN** `openspec/changes/archive/2026-11-04-lets-go-chore/` exists, and `openspec/changes/lets-go-chore/` does not
- **THEN** `done` maps all six keys to `true`, and the stand-in `openspec` was not called

#### Scenario: A name that ends another change's name
- **WHEN** the change is `go-chore`, the archive holds `2026-11-04-lets-go-chore` and no folder `<YYYY-MM-DD>-go-chore`, and `openspec/changes/go-chore/` does not exist
- **THEN** `lets go records go-chore` maps `plan` to `false`

#### Scenario: Two archive folders
- **WHEN** the archive holds both `2026-11-06-lets-go-chore` and `2026-11-09-lets-go-chore`
- **THEN** `done` maps all six keys to `true`, the `review-build` record is `null`, and `disagreements` holds a `null-record` entry whose `found` names `review-build`

#### Scenario: A ready plan that needs a contracts round
- **WHEN** the change state is `ready`, `HEAD` holds `openspec/changes/lets-go-chore/specs/go-records/spec.md` with an `## ADDED Requirements` section that holds one `### Requirement:` line, and no commit carries a `Lets-Step: build-contracts` trailer
- **THEN** `done` maps `plan` to `true`, and `build-contracts`, `test` and `build` to `false`

#### Scenario: A ready plan after the contracts round
- **WHEN** the change of the scenario above gains commit `5e1f0aa`, which carries the trailer `Lets-Step: build-contracts`, and no commit after it changes the plan
- **THEN** `done` maps `build-contracts` to `true`, and `test` and `build` to `false`

#### Scenario: A ready plan that needs no contracts round
- **WHEN** the change state is `ready`, the change's `.openspec.yaml` says `skip_specs: true`, and `HEAD` holds no file under `openspec/changes/lets-go-chore/specs/`
- **THEN** `done` maps `build-contracts` and `test` to `true`, the `build-contracts` and `test` records are `null`, and `disagreements` holds no `null-record` entry that names `build-contracts` or `test`

#### Scenario: A change partly built before contracts rounds existed
- **WHEN** the change state is `ready`, `openspec/changes/lets-go-chore/tasks.md` in `HEAD` holds one ticked task and one unticked task, the change's delta specs hold a `## MODIFIED Requirements` section with one requirement, and no commit carries a `Lets-Step: build-contracts` trailer
- **THEN** `done` maps `build-contracts` to `false`

#### Scenario: A ready plan after the test step
- **WHEN** the change of *A ready plan after the contracts round* gains commit `9c0ffee`, after `5e1f0aa`, which carries the trailer `Lets-Step: test`, and no task is ticked
- **THEN** `done` maps `build-contracts` and `test` to `true`, and `build` to `false`

#### Scenario: A ready plan whose delta specs only remove a requirement
- **WHEN** the change state is `ready`, the change's only delta spec has a `## REMOVED Requirements` section with one `### Requirement:` line, commit `5e1f0aa` carries the trailer `Lets-Step: build-contracts`, no task is ticked, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `build-contracts` to `true` and `test` and `build` to `false`, and the `test` record is `null`

#### Scenario: A task ticked before the test step
- **WHEN** the change state is `ready`, the change's delta specs add a requirement, commit `5e1f0aa` carries the trailer `Lets-Step: build-contracts`, `openspec/changes/lets-go-chore/tasks.md` in `HEAD` holds one ticked task and one unticked task, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `test` to `true` and `build` to `false`, and the `test` record is `null`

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

### Requirement: The pull-request key holds the pull request's state
The `pull-request` key SHALL hold the `state` that `gh` prints for the branch's pull request, such as `OPEN`, `MERGED` or `CLOSED`, or `null` when the branch has none. The command SHALL work out the records, the done answers and the disagreements for a merged or closed pull request as for an open one.

#### Scenario: A merged pull request
- **WHEN** `gh pr view lets-go-chore` says `state` is `MERGED`
- **THEN** `lets go records lets-go-chore` exits 0, and `pull-request` is `"MERGED"`

#### Scenario: No pull request
- **WHEN** `gh` finds no pull request for the branch `lets-go-chore`
- **THEN** `pull-request` is `null`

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

### Requirement: A change needs a contracts round when its delta specs add, change or remove a requirement
A change SHALL need a contracts round when the tree of `HEAD` holds a file named `spec.md` at any depth under `openspec/changes/<name>/specs/` that has an `## ADDED Requirements`, `## MODIFIED Requirements` or `## REMOVED Requirements` section holding at least one `### Requirement:` line before the next `## ` line. A heading line SHALL count with its trailing spaces and tabs removed. Any other change SHALL need none: one with no such file, as with `skip_specs: true`, and one whose delta specs only rename requirements. The change's schema SHALL not decide it, so a `lets-minimal` change can need a contracts round. The command SHALL read the delta specs from the tree of `HEAD` with `git`, not from the working tree, and only when the change state is `ready`.

#### Scenario: An added requirement
- **WHEN** the change state is `ready`, and `HEAD` holds `openspec/changes/lets-go-chore/specs/go-records/spec.md` with an `## ADDED Requirements` section that holds one `### Requirement:` line
- **THEN** the change needs a contracts round

#### Scenario: A removed requirement only
- **WHEN** the change state is `ready`, and the change's only delta spec has a `## REMOVED Requirements` section with one `### Requirement:` line
- **THEN** the change needs a contracts round

#### Scenario: A delta spec at a nested path
- **WHEN** the change state is `ready`, and `HEAD` holds `openspec/changes/lets-go-chore/specs/identity/user-auth/spec.md` with a `## MODIFIED Requirements` section that holds one `### Requirement:` line
- **THEN** the change needs a contracts round

#### Scenario: A heading with a trailing space
- **WHEN** the change state is `ready`, and the change's only delta spec has the line `## ADDED Requirements ` with a trailing space, followed by one `### Requirement:` line
- **THEN** the change needs a contracts round

#### Scenario: A rename only
- **WHEN** the change state is `ready`, and the change's only delta spec has a `## RENAMED Requirements` section with `FROM:` and `TO:` lines, and no other section
- **THEN** the change needs no contracts round, and `done` maps `build-contracts` to `true`

#### Scenario: A section with no requirement in it
- **WHEN** the change state is `ready`, and the change's only delta spec has an `## ADDED Requirements` heading followed by a `## MODIFIED Requirements` heading, with no `### Requirement:` line in the file
- **THEN** the change needs no contracts round

#### Scenario: A lets-minimal change
- **WHEN** the change's `.openspec.yaml` says `schema: lets-minimal`, the change state is `ready`, its delta spec adds one requirement, and no commit carries a `Lets-Step: build-contracts` trailer
- **THEN** `done` maps `build-contracts` to `false`

#### Scenario: A delta spec that is not committed
- **WHEN** the change state is `ready`, `HEAD` holds no file under `openspec/changes/lets-go-chore/specs/`, and the working tree holds an uncommitted delta spec that adds a requirement
- **THEN** the change needs no contracts round, and `disagreements` holds a `dirty-tree` entry

### Requirement: Test's record is the newest test commit of the change
The `test` record SHALL be the most recent commit reachable from `HEAD` that meets both of these conditions:

- Its trailers hold `Lets-Step: test`, as `git interpret-trailers --parse` reads the trailers of the commit's message. So the key matches in any case, as Git matches trailer keys, and a trailer whose value is `plan, test` does not count. A line `Lets-Step: test` in any other part of the message SHALL not count.
- Its own tree holds `openspec/changes/<name>/tasks.md`. The tree ties the commit to this change, as for the `build-contracts` record.

The tests of the test writer stay its own for as long as the branch holds its test commit. So no later commit SHALL void the record: neither a change to the plan nor a new contracts commit. Whether the test step must run again is a different question, which *A test record is current while the plan and the contracts are the same* answers.

The record SHALL be `null` when no such commit exists, and when that commit itself changes a path under `openspec/changes/<name>/` or `docs/decisions/`, `tasks.md` included. When a Git command that the command runs to read this record fails, the command SHALL exit 4, as for any read that fails, and SHALL not treat the failure as a missing commit. The record holds `commit` and `date`, as every record does.

#### Scenario: A test commit
- **WHEN** commit `5e1f0aa` is the `build-contracts` record's commit, and a later commit `9c0ffee`, authored 2026-12-12, carries the trailer `Lets-Step: test` in its message's last paragraph and changes only `tests/go/records.test.ts`
- **THEN** the `test` record is `{"commit":"9c0ffee","date":"2026-12-12"}`

#### Scenario: No test commit
- **WHEN** the `build-contracts` record is not `null`, and no commit after its commit carries the trailer `Lets-Step: test`
- **THEN** the `test` record is `null`

#### Scenario: No contracts record
- **WHEN** commit `9c0ffee` carries the trailer `Lets-Step: test`, no task is ticked, and the `build-contracts` record is `null` because a later commit changed `openspec/changes/lets-go-chore/design.md`
- **THEN** the `test` record's `commit` is `9c0ffee`, and `done` maps `test` to `false`

#### Scenario: A test commit with no contracts round
- **WHEN** no commit carries the trailer `Lets-Step: build-contracts`, commit `9c0ffee`, authored 2026-12-12, carries the trailer `Lets-Step: test`, changes only `tests/go/records.test.ts`, and its tree holds `openspec/changes/lets-go-bug/tasks.md`, and no later commit changes the plan
- **THEN** the `test` record of `lets go records lets-go-bug` is `{"commit":"9c0ffee","date":"2026-12-12"}`

#### Scenario: Another change's test commit with no contracts round
- **WHEN** no commit carries the trailer `Lets-Step: build-contracts`, and the only commit that carries the trailer `Lets-Step: test` has a tree that holds `openspec/changes/other-bug/tasks.md` but no `openspec/changes/lets-go-bug/tasks.md`
- **THEN** the `test` record of `lets go records lets-go-bug` is `null`

#### Scenario: A tick after a test commit with no contracts round
- **WHEN** no commit carries the trailer `Lets-Step: build-contracts`, commit `9c0ffee` carries the trailer `Lets-Step: test` and its tree holds `openspec/changes/lets-go-bug/tasks.md`, and a later commit ticks a task in that file
- **THEN** the `test` record's `commit` is `9c0ffee`

#### Scenario: A test commit before the contracts commit
- **WHEN** commit `9c0ffee` carries the trailer `Lets-Step: test`, a later commit changes `openspec/changes/lets-go-chore/design.md`, a commit after that, `7c2d9b4`, carries the trailer `Lets-Step: build-contracts`, and no task is ticked
- **THEN** the `build-contracts` record's `commit` is `7c2d9b4`, the `test` record's `commit` is `9c0ffee`, and `done` maps `test` to `false`

#### Scenario: A test commit on another branch of history
- **WHEN** the only commit that carries the trailer `Lets-Step: test` is `4b8a1d2`, which a merge brought into the branch from `main`, and whose tree does not hold `openspec/changes/lets-go-chore/tasks.md`
- **THEN** the `test` record is `null`

#### Scenario: A plan change after the first ticked task
- **WHEN** commit `9c0ffee`, after the contracts commit, carries the trailer `Lets-Step: test`, a later commit ticks a task, and a commit after that changes `openspec/changes/lets-go-chore/design.md`
- **THEN** the `build-contracts` record is `null`, the `test` record's `commit` is `9c0ffee`, and `done` maps `test` to `true`

#### Scenario: The line is not a trailer
- **WHEN** the only commit after the contracts commit whose message holds the line `Lets-Step: test` holds it in a paragraph that another paragraph follows
- **THEN** the `test` record is `null`

#### Scenario: A trailer key in lower case
- **WHEN** commit `9c0ffee`, after the contracts commit, carries the trailer `lets-step: test` in its message's last paragraph
- **THEN** the `test` record's `commit` is `9c0ffee`

#### Scenario: Two test commits
- **WHEN** commits `9c0ffee` and then `3a7e5b1`, both after the contracts commit, carry the trailer `Lets-Step: test`
- **THEN** the `test` record's `commit` is `3a7e5b1`

#### Scenario: The test commit edits the plan
- **WHEN** commit `9c0ffee`, after the contracts commit, carries the trailer `Lets-Step: test` and also changes `openspec/changes/lets-go-chore/specs/go-records/spec.md`
- **THEN** the `test` record is `null`

#### Scenario: A tick after the test commit
- **WHEN** commit `9c0ffee`, after the contracts commit, carries the trailer `Lets-Step: test`, and a later commit ticks a task in `openspec/changes/lets-go-chore/tasks.md`
- **THEN** the `test` record's `commit` is `9c0ffee`

### Requirement: A change needs a test step when its delta specs add, change or remove a requirement
A change SHALL need a test step when it needs a contracts round, as *A change needs a contracts round when its delta specs add, change or remove a requirement* says: when the tree of `HEAD` holds a file named `spec.md` at any depth under `openspec/changes/<name>/specs/` that has an `## ADDED Requirements`, `## MODIFIED Requirements` or `## REMOVED Requirements` section holding at least one `### Requirement:` line before the next `## ` line. A heading line SHALL count with its trailing spaces and tabs removed. A change recorded as a bug SHALL also need a test step, as *A change recorded as a bug needs a test step* says. Any other change SHALL need none: one with no such file, as with `skip_specs: true`, and one whose delta specs only rename requirements. The change's schema SHALL not decide it, so a `lets-minimal` change can need a test step. The command SHALL read the delta specs from the tree of `HEAD` with `git`, not from the working tree, and only when the change state is `ready`.

#### Scenario: An added requirement
- **WHEN** the change state is `ready`, and `HEAD` holds `openspec/changes/lets-go-chore/specs/go-records/spec.md` with an `## ADDED Requirements` section that holds one `### Requirement:` line
- **THEN** the change needs a test step

#### Scenario: A modified requirement at a nested path
- **WHEN** the change state is `ready`, and `HEAD` holds `openspec/changes/lets-go-chore/specs/identity/user-auth/spec.md` with a `## MODIFIED Requirements` section that holds one `### Requirement:` line
- **THEN** the change needs a test step

#### Scenario: A removed requirement only
- **WHEN** the change state is `ready`, the change's only delta spec has a `## REMOVED Requirements` section with one `### Requirement:` line, and no commit carries a `Lets-Step: build-contracts` trailer
- **THEN** the change needs a test step, and `done` maps `build-contracts` and `test` to `false`

#### Scenario: A heading with a trailing space
- **WHEN** the change state is `ready`, and the change's only delta spec has the line `## REMOVED Requirements ` with a trailing space, followed by one `### Requirement:` line
- **THEN** the change needs a test step

#### Scenario: A rename only
- **WHEN** the change state is `ready`, and the change's only delta spec has a `## RENAMED Requirements` section with `FROM:` and `TO:` lines, and no other section
- **THEN** the change needs no test step, and `done` maps `test` to `true`

#### Scenario: A lets-minimal change
- **WHEN** the change's `.openspec.yaml` says `schema: lets-minimal`, the change state is `ready`, its delta spec adds one requirement, commit `5e1f0aa` carries the trailer `Lets-Step: build-contracts`, no task is ticked, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `test` to `false`

#### Scenario: The command calls openspec only for the state
- **WHEN** the change state is `ready`, and the change needs a test step
- **THEN** the stand-in `openspec` was called only with `instructions apply`

### Requirement: A change recorded as a bug needs a test step
A change SHALL be recorded as a bug when the tree of `HEAD` holds `openspec/changes/<name>/.openspec.yaml` with a line that is `issue_kind: Bug` once its trailing spaces and tabs are removed. The command SHALL read that file from the tree of `HEAD` with `git`, not from the working tree, and SHALL read it line by line, not as YAML. A change recorded as a bug SHALL need a test step, whatever its delta specs hold: with no delta spec, as with `skip_specs: true`, with delta specs that only remove or rename requirements, and with delta specs that add or change one. The change's schema SHALL not decide it. Any other value of `issue_kind`, such as `Chore` or `Story`, and a file with no `issue_kind` line SHALL leave the rule of *A change needs a test step when its delta specs add, change or remove a requirement* to decide alone. The command SHALL read the file only when the change state is `ready`.

#### Scenario: A bug with no delta spec
- **WHEN** the change state is `ready`, `HEAD` holds `openspec/changes/lets-go-bug/.openspec.yaml` with the lines `schema: lets-minimal`, `skip_specs: true` and `issue_kind: Bug`, no task is ticked, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `build-contracts` to `true`, `test` to `false` and `build` to `false`

#### Scenario: A bug whose delta specs only remove a requirement
- **WHEN** the change state is `ready`, `HEAD` holds `openspec/changes/lets-go-bug/.openspec.yaml` with the line `issue_kind: Bug`, the change's only delta spec has a `## REMOVED Requirements` section with one `### Requirement:` line, commit `5e1f0aa` carries the trailer `Lets-Step: build-contracts`, no task is ticked, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `build-contracts` to `true` and `test` to `false`

#### Scenario: A bug on lets-standard
- **WHEN** the change state is `ready`, `HEAD` holds `openspec/changes/lets-go-bug/.openspec.yaml` with the lines `schema: lets-standard` and `issue_kind: Bug`, the change has no delta spec, no task is ticked, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `test` to `false`

#### Scenario: A chore with no delta spec
- **WHEN** the change state is `ready`, `HEAD` holds `openspec/changes/lets-go-chore/.openspec.yaml` with the lines `schema: lets-minimal`, `skip_specs: true` and `issue_kind: Chore`
- **THEN** `done` maps `test` to `true`, and the `test` record is `null`

#### Scenario: A bug's Kind only in the working tree
- **WHEN** the change state is `ready`, the change has no delta spec, `.openspec.yaml` in the working tree holds `issue_kind: Bug`, and `.openspec.yaml` in `HEAD` has no `issue_kind` line
- **THEN** `done` maps `test` to `true`

#### Scenario: A bug with a ticked task
- **WHEN** the change state is `ready`, `HEAD` holds `openspec/changes/lets-go-bug/.openspec.yaml` with the line `issue_kind: Bug`, `openspec/changes/lets-go-bug/tasks.md` in `HEAD` holds one ticked task, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `test` to `true`, and the `test` record is `null`

### Requirement: The steps key gives out each step of the walk
The `steps` key SHALL hold a list of six entries, one for each step of `lets-go`'s loop, in the order in which the steps can start: plan, review plan, build contracts, test, build and review build. This order is the only place that holds the sequence of the steps. Each entry SHALL be an object with these keys, in this order:

- `step`: the step's key, `plan`, `review-plan`, `build-contracts`, `test`, `build` or `review-build`.
- `done`: the value that the `done` key gives the same step.
- `skill`: the skill that the step runs: `lets-plan` for plan, `lets-review-plan` for review plan, `lets-build` for build contracts and for build, `lets-test` for test, and `lets-review-build` for review build.
- `for`: the `--for` value that starts the step's own session: `plan` for plan and for review plan, `build` for build contracts, build and review build, and `test` for test. No entry SHALL hold `review-plan` or `review-build` as its `for`: those values start a read-only reviewer, which the review step's own skill starts.
- `session`: the step's session label, `<name>`, a hyphen and the step's key, such as `lets-go-chore-review-plan`.
- `line`: the step's `Skipped` line, as *A done step's line is its Skipped line* says, when `done` is `true`; `null` when `done` is `false`.
- `settled`: `true` when the assignment record of the run holds the step as settled, as *A step entry says whether the run has settled the step* says; else `false`.

The entries SHALL not depend on the pull request, the change state or any record, except `done`, `line` and `settled`. The `skill`, `for` and `session` of each entry SHALL be the same on every schema and in every state of the change.

#### Scenario: A new change
- **WHEN** the branch `lets-go-chore` has a clean tree, no commit that touches `openspec/changes/lets-go-chore/`, and no pull request
- **THEN** the `steps` key is `[{"step":"plan","done":false,"skill":"lets-plan","for":"plan","session":"lets-go-chore-plan","line":null,"settled":false},{"step":"review-plan","done":false,"skill":"lets-review-plan","for":"plan","session":"lets-go-chore-review-plan","line":null,"settled":false},{"step":"build-contracts","done":false,"skill":"lets-build","for":"build","session":"lets-go-chore-build-contracts","line":null,"settled":false},{"step":"test","done":false,"skill":"lets-test","for":"test","session":"lets-go-chore-test","line":null,"settled":false},{"step":"build","done":false,"skill":"lets-build","for":"build","session":"lets-go-chore-build","line":null,"settled":false},{"step":"review-build","done":false,"skill":"lets-review-build","for":"build","session":"lets-go-chore-review-build","line":null,"settled":false}]`

#### Scenario: The entries follow the done key
- **WHEN** the change state is `ready`, the change needs no contracts round and is not a bug, and the `plan` record is `{"commit":"2bbc7d0","date":"2026-11-03"}`
- **THEN** the entries for plan, build contracts and test hold `"done":true` and a `line` that is not `null`, and the entries for build and review build hold `"done":false` and `"line":null`

#### Scenario: Every entry agrees with the done key
- **WHEN** a test runs `lets go records` on each repository of this spec's scenarios
- **THEN** in every output, the `steps` key lists the six step keys in the order `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, each entry's `done` equals the `done` key's value for its step, and each entry's `line` is `null` exactly when one of these holds: its `done` is `false`; the `disagreements` key has a `null-record` entry whose `found`, a list of steps joined with `, `, names its step; its step is `review-plan` and the `disagreements` key has an `archive-without-plan-review` entry; or its step is `review-build` and the `disagreements` key has an `archive-not-ready` entry whose `found` is `no pull request`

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

### Requirement: A step entry says whether the run has settled the step
When the repository root that `lets go records <name>` runs in holds the pointer `.workspace/lets-go/goal.json`, and the record it names is `open`, an entry's `settled` SHALL be `true` when the record holds a session whose label is the entry's `session`, that ended with a `done` report, and whose end is confirmed as `done`, as *A step settles once its end is confirmed* says. In every other case `settled` SHALL be `false`: with no pointer, with a record that is `none` or `closed`, for a step whose last session ended `failed` or `needs-input`, and for a step that no session of the record ran. Once the entry is settled, a later session with its label that got a message SHALL NOT change `settled`, whatever its outcome: it answers a message, and is no new round of the step. `settled` SHALL NOT change `done` or `line`: the records in Git and GitHub still decide which step is done.

#### Scenario: Review plan settled in an earlier run
- **WHEN** the open record of 442 holds `assignment-record-review-plan` as ended `done` and confirmed, and the build step has since made review plan's `done` `false`
- **THEN** `lets go records assignment-record` prints the review plan entry with `"done":false` and `"settled":true`

#### Scenario: A finished run
- **WHEN** the record of 442 is `closed`, and holds `assignment-record-plan` as ended `done` and confirmed
- **THEN** `lets go records assignment-record` prints the plan entry with `"settled":false`

#### Scenario: Outside a run
- **WHEN** the checkout holds no `.workspace/lets-go/goal.json`
- **THEN** every entry of `steps` holds `"settled":false`

#### Scenario: A message after the step settled
- **WHEN** the open record holds `lets-go-chore-test` as ended `done` and confirmed, a later assignment of `lets-go-chore-test` got the message `3f2a9c1d` and ended with a `needs-input` report, and a change to the plan has made the `done` of test `false`
- **THEN** `lets go records lets-go-chore` prints the test entry with `"done":false` and `"settled":true`

#### Scenario: A step that finishes with a message
- **WHEN** the only confirmed end of `lets-go-chore-build` is of a session that got the message `77b0c1e2`, and that ended `done`
- **THEN** `lets go records lets-go-chore` prints the build entry with `"settled":true`

### Requirement: A step settles once its end is confirmed
The first `lets go records <name>` call after a session of an entry ends with a `done` report SHALL record in the open record whether that step's `done` is `true` in its own output. The end is confirmed as `done` when it is `true`, and as not done when it is `false`; a later call SHALL NOT change it. A session that ended with any other outcome SHALL get no confirmation. Neither SHALL a session that got a message after the step had settled. The call SHALL write nothing else to the record, and SHALL write nothing when there is no pointer or the record is not `open`.

#### Scenario: The check passes
- **WHEN** `assignment-record-plan` ended `done`, and the next `lets go records assignment-record` finds plan's `done` `true`
- **THEN** that call prints the plan entry with `"settled":false`, and the call after it prints `"settled":true`

#### Scenario: The check fails
- **WHEN** `assignment-record-plan` ended `done`, and the next `lets go records assignment-record` finds plan's `done` `false`
- **THEN** every later call prints the plan entry with `"settled":false`, even when plan's `done` becomes `true`

#### Scenario: A message session after the step settled
- **WHEN** `lets-go-chore-test` settled, a later session with that label got a message and ended `done`, and the next `lets go records lets-go-chore` finds the `done` of test `false`
- **THEN** that call writes nothing to the record, and prints the test entry with `"settled":true`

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

- **For the plan:** the two commits are compared only on the paths under `openspec/changes/<name>/` and `docs/decisions/`. When the revert is exact there, neither commit SHALL count as a change to the plan. This holds for review plan's `done` answer, for the `build-contracts` record, for whether the `test` record is current, for `planning`, and for the recorded choice of the plan review.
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

### Requirement: A test record is current while the plan and the contracts are the same
The `test` record SHALL be current when it is not `null` and its tests still match the plan that the code must follow:

- With a `build-contracts` record that is not `null`: when the commit of that record is an ancestor of the commit of the `test` record, and is not the same commit. So a new contracts round after a plan change leaves an old test commit before the new contracts commit, where it is not current.
- With a `null` `build-contracts` record, as for a change that needs no contracts round: when no commit after the commit of the `test` record changes the plan, by the rule that *Build contracts' record is the newest contracts commit since the plan last changed* gives for the contracts commit.

Only the `done` answer of test SHALL use this rule. The `test` record, and who may change the tests that it names, SHALL NOT depend on it.

#### Scenario: A plan change before the first ticked task
- **WHEN** the change needs a test step, commit `9c0ffee` is the `test` record's commit, no task is ticked, and a later commit changes `openspec/changes/lets-go-chore/specs/go-records/spec.md`
- **THEN** the `test` record's `commit` is still `9c0ffee`, and `done` maps `test` to `false`

#### Scenario: A test commit after the contracts commit
- **WHEN** the change needs a test step, the `build-contracts` record's commit is `5e1f0aa`, the later commit `9c0ffee` is the `test` record's commit, and no task is ticked
- **THEN** `done` maps `test` to `true`
