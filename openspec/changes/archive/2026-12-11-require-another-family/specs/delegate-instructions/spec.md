<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## ADDED Requirements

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
