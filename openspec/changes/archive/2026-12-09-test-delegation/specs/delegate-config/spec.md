## MODIFIED Requirements

### Requirement: The config file
The user's lets config SHALL be one YAML document at `$XDG_CONFIG_HOME/lets/config.yaml` when `XDG_CONFIG_HOME` is set and not empty, and at `~/.config/lets/config.yaml` otherwise. The repository's lets config SHALL be one YAML document at `.lets/config.yaml` in the repository root; *The repository's lets config* says how `lets` finds it. Each file SHALL be a mapping that holds `version` `4`. Each MAY hold `delegate`, a mapping of the settings for `lets delegate`. `delegate` MAY hold `resolvers`, the chain: a list of the resolvers to ask, in order. Each entry SHALL be the name of a resolver built into `lets`: `t3`, `cli` or `subagent`. The list MAY be empty. `delegate` MAY hold one guidance key per step: `shape`, `plan`, `review-plan`, `build`, `test`, `review-build` and `story`. Only `instructions` reads them; *delegate-instructions* says which session each one steers. The document MAY hold `go`, a mapping of the settings for `lets go`, which only `lets go questions` reads; *go-questions* says what it holds. The document MAY hold `backlog`, which only `lets backlog` reads; *lets-backlog* says what it holds. The config is the two files merged, as *The repository's value wins, leaf by leaf* says. A `delegate` or `delegate.resolvers` that is null SHALL count as absent. Every `lets delegate step` command SHALL ignore any other key, at the top level or under `delegate`, and SHALL print no message about it, except that `instructions` rejects `delegate.review` and `delegate.step`, as *delegate-instructions* says. They SHALL exit 2 with a message that names the file and the bad value in each of these cases:

- either document is not YAML, or is not a mapping
- either document's `version` is not the number `4`
- the `delegate` in effect is not a mapping
- the `delegate.resolvers` in effect is not a list

#### Scenario: A valid config
- **WHEN** the file holds `version: 4` and `delegate.resolvers` listing `t3` and `subagent`, and `t3` declines
- **THEN** `lets delegate step run --for review-build` reads it without error, and asks `t3`, then the default, in that order

#### Scenario: The file under XDG_CONFIG_HOME
- **WHEN** `XDG_CONFIG_HOME` is `/cfg`, and `/cfg/lets/config.yaml` holds `version: 4` and `delegate.resolvers: [cli]`
- **THEN** `lets delegate step run --for review-build` asks `cli`

#### Scenario: The file under the home folder
- **WHEN** `XDG_CONFIG_HOME` is the empty string, and `~/.config/lets/config.yaml` holds `version: 4` and `delegate.resolvers: [cli]`
- **THEN** `lets delegate step run --for review-build` asks `cli`

#### Scenario: An invalid config
- **WHEN** the file's `delegate.resolvers` holds `bin/old-resolver`
- **THEN** `lets delegate step run --for review-build` exits 2, and stderr names the file and `bin/old-resolver`

#### Scenario: The old version
- **WHEN** the file holds `version: 2`
- **THEN** `lets delegate step run --for review-build` exits 2, and stderr names the file and says the version must be `4`

#### Scenario: A delegate key that is not a mapping
- **WHEN** the file holds `version: 4` and `delegate: [t3]`
- **THEN** `lets delegate step run --for review-build` exits 2, and stderr names the file and `delegate`

#### Scenario: An empty delegate key
- **WHEN** the file holds `version: 4` and a line `delegate:` with nothing under it
- **THEN** `lets delegate step instructions --for review-build` reads it without error, and the JSON line has `"resolver":"subagent"`

#### Scenario: Resolvers that are not a list
- **WHEN** the file holds `version: 4` and `delegate.resolvers: t3`
- **THEN** `lets delegate step run --for review-build` exits 2, and stderr names the file and `delegate.resolvers`

#### Scenario: A key from a later lets
- **WHEN** the file holds `version: 4`, a valid `delegate.resolvers`, a top-level key `sync`, and a key `telemetry` under `delegate`, which this `lets` does not know
- **THEN** `lets delegate step run --for review-build` reads it without error and asks the listed resolvers

#### Scenario: A handoff key from an earlier lets
- **WHEN** the file holds `version: 4`, a valid `delegate.resolvers`, and `delegate.handoff.apply.guidance` `Prefer claude.`
- **THEN** `lets delegate step run --for review-build` reads it without error and asks the listed resolvers, and stderr does not contain `handoff`

#### Scenario: run ignores the guidance
- **WHEN** the file holds `version: 4` and `delegate.review-build.guidance: 42`
- **THEN** `lets delegate step run --for review-build` reads it without error and asks the listed resolvers

#### Scenario: step run ignores the step guidance
- **WHEN** the file holds `version: 4` and `delegate.build.guidance: 42`
- **THEN** `lets delegate step run --for build` reads it without error and asks the listed resolvers

#### Scenario: run ignores an old guidance key
- **WHEN** the file holds `version: 4`, a valid `delegate.resolvers`, `delegate.review.code.guidance` `Prefer gpt.` and `delegate.step.build.guidance` `Prefer claude.`
- **THEN** `lets delegate step run --for review-build` and `lets delegate step run --for build` each read it without error and ask the listed resolvers

#### Scenario: A go key under a delegate command
- **WHEN** the file holds `version: 4`, a valid `delegate.resolvers`, and `go.questions: loud`
- **THEN** `lets delegate step run --for review-build` reads it without error and asks the listed resolvers

#### Scenario: The repository's lets config has the old version
- **WHEN** the user's lets config is valid, and `.lets/config.yaml` holds `version: 2`
- **THEN** `lets delegate step run --for review-build` exits 2, and stderr names `.lets/config.yaml` and says the version must be `4`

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
