## ADDED Requirements

### Requirement: A needs-input report is checked against the records
After a `needs-input` report from plan, review plan, build contracts, test, build or review build, `lets-go` SHALL check the report before it acts on the questions. It SHALL run `lets go records <name>` again, because the step may have changed any record, and act on its output in this order:

1. When the command exits non-zero, or its `pull-request` key is `MERGED` or `CLOSED`, `lets-go` SHALL stop as before the walk.
2. When the `disagreements` key is not empty, the step has failed. Its reason SHALL be `the step reported needs-input, but lets go records <name> finds records that disagree: ` followed by each entry as its `row`, a colon, a space and its `found`, with `; ` between two entries. `lets-go` SHALL print the step's `Failed` line with that reason, and end the walk as for a `failed` report. It SHALL relay no question, write no answers file pair, pass no question up, add no line to a rounds file, and not run the step again.
3. Otherwise, `lets-go` SHALL act on the questions as before: relay them, or in a story run's child, pass them up.

A plain walk and a story run's child SHALL make this check alike. A story run's child that fails here SHALL end with a `failed` report whose reason is `failed at <step name>: ` followed by the reason above, so the epic run learns which step left the records in disagreement. A shape step's `needs-input` report SHALL need no check: shape runs before the change has a branch.

`skills/lets-go/SKILL.md` SHALL hold the reason's fixed part, `the step reported needs-input, but lets go records <name> finds records that disagree`, exactly as written, so a test can find it. It may wrap across lines.

#### Scenario: The fixed part of the reason
- **WHEN** a test reads `skills/lets-go/SKILL.md`, with each line break read as a space
- **THEN** it holds `the step reported needs-input, but lets go records <name> finds records that disagree`

#### Scenario: Plan asks and leaves the change folder uncommitted
- **WHEN** the plan step reports `needs-input`, and `lets go records lets-go-chore` then prints the entry `{"row":"dirty-tree","found":"openspec/changes/lets-go-chore/"}`
- **THEN** `lets-go` prints `Failed plan: the step reported needs-input, but lets go records lets-go-chore finds records that disagree: dirty-tree: openspec/changes/lets-go-chore/`, asks the user no question, and writes no pair to `.workspace/lets-go/lets-go-chore-plan-answers.yaml`

#### Scenario: Plan asks and leaves the brainstorm with no pull request
- **WHEN** the plan step reports `needs-input`, and `lets go records lets-go-chore` then prints the entry `{"row":"brainstorm-without-pull-request","found":"openspec/changes/lets-go-chore/brainstorm.md"}`
- **THEN** `lets-go` prints `Failed plan: the step reported needs-input, but lets go records lets-go-chore finds records that disagree: brainstorm-without-pull-request: openspec/changes/lets-go-chore/brainstorm.md`, and asks the user no question

#### Scenario: Two entries in one reason
- **WHEN** the build step reports `needs-input`, and `lets go records lets-go-chore` then prints the entries `{"row":"dirty-tree","found":"lets/src/go/walk.ts"}` and `{"row":"null-record","found":"build"}`
- **THEN** the reason of the `Failed build:` line ends with `dirty-tree: lets/src/go/walk.ts; null-record: build`

#### Scenario: A story run's child passes up no question from a broken round
- **WHEN** in a story run's child, the plan step reports `needs-input`, and `lets go records lets-go-chore` then prints the entry `{"row":"dirty-tree","found":"openspec/changes/lets-go-chore/"}`
- **THEN** the child adds no line to `.workspace/lets-go/lets-go-chore-plan-rounds.txt`, and ends with a `failed` report whose reason is `failed at plan: the step reported needs-input, but lets go records lets-go-chore finds records that disagree: dirty-tree: openspec/changes/lets-go-chore/`

#### Scenario: A round that leaves the records in agreement
- **WHEN** the plan step reports `needs-input` with the question `Which schema?`, and `lets go records lets-go-chore` then prints `"disagreements":[]` and `"pull-request":"OPEN"`
- **THEN** `lets-go` relays `Which schema?` as the question mode says; in a story run's child, the child ends with a `needs-input` report that holds `Which schema?`

#### Scenario: A resumed story run's child reaches the step that asked
- **WHEN** the plan step's last round reported `needs-input` and passed this check, and the epic run starts the child again with an `## Answers` section that answers its questions
- **THEN** the child's `lets go records lets-go-chore` before the walk prints `"disagreements":[]`, and the child runs the plan step with `--answers-file .workspace/lets-go/lets-go-chore-plan-answers.yaml`

#### Scenario: The command fails after needs-input
- **WHEN** the plan step reports `needs-input`, and `lets go records lets-go-chore` then exits 4
- **THEN** `lets-go` shows the user the command's stderr, relays no question, and stops

#### Scenario: Shape asks before there is a branch
- **WHEN** the shape step reports `needs-input`
- **THEN** `lets-go` runs no `lets go records`, and relays the shape step's questions as the question mode says

### Requirement: A pull request that holds only the plan stays a draft
The plan step opens the draft pull request when it commits `brainstorm.md`, which can be at its first round of questions, so the pull request can hold only the plan while the change waits for answers. Of the skills under `skills/`, only `lets-review-build` SHALL mark a pull request ready for review, and it does so only after it archives the change. GitHub does not merge a draft pull request, so a plan with no code cannot be merged from it. No skill SHALL add text to the pull request's description to warn against a merge of the plan alone.

#### Scenario: Only review build marks the pull request ready
- **WHEN** a test searches every file under `skills/` for `gh pr ready`
- **THEN** it finds it only in `skills/lets-review-build/SKILL.md`

#### Scenario: A plan step that asks leaves a draft
- **WHEN** the plan step commits `brainstorm.md`, opens the pull request and reports `needs-input`
- **THEN** the pull request's `isDraft` is `true`
