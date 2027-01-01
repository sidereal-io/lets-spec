## ADDED Requirements

### Requirement: A review in a subagent runs the prompt that lets saved
When `lets-review-plan`, `lets-review-build` or `lets-review-pr` runs its review in a subagent, for whatever reason, it SHALL first run `lets delegate step save-prompt` with the `--for` value, the `--name` and the `--prompt-file` of that review, and SHALL give the subagent the prompt in the file that the command names, not its own prompt file. So the subagent gets the instructions that apply to the role, as a session that a resolver starts does. When the command exits non-zero, the skill SHALL show the user its stderr and stop, and SHALL run no subagent. In `lets-review-pr`, this SHALL hold for each examiner and each challenger that runs in a subagent. The read-only rule, the tree check and the guidance exclusions of the subagent path SHALL stay as they are.

#### Scenario: No listed model
- **WHEN** the config names only `subagent`, `team.roles.review-plan.instructions` is `Look for races.`, and `lets-review-plan` reviews the change `fix-x`
- **THEN** the skill runs `lets delegate step save-prompt --for review-plan --name fix-x-plan-review --prompt-file .workspace/fix-x-review-prompt.md`, and the subagent gets the prompt in the file it names, which holds `> Look for races.`

#### Scenario: Every model is refused
- **WHEN** `lets delegate step run --for review-build` exits 3 because the resolver refused every model
- **THEN** `lets-review-build` runs `lets delegate step save-prompt --for review-build`, and gives the subagent the saved prompt

#### Scenario: The user chooses the subagent
- **WHEN** the `lets-choose-model` skill returned `none-allowed`, and the user chose the subagent step
- **THEN** the review skill runs `lets delegate step save-prompt`, starts no session with `lets delegate step run`, and gives the subagent the saved prompt

#### Scenario: The prompt cannot be saved
- **WHEN** `lets delegate step save-prompt` exits 2 because the config is not valid
- **THEN** the review skill shows its stderr, runs no subagent and records no review
