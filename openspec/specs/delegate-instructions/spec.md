# delegate-instructions Specification

## Purpose
Says how a skill asks `lets delegate` what can run for a delegation before it runs one: the strategy, the resolver that will answer, the models that resolver can run now, and the user's guidance for that intent.

## Requirements

### Requirement: The instructions command
`lets delegate step instructions --for <intent>` SHALL ask the resolvers which models they can run now, for every intent `--for` takes: the six steps and `story`. It SHALL print one JSON line on stdout, then exit 0. The line SHALL hold `for` (the intent given), `resolver` and `options` from the resolver that answered, `selection` and `selectionSource`. It SHALL hold no `instructions` text: the session that starts a delegate does not act on them, and *delegate-step* says how they reach the delegate. It SHALL hold no `strategy`. It SHALL start no session.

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

#### Scenario: Instructions are left out
- **WHEN** the config holds `team.roles.build.instructions` or `team.default.instructions` `Keep each function short.`, and the user runs `lets delegate step instructions --for build`
- **THEN** it exits 0, and stdout does not contain `Keep each function short.`

#### Scenario: The help tells the command from the instructions of a role
- **WHEN** the user runs `lets delegate step instructions --help`
- **THEN** the output says that the command prints no `instructions` text of the lets config, and that `lets delegate step run` adds that text to the prompt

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

### Requirement: Options from another family come first for the test step and the build step
For `--for test` and `--for build`, `lets delegate step instructions` SHALL print in `options` the same models the resolver listed, each once, in this order: first every model whose family is not a builder family, then every model whose family is one, each group in the resolver's order. It SHALL leave no model out, whatever the builder families are. A model's family is its text before the first `/`, or its whole text when it has no `/`.

The builder families are the families that the `Co-Authored-By` trailers of one commit name:

- `--for test`: the commit that the `build-contracts` record of `lets go records <branch>` names: the change's contracts round.
- `--for build`: the commit that the `test` record of `lets go records <branch>` names: the change's test step.

`<branch>` is the name of the current branch. A trailer names a family when its value is `<family>` or `<family>/<model>`, for a family of `gpt`, `claude` or `gemini`. A trailer with any other value names none.

`options` SHALL keep the resolver's order when there are no builder families: there is no current branch, the record is `null`, the commit has no `Co-Authored-By` trailer that names a family, or the command cannot read the record. For every other intent, `options` SHALL keep the resolver's order. The order SHALL NOT change `selection`, `selectionSource`, the exit code, or any other key of the JSON line.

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
- **WHEN** the config holds `team.roles.test.selection` `Prefer claude.`, the resolver lists `claude/claude-opus-5-5` and `gpt/gpt-6-luna`, in that order, the current branch's contracts round's commit carries `Co-Authored-By: claude/claude-opus-5-5`, and the user runs `lets delegate step instructions --for test`
- **THEN** its JSON line has `"options":["gpt/gpt-6-luna","claude/claude-opus-5-5"]` and `"selection":"Prefer claude."`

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

### Requirement: The output holds the selection that applies to the role
`selection` SHALL be the selection that applies to the role that `--for` names, unchanged, or `null`, and `selectionSource` SHALL be its source, `role`, `default` or `none`, as *team-guidance*'s *One text of each kind applies to a role* says. The selection of a role steers these sessions:

- `shape`: the shape step's session
- `plan`: the plan step's session, and the review plan step's own session, which `lets-go` starts with `--for plan`
- `review-plan`: the read-only plan reviewer
- `build`: the build step's sessions, and the review build step's own session, which `lets-go` starts with `--for build`
- `test`: the test writer's session
- `review-build`: the read-only code reviewer
- `story`: the child `lets-go` session of a story run

The help text of `lets delegate step instructions` SHALL name `team.roles.<role>.selection` and `team.default.selection`, say that `<role>` is the `--for` value and that its text replaces the text of `team.default`, and name the three sources.

#### Scenario: Guidance for the intent
- **WHEN** the config holds `team.roles.review-build.selection` `Use the strongest gpt model.`, and the user runs `lets delegate step instructions --for review-build`
- **THEN** its JSON line has `"selection":"Use the strongest gpt model."` and `"selectionSource":"role"`

#### Scenario: The text of the role replaces the default
- **WHEN** the config holds `team.roles.build.selection` `Prefer claude.` and `team.default.selection` `Never use gemini.`, and the user runs `lets delegate step instructions --for build`
- **THEN** its JSON line has `"selection":"Prefer claude."` and `"selectionSource":"role"`, and does not contain `Never use gemini.`

#### Scenario: A role with no text of its own
- **WHEN** the config holds only `team.default.selection` `Never use gemini.` under `team`, and the user runs `lets delegate step instructions --for story`
- **THEN** its JSON line has `"selection":"Never use gemini."` and `"selectionSource":"default"`

#### Scenario: Guidance for another intent only
- **WHEN** the config holds `team.roles.plan.selection` `Prefer claude.` and nothing else under `team`, and the user runs `lets delegate step instructions --for review-plan`
- **THEN** its JSON line has `"selection":null` and `"selectionSource":"none"`

#### Scenario: The review plan step takes the plan guidance
- **WHEN** the config holds `team.roles.plan.selection` `Prefer claude.` and `team.roles.review-plan.selection` `Prefer gpt.`, and the user runs `lets delegate step instructions --for plan`, as `lets-go` does for the review plan step's own session
- **THEN** its JSON line has `"for":"plan"` and `"selection":"Prefer claude."`

#### Scenario: The plan reviewer takes its own guidance
- **WHEN** the config holds `team.roles.plan.selection` `Prefer claude.` and `team.roles.review-plan.selection` `Prefer gpt.`, and the user runs `lets delegate step instructions --for review-plan`
- **THEN** its JSON line has `"for":"review-plan"` and `"selection":"Prefer gpt."`

#### Scenario: The review build step takes the build guidance
- **WHEN** the config holds `team.roles.build.selection` `Prefer claude.` and `team.roles.review-build.selection` `Prefer gpt.`, and the user runs `lets delegate step instructions --for build`, as `lets-go` does for the review build step's own session
- **THEN** its JSON line has `"for":"build"` and `"selection":"Prefer claude."`

#### Scenario: Every role reads its own key
- **WHEN** the config holds a different text at `team.roles.<role>.selection` for each of the seven roles, and the user runs `lets delegate step instructions --for <role>` for each
- **THEN** each JSON line has the text of its own role in `selection`

#### Scenario: A multi-line block
- **WHEN** `team.roles.review-build.selection` is a YAML `|` block of two lines
- **THEN** `lets delegate step instructions --for review-build` prints both lines in `selection`, joined by a newline

#### Scenario: The help names the keys
- **WHEN** the user runs `lets delegate step instructions --help`
- **THEN** the output names `team.roles.<role>.selection`, `team.default.selection`, `role`, `default` and `none`
