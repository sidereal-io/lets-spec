## MODIFIED Requirements

### Requirement: lets-go carries the glossary's entries for its own terms
`skills/lets-go/references/terms.md` SHALL hold the entries of `openspec/glossary.md` for *Part*, *Procedure*, *Step*, *Build round*, *Step report*, *Test writer*, *Dispute round*, *Question mode*, *Packet* and *Checkout at the default branch*. Each entry SHALL be a `##` heading with the term, as in the glossary, and its text SHALL be the glossary entry's text, word for word. The file SHALL hold no other entry. An installed skill cannot link `openspec/glossary.md`: in a project that installs `lets-go`, that path is the project's own glossary. So this file is how the definitions travel with the skill. The Node terms check, `tests/contracts/terms.test.ts`, SHALL fail when an entry's text differs from the glossary's, or when the glossary has no entry for a term that `terms.md` holds, and SHALL name the term. It SHALL read the terms from the `##` headings of `terms.md`, not from a list typed into the test. An entry missing from `terms.md` that `lets-go` links fails the Node link check instead.

#### Scenario: The copy matches the glossary
- **WHEN** the Node terms check reads `skills/lets-go/references/terms.md` and `openspec/glossary.md`
- **THEN** each of the ten terms has a `##` heading in both files, the text under each heading is the same once whitespace is collapsed, and the check passes

#### Scenario: The glossary changes and the copy does not
- **WHEN** a small glossary written for the test has a *Procedure* entry that says `run by a part`, and a small `terms.md` says `run by a part or another procedure`
- **THEN** the check fails, and its output names `Procedure`

#### Scenario: A term missing from the glossary
- **WHEN** a small `terms.md` written for the test has a `## Packet` entry, and the small glossary beside it has no `## Packet` heading
- **THEN** the check fails, and its output names `terms.md` and `Packet`

#### Scenario: A term missing from the copy
- **WHEN** an edit takes the `## Step report` entry out of `terms.md`, and `SKILL.md` still links `references/terms.md#step-report`
- **THEN** the Node link check fails, and its output names `SKILL.md` and the link

## ADDED Requirements

### Requirement: lets-go runs a dispute round for a disputed test
When the code round reports `needs-input`, `lets-go` SHALL first apply the settled-question stop of *A run ends on done, failed, or a repeated question*. Then, before it relays any question, it SHALL take each question that holds a `dispute` field, in the report's order, and run a dispute round for it. It SHALL do this at either question mode. It SHALL never ask the user such a question before its round, and never answer it with a recommendation. *lets-go relays a needs-input report in auto mode* and *lets-go relays a needs-input report in ask mode* relay only the questions that remain after the rounds.

For each such question, `lets-go` SHALL:

1. Write the question's text to `.workspace/lets-go/<name>-test-dispute.md`.
2. Write the prompt with `lets go step-prompt --for test`, with the run's values for the test step and `--dispute-file .workspace/lets-go/<name>-test-dispute.md`, to `.workspace/lets-go/<name>-test-dispute-prompt.md`, as *Run a step* writes a prompt.
3. Print `Dispute round: the build step disputes <test> in <file>; sending it to the test writer.`, where `<test>` and `<file>` come from the question's `dispute` field.
4. Run the session as *Run a step* runs the test step, with `--for test`, `--name <name>-test-dispute` and that prompt file, and with no `--answers-file`. The exit 3 and other exit-code rules of *Run a step* SHALL apply.

From the code round's sixth `needs-input` report in a run, `lets-go` SHALL run no dispute round: a question that holds a `dispute` field SHALL go to the user, as every other question of that report does. A `dispute` field on a question from any step other than the code round SHALL be ignored.

#### Scenario: A disputed test at auto
- **WHEN** the question mode is `auto`, and the code round of `lets-go-story` reports `needs-input` with one question whose `dispute` holds `test: records print the plan key` and `file: tests/go/records.test.ts`
- **THEN** `lets-go` asks the user nothing, prints `Dispute round: the build step disputes records print the plan key in tests/go/records.test.ts; sending it to the test writer.`, and runs `lets delegate step run --for test --name lets-go-story-test-dispute` with the prompt file `.workspace/lets-go/lets-go-story-test-dispute-prompt.md`

#### Scenario: A disputed test at ask
- **WHEN** the question mode is `ask`, and the code round reports `needs-input` with one question that holds a `dispute` field
- **THEN** `lets-go` asks the user nothing before the round, and runs the dispute round as it does at `auto`

#### Scenario: A disputed test and another question
- **WHEN** the code round reports `needs-input` with a question about an unnamed requirement first, and a question that holds a `dispute` field second
- **THEN** `lets-go` runs the dispute round first, and asks the user the question about the unnamed requirement after the round ends

#### Scenario: The sixth report
- **WHEN** the code round reports `needs-input` for the sixth time in this run, with one question that holds a `dispute` field
- **THEN** `lets-go` runs no dispute round, and asks the user that question

### Requirement: lets-go acts on a dispute round's outcome
Before it acts on a dispute round's report, `lets-go` SHALL run `lets go records <name>` and apply the walk's three stops. The `test` record's `commit` SHALL be the one it was before the round. When it is not, the round failed, with the reason `the dispute round moved the test record`. For that reason, the stop SHALL also name the commit that the `test` record now names, and say that this commit must be taken off the branch before `lets-go` runs again: a new run would read it as the test step's commit.

When the round's report is `done` and its first evidence line starts with one of these, `lets-go` SHALL act as follows, where `<question>` is the build agent's question and the build's answers file is `.workspace/lets-go/<name>-build-answers.yaml`:

- **`test changed: commit <sha>`:** print `Dispute round: the test writer changed <test> in commit <sha>.` Append to the build's answers file the pair of `<question>` and `The test writer changed the test in commit <sha>. (the test writer settled this in a dispute round; the user did not decide)`.
- **`test kept: <reason>`:** print `Dispute round: the test writer kept <test>: <reason>` Append to the build's answers file the pair of `<question>` and `The test writer kept the test: <reason> (the test writer settled this in a dispute round; the user did not decide)`.
- **`gap in the specs: <note>`:** print `Dispute round: the specs leave a gap for <test>; the question goes to the user.` In `.workspace/lets-go/<name>-build-report.json`, replace that question with one whose text is `<question>`, a blank line, and `The test writer found a gap in the specs: <note>`, with no `recommendation` and no `dispute`. That question SHALL go to the user, at either question mode, and the user's answer SHALL be written with no marker.

When every question of the report is settled, `lets-go` SHALL run the build step again with `--answers-file` the build's answers file, as *Relay the questions* does after it relays. Otherwise it SHALL relay the questions that remain first.

When the round's report is `failed` or `needs-input`, or is `done` with a first evidence line that starts with none of the three, the round failed. `lets-go` SHALL print `Failed dispute round: <reason>`, with the report's reason, or with a reason that says the dispute round named no outcome. It SHALL then stop as for a `failed` report from the build step: it names the build step and the branch, says that running `lets-go` again on the branch carries on from the first unfinished step, and prints the pull request's URL when there is one.

#### Scenario: The test writer changes the test
- **WHEN** the dispute round for `records print the plan key` ends with a `done` report whose first evidence line is `test changed: commit 4d5e6f7`, and `lets go records lets-go-story` names the same `test` commit as before the round
- **THEN** `lets-go` prints `Dispute round: the test writer changed records print the plan key in commit 4d5e6f7.`, appends to `.workspace/lets-go/lets-go-story-build-answers.yaml` the build agent's question with the answer `The test writer changed the test in commit 4d5e6f7. (the test writer settled this in a dispute round; the user did not decide)`, and runs the build step again with `--answers-file` that file

#### Scenario: The test writer keeps the test
- **WHEN** the dispute round ends with a `done` report whose first evidence line is `test kept: the scenario A plan commit names the planned key.`
- **THEN** `lets-go` prints `Dispute round: the test writer kept records print the plan key: the scenario A plan commit names the planned key.`, and the answer it appends ends with `(the test writer settled this in a dispute round; the user did not decide)`

#### Scenario: A gap at auto
- **WHEN** the question mode is `auto`, and the dispute round ends with a `done` report whose first evidence line is `gap in the specs: the requirement Records name each step names no key for a plan commit.`
- **THEN** `lets-go` prints `Dispute round: the specs leave a gap for records print the plan key; the question goes to the user.`, asks the user the build agent's question followed by `The test writer found a gap in the specs: the requirement Records name each step names no key for a plan commit.`, with no suggested answer, and writes the user's answer with no marker

#### Scenario: The round moves the test record
- **WHEN** the dispute round's commit carries a `Lets-Step: test` trailer, so that `lets go records lets-go-story` names it as the `test` record
- **THEN** `lets-go` prints `Failed dispute round: the dispute round moved the test record`, names the round's commit, says to take that commit off the branch before running `lets-go` again, and runs no build step

#### Scenario: A round with no outcome
- **WHEN** the dispute round ends with a `done` report whose first evidence line is `commit 4d5e6f7`
- **THEN** `lets-go` prints a `Failed dispute round:` line that says the dispute round named no outcome, names the build step and the branch, and stops

### Requirement: A story run's child runs the dispute round itself
A story run's child SHALL run each dispute round of its code round itself, as *lets-go runs a dispute round for a disputed test* and *lets-go acts on a dispute round's outcome* say, before it passes any question up. It SHALL pass up only the questions that remain after the rounds, including a question that a gap replaced, as *A story run's child passes its steps' questions up* says. When no question remains, it SHALL run the build step again itself, and pass nothing up. The epic run SHALL never see a question that holds a `dispute` field. The child SHALL count the round, as that requirement says, for every `needs-input` report of its code round, before it runs any dispute round, so that a report that the rounds settle alone still counts. From the step's sixth round, the child SHALL run no dispute round, and SHALL pass up each question with `ask: true` and with no `dispute`, as that requirement says. When a dispute round fails, the child SHALL end with a `failed` report whose reason is `failed at dispute round: ` followed by the round's reason.

#### Scenario: A child settles a dispute
- **WHEN** a story run's child's code round reports `needs-input` with one question that holds a `dispute` field, and the dispute round ends with `test kept: the scenario names the planned key.`
- **THEN** the child appends the pair to its build's answers file, runs the build step again, and ends with no `needs-input` report for that question

#### Scenario: A child meets a gap
- **WHEN** a story run's child's dispute round ends with `gap in the specs: the requirement names no key.`
- **THEN** the child ends with a `needs-input` report whose question is the build agent's question followed by `The test writer found a gap in the specs: the requirement names no key.`, with no `recommendation` and no `dispute`

### Requirement: The prose holds the dispute round's fixed lines
`skills/lets-go/SKILL.md`, or a file in `skills/lets-go/references/`, SHALL hold each of these strings, exactly as written. A string may wrap across lines. The five strings that `lets-build` or `lets-test` share, `(the test writer settled this in a dispute round; the user did not decide)`, `The test writer found a gap in the specs:`, `test changed: commit `, `test kept: ` and `gap in the specs: `, SHALL be in `skills/lets-go/SKILL.md` itself, where the Node test of the shared strings reads them.

- `Dispute round: the build step disputes <test> in <file>; sending it to the test writer.`
- `Dispute round: the test writer changed <test> in commit <sha>.`
- `Dispute round: the test writer kept <test>: <reason>`
- `Dispute round: the specs leave a gap for <test>; the question goes to the user.`
- `Failed dispute round: <reason>`
- `(the test writer settled this in a dispute round; the user did not decide)`
- `The test writer found a gap in the specs:`
- `test changed: commit `
- `test kept: `
- `gap in the specs: `
- `--dispute-file`
- `<name>-test-dispute`

#### Scenario: The dispute round's fixed lines
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds every string this requirement lists
