## MODIFIED Requirements

### Requirement: lets go step-prompt prints an epic run's story prompt
`lets go step-prompt --for story` SHALL take `--name <name>`, `--issue <i>`, `--issue-url <issue-url>`, `--parent <parent>`, `--checkout <path>`, `--schema <schema>`, `--route <route line>` and `--questions <mode>`, each required. `--schema` is the change's schema. Its first line SHALL be `You run a story run of a lets-go epic run: #<i>, for the change <name>, under #<parent>.` Its second line SHALL be `Issue: #<i>, <issue-url>. Branch: <name>. Change schema: <schema>. Flow schema: <flow schema>. <route line>`, where `<flow schema>` is the flow's schema, as *The step prompt names the flow's schema* says. Its sections SHALL follow in this order: `## What to run`, then `## Stack` when the story is stacked, then `## Questions` and `## The report`. It SHALL hold no `## Writing` section.

- `## What to run` SHALL tell the child to invoke the `lets-go` skill for this story run and stop where it stops. It SHALL say that the epic run has already claimed `#<i>`, routed it and checked the branch `<name>` out in the worktree `<path>`, which is the child's checkout and repository root, so the child claims nothing, routes nothing, stays on `<name>`, works only in `<path>`, and gives out the work that is due: each step that is not done.
- `## Questions` SHALL say that the question mode is `<mode>`, that the epic run applies it, so the child answers no step's question at either mode and passes each one up in its report with the step's recommendation, and that the child never asks the user in its session.
- `## The report` SHALL say to end with one step report, whose outcome is `done` with the pull request as its first evidence line, `needs-input` with the step's questions, or `failed` with the reason.

#### Scenario: The story prompt
- **WHEN** the user runs `lets go step-prompt --for story --name story-run-child-sessions --issue 284 --issue-url https://github.com/o/r/issues/284 --parent 278 --checkout .workspace/lets-go/worktrees/story-run-child-sessions --schema lets-minimal --route "Route: lets-minimal, because #284 is a Size S Story." --questions auto`, in a repository whose `openspec/config.yaml` says `schema: lets-standard`
- **THEN** it exits 0, the first line is `You run a story run of a lets-go epic run: #284, for the change story-run-child-sessions, under #278.`, the second is `Issue: #284, https://github.com/o/r/issues/284. Branch: story-run-child-sessions. Change schema: lets-minimal. Flow schema: lets-standard. Route: lets-minimal, because #284 is a Size S Story.`, stdout names `The question mode is auto.` and the worktree `.workspace/lets-go/worktrees/story-run-child-sessions`, and its `## What to run` section says `gives out the work that is due` and does not hold `Walk the step table`

#### Scenario: The story prompt's sections
- **WHEN** the user runs `lets go step-prompt --for story` with the required flags and no stack flags
- **THEN** the `##` headings of stdout are, in order, `## What to run`, `## Questions` and `## The report`
