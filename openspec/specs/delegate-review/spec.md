# delegate-review Specification

## Purpose
Says what `lets delegate review run` records about a finished review, so a skill can report who reviewed the work and what the review was for.

## Requirements

### Requirement: The review record says what the review was for
When `lets delegate review run` exits 0, the JSON line it prints on stderr SHALL hold `for`, the intent that `--for` gives, as its first field. The line SHALL still hold `resolver`, `family`, `model`, `independent`, `handle`, `gitClean` and `durationSeconds`.

#### Scenario: A code review
- **WHEN** a resolver answers a run, and the user runs `lets delegate review run --for review-build`
- **THEN** the command exits 0, and its stderr ends with one JSON line that starts `{"for":"review-build",` and holds `resolver`, `family`, `model`, `independent`, `handle`, `gitClean` and `durationSeconds`

#### Scenario: A plan review
- **WHEN** a resolver answers a run, and the user runs `lets delegate review run --for review-plan`
- **THEN** the command exits 0, and its stderr ends with one JSON line that starts `{"for":"review-plan",` and holds `resolver`, `family`, `model`, `independent`, `handle`, `gitClean` and `durationSeconds`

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
are merges into `openspec/specs/` that match its delta specs as they stood
at `<head-sha>`.

#### Scenario: Matching archive
- **WHEN** this change's archive commit moves the change folder into the archive and only merges its delta specs as they stood at `<head-sha>` outside `openspec/changes/`
- **THEN** no new review is required for that commit

#### Scenario: Archive includes an unrelated file
- **WHEN** an archive commit also changes a source file and is not a listed fix
- **THEN** a new review is required

#### Scenario: Spec merge differs from the reviewed delta
- **WHEN** an archive commit merges spec text that differs from the delta specs at `<head-sha>`
- **THEN** a new review is required

### Requirement: The review record names the checkout and commit the session read
When `lets delegate review run` exits 0, its JSON line on stderr SHALL hold `checkout` and `commit`, for every resolver that runs a review:
- `checkout` SHALL be the absolute path of the top level of the git checkout the session ran in, as the resolver reports it.
- `commit` SHALL be the full hash at that checkout's `HEAD`, read after the session ended.

When `lets` cannot tell the checkout, or cannot read its `HEAD`, the field SHALL be `null`, and the command SHALL still exit 0 and print the final message.

#### Scenario: A review through the cli resolver
- **WHEN** the config's `delegate.resolvers` is `[cli]`, the user runs `lets delegate review run --for review-build` with every required option in the checkout `/r`, and `/r`'s `HEAD` is `0123456789abcdef0123456789abcdef01234567` when the session ends
- **THEN** the command exits 0, and its JSON line has `"checkout":"/r"` and `"commit":"0123456789abcdef0123456789abcdef01234567"`

#### Scenario: A reviewer that commits
- **WHEN** a resolver answers a review in `/r`, whose `HEAD` is `aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa` when the command starts, and the session makes the commit `bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb` and leaves the tree clean
- **THEN** the command exits 0, and its JSON line has `"commit":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"`

#### Scenario: The checkout's HEAD cannot be read
- **WHEN** a resolver answers a review and reports the checkout `/gone`, where `git rev-parse HEAD` fails
- **THEN** the command exits 0, prints the final message, and its JSON line has `"checkout":"/gone"` and `"commit":null`

### Requirement: A review has time to finish
`lets delegate review run` SHALL give the session 30 minutes at effort `low` and `medium`, and 45 minutes at effort `high`, unless `--timeout-minutes` gives another whole number of minutes. This SHALL hold for every resolver. When the session has not finished in that time, the command SHALL exit 6.

#### Scenario: A medium review
- **WHEN** the user runs `lets delegate review run --effort medium` with every other required option, and no `--timeout-minutes`
- **THEN** the resolver is given 30 minutes

#### Scenario: A low review
- **WHEN** the user runs `lets delegate review run --effort low` with no `--timeout-minutes`
- **THEN** the resolver is given 30 minutes

#### Scenario: A high review
- **WHEN** the user runs `lets delegate review run --effort high` with no `--timeout-minutes`
- **THEN** the resolver is given 45 minutes

#### Scenario: The user sets the limit
- **WHEN** the user runs `lets delegate review run --effort medium --timeout-minutes 7`
- **THEN** the resolver is given 7 minutes

#### Scenario: The session runs past the limit
- **WHEN** the user runs `lets delegate review run --effort medium` with no `--timeout-minutes`
- **AND** the session has not finished after 30 minutes
- **THEN** the command exits 6, stdout is empty, and stderr says that no result came in time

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
