## ADDED Requirements

### Requirement: Plan review reads the author's family from the plan step's trailer
When plan review finds the author of an OpenSpec change from its commits' trailers, a `Co-Authored-By` trailer whose whole value is `<family>` or `<family>/<model>`, where `<family>` is `gpt`, `claude` or `gemini`, SHALL name `<family>` as an author. This is the trailer that `lets delegate step run --for plan` asks the plan session to add. Every family that such a trailer names on the plan's commits SHALL be an author. When at least one plan commit carries a `Co-Authored-By` trailer that names a family, a review plan step SHALL NOT take its own family as the author's, and its report SHALL NOT say that the plan's author was not recorded. When no plan commit carries such a trailer, plan review SHALL keep its fallback: a session that cannot ask takes its own family as the author's, and its report says that the plan's author was not recorded.

#### Scenario: A plan written on another family
- **WHEN** the plan's commits carry `Co-Authored-By: gpt/gpt-6-luna`, and the review plan step runs on `claude`
- **THEN** the author's family is `gpt`, a `claude` reviewer counts as another family, and the report does not say the author was not recorded

#### Scenario: Plan rounds on two families
- **WHEN** one plan commit carries `Co-Authored-By: gpt/gpt-6-luna` and a later one carries `Co-Authored-By: claude/claude-opus-5-5`
- **THEN** both `gpt` and `claude` are authors

#### Scenario: A trailer that names only a family
- **WHEN** the plan's commits carry `Co-Authored-By: gemini`
- **THEN** the author's family is `gemini`

#### Scenario: No trailer
- **WHEN** no plan commit carries a `Co-Authored-By` trailer, and the review plan step runs on `claude`
- **THEN** the step takes `claude` as the author's family, and the report says the plan's author was not recorded
