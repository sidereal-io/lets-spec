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

## ADDED Requirements

### Requirement: The review skills rank their models with lets-choose-model
`lets-review-plan`, `lets-review-build` and `lets-review-pr` SHALL each get their ranked models from the `lets-choose-model` skill, for `--for review-plan` or `--for review-build`, and SHALL hold no ranking rule of their own. `lets-review-plan` SHALL name its author families only, so its order is the one it had: the guidance, then families outside every author family, then the option order. `lets-review-pr` SHALL name its known implementer families and exact implementer models, and no test writer's or builder's family, so its order is the one it had: the guidance, then models outside the known exact-model set, then outside the known-family set, then the option order. Each skill SHALL act on the skill's result:

- `ranked`: run the reviewer with one `--model` per ranked model, best first.
- `none-listed`: take the skill's subagent fallback, as it does today.
- `none-allowed`: show the user the skill's question, and offer the subagent fallback too when a permitted subagent can run. In a `lets-go` step, end with `needs-input` instead. Then ask the skill again with the model the user allowed.
- `failed`: show the user the stderr, and stop.

#### Scenario: Each review skill names the skill
- **WHEN** a reader reads `skills/lets-review-plan/SKILL.md`, `skills/lets-review-build/SKILL.md` and `skills/lets-review-pr/SKILL.md`
- **THEN** each names the `lets-choose-model` skill where it picks its models, and none holds `then the order the options came in` or `then outside the known-family set`

#### Scenario: A plan review keeps its order
- **WHEN** the plan's trailers name `gpt` and `claude`, `options` lists `claude/claude-opus-5-5`, `gpt/gpt-6-luna` and `gemini/gemini-3-pro`, in that order, and the guidance is `null`
- **THEN** `lets-review-plan` runs the reviewer with `--model gemini/gemini-3-pro --model claude/claude-opus-5-5 --model gpt/gpt-6-luna`

#### Scenario: A collaborator review keeps its order
- **WHEN** the pull request's trailers name `Claude Opus 5.5`, matched to `claude/claude-opus-5-5`, and `options` lists `claude/claude-opus-5-5`, `claude/claude-sonnet-5-5` and `gpt/gpt-6-luna`, in that order, with guidance `null`
- **THEN** `lets-review-pr` runs each role with `--model gpt/gpt-6-luna --model claude/claude-sonnet-5-5 --model claude/claude-opus-5-5`

#### Scenario: A collaborator review when the guidance allows no listed model
- **WHEN** `lets-review-pr`'s guidance for `--for review-build` rules out every listed model
- **THEN** `lets-review-pr` shows the user the guidance and the listed models, asks which listed model to allow for this run, and starts no role session before the answer

### Requirement: Build review finds what each family wrote
`lets-review-build` SHALL read, for each commit in `<base>..HEAD` other than a merge commit, its subject, its `Lets-Step` trailers and the families its `Co-Authored-By` trailers name, from the message's trailer block only. A commit with no `Co-Authored-By` trailer that names a family SHALL keep today's rule: its author is this session's family when this session wrote it, and otherwise the skill asks the user. From these commits:

- The author families SHALL be every family any commit names.
- A test commit SHALL be a commit whose trailers hold `Lets-Step: test`. The test writer's families SHALL be the families the test commits name.
- A dispute round's commit SHALL be a commit whose subject starts `test:`, that is not a test commit, and whose `Co-Authored-By` trailers name only test writer's families. It SHALL count as neither a test commit nor the builder's.
- The builder's commits SHALL be the earliest commit whose trailers hold `Lets-Step: build-contracts`, and every later commit that is neither a test commit nor a dispute round's commit. With no such commit, they SHALL be every commit that is neither. The builder's families SHALL be the families the builder's commits name.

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
The **Code review** section SHALL hold one line `Reviewer's tier: <tier>`, where `<tier>` is the tier that `lets-choose-model` returned for the family that answered: `no commit on the branch`, `plan author only`, `the test writer's family` or `the builder's family`. After the subagent step, when the tool's own output does not identify the family, `<tier>` SHALL be `not evidenced`. The report SHALL say `independent: yes` only when the reviewer's family is evidenced and wrote no commit on the branch, so only with the tier `no commit on the branch`, whatever the CLI's `independent` value says.

#### Scenario: A third family reviews
- **WHEN** the reviewer is `gemini/gemini-3-pro`, and no commit on the branch names `gemini`
- **THEN** the section holds `Reviewer's tier: no commit on the branch` and says `independent: yes`

#### Scenario: The test writer's family reviews
- **WHEN** only `claude` and `gpt` models can run, `gpt` wrote the test commit and `claude` the code, and `gpt/gpt-6-luna` reviews
- **THEN** the section holds `Reviewer's tier: the test writer's family` and says `independent: no`

#### Scenario: A subagent of unknown family reviews
- **WHEN** the review ran in the subagent step, and the tool's output names no family
- **THEN** the section holds `Reviewer's tier: not evidenced` and says `independent: no`
