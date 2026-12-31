## MODIFIED Requirements

### Requirement: The README's guidance table explains every key
The README's *Set up delegation* section SHALL explain the `team` section. It SHALL say that a role is a kind of work that `lets` knows, and that a role with no guidance is normal. It SHALL hold one table with one row for each role, and no other row. The first cell of each row SHALL name the key, `team.roles.<role>`. Each row SHALL also name the sessions that the role covers, the skill that starts them, and a sensible selection. The section SHALL say each of these:

- `selection` ranks and filters the models that a resolver lists. The session that starts the delegate reads it before the start.
- `instructions` go into the prompt of the delegate. They also reach a session that a skill starts outside a `lets-go` run, such as a reviewer of `lets-review-pr`. They add to the prompt, and the prompt wins: they never change the steps, the report format, the limits on permissions or a read-only rule.
- `team.default` holds a selection and instructions for each role that has none of its own. For each of the two kinds, the text of the role replaces the text of `team.default`, and `lets` never joins them. So a rule such as `Never use gemini.` in `team.default.selection` does not reach a role with its own selection: write it there too. To keep a role away from `team.default`, write a text for that role, such as `No preference.`
- `lets` merges the two files first. So the text of a role in the user's lets config applies before `team.default` in the repository's lets config. To make a rule hold for every user of a repository, write it for each role in the repository's lets config.
- A preference in `team.default.selection`, such as `Prefer claude.`, also ranks the models of the reviewers and the test writer, before the rule that prefers another family. To keep the review by another family, write a selection for `review-plan`, `review-build` and `test`. An example in the section SHALL hold no such preference in `team.default.selection`; a rule such as `Never use gemini.` is a good example.
- Today `lets-go` uses a selection only to choose models, so a text on the size of the team changes nothing yet.
- `team.limit` sets how many of the delegates that the coordinator starts itself run at the same time. Its value is a whole number of 1 or more, and with no `team.limit` there is no limit. A story run counts once, together with the sessions of its steps and their reviewers, so more sessions than the limit can run. Today the limit changes only an epic run: a story that is ready waits until another story is settled. A story whose child waits for the user's answer keeps its place. `lets` reads the limit before each start, so a change to the file reaches a run that has started. Write a valid value: a bad one ends the epic run, and can fail each story that runs when it starts its next session. When an epic run stops early, a story that waited for a place gets no line, and `lets-go` on the epic again builds it. Each run counts only the delegates that its own coordinator starts, so two runs at the same time can each reach the limit. The repository's limit replaces the user's, also when it is higher.
- Text that every session must read belongs in the `AGENTS.md` or `CLAUDE.md` file of the repository or of the user, because `team.default.instructions` does not reach a role with its own instructions.
- A step has no guidance of its own: its session gets the guidance of its role. The review plan step's own session takes `team.roles.plan`, and the review build step's own session takes `team.roles.build`, so one value of each key serves both sessions. The section SHALL give no end date for that rule.
- `lets go team` prints the text that applies to each role, with its source: `role`, `default` or `none`. The `Team guidance:` line of `lets-go` shows the sources, and the limit when the config sets one. When `lets-go` prints no `Team guidance:` line, `lets` read no guidance, so run `lets go team` after each edit of the file.

The project's Node tests SHALL fail when the table lacks a row for a role that `lets delegate step instructions --for` takes, or holds a row for any other key, and the failure SHALL name the key.

#### Scenario: A row per key
- **WHEN** a reader reads the README's *Set up delegation* section
- **THEN** the reader finds one table with rows for `team.roles.shape`, `team.roles.plan`, `team.roles.review-plan`, `team.roles.build`, `team.roles.test`, `team.roles.review-build` and `team.roles.story`

#### Scenario: What each kind does
- **WHEN** a reader wants the build delegate to use `claude` and to keep functions short
- **THEN** the section shows an example that sets `team.roles.build.selection` and `team.roles.build.instructions`, and says which session reads each text

#### Scenario: A default and a role
- **WHEN** a reader has `Never use gemini.` in `team.default.selection` and `Prefer claude.` in `team.roles.build.selection`, and wants to know if `gemini` can build
- **THEN** the section says that the text of the role replaces the text of `team.default`, so the rule must be written in `team.roles.build.selection` too

#### Scenario: The rows that share a step
- **WHEN** a reader reads the rows for `team.roles.plan` and `team.roles.review-plan`
- **THEN** the row for `team.roles.plan` names the plan step's session and the review plan step's own session, and the row for `team.roles.review-plan` names the read-only plan reviewer and `lets-review-plan`

#### Scenario: The test writer's row
- **WHEN** a reader reads the row for `team.roles.test`
- **THEN** the row names the test writer's session and `lets-go`, and says that `lets` already lists another family's models first

#### Scenario: The shared rows say one value serves both sessions
- **WHEN** a reader reads the README's *Set up delegation* section
- **THEN** the reader finds that the review plan step's own session takes `team.roles.plan`, and the review build step's own session takes `team.roles.build`, so one value of each serves both sessions

#### Scenario: A missing row
- **WHEN** the README's guidance table has no row for `team.roles.story`
- **THEN** `pnpm test` fails, and the failure names `team.roles.story`

#### Scenario: A row for a key lets does not read
- **WHEN** the README's guidance table has a row for `team.roles.security`
- **THEN** `pnpm test` fails, and the failure names `team.roles.security`

#### Scenario: The limit
- **WHEN** a reader wants no more than two stories of an epic to run at the same time
- **THEN** the section shows an example that sets `team.limit: 2`, and says that each of the two can run several sessions
