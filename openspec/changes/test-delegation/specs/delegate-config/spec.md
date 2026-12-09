## MODIFIED Requirements

### Requirement: The README's guidance table explains every key
The README's *Set up delegation* section SHALL hold one table with one row for each guidance key `lets` reads, and no other row. Each row SHALL name the key, the session it steers, the `lets delegate` command and `--for` value that read it, the skill that runs that command, and a sensible value. The section SHALL say that guidance only ranks and filters the listed models, and never changes a skill's steps. It SHALL also say that the review plan step's own session takes `delegate.plan` and the review build step's own session takes `delegate.build`, so one value of each key serves both sessions, and it SHALL give no end date for that rule. The project's Node tests SHALL fail when the table lacks a row for a key that a `--for` value of `lets delegate step instructions` reads, or holds a row for a key that none reads, and the failure SHALL name the key.

#### Scenario: A row per key
- **WHEN** a reader reads the README's *Set up delegation* section
- **THEN** the reader finds one table with rows for `delegate.shape`, `delegate.plan`, `delegate.review-plan`, `delegate.build`, `delegate.test`, `delegate.review-build` and `delegate.story`, and the sentence that guidance only ranks and filters the listed models

#### Scenario: The rows that share a step
- **WHEN** a reader reads the rows for `delegate.plan` and `delegate.review-plan`
- **THEN** the row for `delegate.plan` names the plan step's session and the review plan step's session, and the row for `delegate.review-plan` names the read-only plan reviewer, `lets delegate step instructions --for review-plan` and `lets-review-plan`

#### Scenario: The test writer's row
- **WHEN** a reader reads the row for `delegate.test`
- **THEN** the row names the test writer's session, `lets delegate step instructions --for test` and `lets-go`, and says that a sensible value is a model family other than the builder's

#### Scenario: The shared rows say one value serves both sessions
- **WHEN** a reader reads the README's *Set up delegation* section
- **THEN** the reader finds that the review plan step's own session takes `delegate.plan`, and the review build step's own session takes `delegate.build`, so one value of each serves both sessions, and the section does not contain "only until", "Until then" or "#354"

#### Scenario: A missing row
- **WHEN** the README's guidance table has no row for `delegate.story`
- **THEN** `pnpm test` fails, and the failure names `delegate.story`

#### Scenario: A row for a key lets does not read
- **WHEN** the README's guidance table has a row for `delegate.review.code`
- **THEN** `pnpm test` fails, and the failure names `delegate.review.code`

### Requirement: Every session names its intent
`instructions`, `run` and `start` SHALL require `--for <intent>`. The intent SHALL be one of the six steps, `shape`, `plan`, `review-plan`, `build`, `test` or `review-build`, or `story`, which runs a story run, not a step. `review-plan` and `review-build` SHALL start a reviewer, as *delegate-step* says. Without `--for`, or with any other value, they SHALL exit 2, name `--for` on stderr, and ask no resolver.

#### Scenario: No intent
- **WHEN** the user runs `lets delegate step run --name build-x --prompt-file p.md --effort high --model claude`
- **THEN** it exits 2, stderr names `--for`, and no resolver is asked

#### Scenario: Each step is an intent
- **WHEN** the user runs `lets delegate step instructions --for <step>` once for each of `shape`, `plan`, `review-plan`, `build`, `test` and `review-build`
- **THEN** each exits 0, and its JSON line has `"for"` equal to that step

#### Scenario: The test step asks for a session that may write files
- **WHEN** the config lists `t3`, which runs reviews here but no step, then `subagent`, and the user runs `lets delegate step instructions --for test`
- **THEN** it exits 0, and its JSON line has `"for":"test"` and `"resolver":"subagent"`

#### Scenario: The story intent
- **WHEN** the user runs `lets delegate step instructions --for story`
- **THEN** it exits 0, and its JSON line has `"for":"story"`

#### Scenario: The old review intents
- **WHEN** the user runs `lets delegate step instructions --for code`
- **THEN** it exits 2, stderr names `--for`, and no resolver is asked

#### Scenario: An old step name
- **WHEN** the user runs `lets delegate step instructions --for apply`
- **THEN** it exits 2, stderr names `--for`, and no resolver is asked

#### Scenario: The help names the story intent and the reviewers
- **WHEN** the user runs `lets delegate step --help`
- **THEN** the output names the six steps, listing `test` after `build` and before `review-build`, says that `story` runs a story run, not a step, and says that `review-plan` and `review-build` start a read-only reviewer
