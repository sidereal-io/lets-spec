## MODIFIED Requirements

### Requirement: The step's session ends its final message with a step report
For every intent but `review-plan` and `review-build`, the session's final message SHALL end with a step report. A reviewer writes none, as *A reviewer's final message is its findings* says. A step report SHALL be a fenced code block tagged `step-report`, holding one YAML mapping, at the end of the session's final message. The block SHALL open with a line of three or more backticks followed by `step-report`. It SHALL close with a line of at least as many backticks and nothing else, so a shorter fence inside the block does not close it. The mapping SHALL hold `outcome`, one of `done`, `needs-input` or `failed`. A `done` report SHALL hold `evidence`, a non-empty list of strings. A `needs-input` report SHALL hold `questions`, a non-empty list of mappings, each with a string `question`, an optional string `recommendation`, an optional boolean `ask` and an optional `dispute`. `ask: true` marks a question that the caller asks the user whatever its question mode. `dispute` marks a build agent's question about a test it disputes, which the caller sends back to the test writer before the user is asked. It SHALL be a mapping that holds a string `test`, the test's name, and a string `file`, the test's file, each with text other than white space. A `dispute` of `null` SHALL count as none. The help text of `lets delegate step run` SHALL name `dispute`, with its `test` and `file`, among a question's keys. A `failed` report SHALL hold a string `reason`. `lets delegate step run` SHALL read the last such block in the final message. It SHALL ignore the text before the block and after it.

#### Scenario: A done report
- **WHEN** the final message ends with a `step-report` block holding `outcome: done` and `evidence` listing `commit 3f2a1c0` and `pull request #164`
- **THEN** `lets delegate step run` reads a `done` report with those two evidence lines

#### Scenario: A needs-input report with a recommendation
- **WHEN** the block holds `outcome: needs-input` and one question `Which schema?` with the recommendation `lets-minimal`
- **THEN** the report read has one question, `Which schema?`, with the recommendation `lets-minimal`

#### Scenario: A needs-input report without a recommendation
- **WHEN** the block holds `outcome: needs-input` and one question with no `recommendation`
- **THEN** the report read has that question, and no recommendation

#### Scenario: A fence inside the block
- **WHEN** the block opens with four backticks and `step-report`, a `reason` inside it quotes three lines fenced with three backticks, and the block closes with four backticks
- **THEN** the report is read whole, and its `reason` holds the quoted lines

#### Scenario: Prose before the block
- **WHEN** the final message holds two paragraphs of prose, then a valid `step-report` block
- **THEN** the report is read from the block, and the prose is not part of it

#### Scenario: A question marked for the user
- **WHEN** the block holds `outcome: needs-input` and one question `Which schema?` with the recommendation `lets-minimal` and `ask: true`
- **THEN** the report read has that question, its recommendation, and `ask` true

#### Scenario: An ask that is not a boolean
- **WHEN** the block holds `outcome: needs-input` and one question with `ask: "yes"`
- **THEN** the report read is `failed`, and its `reason` names `questions[0].ask`

#### Scenario: A question about a disputed test
- **WHEN** the block holds `outcome: needs-input` and one question whose `dispute` holds `test: records print the plan key` and `file: tests/go/records.test.ts`
- **THEN** the report read has that question, and its `dispute` holds that `test` and that `file`

#### Scenario: The help text names dispute
- **WHEN** the user runs `lets delegate step run --help`
- **THEN** the output names `dispute`, `test` and `file`

#### Scenario: A dispute that is not a mapping
- **WHEN** the block holds `outcome: needs-input` and one question with `dispute: true`
- **THEN** the report read is `failed`, and its `reason` names `questions[0].dispute`

#### Scenario: A dispute with no file
- **WHEN** the block holds `outcome: needs-input` and one question whose `dispute` holds only `test: records print the plan key`
- **THEN** the report read is `failed`, and its `reason` names `questions[0].dispute`

### Requirement: The command prints the report as one JSON line
When the session ends with a valid step report, `lets delegate step run` SHALL exit 0 and print the report on stdout as one JSON line whose first field is `outcome`. A `done` report SHALL also carry `date`: the time `lets` printed it, in ISO 8601 UTC, such as `2026-11-04T09:30:00Z`. A `needs-input` report's `questions` SHALL keep their order, each `recommendation` given, and `"ask":true` on each question marked `ask: true`. A question with `ask: false`, or with no `ask`, SHALL have no `ask` in the line. A question with a `dispute` SHALL keep it in the line, as a mapping that holds only its `test` and its `file`. A question with no `dispute`, or a `null` one, SHALL have no `dispute` in the line. Exit 0 SHALL mean that a report is on stdout, whatever its outcome.

#### Scenario: A done report with its date
- **WHEN** the session ends with a `done` report, and the clock reads `2026-11-04T09:30:00Z`
- **THEN** stdout is one JSON line starting `{"outcome":"done",` that holds `"evidence"` and `"date":"2026-11-04T09:30:00Z"`

#### Scenario: A needs-input report
- **WHEN** the session ends with a `needs-input` report holding two questions, the second with a recommendation
- **THEN** the command exits 0, and stdout is one JSON line starting `{"outcome":"needs-input",` whose `questions` has the two questions in order, the second with its `recommendation`

#### Scenario: A failed report from the session
- **WHEN** the session ends with a `failed` report whose reason is `tests fail on main`
- **THEN** the command exits 0, and stdout is one JSON line starting `{"outcome":"failed",` with `"reason":"tests fail on main"`

#### Scenario: A needs-input report with a marked question
- **WHEN** the session ends with a `needs-input` report holding two questions, the first with `ask: true` and the second with `ask: false`
- **THEN** stdout is one JSON line whose first question holds `"ask":true`, and whose second question holds no `ask`

#### Scenario: A needs-input report with a disputed test
- **WHEN** the session ends with a `needs-input` report whose one question has a `dispute` that holds `test: records print the plan key`, `file: tests/go/records.test.ts` and `line: 12`
- **THEN** stdout is one JSON line whose question holds `"dispute":{"test":"records print the plan key","file":"tests/go/records.test.ts"}`, and no `line`
