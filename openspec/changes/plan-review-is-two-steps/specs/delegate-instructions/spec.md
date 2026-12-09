## MODIFIED Requirements

### Requirement: The guidance is the config entry for the intent
`guidance` SHALL be the string at `delegate.<key>.guidance` in the config, unchanged, where `<key>` is the guidance key for the intent `--for` gives:

- `shape`: `shape`
- `plan`: `plan`, which steers the plan step's session, including a round of plan that answers a plan review
- `review-plan`: `review-plan`, which steers the read-only plan reviewer, which `lets-go` starts as the review plan step, and `lets-review-plan` starts when run alone
- `build`: `build`, which steers the build step's session, and the review build step's own session, which `lets-go` starts with `--for build`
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
- **WHEN** the config holds `delegate.plan.guidance` `Prefer claude.` and `delegate.review-plan.guidance` `Prefer gpt.`, and the user runs `lets delegate step instructions --for plan`, as `lets-go` does for the plan round that answers the review plan step's findings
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

#### Scenario: Step guidance does not reach the story intent
- **WHEN** the config holds `delegate.build.guidance` and nothing at `delegate.story`, and the user runs `lets delegate step instructions --for story`
- **THEN** its JSON line has `"guidance":null`

#### Scenario: The help names the keys
- **WHEN** the user runs `lets delegate step instructions --help`
- **THEN** the output names `delegate.shape`, `delegate.plan`, `delegate.review-plan`, `delegate.build`, `delegate.review-build` and `delegate.story`, once each, and does not contain `delegate.<strategy>`
