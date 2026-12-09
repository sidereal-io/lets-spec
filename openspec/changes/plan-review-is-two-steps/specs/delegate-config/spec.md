## MODIFIED Requirements

### Requirement: The README explains every guidance key
The README's *Set up delegation* section SHALL hold one table with one row for each guidance key `lets` reads, and no other row. Each row SHALL name the key, the session it steers, the `lets delegate` command and `--for` value that read it, the skill that runs that command, and a sensible value. The section SHALL say that guidance only ranks and filters the listed models, and never changes a skill's steps. It SHALL also say that `delegate.plan` steers every plan round, including the round that answers the plan reviewer's findings, and that the review build step's own session takes `delegate.build` only until `lets-go` starts the code reviewer itself, as story #355 plans. The project's Node tests SHALL fail when the table lacks a row for a key that a `--for` value of `lets delegate step instructions` reads, or holds a row for a key that none reads, and the failure SHALL name the key.

#### Scenario: A row per key
- **WHEN** a reader reads the README's *Set up delegation* section
- **THEN** the reader finds one table with rows for `delegate.shape`, `delegate.plan`, `delegate.review-plan`, `delegate.build`, `delegate.review-build` and `delegate.story`, and the sentence that guidance only ranks and filters the listed models

#### Scenario: The rows that share a step
- **WHEN** a reader reads the rows for `delegate.plan` and `delegate.review-plan`
- **THEN** the row for `delegate.plan` names the plan step's session and the round that answers the plan reviewer's findings, and does not name a review plan step's own session, and the row for `delegate.review-plan` names the read-only plan reviewer, `lets delegate step instructions --for review-plan`, `lets-go` and `lets-review-plan`

#### Scenario: The shared rows say the rule is temporary
- **WHEN** a reader reads the README's *Set up delegation* section
- **THEN** the reader finds that the review build step's own session takes `delegate.build` until `lets-go` starts the code reviewer itself, and does not find that a review plan step's own session takes `delegate.plan`

#### Scenario: A missing row
- **WHEN** the README's guidance table has no row for `delegate.story`
- **THEN** `pnpm test` fails, and the failure names `delegate.story`

#### Scenario: A row for a key lets does not read
- **WHEN** the README's guidance table has a row for `delegate.review.code`
- **THEN** `pnpm test` fails, and the failure names `delegate.review.code`

### Requirement: The help and the resolvers guide point to the table
`lets delegate --help` SHALL show a config example that holds `version: 4` and guidance under the new keys. It SHALL say, in one sentence, that `delegate.review-plan` steers the plan reviewer and `delegate.plan` every plan round, while the review build step's own session takes `delegate.build` and its code reviewer `delegate.review-build`. It SHALL point to the README's *Set up delegation* section for the full table. The *The step's guidance* section of `docs/resolvers.md` SHALL say the same in one sentence, and link to that section.

#### Scenario: The delegate help
- **WHEN** the user runs `lets delegate --help`
- **THEN** the output contains `version: 4`, `delegate.review-plan`, `delegate.plan`, `delegate.review-build`, `delegate.build` and `Set up delegation`, and does not contain `delegate.step`, `delegate.<strategy>` or `review plan step's own session`

#### Scenario: The resolvers guide
- **WHEN** a reader reads *The step's guidance* in `docs/resolvers.md`
- **THEN** the reader finds `delegate.review-plan` and `delegate.plan`, and a link to `../README.md#set-up-delegation`, and does not find `delegate.step.` or `review plan step's own`
