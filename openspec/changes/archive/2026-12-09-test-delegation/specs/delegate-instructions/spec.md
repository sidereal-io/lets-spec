## MODIFIED Requirements

### Requirement: The instructions command
`lets delegate step instructions --for <intent>` SHALL ask the resolvers which models they can run now, for every intent `--for` takes: the six steps and `story`. It SHALL print one JSON line on stdout, then exit 0. The line SHALL hold `for` (the intent given), `resolver` and `options` from the resolver that answered, and `guidance`. It SHALL hold no `strategy`. It SHALL start no session.

#### Scenario: A resolver with models
- **WHEN** the config lists `t3`, which can run `gpt/gpt-6-luna` and `claude`, and the user runs `lets delegate step instructions --for review-build`
- **THEN** it exits 0, and stdout is one JSON line that starts `{"for":"review-build",` and holds `"resolver":"t3"` and `"options":["gpt/gpt-6-luna","claude"]`, and no `strategy`

#### Scenario: No config
- **WHEN** no config file exists, and the user runs `lets delegate step instructions --for review-plan`
- **THEN** it exits 0, and its JSON line has `"for":"review-plan"`, `"resolver":"subagent"` and `"options":[]`

#### Scenario: Step instructions from a resolver with models
- **WHEN** the config lists `t3`, which runs steps and can run `gpt/gpt-6-luna` and `claude`, and the user runs `lets delegate step instructions --for plan`
- **THEN** it exits 0, and stdout is one JSON line that starts `{"for":"plan",` and holds `"resolver":"t3"` and `"options":["gpt/gpt-6-luna","claude"]`

#### Scenario: Nothing is started
- **WHEN** the user runs `lets delegate step instructions --for review-plan`
- **THEN** no resolver is asked to run or finish a session

### Requirement: The guidance is the config entry for the intent
`guidance` SHALL be the string at `delegate.<key>.guidance` in the config, unchanged, where `<key>` is the guidance key for the intent `--for` gives:

- `shape`: `shape`
- `plan`: `plan`, which steers the plan step's session, and the review plan step's own session, which `lets-go` starts with `--for plan`
- `review-plan`: `review-plan`, which steers the read-only plan reviewer
- `build`: `build`, which steers the build step's session, and the review build step's own session, which `lets-go` starts with `--for build`
- `test`: `test`, which steers the test writer's session
- `review-build`: `review-build`, which steers the read-only code reviewer
- `story`: `story`, which steers the child `lets-go` session of a story run

It SHALL be `null` when there is no config, no `delegate` key, no entry at that guidance key, or no `guidance` in that entry. The help text of `lets delegate step instructions` SHALL name the guidance key for each intent.

#### Scenario: Guidance for the intent
- **WHEN** the config holds `delegate.review-build.guidance` `Use the strongest gpt model.`, and the user runs `lets delegate step instructions --for review-build`
- **THEN** its JSON line has `"guidance":"Use the strongest gpt model."`

#### Scenario: Guidance for the plan reviewer
- **WHEN** the config holds `delegate.review-plan.guidance` `Prefer gpt.`, and the user runs `lets delegate step instructions --for review-plan`
- **THEN** its JSON line has `"guidance":"Prefer gpt."`

#### Scenario: Guidance for another intent only
- **WHEN** the config holds `delegate.review-build.guidance` and nothing at `delegate.review-plan`, and the user runs `lets delegate step instructions --for review-plan`
- **THEN** its JSON line has `"guidance":null`

#### Scenario: Plan step guidance does not reach the plan reviewer
- **WHEN** the config holds `delegate.plan.guidance` `Prefer claude.` and nothing at `delegate.review-plan`, and the user runs `lets delegate step instructions --for review-plan`
- **THEN** its JSON line has `"guidance":null`

#### Scenario: Guidance for the other strategy only
- **WHEN** the config holds `delegate.build.guidance` and nothing at `delegate.review-build`, and the user runs `lets delegate step instructions --for review-build`
- **THEN** its JSON line has `"guidance":null`

#### Scenario: Guidance for a step
- **WHEN** the config holds `delegate.build.guidance` `Use claude/claude-opus-5-5.`, and the user runs `lets delegate step instructions --for build`
- **THEN** its JSON line has `"guidance":"Use claude/claude-opus-5-5."`

#### Scenario: The review plan step takes the plan guidance
- **WHEN** the config holds `delegate.plan.guidance` `Prefer claude.` and `delegate.review-plan.guidance` `Prefer gpt.`, and the user runs `lets delegate step instructions --for plan`, as `lets-go` does for the review plan step's own session
- **THEN** its JSON line has `"for":"plan"` and `"guidance":"Prefer claude."`

#### Scenario: The plan reviewer takes its own guidance
- **WHEN** the config holds `delegate.plan.guidance` `Prefer claude.` and `delegate.review-plan.guidance` `Prefer gpt.`, and the user runs `lets delegate step instructions --for review-plan`
- **THEN** its JSON line has `"for":"review-plan"` and `"guidance":"Prefer gpt."`

#### Scenario: The review build step takes the build guidance
- **WHEN** the config holds `delegate.build.guidance` `Prefer claude.` and `delegate.review-build.guidance` `Prefer gpt.`, and the user runs `lets delegate step instructions --for build`, as `lets-go` does for the review build step's own session
- **THEN** its JSON line has `"for":"build"` and `"guidance":"Prefer claude."`

#### Scenario: The code reviewer takes its own guidance
- **WHEN** the config holds `delegate.build.guidance` `Prefer claude.` and `delegate.review-build.guidance` `Prefer gpt.`, and the user runs `lets delegate step instructions --for review-build`
- **THEN** its JSON line has `"for":"review-build"` and `"guidance":"Prefer gpt."`

#### Scenario: Review guidance does not reach a step
- **WHEN** the config holds `delegate.review-build.guidance` and nothing at `delegate.build`, and the user runs `lets delegate step instructions --for build`
- **THEN** its JSON line has `"guidance":null`

#### Scenario: A multi-line block
- **WHEN** `delegate.review-build.guidance` is a YAML `|` block of two lines
- **THEN** `lets delegate step instructions --for review-build` prints both lines in `guidance`, joined by a newline

#### Scenario: Guidance for the story intent
- **WHEN** the config holds `delegate.story.guidance` `Prefer claude.` and `delegate.build.guidance` `Use gpt.`, and the user runs `lets delegate step instructions --for story`
- **THEN** its JSON line has `"guidance":"Prefer claude."`

#### Scenario: Guidance for the test intent
- **WHEN** the config holds `delegate.test.guidance` `Prefer gpt.` and `delegate.build.guidance` `Prefer claude.`, and the user runs `lets delegate step instructions --for test`
- **THEN** its JSON line has `"guidance":"Prefer gpt."`

#### Scenario: Build guidance does not reach the test intent
- **WHEN** the config holds `delegate.build.guidance` and nothing at `delegate.test`, and the user runs `lets delegate step instructions --for test`
- **THEN** its JSON line has `"guidance":null`

#### Scenario: Step guidance does not reach the story intent
- **WHEN** the config holds `delegate.build.guidance` and nothing at `delegate.story`, and the user runs `lets delegate step instructions --for story`
- **THEN** its JSON line has `"guidance":null`

#### Scenario: The help names the keys
- **WHEN** the user runs `lets delegate step instructions --help`
- **THEN** the output names `delegate.shape`, `delegate.plan`, `delegate.review-plan`, `delegate.build`, `delegate.test`, `delegate.review-build` and `delegate.story`, once each, and does not contain `delegate.<strategy>`
