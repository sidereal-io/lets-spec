## ADDED Requirements

### Requirement: The README's guidance table explains every key
The README's *Set up delegation* section SHALL hold one table with one row for each guidance key `lets` reads, and no other row. Each row SHALL name the key, the session it steers, the `lets delegate` command and `--for` value that read it, the skill that runs that command, and a sensible value. The section SHALL say that guidance only ranks and filters the listed models, and never changes a skill's steps. It SHALL also say that the review plan step's own session takes `delegate.plan` and the review build step's own session takes `delegate.build`, so one value of each key serves both sessions, and it SHALL give no end date for that rule. The project's Node tests SHALL fail when the table lacks a row for a key that a `--for` value of `lets delegate step instructions` reads, or holds a row for a key that none reads, and the failure SHALL name the key.

#### Scenario: A row per key
- **WHEN** a reader reads the README's *Set up delegation* section
- **THEN** the reader finds one table with rows for `delegate.shape`, `delegate.plan`, `delegate.review-plan`, `delegate.build`, `delegate.review-build` and `delegate.story`, and the sentence that guidance only ranks and filters the listed models

#### Scenario: The rows that share a step
- **WHEN** a reader reads the rows for `delegate.plan` and `delegate.review-plan`
- **THEN** the row for `delegate.plan` names the plan step's session and the review plan step's session, and the row for `delegate.review-plan` names the read-only plan reviewer, `lets delegate step instructions --for review-plan` and `lets-review-plan`

#### Scenario: The shared rows say one value serves both sessions
- **WHEN** a reader reads the README's *Set up delegation* section
- **THEN** the reader finds that the review plan step's own session takes `delegate.plan`, and the review build step's own session takes `delegate.build`, so one value of each serves both sessions, and the section does not contain "only until", "Until then" or "#354"

#### Scenario: A missing row
- **WHEN** the README's guidance table has no row for `delegate.story`
- **THEN** `pnpm test` fails, and the failure names `delegate.story`

#### Scenario: A row for a key lets does not read
- **WHEN** the README's guidance table has a row for `delegate.review.code`
- **THEN** `pnpm test` fails, and the failure names `delegate.review.code`

## REMOVED Requirements

### Requirement: The README explains every guidance key
**Reason**: Replaced by *The README's guidance table explains every key*. Stories #354 and #355 were closed as not planned, so a review step's own session keeps taking `delegate.plan` or `delegate.build`, and the README no longer gives an end date for that rule. OpenSpec refuses a MODIFIED requirement that renames a scenario, so the requirement moves under a new name, as in the archived change retire-handoff. Apart from the end date, the rule is unchanged: its scenario *The shared rows say the rule is temporary* is now *The shared rows say one value serves both sessions*, and its other four scenarios are unchanged.
**Migration**: None. The keys, the `--for` values and the table rows stay as they are. Choose one value of `delegate.plan`, and one of `delegate.build`, for both sessions that each steers.
