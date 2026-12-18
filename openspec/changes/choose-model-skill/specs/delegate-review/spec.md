<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## MODIFIED Requirements

### Requirement: Build review evaluates the complete author family set

The build review skill SHALL rank allowed models with the `lets-choose-model` skill, naming every author family, the test writer's families and the builder's families, as *Build review finds what each family wrote* says. So it ranks by the guidance first, then the four tiers of *choose-model*'s *A code review ranks families by what they wrote*, and the order the options came in last. It SHALL pass the reviewing session's own family as `--source-family` for CLI compatibility. Its pull request report SHALL name the author families and reviewer overlap separately from the CLI's single-family `independent` comparison. Independence from the whole author set SHALL require evidence identifying a reviewer family outside that set. Permitted same-family reviews SHALL remain available in a fresh session or subagent.

#### Scenario: Mixed GPT and Claude authors
- **WHEN** GPT wrote the branch's test commit and Claude wrote its contracts commit and every later commit but the test commit, the current session is GPT, and guidance gives no preference among GPT, Gemini and Claude options
- **THEN** Gemini ranks first, then GPT, then Claude, and `--source-family` is `gpt`

#### Scenario: CLI metadata differs from whole-author independence
- **WHEN** a GPT session reviews a GPT-and-Claude-authored branch through a Claude reviewer and the CLI reports `independent: true`
- **THEN** the pull request report preserves that CLI comparison but reports Claude overlap and independence from all authors as no

### Requirement: Review skills distinguish listed models from allowed models

All three review skills, `lets-review-plan`, `lets-review-build` and `lets-review-pr`, SHALL distinguish listed models from allowed models after guidance exclusions, through the `lets-choose-model` skill's results: `none-listed` when nothing is listed, and `none-allowed` when models are listed but the guidance rules out every one. On `none-allowed`, each SHALL stop, show the skill's question, which shows the guidance and listed models and asks which listed model to allow for this run, and SHALL offer the subagent step only if a permitted subagent can run. The user's model choice SHALL change exclusions for this run without editing config. Fallbacks SHALL respect the resulting exclusions. Existing discovery-error stops, exit handling and required reviews SHALL remain.

#### Scenario: Guidance excludes every listed model
- **WHEN** the resolver lists models but the user's guidance excludes all of them
- **THEN** each skill shows the guidance and listed models, asks which model to allow for this run (or offers a permitted subagent), and waits before resuming selection

#### Scenario: Resolver lists no models
- **WHEN** discovery succeeds with no listed models
- **THEN** the skill takes the existing subagent path subject to guidance exclusions

#### Scenario: Fresh-session models are refused
- **WHEN** a review run with allowed models exits 3
- **THEN** the skill takes the existing subagent path subject to guidance exclusions

#### Scenario: No permitted fallback can run
- **WHEN** discovery lists no models or a review exits 3, and no permitted subagent can run
- **THEN** the skill stops and asks the user, returning `needs-input` in a `lets-go` step so the caller asks

### Requirement: The review skills start their reviewer with lets delegate step
`lets-review-plan`, `lets-review-build` and `lets-review-pr` SHALL ask what can run through the `lets-choose-model` skill, for `--for review-plan` or `--for review-build`, which runs `lets delegate step instructions` with that value, and SHALL start the reviewer with `lets delegate step run` and the same `--for` value. None of them SHALL name `lets delegate review`. After exit 0, each SHALL read the stdout report's `outcome`. For `done`, it SHALL read the findings from the report's `findings`; `lets-review-plan` and `lets-review-build` SHALL also read the `Read: <checkout> <head>` line from there. For `failed`, it SHALL record no review, show the user the report's `reason` and the meta file, and stop. Each skill's reviewer prompt SHALL keep its finding format, and SHALL NOT ask the reviewer for a `step-report` block. The prompts of `lets-review-plan` and `lets-review-build` SHALL keep their `Read:` line; `lets-review-pr`'s role prompts ask for none, and this change adds none.

#### Scenario: The skills name the one command
- **WHEN** a reader reads `skills/lets-review-plan/SKILL.md`, `skills/lets-review-build/SKILL.md` and `skills/lets-review-pr/SKILL.md`
- **THEN** the reader finds the `lets-choose-model` skill, with `--for review-plan` or `--for review-build`, and `lets delegate step run --for`, in each, and does not find `lets delegate review` in any

#### Scenario: A done report
- **WHEN** `lets delegate step run --for review-plan` exits 0 with a `done` report whose `findings` ends with `Read: /r 0123456789abcdef0123456789abcdef01234567`
- **THEN** `lets-review-plan` checks the findings and that `Read:` line, as *Check what the review read* says

#### Scenario: A failed report
- **WHEN** `lets delegate step run --for review-build` exits 0 with a `failed` report whose `reason` says the session changed files outside `.workspace/`
- **THEN** `lets-review-build` records no **Code review**, shows the user that reason and the meta file, and stops

### Requirement: Plan review evaluates the complete author family set
When the plan's trailers name more than one author family, plan review SHALL get its ranked models from the `lets-choose-model` skill, naming every author family, so the allowed models rank by the guidance first, families outside every author family next, and the order the options came in last. It SHALL pass one of the author families as `--source-family`, because the option takes one family. Its pull request report SHALL name every author family, and SHALL say `independent: yes` only when the reviewer's family is outside every author family, whatever the CLI's single-family `independent` value says.

#### Scenario: Mixed GPT and Claude authors
- **WHEN** the plan's trailers name `gpt` and `claude`, and the guidance gives no preference among `gpt`, `gemini` and `claude` options
- **THEN** the `gemini` options rank first, and the other options keep the order they came in

#### Scenario: CLI metadata differs from whole-author independence
- **WHEN** the plan's trailers name `gpt` and `claude`, `--source-family` is `gpt`, a `claude` model reviews, and the meta line says `"independent": true`
- **THEN** the report names both author families and says `independent: no`

## ADDED Requirements

### Requirement: The review skills rank their models with lets-choose-model
`lets-review-plan`, `lets-review-build` and `lets-review-pr` SHALL each get their ranked models from the `lets-choose-model` skill, for `--for review-plan` or `--for review-build`, and SHALL hold no ranking rule of their own. `lets-review-plan` SHALL name its author families only, so its order is the one it had: the guidance, then families outside every author family, then the option order. `lets-review-pr` SHALL name its known implementer families, and SHALL pass each implementer value it gathered, from captured PR provenance notes and from `Co-Authored-By` trailers, unchanged as an author model, such as `Claude Opus 5.5`, and no test writer's or builder's family. The `lets-choose-model` skill matches a value to a listed model only when the identity is clear, so `lets-review-pr` SHALL run no discovery and no matching of its own, and its order is the one it had: the guidance, then models outside the known exact-model set, then outside the known-family set, then the option order. Each skill SHALL act on the skill's result:

- `ranked`: run the reviewer with one `--model` per ranked model, best first.
- `none-listed`: take the skill's subagent fallback, as it does today.
- `none-allowed`: show the user the skill's question, and offer the subagent fallback too when a permitted subagent can run. In a `lets-go` step, end with `needs-input` instead; the resumed step finds the user's answer in its prompt's `## Answers` section. When the user chose the subagent fallback, take it, and do not ask the skill again. Otherwise ask the skill again with the model the user allowed. When that answer names no listed model, the skill returns `none-allowed` again: outside a `lets-go` step, show its new question; in a resumed `lets-go` step, end with a `failed` report whose reason names the rejected answer and the listed models, and do not ask the question again. The answer, an allowed model or the subagent fallback, SHALL hold for every round of the review in this run, so a round after `REVISE` passes it again and does not ask again. In `lets-review-pr`, it SHALL hold for every role of that `--for` value in this review.
- `failed`: show the user the stderr, and stop.

#### Scenario: Each review skill names the skill
- **WHEN** a reader reads `skills/lets-review-plan/SKILL.md`, `skills/lets-review-build/SKILL.md` and `skills/lets-review-pr/SKILL.md`
- **THEN** each names the `lets-choose-model` skill where it picks its models, and none holds `then the order the options came in` or `then outside the known-family set`

#### Scenario: A plan review keeps its order
- **WHEN** the plan's trailers name `gpt` and `claude`, `options` lists `claude/claude-opus-5-5`, `gpt/gpt-6-luna` and `gemini/gemini-3-pro`, in that order, and the guidance is `null`
- **THEN** `lets-review-plan` runs the reviewer with `--model gemini/gemini-3-pro --model claude/claude-opus-5-5 --model gpt/gpt-6-luna`

#### Scenario: A collaborator review keeps its order
- **WHEN** the pull request's trailers name `Claude Opus 5.5`, which `lets-review-pr` passes unchanged to the `lets-choose-model` skill, and `options` lists `claude/claude-opus-5-5`, `claude/claude-sonnet-5-5` and `gpt/gpt-6-luna`, in that order, with guidance `null`
- **THEN** `lets-review-pr` runs each role with `--model gpt/gpt-6-luna --model claude/claude-sonnet-5-5 --model claude/claude-opus-5-5`

#### Scenario: A collaborator review when the guidance allows no listed model
- **WHEN** `lets-review-pr`'s guidance for `--for review-build` rules out every listed model
- **THEN** `lets-review-pr` shows the user the guidance and the listed models, asks which listed model to allow for this run, offers its subagent fallback when a permitted subagent can run, and starts no role session before the answer

#### Scenario: The allowed model serves every role
- **WHEN** the user allowed `gpt/gpt-6-luna` for `lets-review-pr`'s `--for review-build`, and the review runs the examiner, then the challenger
- **THEN** both roles run with `--model gpt/gpt-6-luna`, and the user is asked once

#### Scenario: A resumed review step in a lets-go run
- **WHEN** `lets-review-plan` ended a `lets-go` step with `needs-input` on `none-allowed`, and the resumed step's prompt answers that question with `gpt/gpt-6-luna` under `## Answers`
- **THEN** the resumed step asks the `lets-choose-model` skill again with `gpt/gpt-6-luna` as the allowed model, and does not ask the question again

#### Scenario: A resumed review step chooses the subagent
- **WHEN** `lets-review-plan` ended a `lets-go` step with `needs-input` on `none-allowed`, a permitted subagent can run, and the resumed step's prompt answers that question with the subagent step under `## Answers`
- **THEN** the resumed step takes the subagent step, and does not ask the `lets-choose-model` skill again

#### Scenario: A later round of the same review
- **WHEN** a resumed `lets-review-plan` step ran round 1 with `gpt/gpt-6-luna`, the model its `## Answers` allowed after `none-allowed`, and round 1's verdict is `REVISE`
- **THEN** round 2 asks the `lets-choose-model` skill again with `gpt/gpt-6-luna` as the allowed model, and the step does not end with `needs-input` for that question

#### Scenario: A resumed review step's answer names no listed model
- **WHEN** `options` lists `gpt/gpt-6-luna` only, `lets-review-plan` ended a `lets-go` step with `needs-input` on `none-allowed`, and the resumed step's prompt answers that question with `claude/claude-opus-5-5` under `## Answers`
- **THEN** the resumed step ends with a `failed` report whose reason names `claude/claude-opus-5-5` and `gpt/gpt-6-luna`, and its report holds no question

### Requirement: Build review finds what each family wrote
`lets-review-build` SHALL read, for each commit in `<base>..HEAD` other than a merge commit, oldest first in topological order, its subject, its `Lets-Step` trailers and the families its `Co-Authored-By` trailers name, from the message's trailer block only, with folded trailers unfolded and no value split on a comma. A `Co-Authored-By` value SHALL name a family as plan review's does: a whole value of `<family>` or `<family>/<model>`, where `<family>` is `gpt`, `claude` or `gemini`, names `<family>`, and a value of another form that names a family, such as `Claude Opus 5.5 <noreply@anthropic.com>`, names that family. A value that names no family, such as a person's name and email, SHALL name none and be ignored. A commit with no `Co-Authored-By` trailer that names a family SHALL keep today's rule: its author is this session's family when this session wrote it, and otherwise the skill asks the user. From these commits:

- The author families SHALL be every family any commit names.
- A test commit SHALL be a commit whose trailers hold `Lets-Step: test`. The test writer's families SHALL be the families the test commits name.
- A dispute round's commit SHALL be a commit whose subject starts `test:`, that is not a test commit, and whose `Co-Authored-By` trailers name at least one family, and only test writer's families. It SHALL count as neither a test commit nor the builder's. A dispute round run on a family that is not a test writer's family names no test writer's family, so its commit SHALL count as the builder's: a known limitation that ranks that family lower than it needs.
- The builder's commits SHALL be the earliest commit, in that order, whose trailers hold `Lets-Step: build-contracts`, and every later commit that is neither a test commit nor a dispute round's commit. With no such commit, they SHALL be every commit that is neither. The builder's families SHALL be the families the builder's commits name.

The skill SHALL change no commit, and SHALL write no family to any commit: it reads only what the commits carry.

#### Scenario: A branch from the standard flow
- **WHEN** commit `a1` (`docs: propose`) names `claude`, contracts commit `b2` carries `Lets-Step: build-contracts` and names `claude`, test commit `c3` carries `Lets-Step: test` and names `gpt`, and `d4` (`feat: export`) names `claude`
- **THEN** the author families are `claude` and `gpt`, the test writer's family is `gpt`, and the builder's family is `claude`

#### Scenario: A family seen only before the contracts commit
- **WHEN** `a1` (`docs: propose`) names `gemini`, contracts commit `b2` names `claude`, test commit `c3` names `gpt`, and `d4` names `claude`
- **THEN** `gemini` is an author family but neither the test writer's family nor the builder's

#### Scenario: A dispute round's commit
- **WHEN** test commit `c3` names `gpt`, and a later commit `e5` (`test: keep the CSV header check`) names only `gpt` and carries no `Lets-Step: test`
- **THEN** `e5` is not the builder's, and `gpt` is not a builder's family

#### Scenario: A dispute round's commit with a person as co-author
- **WHEN** test commit `c3` names `gpt`, and a later commit `e5` (`test: keep the CSV header check`) carries `Co-Authored-By: Doe, Jane <jane@example.com>` and `Co-Authored-By: gpt/gpt-6-luna`
- **THEN** `e5` is a dispute round's commit, and the person's trailer names no family

#### Scenario: A dispute round run on a third family
- **WHEN** test commit `c3` names `gpt`, the builder's commits name `claude`, and a later commit `e5` (`test: keep the CSV header check`) names only `gemini`
- **THEN** `e5` is the builder's, and `gemini` is a builder's family

#### Scenario: A `test:` commit with no family
- **WHEN** test commit `c3` names `gpt`, and a later commit `e5` (`test: keep the CSV header check`) has no `Co-Authored-By` trailer, and this session did not write it
- **THEN** the skill asks the user who wrote `e5`, `e5` is not a dispute round's commit, and the family the user names is a builder's family

#### Scenario: The builder changes a test as the user allowed
- **WHEN** test commit `c3` names `gpt`, and a later commit `f6` (`test: loosen the date check`) names `claude`
- **THEN** `f6` is the builder's, and `claude` is a builder's family

#### Scenario: No test commit
- **WHEN** no commit carries `Lets-Step: test`, and every commit names `claude`
- **THEN** the test writer's families are none, and the builder's family is `claude`

#### Scenario: No contracts commit
- **WHEN** no commit carries `Lets-Step: build-contracts`, `a1` names `gemini`, test commit `c3` names `gpt`, and `d4` names `claude`
- **THEN** the builder's families are `gemini` and `claude`

### Requirement: Code review records the reviewer's tier
The **Code review** section SHALL hold one line `Reviewer's tier: <tier>`, where `<tier>` is the tier that `lets-choose-model`'s result gave the family that answered: `no commit on the branch`, `plan author only`, `the test writer's family` or `the builder's family`. `lets-review-build` reads it from the family tiers that every result but `failed` carries, whether a ranked model or a subagent answered, and a family that the result does not name is in the tier `no commit on the branch`. After the subagent step, when the tool's own output does not identify the family, `<tier>` SHALL be `not evidenced`. The report SHALL say `independent: yes` only when the reviewer's family is evidenced and wrote no commit on the branch, so only with the tier `no commit on the branch`, whatever the CLI's `independent` value says.

#### Scenario: A third family reviews
- **WHEN** the reviewer is `gemini/gemini-3-pro`, and no commit on the branch names `gemini`
- **THEN** the section holds `Reviewer's tier: no commit on the branch` and says `independent: yes`

#### Scenario: The test writer's family reviews
- **WHEN** only `claude` and `gpt` models can run, `gpt` wrote the test commit and `claude` the code, and `gpt/gpt-6-luna` reviews
- **THEN** the section holds `Reviewer's tier: the test writer's family` and says `independent: no`

#### Scenario: A subagent of a family outside the ranked models reviews
- **WHEN** the `lets-choose-model` skill returned `none-listed` with `claude` in the tier `the builder's family` and `gpt` in `the test writer's family`, and the subagent step's tool output names `gemini` as the family that answered
- **THEN** the section holds `Reviewer's tier: no commit on the branch` and says `independent: yes`

#### Scenario: A subagent of unknown family reviews
- **WHEN** the review ran in the subagent step, and the tool's output names no family
- **THEN** the section holds `Reviewer's tier: not evidenced` and says `independent: no`
