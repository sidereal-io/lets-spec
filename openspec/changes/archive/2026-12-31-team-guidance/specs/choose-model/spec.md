## MODIFIED Requirements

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
