## MODIFIED Requirements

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
