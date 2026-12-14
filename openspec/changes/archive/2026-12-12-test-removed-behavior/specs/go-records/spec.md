<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## MODIFIED Requirements

### Requirement: The done key says whether each step is done
The `done` key SHALL hold an object with the keys `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`, in this order. Each SHALL be `true` when that step is done and `false` when it is not. In these requirements, an archive folder is a folder in `openspec/changes/archive/` in the working tree whose whole name is a date as `YYYY-MM-DD`, a hyphen, and `<name>`. One such folder or more counts. The change state is the `state` that `openspec instructions apply --change <name> --json` prints. The command SHALL run that command at most once, and only when `openspec/changes/<name>/` exists and no archive folder does. The first of these that matches SHALL decide:

1. When an archive folder exists, every step SHALL be done.
2. When `openspec/changes/<name>/` does not exist, no step SHALL be done.
3. Otherwise plan SHALL be done when the change state is `ready` or `all_done`, and not done when it is `blocked`. Build contracts SHALL be done when the change state is `all_done`; when it is `ready` and the change needs no contracts round, as *A change needs a contracts round when its delta specs add, change or remove a requirement* says; and when it is `ready` and the `build-contracts` record is not `null`. It SHALL not be done when the change state is `blocked`, or when it is `ready`, the change needs a contracts round and the record is `null`. Test SHALL be done when the change state is `all_done`; when it is `ready` and the change needs no test step, as *A change needs a test step when its delta specs add, change or remove a requirement* says; when it is `ready` and `openspec/changes/<name>/tasks.md` in `HEAD` holds a ticked task, a line that starts `- [x] `; and when it is `ready` and the `test` record is not `null`. It SHALL not be done when the change state is `blocked`, or when it is `ready`, the change needs a test step, no task is ticked and the record is `null`. Build SHALL be done when the change state is `all_done`, and not done when it is `blocked` or `ready`. Review build SHALL not be done.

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

## REMOVED Requirements

### Requirement: A change needs a test step when its delta specs add or change a requirement
**Reason**: A change whose delta specs only remove requirements now needs a test step too, so that the test writer, not the builder, writes the test that the removed behavior is gone. *A change needs a test step when its delta specs add, change or remove a requirement* replaces this requirement.

**Migration**: None for users. A removal-only change whose contracts round is on record and whose tasks are all unticked now gets a test step before its code round. Read the new requirement for the rule.

## ADDED Requirements

### Requirement: A change needs a test step when its delta specs add, change or remove a requirement
A change SHALL need a test step exactly when it needs a contracts round, as *A change needs a contracts round when its delta specs add, change or remove a requirement* says: when the tree of `HEAD` holds a file named `spec.md` at any depth under `openspec/changes/<name>/specs/` that has an `## ADDED Requirements`, `## MODIFIED Requirements` or `## REMOVED Requirements` section holding at least one `### Requirement:` line before the next `## ` line. A heading line SHALL count with its trailing spaces and tabs removed. Any other change SHALL need none: one with no such file, as with `skip_specs: true`, and one whose delta specs only rename requirements. The change's schema SHALL not decide it, so a `lets-minimal` change can need a test step. The command SHALL read the delta specs from the tree of `HEAD` with `git`, not from the working tree, and only when the change state is `ready`.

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
