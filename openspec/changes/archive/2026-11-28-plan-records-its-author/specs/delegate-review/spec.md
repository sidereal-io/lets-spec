## ADDED Requirements

### Requirement: Plan review reads the author's family from the plan step's trailer
When plan review finds the author of an OpenSpec change from its commits' trailers, a `Co-Authored-By` trailer whose whole value is `<family>` or `<family>/<model>`, where `<family>` is `gpt`, `claude` or `gemini`, SHALL name `<family>` as an author. This is the trailer that `lets delegate step run --for plan` asks the plan session to add. A `Co-Authored-By` trailer of any other form that names a family, such as a harness's `Claude Opus 5.5 <noreply@anthropic.com>`, SHALL also name that family as an author, as it does today. Every family that a trailer names on the plan's commits SHALL be an author. A plan commit that carries no such trailer, and that the reviewing session wrote, such as a revision after a REVISE verdict, SHALL make that session's family an author too. When at least one plan commit carries a `Co-Authored-By` trailer that names a family, in either form, a review plan step SHALL NOT take its own family as the author's by fallback, and its report SHALL NOT say that the plan's author was not recorded. Only when no plan commit carries a `Co-Authored-By` trailer that names a family SHALL plan review keep its fallback: a session that cannot ask takes its own family as the author's, and its report says that the plan's author was not recorded.

#### Scenario: A plan written on another family
- **WHEN** the plan's commits carry `Co-Authored-By: gpt/gpt-6-luna`, and the review plan step runs on `claude`
- **THEN** the author's family is `gpt`, a `claude` reviewer counts as another family, and the report does not say the author was not recorded

#### Scenario: Plan rounds on two families
- **WHEN** one plan commit carries `Co-Authored-By: gpt/gpt-6-luna` and a later one carries `Co-Authored-By: claude/claude-opus-5-5`
- **THEN** both `gpt` and `claude` are authors

#### Scenario: The review session revised the plan without a trailer
- **WHEN** the plan's first commits carry `Co-Authored-By: gpt/gpt-6-luna`, and a review plan step on `gemini` revises the plan after a REVISE verdict in a commit with no `Co-Authored-By` trailer
- **THEN** the next round's author families are `gpt` and `gemini`

#### Scenario: A trailer that names only a family
- **WHEN** the plan's commits carry `Co-Authored-By: gemini`
- **THEN** the author's family is `gemini`

#### Scenario: No trailer
- **WHEN** no plan commit carries a `Co-Authored-By` trailer, and the review plan step runs on `claude`
- **THEN** the step takes `claude` as the author's family, and the report says the plan's author was not recorded

### Requirement: Plan review evaluates the complete author family set
When the plan's trailers name more than one author family, plan review SHALL rank the allowed models by the guidance first, families outside every author family next, and the order the options came in last. It SHALL pass one of the author families as `--source-family`, because the option takes one family. Its pull request report SHALL name every author family, and SHALL say `independent: yes` only when the reviewer's family is outside every author family, whatever the CLI's single-family `independent` value says.

#### Scenario: Mixed GPT and Claude authors
- **WHEN** the plan's trailers name `gpt` and `claude`, and the guidance gives no preference among `gpt`, `gemini` and `claude` options
- **THEN** the `gemini` options rank first, and the other options keep the order they came in

#### Scenario: CLI metadata differs from whole-author independence
- **WHEN** the plan's trailers name `gpt` and `claude`, `--source-family` is `gpt`, a `claude` model reviews, and the meta line says `"independent": true`
- **THEN** the report names both author families and says `independent: no`
