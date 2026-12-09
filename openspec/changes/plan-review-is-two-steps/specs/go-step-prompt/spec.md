## ADDED Requirements

### Requirement: lets go step-prompt prints no review plan prompt
Review plan is the read-only plan reviewer, whose prompt `lets-go` writes as the `lets-review-plan` skill says. `lets go step-prompt --for review-plan` SHALL therefore exit 2 and print nothing on stdout, whatever other flags it gets. Stderr SHALL be one line that names `--for review-plan`, says that review plan has no step prompt, and names the `lets-review-plan` skill as what writes the reviewer's prompt. `lets go step-prompt --help` SHALL still name `review-plan`, and SHALL say that it prints no prompt.

#### Scenario: A review plan prompt is asked for
- **WHEN** the user runs `lets go step-prompt --for review-plan --name lets-go-story --issue 152 --issue-url u --schema lets-standard --route r --questions ask`
- **THEN** it exits 2, stdout is empty, and stderr names `--for review-plan` and `lets-review-plan`

#### Scenario: The help
- **WHEN** the user runs `lets go step-prompt --help`
- **THEN** the output names `review-plan` and says that it prints no prompt

## MODIFIED Requirements

### Requirement: lets go step-prompt prints a walk step's prompt
`lets go step-prompt --for <step>`, where `<step>` is `plan`, `build` or `review-build`, SHALL take `--name <name>`, `--issue <i>`, `--issue-url <issue-url>`, `--schema <schema>`, `--route <route line>` and `--questions <mode>`, each required. `--schema` is the change's schema. It SHALL print the step's prompt on stdout and exit 0. The prompt's first line SHALL be `You run one step of a lets-go run: <step>, for the change <name>.` Its second line SHALL be `Issue: #<i>, <issue-url>. Branch: <name>. Change schema: <schema>. Flow schema: <flow schema>. <route line>`, where `<flow schema>` is the flow's schema, as *The step prompt names the flow's schema* says. Its third line SHALL be ``Key: `<i>` ``: the item's key as `--issue` gives it, alone in a code span, with no `#` in front, so the step can run `lets backlog` commands with it. Its sections SHALL follow in this order: `## What to run`, then `## Stack` when the story is stacked, then `## Writing`, `## Questions` and `## The report`. `## What to run` SHALL hold one sentence, ``Invoke the `<skill>` skill for the change `<name>`, for issue #<i>, and stop where it stops.``, where `<skill>` is `lets-plan` for plan, `lets-build` for build and `lets-review-build` for review build. The prompt SHALL name no other skill, and no section of a skill. A plan round that answers a plan review gets the same plan prompt: `lets-plan` finds the waiting review itself.

#### Scenario: The plan prompt
- **WHEN** the user runs `lets go step-prompt --for plan --name lets-go-chore --issue 149 --issue-url https://github.com/o/r/issues/149 --schema lets-minimal --route "Route: lets-minimal, because #149 is a Chore." --questions auto`, in a repository whose `openspec/config.yaml` says `schema: lets-standard`
- **THEN** it exits 0, the first line of stdout is `You run one step of a lets-go run: plan, for the change lets-go-chore.`, the second is `Issue: #149, https://github.com/o/r/issues/149. Branch: lets-go-chore. Change schema: lets-minimal. Flow schema: lets-standard. Route: lets-minimal, because #149 is a Chore.`, and `## What to run` holds only ``Invoke the `lets-plan` skill for the change `lets-go-chore`, for issue #149, and stop where it stops.``

#### Scenario: The build prompt names only lets-build
- **WHEN** the user runs `lets go step-prompt --for build` for a change on `lets-standard`
- **THEN** stdout names `lets-build`, and names neither `lets-review-plan` nor `lets-review-build`

#### Scenario: The review build prompt
- **WHEN** the user runs `lets go step-prompt --for review-build --name lets-go-story --issue 152` with the other required flags
- **THEN** `## What to run` names the `lets-review-build` skill for `lets-go-story` and `#152`, and stdout names no `lets-build`

#### Scenario: The review plan prompt
- **WHEN** the user runs `lets go step-prompt --for review-plan --name lets-go-story --issue 152` with the other required flags
- **THEN** it exits 2, stdout is empty, and stderr names `lets-review-plan`, as *lets go step-prompt prints no review plan prompt* says

#### Scenario: The sections' order
- **WHEN** the user runs `lets go step-prompt --for plan` with the required flags and no stack flags
- **THEN** the `##` headings of stdout are, in order, `## What to run`, `## Writing`, `## Questions` and `## The report`

#### Scenario: The key on its own line
- **WHEN** the user runs `lets go step-prompt --for plan --name acme-thing --issue ACME-12` with the other required flags
- **THEN** the third line of stdout is ``Key: `ACME-12` ``

#### Scenario: A GitHub key
- **WHEN** the user runs `lets go step-prompt --for review-build --name lets-go-story --issue 152` with the other required flags
- **THEN** the third line of stdout is ``Key: `152` ``

### Requirement: The step prompt gives the report rules
For every step but `story`, the prompt's `## The report` section SHALL say to end the final message with one step report: a fenced block tagged `step-report` that holds one YAML mapping. It SHALL show one example each of `outcome: done`, with `evidence`, `outcome: needs-input`, with `questions`, and `outcome: failed`, with `reason`. It SHALL say that a `done` report's evidence lists the commits made, and the pull request when the step opened or changed it. For shape, the first evidence line is `issue #<i>: <title>`, or `epic #<parent>: <title>` followed by a `story #<story>: <title>` line for each story. For a plan round that answered a plan review, the first line is `Plan review: <verdict> for <sha>`. It SHALL say to write the report last, to quote a line that holds `#` or `: `, and to put no other `step-report` block in the message.

#### Scenario: The report section
- **WHEN** the user runs `lets go step-prompt --for plan` with the required flags
- **THEN** `## The report` holds a block tagged `step-report` with each of `outcome: done`, `outcome: needs-input` and `outcome: failed`, and names `Plan review: <verdict> for <sha>`, `issue #<i>: <title>` and `epic #<parent>: <title>`

#### Scenario: The plan round that answers a review
- **WHEN** the user runs `lets go step-prompt --for plan` with the required flags
- **THEN** `## The report` says that a plan round that answered a plan review starts its evidence with `Plan review: <verdict> for <sha>`, and does not say `For review plan`
