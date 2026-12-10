## ADDED Requirements

### Requirement: Build contracts' record comes from the Tests section
The command SHALL find, in the pull request's body, the first line that is `## Tests`, and read the section from there to the next line that starts `## `, or to the end of the body. Inside that section only, `<sha>` SHALL be the rest of the first line that starts `Contracts: `, without the spaces around it. The `build-contracts` record SHALL be `{"commit":<sha>,"date":<date>,"pr":<number>,"authors":<authors>}`. `commit` SHALL be `<sha>` exactly as written. `<date>` SHALL be the author date, as `YYYY-MM-DD`, of the commit `<sha>` names. `<authors>` SHALL be a list of the `Co-Authored-By` trailer values of that commit that are in the form `lets` writes: each value that `parseModel` in `lets/src/resolvers/kit/families.ts` accepts, which is `gpt`, `claude` or `gemini`, alone or followed by `/` and a model id that is not empty and holds no whitespace. The list SHALL keep them in the order the commit gives them, each once, and SHALL be `[]` when none is in that form. A value in another form, such as a harness's `Claude Opus 5.5 <noreply@anthropic.com>`, `alice@example.com` or `claude/`, names no model, so the list SHALL leave it out.

The `build-contracts` record SHALL be `null` in each of these cases:

- the branch has no pull request;
- the body has no `## Tests` line;
- the section has no `Contracts: ` line, or the line holds nothing after its start;
- `<sha>` is not 4 to 40 hexadecimal characters;
- git cannot find a commit by `<sha>` in the repository;
- that commit is not an ancestor of `HEAD`, so `git merge-base --is-ancestor <sha> HEAD` fails, as after a rebase or a reset that dropped it.

#### Scenario: A contracts round
- **WHEN** pull request #167's body holds `## Tests`, then `Contracts: 4e1a2b3`, and commit `4e1a2b3`, authored 2026-12-10, has the trailer `Co-Authored-By: claude/claude-opus-5-5`
- **THEN** the `build-contracts` record is `{"commit":"4e1a2b3","date":"2026-12-10","pr":167,"authors":["claude/claude-opus-5-5"]}`

#### Scenario: A contracts commit with no trailer
- **WHEN** the commit the `Contracts: ` line names has no `Co-Authored-By` line
- **THEN** the record's `authors` is `[]`

#### Scenario: A harness trailer beside the lets trailer
- **WHEN** the commit the `Contracts: ` line names has the trailers `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` and `Co-Authored-By: claude/claude-opus-5-5`, in that order
- **THEN** the record's `authors` is `["claude/claude-opus-5-5"]`

#### Scenario: Only a harness trailer
- **WHEN** the commit the `Contracts: ` line names has only the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- **THEN** the record's `authors` is `[]`

#### Scenario: Trailers that name no model
- **WHEN** the commit the `Contracts: ` line names has the trailers `Co-Authored-By: alice@example.com`, `Co-Authored-By: claude/` and `Co-Authored-By: gemini`, in that order
- **THEN** the record's `authors` is `["gemini"]`

#### Scenario: A line outside the section
- **WHEN** the body holds `Contracts: 4e1a2b3` under `## Plan review`, and no `## Tests` line
- **THEN** the `build-contracts` record is `null`

#### Scenario: A hash git cannot find
- **WHEN** the section says `Contracts: deadbee`, and the repository has no such commit
- **THEN** the `build-contracts` record is `null`

#### Scenario: A commit the branch no longer holds
- **WHEN** the section says `Contracts: 4e1a2b3`, and the branch was reset to the commit before `4e1a2b3`, which git can still find
- **THEN** the `build-contracts` record is `null`

### Requirement: Test's record comes from the Tests section
Inside the same **Tests** section, `<sha>` SHALL be the rest of the first line that starts `Tests: `, `<writer>` the rest of the first line that starts `- **Test writer:** `, and `<fallback>` the rest of the first line that starts `- **Fallback:** `, each without the spaces around it. The `test` record SHALL be `{"commit":<sha>,"date":<date>,"pr":<number>,"writer":<writer>,"fallback":<fallback>}`. `commit` SHALL be `<sha>` exactly as written, and `<date>` the author date, as `YYYY-MM-DD`, of the commit `<sha>` names. `writer` and `fallback` SHALL be as written, or `null` when their line is missing or holds nothing after its start. The `test` record SHALL be `null` in the cases *Build contracts' record comes from the Tests section* lists, read for the `Tests: ` line. It SHALL also be `null` when the `build-contracts` record is `null`, and when the commit the `Contracts: ` line names is not an ancestor of the commit the `Tests: ` line names, because those tests were not written against the current contracts.

#### Scenario: A test step
- **WHEN** the section holds `Contracts: 4e1a2b3`, `Tests: 9c0ffee`, `- **Test writer:** gpt/gpt-6-luna` and `- **Fallback:** no`, and commit `9c0ffee` was authored 2026-12-10, in pull request #167
- **THEN** the `test` record is `{"commit":"9c0ffee","date":"2026-12-10","pr":167,"writer":"gpt/gpt-6-luna","fallback":"no"}`

#### Scenario: Only the contracts line
- **WHEN** the section holds `Contracts: 4e1a2b3` and no `Tests: ` line
- **THEN** the `test` record is `null`, and the `build-contracts` record is not

#### Scenario: Tests older than the contracts
- **WHEN** the section holds `Contracts: 4e1a2b3` and `Tests: 9c0ffee`, both commits are on the branch, and `4e1a2b3` comes after `9c0ffee`
- **THEN** the `test` record is `null`, and the `build-contracts` record is not

#### Scenario: A tests commit the branch no longer holds
- **WHEN** the section holds `Contracts: 4e1a2b3` and `Tests: 9c0ffee`, and the branch was reset to `4e1a2b3`
- **THEN** the `test` record is `null`, and the `build-contracts` record is not

#### Scenario: No writer line
- **WHEN** the section holds `Tests: 9c0ffee` and no `- **Test writer:** ` line
- **THEN** the `test` record's `writer` is `null`, and its `commit` is `9c0ffee`

### Requirement: The skills write the Tests section in the form the command reads
The skills that write the **Tests** section SHALL hold each line start that `lets go records` reads, exactly as the command reads it:

- `skills/lets-build/SKILL.md`: `## Tests`, `Contracts: ` and `- **Held deviation:** `, and the four line starts its contracts round removes;
- `skills/lets-test/SKILL.md`: `## Tests`, `Contracts: `, `Tests: `, `- **Test writer:** `, `- **Builder's family:** ` and `- **Fallback:** `;
- the apply instruction of `schemas/lets-standard/schema.yaml`: `Tests: ` and `- **Held deviation:** `.

A contract test, `tests/contracts/test-step-lines.test.ts`, SHALL check each of these, so that a change on one side alone fails a test: each line start the command reads against the string its code reads, and `- **Held deviation:** `, which `lets-build` writes and the apply instruction reads, in both files.

#### Scenario: The skills hold the lines
- **WHEN** the contract test reads `skills/lets-build/SKILL.md`, `skills/lets-test/SKILL.md` and `schemas/lets-standard/schema.yaml`
- **THEN** each holds every line start this requirement lists for it

#### Scenario: A renamed held deviation
- **WHEN** an edit changes `- **Held deviation:** ` in `skills/lets-build/SKILL.md` to `- **Held note:** `, and leaves the apply instruction as it is
- **THEN** `tests/contracts/test-step-lines.test.ts` fails, and names `skills/lets-build/SKILL.md` and `- **Held deviation:** `

#### Scenario: A renamed line
- **WHEN** an edit changes `- **Test writer:** ` in `skills/lets-test/SKILL.md` to `- **Writer:** `, and leaves the command's code as it is
- **THEN** `tests/contracts/test-step-lines.test.ts` fails, and names `skills/lets-test/SKILL.md` and `- **Test writer:** `

## MODIFIED Requirements

### Requirement: lets go records prints one record for each step
`lets go records <name>` SHALL print one JSON line on stdout and exit 0. The line SHALL be an object with exactly nine keys, in this order: `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `done`, `disagreements` and `pull-request`. Each of the first six keys SHALL hold the record of the step table's row of that name, or `null` when the step has no record. A record SHALL hold these keys, in this order:

- every record: `commit`, the commit's short hash as `git log`'s `%h` prints it, and `date`, the commit's author date as `YYYY-MM-DD`, as `git log`'s `%as` prints it;
- `review-plan` also: `pr`, the pull request's number, and `verdict`, the plan review's verdict;
- `build-contracts` also: `pr` and `authors`, as *Build contracts' record comes from the Tests section* says;
- `test` also: `pr`, `writer` and `fallback`, as *Test's record comes from the Tests section* says;
- `review-build` also: `pr`, the pull request's number, or `null`.

The `done`, `disagreements` and `pull-request` keys hold what the requirements below say. The command SHALL write nothing to the repository, the branch or the pull request. The six records SHALL not depend on the schema, so on a `lets-minimal` change review plan's record is `null` unless the pull request holds a **Plan review** section, and the `build-contracts` and `test` records are `null` unless it holds a **Tests** section.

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
`lets go --help` SHALL name `records`. `lets go records --help` SHALL name the six record keys `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`; say which commit each record names, and that the `build-contracts` and `test` records come from the pull request's **Tests** section; name the fields `commit`, `date`, `pr`, `verdict`, `authors`, `writer` and `fallback`; and say that a record is `null` when the step left none. It SHALL also name the keys `done`, `disagreements` and `pull-request`; say that `done` maps each step to `true` or `false`; name the entry keys `row` and `found` and the six rows `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review` and `null-record`; cite *Check an earlier review* in the `lets-review-plan` skill as the rule review plan's answer applies; and name the exit codes 0, 2 and 4.

#### Scenario: The group's help
- **WHEN** the user runs `lets go --help`
- **THEN** the output names `questions` and `records`

#### Scenario: The command's help
- **WHEN** the user runs `lets go records --help`
- **THEN** the output names `plan`, `review-plan`, `build-contracts`, `test`, `build`, `review-build`, `commit`, `date`, `pr`, `verdict`, `authors`, `writer`, `fallback`, `null`, `tasks.md`, `Plan review`, `Tests`, `done`, `disagreements`, `pull-request`, `row`, `found`, `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review`, `null-record`, `Check an earlier review`, `lets-review-plan`, and the exit codes `0`, `2` and `4`

### Requirement: The done key says whether each step is done
The `done` key SHALL hold an object with the keys `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`, in this order. Each SHALL be `true` when that step is done and `false` when it is not. In these requirements, an archive folder is a folder in `openspec/changes/archive/` in the working tree whose whole name is a date as `YYYY-MM-DD`, a hyphen, and `<name>`. One such folder or more counts. The change state is the `state` that `openspec instructions apply --change <name> --json` prints. The command SHALL run that command at most once, and only when `openspec/changes/<name>/` exists and no archive folder does. The first of these that matches SHALL decide:

1. When an archive folder exists, every step SHALL be done.
2. When `openspec/changes/<name>/` does not exist, no row SHALL be done.
3. Otherwise plan SHALL be done when the change state is `ready` or `all_done`, and not done when it is `blocked`. Build SHALL be done when the change state is `all_done`, and not done when it is `blocked` or `ready`. Review build SHALL not be done. Build contracts SHALL be done when the change's schema is `lets-minimal`, when the change state is `all_done`, or when the `build-contracts` record is not `null`, and not done otherwise. Test SHALL be done when the change's schema is `lets-minimal`, when the change state is `all_done`, or when the `test` record is not `null`, and not done otherwise. The contracts round ticks no task, as the `contract-first-builds` capability says, so the change state is `all_done` only after the code round. So when a rebase drops the commits the **Tests** section names, both rows stay done once every task is ticked, and are not done before that. The change's schema is the one *Review plan's done answer applies Check an earlier review* names.

Review plan's answer SHALL follow *Review plan's done answer applies Check an earlier review* after rules 1 and 2.

#### Scenario: No change folder
- **WHEN** the branch `lets-go-chore` has no `openspec/changes/lets-go-chore/` folder and no archive folder
- **THEN** `done` maps every row to `false`, and the stand-in `openspec` was not called

#### Scenario: A plan in progress
- **WHEN** `openspec/changes/lets-go-chore/` exists and the change state is `blocked`
- **THEN** `done` maps `plan` and `build` to `false`

#### Scenario: A ready plan
- **WHEN** the change state is `ready`
- **THEN** `done` maps `plan` to `true`, and `build` and `review-build` to `false`

#### Scenario: Every task ticked
- **WHEN** the change state is `all_done`, and no archive folder exists
- **THEN** `done` maps `plan` and `build` to `true`, and `review-build` to `false`

#### Scenario: An archived change
- **WHEN** `openspec/changes/archive/2026-11-04-lets-go-chore/` exists, and `openspec/changes/lets-go-chore/` does not
- **THEN** `done` maps all six rows to `true`, and the stand-in `openspec` was not called

#### Scenario: A name that ends another change's name
- **WHEN** the change is `go-chore`, the archive holds `2026-11-04-lets-go-chore` and no folder `<YYYY-MM-DD>-go-chore`, and `openspec/changes/go-chore/` does not exist
- **THEN** `lets go records go-chore` maps `plan` to `false`

#### Scenario: Two archive folders
- **WHEN** the archive holds both `2026-11-06-lets-go-chore` and `2026-11-09-lets-go-chore`
- **THEN** `done` maps all six rows to `true`, the `review-build` record is `null`, and `disagreements` holds a `null-record` entry whose `found` names `review-build`

#### Scenario: A ready lets-standard plan before the contracts round
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the change state is `ready`, and the pull request has no **Tests** section
- **THEN** `done` maps `build-contracts`, `test` and `build` to `false`

#### Scenario: After the contracts round
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the change state is `ready`, and the `build-contracts` record is not `null` and the `test` record is
- **THEN** `done` maps `build-contracts` to `true`, and `test` and `build` to `false`

#### Scenario: After the test step
- **WHEN** the change state is `ready`, and neither the `build-contracts` record nor the `test` record is `null`
- **THEN** `done` maps `build-contracts` and `test` to `true`, and `build` to `false`

#### Scenario: A rebase after every task is ticked
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the change state is `all_done`, and both the `build-contracts` record and the `test` record are `null` because a rebase left neither named commit an ancestor of `HEAD`
- **THEN** `done` maps `build-contracts`, `test` and `build` to `true`, and `disagreements` holds no `null-record` entry

#### Scenario: A rebase before the code round
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the change state is `ready`, and both the `build-contracts` record and the `test` record are `null` because a rebase left neither named commit an ancestor of `HEAD`
- **THEN** `done` maps `build-contracts`, `test` and `build` to `false`

#### Scenario: A lets-minimal change
- **WHEN** the change's `.openspec.yaml` says `schema: lets-minimal`, the change state is `ready`, and the pull request has no **Tests** section
- **THEN** `done` maps `build-contracts` and `test` to `true`, and `build` to `false`

#### Scenario: A change built before the test step existed
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, the change state is `all_done`, and the pull request has no **Tests** section
- **THEN** `done` maps `build-contracts`, `test` and `build` to `true`, and `disagreements` holds no `null-record` entry

### Requirement: The disagreements key lists the records that disagree
The `disagreements` key SHALL hold a list with one entry for each row below that matches, in this order, and SHALL be `[]` when none matches. Each entry SHALL be an object with two keys, in this order: `row`, the row's name, and `found`, a string that says what the command found. Where `found` names several things, it SHALL join them with `, `.

1. `dirty-tree`: `git status --porcelain` lists a path outside `.workspace/`. `found` names each such path.
2. `change-and-archive`: an archive folder and `openspec/changes/<name>/` both exist. `found` names `openspec/changes/<name>/` and each archive folder, as `openspec/changes/archive/<folder>/`.
3. `archive-not-ready`: an archive folder exists, and the branch has no pull request, or the pull request's `isDraft` is `true`, or the `schema:` line of `openspec/config.yaml` is `lets-standard` and the pull request's body has no line `## Code review`. `found` is `no pull request`, or names each of `isDraft: true` and `no Code review section` that holds.
4. `brainstorm-without-pull-request`: the tree of `HEAD` holds `openspec/changes/<name>/brainstorm.md`, and the branch has no pull request. `found` is that path.
5. `archive-without-plan-review`: an archive folder exists, the change's schema is not `lets-minimal`, and the `review-plan` record is `null` because the branch has no pull request or the body has no **Plan review** section with a `Reviewed: ` line and a `- **Verdict:** ` line. `found` is `no Plan review section`.
6. `null-record`: a step's `done` answer is `true` and its record is `null`. Review plan is left out when the change's schema is `lets-minimal`, and when row 5 matches. Build contracts and test are always left out: a `lets-minimal` change, and a change built or archived before the test step existed, are done with no record. `found` names each such step's key, such as `plan`.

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

#### Scenario: An archived change with no Tests section
- **WHEN** the archive folder exists, the archived change's `.openspec.yaml` says `schema: lets-standard`, and pull request #167 is ready for review with a **Plan review** section, a `## Code review` line and no `## Tests` line
- **THEN** `disagreements` is `[]`, and the `build-contracts` and `test` records are `null`
