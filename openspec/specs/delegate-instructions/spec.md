# delegate-instructions Specification

## Purpose
Says how a skill asks `lets delegate` what can run for a delegation before it runs one: the strategy, the resolver that will answer, the models that resolver can run now, and the user's guidance for that intent.

## Requirements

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

### Requirement: Malformed guidance stops the command
`instructions` SHALL exit 2, print nothing on stdout, and name the config file and the bad key on stderr in each of these cases:

- the guidance key that the intent `--for` gives reads, as *The guidance is the config entry for the intent* says, is present and is not a mapping
- that key's `guidance` is present and is not a string

It SHALL NOT check the other guidance keys, nor any key under `delegate` that is not a guidance key, such as `handoff`. *An old guidance key stops instructions* says how it treats `delegate.review` and `delegate.step`.

#### Scenario: A number for guidance
- **WHEN** the config holds `delegate.review-build.guidance: 42`, and the user runs `lets delegate step instructions --for review-build`
- **THEN** it exits 2, stdout is empty, and stderr names the config file and `delegate.review-build.guidance`

#### Scenario: A strategy entry that is not a mapping
- **WHEN** the config holds `delegate.review-build: code`, and the user runs `lets delegate step instructions --for review-build`
- **THEN** it exits 2, stdout is empty, and stderr names the config file and `delegate.review-build`

#### Scenario: A bad entry the review plan step reads
- **WHEN** the config holds `delegate.plan.guidance: 42`, and the user runs `lets delegate step instructions --for plan`
- **THEN** it exits 2, stdout is empty, and stderr names the config file and `delegate.plan.guidance`

#### Scenario: A bad entry for another intent
- **WHEN** the config holds `delegate.review-plan.guidance: [a, b]`, and the user runs `lets delegate step instructions --for review-build`
- **THEN** it exits 0

#### Scenario: A bad entry for the other strategy
- **WHEN** the config holds `delegate.build: 42`, and the user runs `lets delegate step instructions --for review-build`
- **THEN** it exits 0

#### Scenario: A handoff entry from an earlier lets
- **WHEN** the config holds `delegate.handoff: 42`, and the user runs `lets delegate step instructions --for build`
- **THEN** it exits 0, and stderr does not contain `handoff`

### Requirement: The instructions command fails as run does
`instructions` SHALL look up resolvers as `run` does, and SHALL fail the same way: exit 2 when the config lists a name that is not `t3`, `cli` or `subagent`, and exit 2 when every resolver declines, naming the config file.

#### Scenario: Every resolver declines
- **WHEN** the config lists only `t3`, the command runs outside T3 Code, and the user runs `lets delegate step instructions --for review-build`
- **THEN** it exits 2, stdout is empty, and stderr names the config file and says every resolver declined

#### Scenario: A listed resolver is missing
- **WHEN** the config lists `/gone/old-resolver`
- **THEN** `lets delegate step instructions --for review-build` exits 2, and stderr names that entry and the config file

### Requirement: The probe asks for the session its intent runs
`instructions` SHALL ask each resolver about the kind of session `run` starts for the intent `--for` gives: a read-only session for `review-plan` and `review-build`, and a `step` session for every other intent. The resolver that answers SHALL be the first, in lookup order, that does not decline that kind of session.

#### Scenario: A review asks for run
- **WHEN** the config lists `cli`, a family CLI is on `PATH`, and the user runs `lets delegate step instructions --for review-build`
- **THEN** its JSON line has `"resolver":"cli"`

#### Scenario: A resolver that runs no step
- **WHEN** the config lists `t3`, which runs reviews here but no step, then `subagent`, and the user runs `lets delegate step instructions --for build`
- **THEN** its JSON line has `"resolver":"subagent"` and `"options":[]`

#### Scenario: A resolver that runs no step answers a reviewer
- **WHEN** the config lists `t3`, which runs reviews here but no step, then `subagent`, and the user runs `lets delegate step instructions --for review-plan`
- **THEN** its JSON line has `"resolver":"t3"`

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

### Requirement: An old guidance key stops instructions
When the config in effect holds `delegate.review` or `delegate.step`, present and not null, `lets delegate step instructions` SHALL exit 2, print nothing on stdout, and ask no resolver, whatever intent `--for` gives. Stderr SHALL name the file that holds the key, as *delegate-config*'s *A message names the file the value came from* says. For each old guidance key under it, stderr SHALL name the old key and its new key, as *delegate-config*'s *A version 3 file names each guidance key's new name* lists them. When the entry holds no old guidance key, such as `delegate.step: 42`, stderr SHALL name `delegate.review` or `delegate.step` and say that `lets` no longer reads it.

#### Scenario: Review guidance under the old key
- **WHEN** the config holds `version: 4` and `delegate.review.code.guidance` `Prefer gpt.`, and the user runs `lets delegate step instructions --for build`
- **THEN** it exits 2, stdout is empty, no resolver is asked, and stderr names the config file, `delegate.review.code` and `delegate.review-build`

#### Scenario: A review step's old key
- **WHEN** the config holds `version: 4` and `delegate.step.review-build.guidance` `Prefer claude.`, and the user runs `lets delegate step instructions --for review-build`
- **THEN** it exits 2, and stderr names `delegate.step.review-build` and `delegate.build`

#### Scenario: An old entry that holds no old key
- **WHEN** the config holds `version: 4` and `delegate.step: 42`, and the user runs `lets delegate step instructions --for plan`
- **THEN** it exits 2, and stderr names `delegate.step`

#### Scenario: A null old entry
- **WHEN** the config holds `version: 4`, `delegate.review: null` and `delegate.review-build.guidance` `Prefer gpt.`, and the user runs `lets delegate step instructions --for review-build`
- **THEN** it exits 0, and its JSON line has `"guidance":"Prefer gpt."`

### Requirement: Options from another family come first for the test step and the build step
For `--for test` and `--for build`, `lets delegate step instructions` SHALL print in `options` the same models the resolver listed, each once, in this order: first every model whose family is not a builder family, then every model whose family is one, each group in the resolver's order. It SHALL leave no model out, whatever the builder families are. A model's family is its text before the first `/`, or its whole text when it has no `/`.

The builder families are the families that the `Co-Authored-By` trailers of one commit name:

- `--for test`: the commit that the `build-contracts` record of `lets go records <branch>` names: the change's contracts round.
- `--for build`: the commit that the `test` record of `lets go records <branch>` names: the change's test step.

`<branch>` is the name of the current branch. A trailer names a family when its value is `<family>` or `<family>/<model>`, for a family of `gpt`, `claude` or `gemini`. A trailer with any other value names none.

`options` SHALL keep the resolver's order when there are no builder families: there is no current branch, the record is `null`, the commit has no `Co-Authored-By` trailer that names a family, or the command cannot read the record. For every other intent, `options` SHALL keep the resolver's order. The order SHALL NOT change `guidance`, the exit code, or any other key of the JSON line.

#### Scenario: The test writer comes from outside the contracts round's family
- **WHEN** the config lists `cli`, which can run `claude/claude-opus-5-5` and `gpt/gpt-6-luna`, in that order, the current branch is `demo`, its contracts round's commit carries `Lets-Step: build-contracts` and `Co-Authored-By: claude/claude-opus-5-5`, and the user runs `lets delegate step instructions --for test`
- **THEN** it exits 0, and its JSON line has `"options":["gpt/gpt-6-luna","claude/claude-opus-5-5"]`

#### Scenario: The code round comes from outside the test writer's family
- **WHEN** the config lists `cli`, which can run `gpt/gpt-6-luna` and `claude/claude-opus-5-5`, in that order, the current branch is `demo`, its contracts round's commit carries `Co-Authored-By: claude/claude-opus-5-5`, a later commit carries `Lets-Step: test` and `Co-Authored-By: gpt/gpt-6-luna`, and the user runs `lets delegate step instructions --for build`
- **THEN** it exits 0, and its JSON line has `"options":["claude/claude-opus-5-5","gpt/gpt-6-luna"]`

#### Scenario: Only the builder's family can run
- **WHEN** the config lists `cli`, which can run only `claude/claude-opus-5-5`, the current branch's contracts round's commit carries `Co-Authored-By: claude/claude-opus-5-5`, and the user runs `lets delegate step instructions --for test`
- **THEN** it exits 0, and its JSON line has `"options":["claude/claude-opus-5-5"]`

#### Scenario: Guidance leaves the order in place
- **WHEN** the config holds `delegate.test.guidance` `Prefer claude.`, the resolver lists `claude/claude-opus-5-5` and `gpt/gpt-6-luna`, in that order, the current branch's contracts round's commit carries `Co-Authored-By: claude/claude-opus-5-5`, and the user runs `lets delegate step instructions --for test`
- **THEN** its JSON line has `"options":["gpt/gpt-6-luna","claude/claude-opus-5-5"]` and `"guidance":"Prefer claude."`

#### Scenario: No contracts round yet
- **WHEN** the resolver lists `claude/claude-opus-5-5` and `gpt/gpt-6-luna`, in that order, the current branch has no commit with `Lets-Step: build-contracts`, and the user runs `lets delegate step instructions --for test`
- **THEN** it exits 0, and its JSON line has `"options":["claude/claude-opus-5-5","gpt/gpt-6-luna"]`

#### Scenario: The contracts round runs before the test step
- **WHEN** the resolver lists `gpt/gpt-6-luna` and `claude/claude-opus-5-5`, in that order, the current branch has no commit with `Lets-Step: test` after its contracts round, and the user runs `lets delegate step instructions --for build`
- **THEN** its JSON line has `"options":["gpt/gpt-6-luna","claude/claude-opus-5-5"]`

#### Scenario: Another change's contracts round
- **WHEN** the current branch is `demo`, which starts from another change's branch, the only commit with `Lets-Step: build-contracts` belongs to that other change, so `lets go records demo` prints `"build-contracts":null`, and the user runs `lets delegate step instructions --for test`
- **THEN** its JSON line has `options` in the resolver's order

#### Scenario: A trailer that names no family
- **WHEN** the resolver lists `claude/claude-opus-5-5` and `gpt/gpt-6-luna`, in that order, the current branch's contracts round's commit carries only `Co-Authored-By: A Person <person@example.com>`, and the user runs `lets delegate step instructions --for test`
- **THEN** its JSON line has `"options":["claude/claude-opus-5-5","gpt/gpt-6-luna"]`

#### Scenario: Two trailers
- **WHEN** the resolver lists `claude/claude-opus-5-5`, `gemini` and `gpt/gpt-6-luna`, in that order, the current branch's contracts round's commit carries `Co-Authored-By: claude/claude-opus-5-5` and `Co-Authored-By: gemini`, and the user runs `lets delegate step instructions --for test`
- **THEN** its JSON line has `"options":["gpt/gpt-6-luna","claude/claude-opus-5-5","gemini"]`

#### Scenario: Another intent keeps the resolver's order
- **WHEN** the resolver lists `claude/claude-opus-5-5` and `gpt/gpt-6-luna`, in that order, the current branch's contracts round's commit carries `Co-Authored-By: claude/claude-opus-5-5`, and the user runs `lets delegate step instructions --for plan`
- **THEN** its JSON line has `"options":["claude/claude-opus-5-5","gpt/gpt-6-luna"]`

#### Scenario: Not on a branch
- **WHEN** the repository's `HEAD` is detached, and the user runs `lets delegate step instructions --for test`
- **THEN** it exits 0, and its JSON line has `options` in the resolver's order

### Requirement: The help names the family order
The help text of `lets delegate step instructions` SHALL say that `--for test` lists the models outside the contracts round's family first, that `--for build` lists the models outside the test step's family first, that each family comes from the `Co-Authored-By` trailers of the commit `lets go records` names, and that no model is left out.

#### Scenario: The help names the order
- **WHEN** the user runs `lets delegate step instructions --help`
- **THEN** the output contains `Co-Authored-By`, `--for test` and `--for build`, and says that no model is left out
