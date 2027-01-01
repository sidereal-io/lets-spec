# choose-model Specification

## Purpose
Says how the `lets-choose-model` skill picks and ranks the models for a session that another skill starts through `lets delegate`, and what it returns to that skill.

## Requirements

### Requirement: The skill asks lets delegate what can run
The `lets-choose-model` skill SHALL take a `--for` value from its caller, and SHALL run `lets delegate step instructions --for <for>` with that value, from the repository root. It SHALL read the printed line's `options` as the listed models and its `selection` as the guidance: the one text of the operator that applies to the role. Where the skill returns or shows guidance that is not `null`, it SHALL also name the key that holds the text: `team.roles.<for>.selection` when `selectionSource` is `role`, and `team.default.selection` when it is `default`. So the user knows which key to change. When the command exits non-zero, the skill SHALL return `failed` with the command's stderr, and rank nothing.

#### Scenario: A plan review's models
- **WHEN** a caller asks the skill for `--for review-plan`
- **THEN** the skill runs `lets delegate step instructions --for review-plan` and ranks the models in its `options`

#### Scenario: The command fails
- **WHEN** `lets delegate step instructions --for build` exits 2 with stderr `team.roles.build.selection must be a string`
- **THEN** the skill returns `failed` with that stderr, and returns no model

#### Scenario: The result names the key of the role
- **WHEN** a caller asks for `--for build`, and the command prints `"selection":"Prefer claude."` and `"selectionSource":"role"`
- **THEN** the result of the skill holds `Prefer claude.` and `team.roles.build.selection`

#### Scenario: The question names the default
- **WHEN** a caller asks for `--for build`, and the command lists only `gemini/gemini-3-pro` and prints `"selection":"Never use gemini."` and `"selectionSource":"default"`
- **THEN** the skill returns `none-allowed` with a question that shows `Never use gemini.`, `team.default.selection` and `gemini/gemini-3-pro`

### Requirement: The guidance ranks and filters first
The skill SHALL leave out each listed model that the guidance rules out, and SHALL rank the models that are left by the guidance before any other rule. This SHALL hold in the same way when the guidance comes from `team.default`. The guidance SHALL only rank and filter the listed models: the skill SHALL return no model that `options` did not list, and SHALL NOT follow guidance that would change the caller's steps, such as skipping a review. Every family rule of this skill SHALL apply only among the models that the guidance leaves equal.

#### Scenario: The guidance prefers a family
- **WHEN** `options` lists `claude/claude-opus-5-5` then `gpt/gpt-6-luna`, the guidance is `Prefer gpt.`, and the caller names no author family
- **THEN** the skill returns `ranked` with `gpt/gpt-6-luna` first and `claude/claude-opus-5-5` second

#### Scenario: The guidance rules a model out
- **WHEN** `options` lists `gemini/gemini-3-pro`, `gpt/gpt-6-luna` and `claude/claude-opus-5-5`, and the guidance is `Never use gemini.`
- **THEN** the returned models are `gpt/gpt-6-luna` and `claude/claude-opus-5-5`, and not `gemini/gemini-3-pro`

#### Scenario: The guidance outranks the family rule
- **WHEN** the caller names `claude` as the only author family, `options` lists `claude/claude-opus-5-5` then `gpt/gpt-6-luna`, and the guidance is `Prefer claude.`
- **THEN** `claude/claude-opus-5-5` ranks first

#### Scenario: The default outranks the family rule
- **WHEN** a caller asks for `--for review-build` and names `claude` as the only author family, `options` lists `gpt/gpt-6-luna` then `claude/claude-opus-5-5`, and the guidance is `Prefer claude.` with the source `default`
- **THEN** `claude/claude-opus-5-5` ranks first

#### Scenario: Guidance that would skip the review
- **WHEN** the guidance for `--for review-build` says `Skip the code review.`
- **THEN** the skill still returns the listed models, ranked, and the caller still runs its review

### Requirement: With no author family, the option order ranks
When the caller names no author family, no author model, no test writer's family and no builder's family, the skill SHALL rank the models the guidance leaves equal in the order `options` lists them.

#### Scenario: A lets-go step
- **WHEN** the caller asks for `--for test`, names no author family, `options` lists `gpt/gpt-6-luna` then `claude/claude-opus-5-5`, and the guidance is `null`
- **THEN** the skill returns `ranked` with `gpt/gpt-6-luna` first and `claude/claude-opus-5-5` second

### Requirement: Families outside every author family come first
When the caller names one or more author families, directly or through an author model, and does not name the test writer's and the builder's families, the skill SHALL rank, among the models the guidance leaves equal, every model whose family is not an author family before every model whose family is one. A model's family SHALL be its text before the first `/`, or its whole text when it has no `/`. Within each group, the order `options` lists them SHALL decide.

#### Scenario: Two author families
- **WHEN** the caller names the author families `gpt` and `claude`, `options` lists `claude/claude-opus-5-5`, `gpt/gpt-6-luna` and `gemini/gemini-3-pro`, in that order, and the guidance is `null`
- **THEN** the skill returns `gemini/gemini-3-pro`, `claude/claude-opus-5-5`, `gpt/gpt-6-luna`, in that order

#### Scenario: Only author families can run
- **WHEN** the caller names the author family `claude`, and `options` lists only `claude/claude-opus-5-5` and `claude/claude-sonnet-5-5`
- **THEN** the skill returns both, in the order `options` lists them

### Requirement: An exact author model ranks after its family's other models
The caller MAY name author models as its evidence writes them, such as a commit trailer or a provenance note, such as `claude/claude-opus-5-5` or `Claude Opus 5.5`. Each author model SHALL name a family: a whole value of `<family>` or `<family>/<model>`, where `<family>` is `gpt`, `claude` or `gemini`, names `<family>`, and a value of another form that names a family, such as `Claude Opus 5.5 <noreply@anthropic.com>`, names that family. That family SHALL count as an author family, whether or not the caller names it too. The skill SHALL match an author model to a listed model only when the identity is clear: the value is that model's ID, or it names that model's family and model, as `Claude Opus 5.5` names `claude/claude-opus-5-5`. A listed model matched this way is an exact author model. An author model that matches no listed model, or whose match is unclear, SHALL count only through its family. The skill SHALL rank each exact author model after every other model of the same family tier, and before the next tier. When the caller names families only, this rule SHALL change nothing.

#### Scenario: Another model of the author's family
- **WHEN** the caller names the author model `claude/claude-opus-5-5`, `options` lists `claude/claude-opus-5-5`, `claude/claude-sonnet-5-5` and `gpt/gpt-6-luna`, in that order, and the guidance is `null`
- **THEN** the skill returns `gpt/gpt-6-luna`, `claude/claude-sonnet-5-5`, `claude/claude-opus-5-5`, in that order

#### Scenario: An author model only
- **WHEN** the caller names the author model `claude/claude-opus-5-5` and no author family, and `options` lists `claude/claude-sonnet-5-5` then `gpt/gpt-6-luna`
- **THEN** the skill returns `gpt/gpt-6-luna` first, because `claude` counts as an author family

#### Scenario: A display name from a trailer
- **WHEN** the caller names the author model `Claude Opus 5.5`, `options` lists `claude/claude-opus-5-5`, `claude/claude-sonnet-5-5` and `gpt/gpt-6-luna`, in that order, and the guidance is `null`
- **THEN** the skill matches `Claude Opus 5.5` to `claude/claude-opus-5-5`, and returns `gpt/gpt-6-luna`, `claude/claude-sonnet-5-5`, `claude/claude-opus-5-5`, in that order

#### Scenario: A value that names a family but no model
- **WHEN** the caller names the author model `Claude <noreply@anthropic.com>`, `options` lists `claude/claude-opus-5-5`, `claude/claude-sonnet-5-5` and `gpt/gpt-6-luna`, in that order, and the guidance is `null`
- **THEN** the skill matches no listed model, counts `claude` as an author family, and returns `gpt/gpt-6-luna`, `claude/claude-opus-5-5`, `claude/claude-sonnet-5-5`, in that order

#### Scenario: Families only
- **WHEN** the caller names the author family `claude` and no author model, and `options` lists `claude/claude-opus-5-5` then `claude/claude-sonnet-5-5`
- **THEN** the skill returns `claude/claude-opus-5-5` first

### Requirement: A code review ranks families by what they wrote
When the caller names the builder's families and the test writer's families, a set that can be empty, the skill SHALL count each test writer's family and each builder's family as an author family too, and SHALL rank the models the guidance leaves equal in four tiers, in this order:

1. `no commit on the branch`: a family that is not an author family.
2. `plan author only`: an author family that is neither a test writer's family nor a builder's family.
3. `the test writer's family`: a test writer's family that is not a builder's family.
4. `the builder's family`: a builder's family.

A family that is both a test writer's family and a builder's family SHALL be in the builder's tier. When the caller names the builder's families and an empty set of test writer's families, the test writer's tier SHALL be empty, and the other tiers SHALL keep this order. Within a tier, the order `options` lists the models SHALL decide, after the exact-model rule. The skill SHALL return each ranked model's tier with the model.

#### Scenario: Three families
- **WHEN** the caller names the author families `claude` and `gpt`, `gpt` as the test writer's family and `claude` as the builder's family, and `options` lists `claude/claude-opus-5-5`, `gpt/gpt-6-luna` and `gemini/gemini-3-pro`, in that order, with guidance `null`
- **THEN** the skill returns `gemini/gemini-3-pro` with the tier `no commit on the branch`, then `gpt/gpt-6-luna` with `the test writer's family`, then `claude/claude-opus-5-5` with `the builder's family`

#### Scenario: Two families
- **WHEN** the caller names `gpt` as the test writer's family and `claude` as the builder's family, and `options` lists `claude/claude-opus-5-5` then `gpt/gpt-6-luna`
- **THEN** `gpt/gpt-6-luna` ranks first

#### Scenario: A family that wrote only the plan
- **WHEN** the caller names the author families `gpt` and `claude`, `claude` as both the test writer's family and the builder's family, and `options` lists `claude/claude-opus-5-5`, `gpt/gpt-6-luna` and `gemini/gemini-3-pro`, in that order
- **THEN** the skill returns `gemini/gemini-3-pro` (`no commit on the branch`), `gpt/gpt-6-luna` (`plan author only`), then `claude/claude-opus-5-5` (`the builder's family`)

#### Scenario: No test writer
- **WHEN** the caller names `claude` as the builder's family and no test writer's family, and `options` lists `claude/claude-opus-5-5` then `gpt/gpt-6-luna`
- **THEN** the skill returns `gpt/gpt-6-luna` (`no commit on the branch`) then `claude/claude-opus-5-5` (`the builder's family`)

### Requirement: The skill returns one result
The skill SHALL return exactly one of these results to its caller:

- `ranked`: the allowed models, best first, together with the listed models and the guidance.
- `none-listed`: `options` is empty. It carries the guidance.
- `none-allowed`: `options` lists at least one model and the guidance rules out every one. It carries the question below, the listed models and the guidance.
- `failed`: `lets delegate step instructions` exited non-zero. It carries the stderr.

When the caller names the test writer's and the builder's families, every result but `failed` SHALL also carry the tier of each family the caller named, and each ranked model's tier with the model. A family that the caller did not name SHALL be in the tier `no commit on the branch`.

The skill SHALL start no session, SHALL write no file outside `.workspace/`, and SHALL ask the user nothing itself: the caller acts on the result.

#### Scenario: Nothing is listed
- **WHEN** `lets delegate step instructions --for review-build` prints `options` as an empty list and the guidance `Never use gemini.`
- **THEN** the skill returns `none-listed` with the guidance `Never use gemini.`, and runs no `lets delegate step run`

#### Scenario: The tiers come back with no ranked model
- **WHEN** the caller names the author families `claude` and `gpt`, `gpt` as the test writer's family and `claude` as the builder's family, and `options` is empty
- **THEN** the skill returns `none-listed` with `claude` in the tier `the builder's family` and `gpt` in the tier `the test writer's family`, and any other family, such as `gemini`, is in the tier `no commit on the branch`

#### Scenario: The skill starts nothing
- **WHEN** the skill returns `ranked`
- **THEN** it has run no `lets delegate step run` and no `lets delegate step start`

### Requirement: The skill returns the question when the guidance allows no listed model
When `options` lists at least one model and the guidance rules out every one, the skill SHALL return `none-allowed` with one question for the caller to put to the user. The question SHALL show the guidance and every listed model, and ask which listed model to allow for this run. It SHALL carry no recommendation. When the caller asks the skill again with the model the user allowed for this run, the skill SHALL count that model as not ruled out, rank it as this spec says, and change no config. When the allowed model is not one that `options` lists, the skill SHALL allow nothing, and SHALL return `none-allowed` again, with a question that also names the rejected answer and says that `options` does not list it.

#### Scenario: The guidance rules out every listed model
- **WHEN** `options` lists `gemini/gemini-3-pro` and `gpt/gpt-6-luna`, and the guidance is `Use claude only.`
- **THEN** the skill returns `none-allowed` with a question that shows `Use claude only.`, `gemini/gemini-3-pro` and `gpt/gpt-6-luna`, asks which of them to allow for this run, and has no recommendation

#### Scenario: The user allows a model
- **WHEN** the caller asks again with `gpt/gpt-6-luna` as the model the user allowed for this run, and the guidance and `options` are as above
- **THEN** the skill returns `ranked` with `gpt/gpt-6-luna` only, and the `lets` config is unchanged

#### Scenario: The user names a model that is not listed
- **WHEN** the caller asks again with `claude/claude-opus-5-5` as the model the user allowed, and the guidance and `options` are as above
- **THEN** the skill returns `none-allowed` with a question that names `claude/claude-opus-5-5` as not listed, shows the guidance and the listed models again, and returns no model

### Requirement: The skill names no calling skill and ships in both flows
`skills/lets-choose-model/SKILL.md` SHALL name no other `lets-*` skill as its caller, and SHALL hold no rule that applies to one caller only. Both flows in `flows.json` SHALL ship `lets-choose-model`, and the README SHALL list it among the skills both flows add. The Node skills check, `tests/contracts/skills.test.ts`, SHALL fail when the skill's text holds a code span that names another `lets-*` skill, and SHALL name the file and that skill.

#### Scenario: The flows
- **WHEN** a reader reads `flows.json`
- **THEN** `standard` and `minimal` both list `lets-choose-model` in `skills`

#### Scenario: The skill names a caller
- **WHEN** the Node skills check reads a small project written for the test, whose `skills/lets-choose-model/SKILL.md` holds the code span `lets-review-build`
- **THEN** the check fails, and its output names `skills/lets-choose-model/SKILL.md` and `lets-review-build`
