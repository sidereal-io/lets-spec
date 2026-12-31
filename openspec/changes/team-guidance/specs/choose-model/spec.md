## MODIFIED Requirements

### Requirement: The skill asks lets delegate what can run
The `lets-choose-model` skill SHALL take a `--for` value from its caller, and SHALL run `lets delegate step instructions --for <for>` with that value, from the repository root. It SHALL read the printed line's `options` as the listed models. In this spec, the guidance is two texts of the operator: `selection`, the text for the role, and `teamSelection`, the text for the whole team. The guidance is `null` when both are `null`. Where the skill returns or shows the guidance, it SHALL give each text that is not `null`, the role's first, and say which one is for the role and which one is for the whole team. When the command exits non-zero, the skill SHALL return `failed` with the command's stderr, and rank nothing.

#### Scenario: A plan review's models
- **WHEN** a caller asks the skill for `--for review-plan`
- **THEN** the skill runs `lets delegate step instructions --for review-plan` and ranks the models in its `options`

#### Scenario: The command fails
- **WHEN** `lets delegate step instructions --for build` exits 2 with stderr `team.roles.build.selection must be a string`
- **THEN** the skill returns `failed` with that stderr, and returns no model

#### Scenario: Both texts in the result
- **WHEN** the command prints `selection` `Prefer claude.` and `teamSelection` `Never use gemini.`
- **THEN** the result of the skill holds both texts, `Prefer claude.` as the text for the role and `Never use gemini.` as the text for the whole team

### Requirement: The guidance ranks and filters first
The skill SHALL leave out each listed model that the guidance rules out, and SHALL rank the models that are left by the guidance before any other rule. The skill SHALL apply the text for the role first, and then the text for the whole team: a preference of the whole team's text SHALL decide only among the models that the role's text leaves equal. Where the two texts disagree about a model, the skill SHALL follow the role's text, so a model that the role's text asks for is not left out because the whole team's text rules it out. The guidance SHALL only rank and filter the listed models: the skill SHALL return no model that `options` did not list, and SHALL NOT follow guidance that would change the caller's steps, such as skipping a review. Every family rule of this skill SHALL apply only among the models that the guidance leaves equal.

#### Scenario: The guidance prefers a family
- **WHEN** `options` lists `claude/claude-opus-5-5` then `gpt/gpt-6-luna`, the guidance is `Prefer gpt.`, and the caller names no author family
- **THEN** the skill returns `ranked` with `gpt/gpt-6-luna` first and `claude/claude-opus-5-5` second

#### Scenario: The guidance rules a model out
- **WHEN** `options` lists `gemini/gemini-3-pro`, `gpt/gpt-6-luna` and `claude/claude-opus-5-5`, and the guidance is `Never use gemini.`
- **THEN** the returned models are `gpt/gpt-6-luna` and `claude/claude-opus-5-5`, and not `gemini/gemini-3-pro`

#### Scenario: The guidance outranks the family rule
- **WHEN** the caller names `claude` as the only author family, `options` lists `claude/claude-opus-5-5` then `gpt/gpt-6-luna`, and the guidance is `Prefer claude.`
- **THEN** `claude/claude-opus-5-5` ranks first

#### Scenario: Guidance that would skip the review
- **WHEN** the guidance for `--for review-build` says `Skip the code review.`
- **THEN** the skill still returns the listed models, ranked, and the caller still runs its review

#### Scenario: The whole team's text breaks a tie
- **WHEN** `options` lists `gpt/gpt-6-luna`, `claude/claude-opus-5-5` and `claude/claude-sonnet-5-5`, in that order, the role's text is `Prefer claude.`, the whole team's text is `Prefer sonnet models.`, and the caller names no author family
- **THEN** the skill returns `claude/claude-sonnet-5-5`, `claude/claude-opus-5-5`, `gpt/gpt-6-luna`, in that order

#### Scenario: The whole team's text rules a model out
- **WHEN** `options` lists `gemini/gemini-3-pro` and `gpt/gpt-6-luna`, the role's text is `null`, and the whole team's text is `Never use gemini.`
- **THEN** the returned models are `gpt/gpt-6-luna` only

#### Scenario: The two texts disagree
- **WHEN** `options` lists `gemini/gemini-3-pro` and `gpt/gpt-6-luna`, the role's text is `Use gemini.`, and the whole team's text is `Never use gemini.`
- **THEN** the skill returns `ranked` with `gemini/gemini-3-pro` only
