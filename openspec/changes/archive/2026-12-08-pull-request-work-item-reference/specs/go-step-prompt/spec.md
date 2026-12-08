## MODIFIED Requirements

### Requirement: lets go step-prompt prints a walk step's prompt
`lets go step-prompt --for <step>`, where `<step>` is `plan`, `review-plan`, `build` or `review-build`, SHALL take `--name <name>`, `--issue <i>`, `--issue-url <issue-url>`, `--schema <schema>`, `--route <route line>` and `--questions <mode>`, each required. `--schema` is the change's schema. It SHALL print the step's prompt on stdout and exit 0. The prompt's first line SHALL be `You run one step of a lets-go run: <step>, for the change <name>.` Its second line SHALL be `Issue: #<i>, <issue-url>. Branch: <name>. Change schema: <schema>. Flow schema: <flow schema>. <route line>`, where `<flow schema>` is the flow's schema, as *The step prompt names the flow's schema* says. Its third line SHALL be ``Key: `<i>` ``: the item's key as `--issue` gives it, alone in a code span, with no `#` in front, so the step can run `lets backlog` commands with it. Its sections SHALL follow in this order: `## What to run`, then `## Stack` when the story is stacked, then `## Writing`, `## Questions` and `## The report`. `## What to run` SHALL hold one sentence, ``Invoke the `<skill>` skill for the change `<name>`, for issue #<i>, and stop where it stops.``, where `<skill>` is `lets-plan` for plan, `lets-review-plan` for review plan, `lets-build` for build and `lets-review-build` for review build. The prompt SHALL name no other skill, and no section of a skill.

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

### Requirement: A stacked story's prompt holds a Stack section
`--blocker <blocker>`, `--blocker-branch <blocker-branch>` and `--blocker-pr <blocker-pr>` SHALL be given together or not at all. Every step but shape takes them, and so does `story`. With them, the prompt SHALL hold a `## Stack` section, right after `## What to run`. It SHALL say that the change is stacked on `#<blocker>`, and that its branch starts from `<blocker-branch>`, the branch of pull request `#<blocker-pr>`. It SHALL tell the step to open the draft pull request with `--base <blocker-branch>`, and to put the line `Stacked on #<blocker-pr>; merge that first.` on its own line after the work item reference in its description. It SHALL name no work item reference of its own, such as `Closes #<i>`, so the command reads no backlog to write it. It SHALL tell the step, when the pull request exists with another base, to fix it with `gh pr edit <name> --base <blocker-branch>`. Without them, the prompt SHALL hold no `## Stack` section.

#### Scenario: The plan step of a stacked story
- **WHEN** the user runs `lets go step-prompt --for plan --name epic-run-failures --issue 280` with the other required flags and `--blocker 279 --blocker-branch epic-run-skeleton --blocker-pr 290`
- **THEN** the `## Stack` section comes right after `## What to run`, and holds `#279`, `--base epic-run-skeleton`, `Stacked on #290; merge that first.`, `after the work item reference` and `gh pr edit epic-run-failures --base epic-run-skeleton`

#### Scenario: The section names no reference
- **WHEN** the user runs `lets go step-prompt --for plan --name epic-run-failures --issue 280` with the other required flags and `--blocker 279 --blocker-branch epic-run-skeleton --blocker-pr 290`
- **THEN** the `## Stack` section holds no `Closes`, and the command runs no `lets backlog` command

#### Scenario: The story prompt of a stacked story
- **WHEN** the user runs `lets go step-prompt --for story` with the required flags and `--blocker 282 --blocker-branch epic-run-resume --blocker-pr 293`
- **THEN** the `## Stack` section comes right after `## What to run` and holds `--base epic-run-resume` and `Stacked on #293; merge that first.`

#### Scenario: The same section in every prompt of the story
- **WHEN** the user runs `lets go step-prompt` for `story`, `plan` and `build` with the same change, issue and stack flags
- **THEN** the three `## Stack` sections are the same text

#### Scenario: A story that is not stacked
- **WHEN** the user runs `lets go step-prompt --for build` with the required flags and no stack flags
- **THEN** stdout holds no `## Stack` section

#### Scenario: Part of a stack
- **WHEN** the user runs `lets go step-prompt --for plan` with the required flags and `--blocker 279` only
- **THEN** it exits 2, stdout is empty, and stderr names `--blocker-branch` and `--blocker-pr`
