# delegate-review Specification

## Purpose
Says what the review skills do when they review a plan or a branch's code: how they pick and rank the reviewer, how they record who reviewed the work, how they set a plan verdict, how they prepare a review, and when a review still covers an archived change.

## Requirements

### Requirement: Review skills distinguish listed models from allowed models

Both review skills SHALL distinguish listed models from allowed models after guidance exclusions. With listed models but none allowed, they SHALL stop, show the guidance and listed models, and ask which listed model to allow for this run. They SHALL offer the subagent step only if a permitted subagent can run. The user's model choice SHALL change exclusions for this run without editing config. Fallbacks SHALL respect the resulting exclusions. Existing discovery-error stops, exit handling and required reviews SHALL remain.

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

The build review skill SHALL rank allowed models by guidance first, families outside every known author family next, and discovery order last. It SHALL pass the reviewing session's own family as `--source-family` for CLI compatibility. Its pull request report SHALL name the author families and reviewer overlap separately from the CLI's single-family `independent` comparison. Independence from the whole author set SHALL require evidence identifying a reviewer family outside that set. Permitted same-family reviews SHALL remain available in a fresh session or subagent.

#### Scenario: Mixed GPT and Claude authors
- **WHEN** GPT and Claude authored a branch, the current session is GPT, and guidance gives no preference among GPT, Gemini and Claude options
- **THEN** Gemini ranks first, the other options retain discovery order, and `--source-family` is `gpt`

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
`lets-review-plan`, `lets-review-build` and `lets-review-pr` SHALL ask what can run with `lets delegate step instructions --for review-plan` or `--for review-build`, and SHALL start the reviewer with `lets delegate step run` and the same `--for` value. None of them SHALL name `lets delegate review`. After exit 0, each SHALL read the stdout report's `outcome`. For `done`, it SHALL read the findings from the report's `findings`; `lets-review-plan` and `lets-review-build` SHALL also read the `Read: <checkout> <head>` line from there. For `failed`, it SHALL record no review, show the user the report's `reason` and the meta file, and stop. Each skill's reviewer prompt SHALL keep its finding format, and SHALL NOT ask the reviewer for a `step-report` block. The prompts of `lets-review-plan` and `lets-review-build` SHALL keep their `Read:` line; `lets-review-pr`'s role prompts ask for none, and this change adds none.

#### Scenario: The skills name the one command
- **WHEN** a reader reads `skills/lets-review-plan/SKILL.md`, `skills/lets-review-build/SKILL.md` and `skills/lets-review-pr/SKILL.md`
- **THEN** the reader finds `lets delegate step instructions --for review-plan` or `--for review-build`, and `lets delegate step run --for`, in each, and does not find `lets delegate review` in any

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
When the plan's trailers name more than one author family, plan review SHALL rank the allowed models by the guidance first, families outside every author family next, and the order the options came in last. It SHALL pass one of the author families as `--source-family`, because the option takes one family. Its pull request report SHALL name every author family, and SHALL say `independent: yes` only when the reviewer's family is outside every author family, whatever the CLI's single-family `independent` value says.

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
