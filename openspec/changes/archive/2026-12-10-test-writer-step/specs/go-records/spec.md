## ADDED Requirements

### Requirement: Test's record is the newest test commit after the contracts commit
The `test` record SHALL be the most recent commit reachable from `HEAD` that meets both of these conditions:

- Its trailers hold `Lets-Step: test`, as `git interpret-trailers --parse` reads the trailers of the commit's message. So the key matches in any case, as Git matches trailer keys, and a trailer whose value is `plan, test` does not count. A line `Lets-Step: test` in any other part of the message SHALL not count.
- It comes after the commit that the `build-contracts` record names: that commit is an ancestor of it, and is not the same commit.

The record SHALL be `null` when the `build-contracts` record is `null`, as *Build contracts' record is the newest contracts commit since the plan last changed* says, and when no such commit exists. So a change to the plan voids the `test` record whenever it voids the `build-contracts` record, and a new contracts round after a plan change leaves the old test commit before the new contracts commit, where it does not count. The record SHALL also be `null` when that commit itself changes a path under `openspec/changes/<name>/` or `docs/decisions/`, `tasks.md` included. When a Git command that the command runs to read this record fails, the command SHALL exit 4, as for any read that fails, and SHALL not treat the failure as a missing commit. The record holds `commit` and `date`, as every record does.

#### Scenario: A test commit
- **WHEN** commit `5e1f0aa` is the `build-contracts` record's commit, and a later commit `9c0ffee`, authored 2026-12-12, carries the trailer `Lets-Step: test` in its message's last paragraph and changes only `tests/go/records.test.ts`
- **THEN** the `test` record is `{"commit":"9c0ffee","date":"2026-12-12"}`

#### Scenario: No test commit
- **WHEN** the `build-contracts` record is not `null`, and no commit after its commit carries the trailer `Lets-Step: test`
- **THEN** the `test` record is `null`

#### Scenario: No contracts record
- **WHEN** commit `9c0ffee` carries the trailer `Lets-Step: test`, and the `build-contracts` record is `null` because a later commit changed `openspec/changes/lets-go-chore/design.md`
- **THEN** the `test` record is `null`

#### Scenario: A test commit before the contracts commit
- **WHEN** commit `9c0ffee` carries the trailer `Lets-Step: test`, a later commit changes `openspec/changes/lets-go-chore/design.md`, and a commit after that, `7c2d9b4`, carries the trailer `Lets-Step: build-contracts`
- **THEN** the `build-contracts` record's `commit` is `7c2d9b4`, and the `test` record is `null`

#### Scenario: A test commit on another branch of history
- **WHEN** the `build-contracts` record's commit is `5e1f0aa`, and the only commit that carries the trailer `Lets-Step: test` is `4b8a1d2`, which a merge brought into the branch from `main` and which does not have `5e1f0aa` as an ancestor
- **THEN** the `test` record is `null`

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

### Requirement: A change needs a test step when its delta specs add or change a requirement
A change SHALL need a test step when the tree of `HEAD` holds a file named `spec.md` at any depth under `openspec/changes/<name>/specs/` that has an `## ADDED Requirements` or `## MODIFIED Requirements` section holding at least one `### Requirement:` line before the next `## ` line. A heading line SHALL count with its trailing spaces and tabs removed. Any other change SHALL need none: one with no such file, as with `skip_specs: true`, one whose delta specs only remove requirements, and one whose delta specs only rename them. The change's schema SHALL not decide it, so a `lets-minimal` change can need a test step. The command SHALL read the delta specs from the tree of `HEAD` with `git`, not from the working tree, and only when the change state is `ready`.

#### Scenario: An added requirement
- **WHEN** the change state is `ready`, and `HEAD` holds `openspec/changes/lets-go-chore/specs/go-records/spec.md` with an `## ADDED Requirements` section that holds one `### Requirement:` line
- **THEN** the change needs a test step

#### Scenario: A modified requirement at a nested path
- **WHEN** the change state is `ready`, and `HEAD` holds `openspec/changes/lets-go-chore/specs/identity/user-auth/spec.md` with a `## MODIFIED Requirements` section that holds one `### Requirement:` line
- **THEN** the change needs a test step

#### Scenario: A removed requirement only
- **WHEN** the change state is `ready`, and the change's only delta spec has a `## REMOVED Requirements` section with one `### Requirement:` line
- **THEN** the change needs no test step, though it needs a contracts round

#### Scenario: A heading with a trailing space
- **WHEN** the change state is `ready`, and the change's only delta spec has the line `## MODIFIED Requirements ` with a trailing space, followed by one `### Requirement:` line
- **THEN** the change needs a test step

#### Scenario: A lets-minimal change
- **WHEN** the change's `.openspec.yaml` says `schema: lets-minimal`, the change state is `ready`, its delta spec adds one requirement, commit `5e1f0aa` carries the trailer `Lets-Step: build-contracts`, no task is ticked, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `test` to `false`

#### Scenario: The command calls openspec only for the state
- **WHEN** the change state is `ready`, and the change needs a test step
- **THEN** the stand-in `openspec` was called only with `instructions apply`

## MODIFIED Requirements

### Requirement: lets go records prints one record for each step
`lets go records <name>` SHALL print one JSON line on stdout and exit 0. The line SHALL be an object with exactly nine keys, in this order: `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `done`, `disagreements` and `pull-request`. Each of the first six keys SHALL hold that step's record, or `null` when the step has no record. A record SHALL hold these keys, in this order:

- every record: `commit`, the commit's short hash as `git log`'s `%h` prints it, and `date`, the commit's author date as `YYYY-MM-DD`, as `git log`'s `%as` prints it;
- `review-plan` also: `pr`, the pull request's number, and `verdict`, the plan review's verdict;
- `review-build` also: `pr`, the pull request's number, or `null`.

The `done`, `disagreements` and `pull-request` keys hold what the requirements below say. The command SHALL write nothing to the repository, the branch or the pull request. The six records SHALL not depend on the schema, so on a `lets-minimal` change review plan's record is `null` unless the pull request holds a **Plan review** section, and the records of build contracts and test are each `null` unless a commit carries its trailer.

#### Scenario: Every step has a record
- **WHEN** the repository's commits added and ticked `openspec/changes/lets-go-chore/tasks.md` and then archived it, and pull request #167 for the branch `lets-go-chore` has a **Plan review** section
- **THEN** `lets go records lets-go-chore` exits 0, stdout is one line, and the line parses as an object whose keys are `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `done`, `disagreements` and `pull-request`, in that order, and none of `plan`, `review-plan`, `build` and `review-build` is `null`

#### Scenario: A new change
- **WHEN** the branch `lets-go-chore` has a clean tree, no commit that touches `openspec/changes/lets-go-chore/`, and no pull request
- **THEN** `lets go records lets-go-chore` exits 0, and stdout is `{"plan":null,"review-plan":null,"build-contracts":null,"test":null,"build":null,"review-build":null,"done":{"plan":false,"review-plan":false,"build-contracts":false,"test":false,"build":false,"review-build":false},"disagreements":[],"pull-request":null}`

#### Scenario: The date is the author date
- **WHEN** the commit that added `openspec/changes/lets-go-chore/tasks.md` has the author date 2026-11-03 and the committer date 2026-11-20, as after a rebase
- **THEN** the `plan` record's `date` is `2026-11-03`

#### Scenario: The command writes nothing
- **WHEN** `lets go records lets-go-chore` runs in a repository with a clean tree and a change folder `openspec/changes/lets-go-chore/`
- **THEN** `git status --porcelain` prints nothing afterwards, `HEAD` is the same commit, the stand-in `gh` was called only with `pr view`, and the stand-in `openspec` was called only with `instructions apply`

### Requirement: The help says what each record holds
`lets go --help` SHALL name `records`. `lets go records --help` SHALL name the six record keys `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`; say which commit each record names, that the `build-contracts` record is the newest commit with a `Lets-Step: build-contracts` trailer whose tree holds the change's `tasks.md`, since the plan last changed, and that the `test` record is the newest commit with a `Lets-Step: test` trailer that comes after the `build-contracts` record's commit; say when a change needs a contracts round, and when it needs a test step; name the fields `commit`, `date`, `pr` and `verdict`; and say that a record is `null` when the step left none. It SHALL also name the keys `done`, `disagreements` and `pull-request`; say that `done` maps each step to `true` or `false`; name the entry keys `row` and `found` and the six rows `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review` and `null-record`; cite *Check an earlier review* in the `lets-review-plan` skill as the rule review plan's answer applies; and name the exit codes 0, 2 and 4.

#### Scenario: The group's help
- **WHEN** the user runs `lets go --help`
- **THEN** the output names `questions` and `records`

#### Scenario: The command's help
- **WHEN** the user runs `lets go records --help`
- **THEN** the output names `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `Lets-Step: build-contracts`, `Lets-Step: test`, `ADDED`, `MODIFIED`, `REMOVED`, `commit`, `date`, `pr`, `verdict`, `null`, `tasks.md`, `Plan review`, `done`, `disagreements`, `pull-request`, `row`, `found`, `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review`, `null-record`, `Check an earlier review`, `lets-review-plan`, and the exit codes `0`, `2` and `4`

### Requirement: The done key says whether each step is done
The `done` key SHALL hold an object with the keys `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`, in this order. Each SHALL be `true` when that step is done and `false` when it is not. In these requirements, an archive folder is a folder in `openspec/changes/archive/` in the working tree whose whole name is a date as `YYYY-MM-DD`, a hyphen, and `<name>`. One such folder or more counts. The change state is the `state` that `openspec instructions apply --change <name> --json` prints. The command SHALL run that command at most once, and only when `openspec/changes/<name>/` exists and no archive folder does. The first of these that matches SHALL decide:

1. When an archive folder exists, every step SHALL be done.
2. When `openspec/changes/<name>/` does not exist, no step SHALL be done.
3. Otherwise plan SHALL be done when the change state is `ready` or `all_done`, and not done when it is `blocked`. Build contracts SHALL be done when the change state is `all_done`; when it is `ready` and the change needs no contracts round, as *A change needs a contracts round when its delta specs add, change or remove a requirement* says; and when it is `ready` and the `build-contracts` record is not `null`. It SHALL not be done when the change state is `blocked`, or when it is `ready`, the change needs a contracts round and the record is `null`. Test SHALL be done when the change state is `all_done`; when it is `ready` and the change needs no test step, as *A change needs a test step when its delta specs add or change a requirement* says; when it is `ready` and `openspec/changes/<name>/tasks.md` in `HEAD` holds a ticked task, a line that starts `- [x] `; and when it is `ready` and the `test` record is not `null`. It SHALL not be done when the change state is `blocked`, or when it is `ready`, the change needs a test step, no task is ticked and the record is `null`. Build SHALL be done when the change state is `all_done`, and not done when it is `blocked` or `ready`. Review build SHALL not be done.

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
- **WHEN** the change state is `ready`, the change's only delta spec has a `## REMOVED Requirements` section with one `### Requirement:` line, commit `5e1f0aa` carries the trailer `Lets-Step: build-contracts`, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `build-contracts` and `test` to `true` and `build` to `false`, and the `test` record is `null`

#### Scenario: A task ticked before the test step
- **WHEN** the change state is `ready`, the change's delta specs add a requirement, commit `5e1f0aa` carries the trailer `Lets-Step: build-contracts`, `openspec/changes/lets-go-chore/tasks.md` in `HEAD` holds one ticked task and one unticked task, and no commit carries a `Lets-Step: test` trailer
- **THEN** `done` maps `test` to `true` and `build` to `false`, and the `test` record is `null`

### Requirement: The disagreements key lists the records that disagree
The `disagreements` key SHALL hold a list with one entry for each row below that matches, in this order, and SHALL be `[]` when none matches. Each entry SHALL be an object with two keys, in this order: `row`, the row's name, and `found`, a string that says what the command found. Where `found` names several things, it SHALL join them with `, `.

1. `dirty-tree`: `git status --porcelain` lists a path outside `.workspace/`. `found` names each such path.
2. `change-and-archive`: an archive folder and `openspec/changes/<name>/` both exist. `found` names `openspec/changes/<name>/` and each archive folder, as `openspec/changes/archive/<folder>/`.
3. `archive-not-ready`: an archive folder exists, and the branch has no pull request, or the pull request's `isDraft` is `true`, or the `schema:` line of `openspec/config.yaml` is `lets-standard` and the pull request's body has no line `## Code review`. `found` is `no pull request`, or names each of `isDraft: true` and `no Code review section` that holds.
4. `brainstorm-without-pull-request`: the tree of `HEAD` holds `openspec/changes/<name>/brainstorm.md`, and the branch has no pull request. `found` is that path.
5. `archive-without-plan-review`: an archive folder exists, the change's schema is not `lets-minimal`, and the `review-plan` record is `null` because the branch has no pull request or the body has no **Plan review** section with a `Reviewed: ` line and a `- **Verdict:** ` line. `found` is `no Plan review section`.
6. `null-record`: a step's `done` answer is `true` and its record is `null`. Review plan is left out when the change's schema is `lets-minimal`, and when row 5 matches. Build contracts and test are always left out. Build contracts' `done` answer is `true` with a `null` record when the change needs no contracts round, or when every task is ticked and no contracts commit counts. Test's is `true` with a `null` record when the change needs no test step, or when a task is ticked and no test commit counts. `found` names each such step's key, such as `plan`.

A change that is built but not archived, and whose pull request has no **Plan review** section, matches no row: review plan's answer is `false`, so `lets-go` runs it. The command SHALL not look for a branch that has diverged from `origin`: `lets-go` finds that when it fast-forwards the branch.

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

#### Scenario: Two rows in order
- **WHEN** `git status --porcelain` lists `README.md`, and `openspec/changes/lets-go-chore/` and its archive folder both exist
- **THEN** the `dirty-tree` entry comes before the `change-and-archive` entry

#### Scenario: A built change with no contracts commit
- **WHEN** the change state is `all_done`, the change's delta specs add a requirement, no commit carries a `Lets-Step: build-contracts` trailer, and the other records are not `null`
- **THEN** `disagreements` holds no `null-record` entry

#### Scenario: A built change with no test commit
- **WHEN** the change state is `all_done`, the change's delta specs add a requirement, commit `5e1f0aa` carries the trailer `Lets-Step: build-contracts`, no commit carries a `Lets-Step: test` trailer, and the other records are not `null`
- **THEN** `disagreements` holds no `null-record` entry

