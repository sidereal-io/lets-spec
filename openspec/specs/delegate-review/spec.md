# delegate-review Specification

## Purpose
Says what the review skills do when they review a plan or a branch's code: how they pick and rank the reviewer, how they record who reviewed the work, how they set a plan verdict, how they prepare a review, and when a review still covers an archived change.

## Requirements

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

### Requirement: Build review evaluates the complete author family set

The build review skill SHALL rank allowed models with the `lets-choose-model` skill, naming every author family, the test writer's families and the builder's families, as *Build review finds what each family wrote* says. So it ranks by the guidance first, then the four tiers of *choose-model*'s *A code review ranks families by what they wrote*, and the order the options came in last. It SHALL pass the reviewing session's own family as `--source-family` for CLI compatibility. Its pull request report SHALL name the author families and reviewer overlap separately from the CLI's single-family `independent` comparison. Independence from the whole author set SHALL require evidence identifying a reviewer family outside that set. Permitted same-family reviews SHALL remain available in a fresh session or subagent.

#### Scenario: Mixed GPT and Claude authors
- **WHEN** GPT wrote the branch's test commit and Claude wrote its contracts commit and every later commit but the test commit, the current session is GPT, and guidance gives no preference among GPT, Gemini and Claude options
- **THEN** Gemini ranks first, then GPT, then Claude, and `--source-family` is `gpt`

#### Scenario: CLI metadata differs from whole-author independence
- **WHEN** a GPT session reviews a GPT-and-Claude-authored branch through a Claude reviewer and the CLI reports `independent: true`
- **THEN** the pull request report preserves that CLI comparison but reports Claude overlap and independence from all authors as no

### Requirement: Review provenance names actual families and missing inputs

Plan review SHALL describe a fallback subagent's identified family consistently with the tool evidence needed for independence. Build review SHALL identify missing `REVIEW.md` specifically without implying that other project instructions were absent.

#### Scenario: Evidenced other-family subagent
- **WHEN** the plan review subagent's tool output identifies a family outside the author's family
- **THEN** the report names that family and describes an other-family subagent with independence supported by that evidence

#### Scenario: Subagent identity lacks evidence
- **WHEN** the subagent tool does not establish another family
- **THEN** the report does not claim independence or invent an evidenced family

#### Scenario: REVIEW.md is absent
- **WHEN** a build review runs without a project REVIEW.md file
- **THEN** its report names REVIEW.md as absent without claiming all project rules were missing

### Requirement: Plan verdicts cover unresolved findings

Plan review SHALL use REVISE when any open Critical or Moderate finding has no listed small, unambiguous fix. It SHALL use APPROVE_WITH_CHANGES when every open finding has such a listed fix, and APPROVE when no finding is open. Suggestions alone SHALL NOT force REVISE: they can be fixed or declined with a reason. Existing rebuttal, fix-commit and two-REVISE rules SHALL be unchanged.

#### Scenario: Moderate finding needs a design decision
- **WHEN** a Moderate finding remains open without a listed small, unambiguous fix
- **THEN** the verdict is REVISE, even with no Critical findings, and the revised plan requires a fresh full review

#### Scenario: All open findings have listed fixes
- **WHEN** every open finding, including any Critical finding, has a listed small, unambiguous fix
- **THEN** the verdict is APPROVE_WITH_CHANGES and completion requires each listed change's valid fix commit in the rebuttals without another review

#### Scenario: No findings remain open
- **WHEN** findings are absent, or each was rebutted under its severity rule or declined as a Suggestion
- **THEN** the verdict is APPROVE

#### Scenario: Only a Suggestion remains
- **WHEN** a Suggestion has no listed small edit and no Critical or Moderate finding remains open
- **THEN** the author can decline it with a one-line reason and complete the review without REVISE

#### Scenario: Critical rebuttal lacks evidence
- **WHEN** a Critical rebuttal lacks contradicting file-and-line evidence and no listed change fixes the finding
- **THEN** the finding remains open, APPROVE is forbidden, and the verdict is REVISE

### Requirement: New plan reviews expose common preparation

Every new plan review SHALL reach author identification before model ranking and effort selection before either command or subagent review. Every review prompt SHALL request ranked findings labeled Critical, Moderate or Suggestion with a concern, scenario and what must be true. The mandatory request for a substantive concern and an unanticipated failure mode SHALL remain limited to OpenSpec changes.

#### Scenario: First review of an OpenSpec change
- **WHEN** the pull request has no Plan review section
- **THEN** the new-review route identifies the author before ranking reviewers and chooses effort before execution

#### Scenario: An earlier review requires a new round
- **WHEN** Check an earlier review calls for a new full review round
- **THEN** the round identifies the author before ranking and selects effort before execution

#### Scenario: Standalone skill or ADR review
- **WHEN** the user requests a standalone skill or ADR review
- **THEN** it uses the same author, effort and finding-format preparation without acquiring OpenSpec-only mandatory concern generation

#### Scenario: Subagent fallback
- **WHEN** the command path cannot run and the skill uses the permitted subagent fallback
- **THEN** the same previously selected effort applies

### Requirement: Archive preserves a covering code review

`lets-review-build`'s *Check an earlier review* SHALL not call a review
stale for this change's archive commit when it moves the change folder into
`openspec/changes/archive/` and its only changes outside `openspec/changes/`
are merges into `openspec/specs/` that match its delta specs as the archive
commit's parent holds them, and each commit after `<head-sha>` that changed
a delta spec is a fix that an item of the **Code review** section names with
`CONFIRMED. Fixed in <commit>:` straight after the item's number, and that
`git show` shows touches nothing but what its finding names. With no such
commit, the delta specs in the parent are the delta specs as they stood at
`<head-sha>`.

#### Scenario: Matching archive
- **WHEN** this change's archive commit moves the change folder into the archive and only merges its delta specs as they stood at `<head-sha>` outside `openspec/changes/`
- **THEN** no new review is required for that commit

#### Scenario: Spec merge as a listed fix left it
- **WHEN** commit `c0de0001`, after `<head-sha>`, changes `openspec/changes/<name>/specs/go-records/spec.md`, the **Code review** section holds the item `1. CONFIRMED. Fixed in c0de0001: the scenario asserts the exit code.`, and the archive commit merges that delta spec as `c0de0001` left it
- **THEN** no new review is required for the archive commit

#### Scenario: Archive includes an unrelated file
- **WHEN** an archive commit also changes a source file and is not a listed fix
- **THEN** a new review is required

#### Scenario: Spec merge differs from the reviewed delta
- **WHEN** no commit after `<head-sha>` changed a delta spec, and an archive commit merges spec text that differs from the delta specs at `<head-sha>`
- **THEN** a new review is required

#### Scenario: Spec merge differs from the delta in the archive's parent
- **WHEN** an archive commit merges spec text that differs from the delta specs in its parent commit
- **THEN** a new review is required

#### Scenario: A delta spec changed by a commit the section does not name
- **WHEN** a commit after `<head-sha>` changes a delta spec, the **Code review** section names it in no item that starts `CONFIRMED. Fixed in <commit>:`, and the archive commit merges the delta spec as that commit left it
- **THEN** a new review is required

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
When the plan's trailers name more than one author family, plan review SHALL get its ranked models from the `lets-choose-model` skill, naming every author family, so the allowed models rank by the guidance first, families outside every author family next, and the order the options came in last. It SHALL pass one of the author families as `--source-family`, because the option takes one family. Its pull request report SHALL name every author family, and SHALL say `independent: yes` only when the reviewer's family is outside every author family, whatever the CLI's single-family `independent` value says.

#### Scenario: Mixed GPT and Claude authors
- **WHEN** the plan's trailers name `gpt` and `claude`, and the guidance gives no preference among `gpt`, `gemini` and `claude` options
- **THEN** the `gemini` options rank first, and the other options keep the order they came in

#### Scenario: CLI metadata differs from whole-author independence
- **WHEN** the plan's trailers name `gpt` and `claude`, `--source-family` is `gpt`, a `claude` model reviews, and the meta line says `"independent": true`
- **THEN** the report names both author families and says `independent: no`

### Requirement: Plan review's Rebuttals list holds one fix item for each required change

The `lets-review-plan` skill SHALL state one form for the **Rebuttals** list of a **Plan review** section, the form that `lets go records` counts. It SHALL state it in its *Rebuttals* section, its *Report* template and its *Check an earlier review* section.

Under `APPROVE_WITH_CHANGES`, the list SHALL hold one numbered fix item for each item of the **Required changes** list, in the same order. Each fix item SHALL have the form `1. Fixed in <commit>: finding <n>, <what changed>`, numbered from 1, with the colon straight after the commit, and SHALL name the finding or findings that its required change fixes. When one commit makes several required changes, each of those fix items SHALL name that commit.

A finding, or part of one, that no required change covers SHALL be rebutted on an unnumbered line after the fix items, as `- Finding <n>, rebutted: <the evidence>.` or `- Finding <n>, rebutted in part (<the part>): <the evidence>.`. Such a line SHALL not start with `- **`, because that ends the list. Every finding SHALL be named by a fix item or by a rebuttal line.

#### Scenario: One commit makes six required changes
- **WHEN** a review has 7 findings and 6 required changes, commit `704b1a5` makes all 6 changes, and the author rebuts finding 5
- **THEN** the skill tells the author to write 6 items numbered 1 to 6, each of the form `1. Fixed in 704b1a5: finding <n>, <what changed>`, in the order of the required changes, then the line `- Finding 5, rebutted: <the evidence>.`

#### Scenario: A required change fixes part of a finding
- **WHEN** a required change fixes the claim in finding 4, and the author rebuts the rest of that finding
- **THEN** the skill tells the author to write a fix item that names finding 4, and the line `- Finding 4, rebutted in part (<the part>): <the evidence>.` after the fix items, not one mixed item such as `4. Fixed in <sha> for the claim. Rebutted for the handler: ...`

#### Scenario: The template shows the form
- **WHEN** an agent reads the *Report* template in `skills/lets-review-plan/SKILL.md`
- **THEN** its **Rebuttals** list shows the item `1. Fixed in <commit>: finding <n>, <what changed>` and the line `- Finding <n>, rebutted: <the evidence>.`, and says that the fix items are counted

### Requirement: Check an earlier review counts fix items as lets go records does

The *Check an earlier review* section of the `lets-review-plan` skill SHALL say that a review under `APPROVE_WITH_CHANGES` is finished only when the **Rebuttals** list holds at least as many fix items as the **Required changes** list holds items, a fix item or a code review fix names each commit after the review that changes the plan, and each fix commit that a fix item names holds up. A fix item SHALL be a numbered item whose text after the number starts `Fixed in <commit>:`. A commit after the review that changes the plan and is named by any line of the **Rebuttals** list, a fix item or not, SHALL not call for a new round. The section SHALL also say that a commit after the review that changes the plan is a fix, and calls for no new round, when the text after the number of an item of the pull request's **Code review** section starts `CONFIRMED. Fixed in <commit>:` for it, whatever paths the commit changes. No other form names such a fix. Such a commit SHALL not count as a fix item of the **Rebuttals** list, and SHALL answer no required change. When the list holds too few fix items, or names such a commit only in a line that is not a fix item, but each required change has a fix commit that holds up, the step SHALL rewrite the list in the form of *Plan review's Rebuttals list holds one fix item for each required change*, and SHALL not run the reviewer again.

#### Scenario: A list of mixed items
- **WHEN** a **Plan review** section says `- **Verdict:** APPROVE_WITH_CHANGES` with 6 required changes, and its **Rebuttals** list holds 3 items that start `Fixed in 704b1a5:`, 3 mixed items such as `4. Fixed in 704b1a5 for the claim. Rebutted for the handler: ...` and one item `5. Rebutted: ...`
- **THEN** a second run of the step finds the review not finished, rewrites the list as 6 fix items, then a `rebutted in part` line for each of the 3 mixed items and a `rebutted` line for finding 5, and does not run the reviewer

#### Scenario: A fix named only in a mixed item
- **WHEN** a **Plan review** section says `- **Verdict:** APPROVE_WITH_CHANGES` with 2 required changes, plan-only commits `aaa1111` and `bbb2222` make them, and its **Rebuttals** list holds `1. Fixed in aaa1111: finding 1, ...` and `2. Fixed in bbb2222 for the claim. Rebutted for the handler: ...`
- **THEN** a second run of the step treats `bbb2222` as a fix, so it runs no new round, finds the review not finished, and rewrites the list as 2 fix items and a `rebutted in part` line

#### Scenario: A list in the counted form
- **WHEN** the **Rebuttals** list holds one fix item for each required change, and each commit they name holds up
- **THEN** a second run of the step says the review is finished and changes nothing

#### Scenario: A code review fix to the plan
- **WHEN** a **Plan review** section says `- **Verdict:** APPROVE` for `7d16565`, a later commit `c0de0001` changes `lets/src/go/records.ts` and `openspec/changes/<name>/specs/go-records/spec.md`, and the **Code review** section holds the item `1. CONFIRMED. Fixed in c0de0001: the scenario asserts the exit code.`
- **THEN** a second run of the step says the review is finished, runs no new round and changes nothing

#### Scenario: A code review fix named in another form
- **WHEN** a **Plan review** section says `- **Verdict:** APPROVE` for `7d16565`, a later commit `c0de0001` changes only `openspec/changes/<name>/design.md`, and the **Code review** section names it only as `1. CONFIRMED, fixed in c0de0001.`
- **THEN** a second run of the step runs a new round

### Requirement: Code review names each fix in the form lets go records reads

The *Report* section of the `lets-review-build` skill SHALL say that each finding in the **Code review** section is a numbered item, and that the item of a CONFIRMED finding fixed in a commit starts, straight after its number, with the text `CONFIRMED. Fixed in <commit>:`. `<commit>` SHALL be the fix commit's hash in 4 to 40 lowercase hexadecimal characters, with no backticks, and the colon SHALL follow it straight away. The section SHALL say why: `lets go records` reads only this form, and a fix to the plan named in any other way makes review plan run a new round.

#### Scenario: The template shows the form
- **WHEN** an agent reads the *Report* section of `skills/lets-review-build/SKILL.md`
- **THEN** it shows a numbered finding item that starts `1. CONFIRMED. Fixed in <commit>: `, and says that `lets go records` reads only that form

#### Scenario: A fix to a delta spec
- **WHEN** review build fixes a CONFIRMED finding in `openspec/changes/<name>/specs/go-records/spec.md` in commit `c0de0001`
- **THEN** the skill tells the author to write an item such as `1. CONFIRMED. Fixed in c0de0001: <file>:<line>, <the defect>`, not `CONFIRMED, fixed in c0de0001.` and not a hash in backticks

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
- A later commit of the test writer, such as one that resolves a dispute about a test, SHALL be a commit whose subject starts `test:`, that is not a test commit, and whose `Co-Authored-By` trailers name at least one family, and only test writer's families. It SHALL count as neither a test commit nor the builder's. When a new session of a family that is not a test writer's family answered the message, its commit names no test writer's family, so it SHALL count as the builder's: a known limitation that ranks that family lower than it needs.
- The builder's commits SHALL be the earliest commit, in that order, whose trailers hold `Lets-Step: build-contracts`, and every later commit that is neither a test commit nor a later commit of the test writer. With no such commit, they SHALL be every commit that is neither. The builder's families SHALL be the families the builder's commits name.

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
- **THEN** `e5` is a later commit of the test writer, and the person's trailer names no family

#### Scenario: A dispute round run on a third family
- **WHEN** test commit `c3` names `gpt`, the builder's commits name `claude`, and a later commit `e5` (`test: keep the CSV header check`) names only `gemini`
- **THEN** `e5` is the builder's, and `gemini` is a builder's family

#### Scenario: A `test:` commit with no family
- **WHEN** test commit `c3` names `gpt`, and a later commit `e5` (`test: keep the CSV header check`) has no `Co-Authored-By` trailer, and this session did not write it
- **THEN** the skill asks the user who wrote `e5`, `e5` is not a later commit of the test writer, and the family the user names is a builder's family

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

### Requirement: Review build runs no code review that lets-go omitted
When the step prompt has a `## Omitted review` section that says that the coordinator omitted the code review, `lets-review-build` SHALL start no reviewer and write no **Code review** section. It SHALL then finish the change as on every flow: it reports test ownership, follows the finishing rules, verifies, archives and marks the pull request ready. An earlier **Code review** section SHALL stay as it is. Only the step prompt omits the review. When a person runs the skill alone, with no such section in its prompt, the flow's schema decides as before, whatever the **Check choices** section of the pull request holds.

#### Scenario: A dependency bump
- **WHEN** the flow is `lets-standard`, every task is ticked, the step prompt's `## Omitted review` section says that the code review is omitted, and the pull request has no **Code review** section
- **THEN** the step starts no session with `--for review-build`, writes the **Test ownership** section, archives the change, and marks the pull request ready with no **Code review** section

#### Scenario: A person runs the skill alone
- **WHEN** the flow is `lets-standard`, the **Check choices** section records the code review as omitted, and a person invokes `lets-review-build` with no step prompt
- **THEN** the skill reviews the branch's code before it finishes the change

### Requirement: Plan review covers a lets-minimal change
`lets-review-plan` SHALL review an OpenSpec change on `lets-minimal` as it reviews one on `lets-standard`. The plan SHALL be the files that the change has among `brainstorm.md`, `proposal.md`, `specs/`, `design.md`, `adr.md` and `tasks.md`, and the decision records that it adds. A file that the change's schema does not have SHALL not be a finding. The checks that read `design.md` or `proposal.md` SHALL apply only when the change has the file. The skill SHALL not say that only a change on `lets-standard` gets a plan review. It SHALL not decide if the review is needed: `lets-go` does.

#### Scenario: A lets-minimal plan
- **WHEN** `lets-go` gives out review plan for a change on `lets-minimal` that has `brainstorm.md`, `specs/go-records/spec.md` and `tasks.md`
- **THEN** the review prompt names those three as the plan and names no `design.md`, and the pull request gets a **Plan review** section

### Requirement: A plan review after the first tick adds a task for what must be built
Once a task of the change is ticked, code can exist for the plan that `lets-review-plan` reviews. When a fix of a finding then changes what must be built, and no unticked task covers it, the skill SHALL say to add an unticked task for it to `tasks.md`, in the commit of the fix. This holds for a revision after `REVISE` and for a required change under `APPROVE_WITH_CHANGES`, whose item SHALL name the task. A fix changes what must be built when the code, the tests or a document outside the plan no longer agrees with the plan after it. A fix that only corrects the text of the plan SHALL add no task. A ticked task SHALL stay ticked.

#### Scenario: A required change to a built requirement
- **WHEN** every task is ticked, the build changed `design.md`, a new round gives `APPROVE_WITH_CHANGES`, and its required change gives a built command another exit code
- **THEN** the item of **Required changes** names the new task, and the fix commit changes the delta spec and adds an unticked task to `tasks.md`, so that `lets go records` maps `review-plan` to `true` and `build` to `false`

#### Scenario: A corrected sentence
- **WHEN** every task is ticked, and the one required change of the new round corrects a file path in `design.md`
- **THEN** the fix commit adds no task, and `lets go records` maps `build` to `true`

### Requirement: The review skills count an archive commit and its exact revert as no change
*Check an earlier review* in `lets-review-plan` SHALL say that the archive commit of the change and its exact revert are no change to the plan, so neither calls for a new round. *Check an earlier review* in `lets-review-build` SHALL say that the archive commit and its exact revert, compared on every path, call for no new review. Both SHALL say that a revert that also changes something else is not exact. `lets go records` applies the same rule, as *An archive commit and its exact revert change no plan* in the `go-records` capability says.

#### Scenario: A reopened plan
- **WHEN** a **Plan review** section says `- **Verdict:** APPROVE` for `7d16565`, a later commit archives the change, `git revert` of that commit follows, and someone runs `lets-review-plan`
- **THEN** the skill says that the review is finished, starts no reviewer and changes nothing

#### Scenario: A reopened change with a code fix
- **WHEN** a **Code review** section covers `9c0ffee`, the change is archived and reverted, and a later commit that no item names changes `lets/src/go/records.ts`
- **THEN** `lets-review-build` reviews the code again because of that commit, not because of the archive commit or its revert

### Requirement: A review step keeps its narrow fixes and sends a message for any other
In a `lets-go` step, `lets-review-plan` and `lets-review-build` SHALL keep the fixes that they make today: a revision of the plan, a listed required change, and a fix commit that changes only what its finding names. Each skill SHALL send a message for a fix in work that a different delegate must change, and SHALL not make that fix itself:

- **A task that a plan review adds after the first ticked task:** the `done` report of `lets-review-plan` holds a message `to: build` that names the task, what it asks for, the finding and the commit.
- **A confirmed finding of the code review whose fix needs more than its finding names:** `lets-review-build` ends with a `needs-input` report with a message `to: build`, or `to: plan` when the plan is wrong. When the reply comes, the commits are rework, so *Check an earlier review* calls for a new review, in a new session.
- **A confirmed finding about a test, helper or fixture of the test writer:** `lets-review-build` sends a message `to: test`, also for a small fix.

Run alone, outside `lets-go`, each skill SHALL act as it did before, but `lets-review-build` SHALL change no test of the test writer: it tells the user.

#### Scenario: A small finding
- **WHEN** the code review finds a wrong exit code, and a change of one line fixes it
- **THEN** the review build step fixes it in its own commit, and sends no message

#### Scenario: A finding that needs rework
- **WHEN** the code review confirms that a command must read a second record, which changes three files and a contract
- **THEN** the review build step commits no fix for it, and ends with a `needs-input` report with one message `to: build` that names the finding, its file and line, and the evidence

#### Scenario: A plan review adds a task after the build
- **WHEN** every task was ticked, and the plan review adds the unticked task 2.4 in commit `1a2b3c4` for finding 1
- **THEN** the step's `done` report holds a message `to: build` that names task 2.4, finding 1 and `1a2b3c4`

#### Scenario: A finding about a test
- **WHEN** the code review confirms that an assertion of the test writer is too loose
- **THEN** the review build step changes no test, and sends a message `to: test`

### Requirement: A review step sends its reviewer only a finding that it cannot settle
Each review step judges the findings of its reviewer. When the evidence in the repository settles a finding, the step SHALL confirm or refute it itself, and give the evidence, as it does today. In a `lets-go` step, when the step does not agree with a finding and the repository does not settle it, it SHALL end with a `needs-input` report with a message `to: review-plan` or `to: review-build` that quotes the finding in full, and gives its doubt as the evidence. A reviewer that ran in a subagent can be gone, and `lets` keeps no report of it, so the message is all that a new session has. So a review whose findings the repository settles starts no more sessions than today.

The answer of the reviewer SHALL be evidence for the step, which then finishes the same review: it is no new round, and the reviewer gives no new verdict. When the step still does not agree, it says so in a message, and the coordinator decides. The record of the review in the pull request SHALL say what the reviewer answered for that finding, which model answered, and if the reviewer's own session continued, from the `model` and the `continued` of the last assignment of that reviewer in `lets go assignments`. When `continued` is not `true`, the answer came from a session that did not make the finding: the step SHALL judge it as evidence only, and SHALL NOT record that the reviewer took its finding back.

This SHALL hold in the session that ran the review and in a new one. When the prompt of a review step holds a `## Messages` section with an answer of the role `review-plan` or `review-build`, the step SHALL look at that first, before it checks for an earlier review. It SHALL read the findings from the file in which the step saved them, `.workspace/<name>-review-raw.md` for a plan review and `.workspace/<name>-code-review-raw.md` for a code review, take the commit that was reviewed from the last line of that file, and start no reviewer. Only when that file is missing, or does not hold the finding that the message is about, SHALL it run a new review. Run alone, outside `lets-go`, the skill SHALL send no message, and SHALL judge the finding itself.

#### Scenario: The repository settles it
- **WHEN** finding 2 says that no test covers an exit code, and `tests/go/records.test.ts` holds that test
- **THEN** the step refutes finding 2 with the file and the line, and sends no message

#### Scenario: The repository does not settle it
- **WHEN** finding 3 says that a T3 thread can lose a message, and nothing in the repository says if that is so
- **THEN** the step ends with a `needs-input` report with a message `to: review-plan` that quotes finding 3 in full, and writes no **Plan review** section yet

#### Scenario: The reviewer takes its finding back
- **WHEN** the reviewer's own session continued, and it answers that finding 3 does not hold
- **THEN** the step marks finding 3 as refuted with the answer as the evidence, the round counter does not change, and no second reviewer starts

#### Scenario: A new session of the review step gets the answer
- **WHEN** the review plan step ran in a command-line tool, sent finding 3 to its reviewer, and a new session of the step gets the answer, with no **Plan review** section in the pull request
- **THEN** the session reads all the findings from `.workspace/<name>-review-raw.md`, starts no reviewer, and writes the **Plan review** section with the findings of that review

#### Scenario: A different session answers for the reviewer
- **WHEN** the reviewer could not continue, and a new session answers that finding 3 does not hold
- **THEN** the step judges finding 3 itself with the answer as evidence, and the record says that a new session answered and does not say that the reviewer took the finding back
