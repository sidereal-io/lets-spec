## ADDED Requirements

### Requirement: A review build prompt says when the code review is omitted
`lets go step-prompt --for review-build` SHALL take `--omit-code-review`, a flag with no value, which is optional. With it, the prompt SHALL hold a `## Omitted review` section that says three things: the coordinator omitted the code review of this change; the **Check choices** section of the pull request holds the reason; and the step runs no code review and finishes the change. Without the flag, the prompt SHALL hold no `## Omitted review` section. Every other value of `--for` SHALL refuse the flag, as *lets go step-prompt rejects flags that do not fit the step* says. `lets go step-prompt --help` SHALL name the flag.

#### Scenario: An omitted code review
- **WHEN** the user runs `lets go step-prompt --for review-build --omit-code-review` with the required flags
- **THEN** it exits 0, the `##` headings of stdout are, in order, `## What to run`, `## Omitted review`, `## Writing`, `## Questions` and `## The report`, and the `## Omitted review` section names `Check choices` and says to run no code review

#### Scenario: A code review that runs
- **WHEN** the user runs `lets go step-prompt --for review-build` with the required flags and without `--omit-code-review`
- **THEN** stdout holds no line `## Omitted review`

#### Scenario: Another step
- **WHEN** the user runs `lets go step-prompt --for build --omit-code-review` with the required flags
- **THEN** it exits 2, stdout is empty, and stderr names `--omit-code-review`

#### Scenario: The help names the flag
- **WHEN** the user runs `lets go step-prompt --help`
- **THEN** the output names `--omit-code-review`

### Requirement: A repeated build's prompt names the missed work
`lets go step-prompt --for build` SHALL take `--missed-by <who>`, `--missed-work <what>` and `--missed-evidence <evidence>`: who found the missed work, what is missing, and the evidence. They SHALL be given together or not at all. With them, the prompt SHALL hold a `## Missed work` section. The section SHALL say that an earlier build finished this change, that work was then found missing, and that the unticked tasks of `tasks.md` are the work to do. It SHALL then hold one line for each fact, in this order and with the value unchanged: `- **Found by:** <who>`, `- **Missing:** <what>` and `- **Evidence:** <evidence>`. Without the three flags, the prompt SHALL hold no `## Missed work` section.

The command SHALL exit 2, print nothing on stdout, and name the flag on stderr when only one or two of the three are given, when one of them is empty or holds only white space, or when one holds a line break. Every other value of `--for` SHALL refuse the three flags, as *lets go step-prompt rejects flags that do not fit the step* says. `lets go step-prompt --help` SHALL name the three flags and say that only build takes them.

#### Scenario: A repeated build
- **WHEN** the user runs `lets go step-prompt --for build` with the required flags, `--missed-by 'review plan, round 3'`, `--missed-work 'task 2.4: exit 4 when the base is missing'` and `--missed-evidence 'finding 1 of the Plan review section of pull request #484'`
- **THEN** it exits 0, the `##` headings of stdout are, in order, `## What to run`, `## Missed work`, `## Writing`, `## Questions` and `## The report`, and the `## Missed work` section names `tasks.md` and holds the lines `- **Found by:** review plan, round 3`, `- **Missing:** task 2.4: exit 4 when the base is missing` and `- **Evidence:** finding 1 of the Plan review section of pull request #484`

#### Scenario: A first build
- **WHEN** the user runs `lets go step-prompt --for build` with the required flags and none of the three
- **THEN** stdout holds no line `## Missed work`

#### Scenario: A fact is missing
- **WHEN** the user runs `lets go step-prompt --for build` with the required flags, `--missed-by 'review plan'` and `--missed-work 'task 2.4'`
- **THEN** it exits 2, stdout is empty, and stderr names `--missed-evidence`

#### Scenario: A blank fact
- **WHEN** the user runs `lets go step-prompt --for build` with the required flags, `--missed-by 'review plan'`, `--missed-work 'task 2.4'` and `--missed-evidence ' '`
- **THEN** it exits 2, stdout is empty, and stderr names `--missed-evidence`

#### Scenario: A fact with a line break
- **WHEN** the user runs `lets go step-prompt --for build` with the required flags and the three flags, and the value of `--missed-work` holds a line break
- **THEN** it exits 2, stdout is empty, and stderr names `--missed-work`

#### Scenario: The contracts round
- **WHEN** the user runs `lets go step-prompt --for build-contracts` with the required flags and the three flags
- **THEN** it exits 2, stdout is empty, and stderr names `--missed-by`

#### Scenario: The help names the three flags
- **WHEN** the user runs `lets go step-prompt --help`
- **THEN** the output names `--missed-by`, `--missed-work` and `--missed-evidence`

## MODIFIED Requirements

### Requirement: lets go step-prompt prints a walk step's prompt
`lets go step-prompt --for <step>`, where `<step>` is `plan`, `review-plan`, `build-contracts`, `build`, `test` or `review-build`, SHALL take `--name <name>`, `--issue <i>`, `--issue-url <issue-url>`, `--schema <schema>`, `--route <route line>` and `--questions <mode>`, each required. `--schema` is the change's schema. It SHALL print the step's prompt on stdout and exit 0. The prompt's first line SHALL be `You run one step of a lets-go run: <step>, for the change <name>.` Its second line SHALL be `Issue: #<i>, <issue-url>. Branch: <name>. Change schema: <schema>. Flow schema: <flow schema>. <route line>`, where `<flow schema>` is the flow's schema, as *The step prompt names the flow's schema* says. Its third line SHALL be ``Key: `<i>` ``: the item's key as `--issue` gives it, alone in a code span, with no `#` in front, so the step can run `lets backlog` commands with it. Its sections SHALL follow in this order: `## What to run`, then `## Stack` when the story is stacked, then `## Dispute` when `--dispute-file` is given, then `## Missed work` when the three flags of *A repeated build's prompt names the missed work* are given, then `## Omitted review` when `--omit-code-review` is given, then `## Writing`, `## Questions` and `## The report`. `## What to run` SHALL hold one sentence. For `build-contracts`, the build step's contracts round, it SHALL be ``Invoke the `lets-build` skill for the change `<name>`, for issue #<i>, in its contracts round, and stop where it stops.`` For every other step it SHALL be ``Invoke the `<skill>` skill for the change `<name>`, for issue #<i>, and stop where it stops.``, where `<skill>` is `lets-plan` for plan, `lets-review-plan` for review plan, `lets-build` for build, `lets-test` for the test step and `lets-review-build` for review build. Only the `build-contracts` prompt SHALL hold the words `contracts round`. `build-contracts` is a value of `lets go step-prompt` only: `lets-go` starts the round's session with `lets delegate step run --for build`. The prompt SHALL name no other skill, and no section of a skill.

#### Scenario: The plan prompt
- **WHEN** the user runs `lets go step-prompt --for plan --name lets-go-chore --issue 149 --issue-url https://github.com/o/r/issues/149 --schema lets-minimal --route "Route: lets-minimal, because #149 is a Chore." --questions auto`, in a repository whose `openspec/config.yaml` says `schema: lets-standard`
- **THEN** it exits 0, the first line of stdout is `You run one step of a lets-go run: plan, for the change lets-go-chore.`, the second is `Issue: #149, https://github.com/o/r/issues/149. Branch: lets-go-chore. Change schema: lets-minimal. Flow schema: lets-standard. Route: lets-minimal, because #149 is a Chore.`, and `## What to run` holds only ``Invoke the `lets-plan` skill for the change `lets-go-chore`, for issue #149, and stop where it stops.``

#### Scenario: The build prompt names only lets-build
- **WHEN** the user runs `lets go step-prompt --for build` for a change on `lets-standard`
- **THEN** stdout names `lets-build`, names neither `lets-review-plan` nor `lets-review-build`, and does not hold `contracts round`

#### Scenario: The test prompt names only lets-test
- **WHEN** the user runs `lets go step-prompt --for test --name lets-go-story --issue 152` with the other required flags
- **THEN** it exits 0, the first line of stdout is `You run one step of a lets-go run: test, for the change lets-go-story.`, `## What to run` holds only ``Invoke the `lets-test` skill for the change `lets-go-story`, for issue #152, and stop where it stops.``, and stdout names neither `lets-build` nor `lets-review-build`

#### Scenario: A stacked test prompt
- **WHEN** the user runs `lets go step-prompt --for test` with the required flags and `--blocker 140 --blocker-branch base-change --blocker-pr 141`
- **THEN** it exits 0, and the `##` headings of stdout are, in order, `## What to run`, `## Stack`, `## Writing`, `## Questions` and `## The report`

#### Scenario: The review build prompt
- **WHEN** the user runs `lets go step-prompt --for review-build --name lets-go-story --issue 152` with the other required flags
- **THEN** `## What to run` names the `lets-review-build` skill for `lets-go-story` and `#152`, and stdout names no `lets-build`

#### Scenario: The review plan prompt
- **WHEN** the user runs `lets go step-prompt --for review-plan --name lets-go-story --issue 152` with the other required flags
- **THEN** `## What to run` names the `lets-review-plan` skill for `lets-go-story`, the second line names `#152` and the route line, and stdout names no `lets-build`

#### Scenario: The sections' order
- **WHEN** the user runs `lets go step-prompt --for plan` with the required flags and no stack flags
- **THEN** the `##` headings of stdout are, in order, `## What to run`, `## Writing`, `## Questions` and `## The report`

#### Scenario: The key on its own line
- **WHEN** the user runs `lets go step-prompt --for plan --name acme-thing --issue ACME-12` with the other required flags
- **THEN** the third line of stdout is ``Key: `ACME-12` ``

#### Scenario: A GitHub key
- **WHEN** the user runs `lets go step-prompt --for review-plan --name lets-go-story --issue 152` with the other required flags
- **THEN** the third line of stdout is ``Key: `152` ``

#### Scenario: The build contracts prompt
- **WHEN** the user runs `lets go step-prompt --for build-contracts --name lets-go-story --issue 152` with the other required flags
- **THEN** it exits 0, the first line of stdout is `You run one step of a lets-go run: build-contracts, for the change lets-go-story.`, `## What to run` holds only ``Invoke the `lets-build` skill for the change `lets-go-story`, for issue #152, in its contracts round, and stop where it stops.``, and stdout names neither `lets-test` nor `lets-review-build`

#### Scenario: A stacked build contracts prompt
- **WHEN** the user runs `lets go step-prompt --for build-contracts` with the required flags and `--blocker 140 --blocker-branch base-change --blocker-pr 141`
- **THEN** it exits 0, and the `##` headings of stdout are, in order, `## What to run`, `## Stack`, `## Writing`, `## Questions` and `## The report`

#### Scenario: A stacked repeated build's prompt
- **WHEN** the user runs `lets go step-prompt --for build` with the required flags, `--blocker 140 --blocker-branch base-change --blocker-pr 141` and `--missed-by`, `--missed-work` and `--missed-evidence`
- **THEN** it exits 0, and the `##` headings of stdout are, in order, `## What to run`, `## Stack`, `## Missed work`, `## Writing`, `## Questions` and `## The report`

#### Scenario: A stacked dispute round's prompt
- **WHEN** the user runs `lets go step-prompt --for test` with the required flags, `--blocker 140 --blocker-branch base-change --blocker-pr 141` and `--dispute-file d.md`
- **THEN** it exits 0, and the `##` headings of stdout are, in order, `## What to run`, `## Stack`, `## Dispute`, `## Writing`, `## Questions` and `## The report`
