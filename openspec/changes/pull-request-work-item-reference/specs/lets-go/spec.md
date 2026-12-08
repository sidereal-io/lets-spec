## ADDED Requirements

### Requirement: The draft pull request carries the work item reference
The brainstorm instruction of `schemas/lets-standard/schema.yaml` and of `schemas/lets-minimal/schema.yaml` SHALL tell the step, first, before it writes or commits anything, to run `lets backlog item <key>` with the item's key, as the `Key:` line of the step prompt gives it, and to keep its `reference` field for the pull request. When that command prints an `error` field, the instruction SHALL tell the step to show the user its `message` field and to stop, with nothing written or committed. Where the instruction opens the draft pull request, it SHALL tell the step to put that `reference` field, unchanged, on its own line in the pull request's description. The instruction SHALL name no fixed `Closes #<n>`. `skills/lets-review-build/SKILL.md` and `skills/lets-review-plan/SKILL.md` SHALL tell the agent to keep the work item reference when it rewrites the pull request's body. `overlays/AGENTS.md` SHALL say that a piece of work's pull request holds the work item reference that `lets backlog item` gives. Of the skills, the schemas and the overlay, only the documentation pull request of `lets-shape` SHALL still name `Closes #`, until shaping reaches the backlog only through `lets backlog`.

#### Scenario: The schemas read the reference first
- **WHEN** a reader reads the brainstorm instruction of `schemas/lets-standard/schema.yaml` and of `schemas/lets-minimal/schema.yaml`
- **THEN** in each, `lets backlog item` and `Key:` appear before `Write brainstorm.md` and before `Commit brainstorm.md`, and the instruction names the `reference` field

#### Scenario: The schemas copy the reference unchanged
- **WHEN** a reader reads where the brainstorm instruction of each schema opens the draft pull request
- **THEN** it says to put the `reference` field unchanged on its own line in the description, and neither schema holds `Closes #`

#### Scenario: The schemas stop on an error
- **WHEN** a reader reads the brainstorm instruction of each schema
- **THEN** it names the `error` field and the `message` field, and says to stop with nothing written or committed

#### Scenario: The review skills keep the reference
- **WHEN** a reader reads where `skills/lets-review-build/SKILL.md` and `skills/lets-review-plan/SKILL.md` say what to keep of the pull request's body
- **THEN** each names the work item reference, and neither names `Closes #<n>`

#### Scenario: The overlay names where the reference comes from
- **WHEN** a reader reads `overlays/AGENTS.md`
- **THEN** it names the work item reference and `lets backlog item`, and holds no `Closes #`

#### Scenario: Only lets-shape names Closes
- **WHEN** a test searches every file under `skills/` and `schemas/`, and `overlays/AGENTS.md`, for `Closes #`
- **THEN** it finds it only in `skills/lets-shape/SKILL.md`

## MODIFIED Requirements

### Requirement: Records that disagree stop the run
When the records disagree, `lets-go` SHALL print `Records disagree:` and what it found, say what to fix by hand, and stop before any step. It SHALL repair nothing. `lets-go` SHALL find a disagreement in one of two ways:

- the local branch and `origin/<name>` have diverged, which `lets-go` finds when `git merge --ff-only origin/<name>` cannot fast-forward;
- `lets go records <name>` prints an entry under its `disagreements` key, for one of the rows `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review` and `null-record`, as *go-records* says.

For each entry, `lets-go` SHALL print the entry's `found`, and the fix by hand that `references/records.md` gives for the entry's `row`. `references/records.md` SHALL give one fix for each of the six rows, under the row's name, and one for the diverged branch. `lets-go` SHALL not restate when a row matches. The fix for `brainstorm-without-pull-request` SHALL say to push the branch and open the draft pull request with the `reference` field of `lets backlog item <i>` on its own line in the description, and, when the story is stacked, with the base that the `## Stack` section of the step prompt names. It SHALL name no `Closes #`.

#### Scenario: A dirty tree
- **WHEN** `lets go records lets-go-chore` prints the entry `{"row":"dirty-tree","found":"skills/lets-go/SKILL.md"}`
- **THEN** `lets-go` prints `Records disagree:`, names `skills/lets-go/SKILL.md`, says to commit or discard it, and runs no step

#### Scenario: A diverged branch
- **WHEN** the local branch `lets-go-chore` and `origin/lets-go-chore` each have a commit the other lacks
- **THEN** `lets-go` prints `Records disagree:`, says the branch and `origin` have diverged, and runs no step

#### Scenario: Archived, but the pull request is a draft
- **WHEN** `lets go records lets-go-chore` prints the entry `{"row":"archive-not-ready","found":"isDraft: true"}`
- **THEN** `lets-go` prints `Records disagree:`, names `isDraft: true`, says to mark the pull request ready as `lets-review-build` does or revert the archive commit, and runs no step

#### Scenario: A committed brainstorm with no pull request
- **WHEN** `lets go records lets-go-chore` prints the entry `{"row":"brainstorm-without-pull-request","found":"openspec/changes/lets-go-chore/brainstorm.md"}`
- **THEN** `lets-go` prints `Records disagree:`, names the path, says to push the branch and open the draft pull request with the `reference` field of `lets backlog item <i>`, and runs no step

#### Scenario: A read that finds no commit
- **WHEN** `lets go records lets-go-chore` prints the entry `{"row":"null-record","found":"plan"}`
- **THEN** `lets-go` prints `Records disagree:`, names the `plan` record of `lets go records lets-go-chore`, and runs no step

#### Scenario: Two disagreements
- **WHEN** `lets go records lets-go-chore` prints a `dirty-tree` entry and a `change-and-archive` entry
- **THEN** `lets-go` prints `Records disagree:`, names what each entry found with its fix, and runs no step

#### Scenario: No review plan record on the minimal flow
- **WHEN** the change's `.openspec.yaml` says `schema: lets-minimal`, and `lets go records lets-go-chore` prints `"review-plan":null`, maps `review-plan` to `true` under `done`, and prints `"disagreements":[]`
- **THEN** `lets-go` prints `Skipped review plan: not in the lets-minimal route.`, and no `Records disagree:` line

#### Scenario: A new branch with no pull request
- **WHEN** `lets go records lets-go-chore` prints `"disagreements":[]` and `"pull-request":null`, and maps every step to `false`
- **THEN** `lets-go` prints no disagreement, and the first step the walk runs is plan

#### Scenario: A built change with no plan review
- **WHEN** the change's `.openspec.yaml` says `schema: lets-standard`, and `lets go records lets-go-chore` prints `"disagreements":[]` and maps `plan` and `build` to `true` and `review-plan` to `false`
- **THEN** `lets-go` prints no `Records disagree:` line, and runs review plan as *lets-go walks the step table* says

#### Scenario: An archived change on the minimal flow
- **WHEN** `openspec/config.yaml` says `schema: lets-minimal`, the archive folder exists, the pull request is ready for review with no `Code review` section, and `lets go records lets-go-chore` prints `"disagreements":[]`
- **THEN** `lets-go` prints no disagreement, and runs no step

#### Scenario: An archived change with no plan review
- **WHEN** `lets go records lets-go-chore` prints the entry `{"row":"archive-without-plan-review","found":"no Plan review section"}`
- **THEN** `lets-go` prints `Records disagree:`, says the pull request has no Plan review section, and runs no step

#### Scenario: An archived change on the standard flow with no code review
- **WHEN** `lets go records lets-go-chore` prints the entry `{"row":"archive-not-ready","found":"no Code review section"}`
- **THEN** `lets-go` prints `Records disagree:`, says the pull request has no Code review section, and runs no step

#### Scenario: Each row has a fix
- **WHEN** a reader reads `references/records.md`
- **THEN** the reader finds `dirty-tree`, `change-and-archive`, `archive-not-ready`, `brainstorm-without-pull-request`, `archive-without-plan-review` and `null-record`, each with what to fix by hand, and a fix for a diverged branch

#### Scenario: The fix for a brainstorm with no pull request
- **WHEN** a reader reads the `brainstorm-without-pull-request` row of `references/records.md`
- **THEN** its fix says to open the draft pull request with the `reference` field of `lets backlog item <i>`, and with the base the `## Stack` section names when the story is stacked, and it names no `Closes #`
