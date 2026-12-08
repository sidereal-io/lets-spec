## ADDED Requirements

### Requirement: The step prompt names the flow's schema
The **flow's schema** is the value of the first line of `openspec/config.yaml` that starts with `schema:`, under the repository root that `git rev-parse --show-toplevel` gives from the folder the command runs in. The **change's schema** is the value of `--schema`. For every walk step and for `story`, `lets go step-prompt` SHALL read the flow's schema and print it on the prompt's second line, after `Flow schema:`. When `openspec/config.yaml` does not exist, or holds no line that starts with `schema:`, the command SHALL exit 2, print nothing on stdout, and name `openspec/config.yaml` on stderr. Outside a git repository, it SHALL exit 2, print nothing on stdout, and say on stderr that the folder is not in a git repository. `--for shape` SHALL not read `openspec/config.yaml`.

#### Scenario: A lets-minimal change on a lets-standard flow
- **WHEN** the user runs `lets go step-prompt --for review-build --schema lets-minimal` with the other required flags, in a repository whose `openspec/config.yaml` says `schema: lets-standard`
- **THEN** it exits 0, and the second line of stdout holds `Change schema: lets-minimal. Flow schema: lets-standard.`

#### Scenario: Only the first schema line counts
- **WHEN** the user runs `lets go step-prompt --for plan` with the required flags, in a repository whose `openspec/config.yaml` starts with `schema: lets-standard` and holds a later line `schema: lets-minimal`
- **THEN** the second line of stdout holds `Flow schema: lets-standard.`

#### Scenario: No config file
- **WHEN** the user runs `lets go step-prompt --for build` with the required flags, in a repository with no `openspec/config.yaml`
- **THEN** it exits 2, stdout is empty, and stderr names `openspec/config.yaml`

#### Scenario: A config file with no schema line
- **WHEN** the user runs `lets go step-prompt --for plan` with the required flags, in a repository whose `openspec/config.yaml` holds no line that starts with `schema:`
- **THEN** it exits 2, stdout is empty, and stderr names `openspec/config.yaml`

#### Scenario: The story prompt needs the config file too
- **WHEN** the user runs `lets go step-prompt --for story` with the required flags, in a repository with no `openspec/config.yaml`
- **THEN** it exits 2, stdout is empty, and stderr names `openspec/config.yaml`

#### Scenario: A story prompt outside a git repository
- **WHEN** the user runs `lets go step-prompt --for story` with the required flags, in a folder that is not in a git repository
- **THEN** it exits 2, stdout is empty, and stderr says the folder is not in a git repository

#### Scenario: Shape reads no config file
- **WHEN** the user runs `lets go step-prompt --for shape --idea "x" --branch main --questions ask`, in a repository with the plain-language reference and no `openspec/config.yaml`
- **THEN** it exits 0, and stdout holds no `Flow schema:`

## MODIFIED Requirements

### Requirement: lets go step-prompt prints a walk step's prompt
`lets go step-prompt --for <step>`, where `<step>` is `plan`, `review-plan`, `build` or `review-build`, SHALL take `--name <name>`, `--issue <i>`, `--issue-url <issue-url>`, `--schema <schema>`, `--route <route line>` and `--questions <mode>`, each required. `--schema` is the change's schema. It SHALL print the step's prompt on stdout and exit 0. The prompt's first line SHALL be `You run one step of a lets-go run: <step>, for the change <name>.` Its second line SHALL be `Issue: #<i>, <issue-url>. Branch: <name>. Change schema: <schema>. Flow schema: <flow schema>. <route line>`, where `<flow schema>` is the flow's schema, as *The step prompt names the flow's schema* says. Its sections SHALL follow in this order: `## What to run`, then `## Stack` when the story is stacked, then `## Writing`, `## Questions` and `## The report`. `## What to run` SHALL hold one sentence, ``Invoke the `<skill>` skill for the change `<name>`, for issue #<i>, and stop where it stops.``, where `<skill>` is `lets-plan` for plan, `lets-review-plan` for review plan, `lets-build` for build and `lets-review-build` for review build. The prompt SHALL name no other skill, and no section of a skill.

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

### Requirement: lets go step-prompt prints an epic run's story prompt
`lets go step-prompt --for story` SHALL take `--name <name>`, `--issue <i>`, `--issue-url <issue-url>`, `--parent <parent>`, `--checkout <path>`, `--schema <schema>`, `--route <route line>` and `--questions <mode>`, each required. `--schema` is the change's schema. Its first line SHALL be `You run a story run of a lets-go epic run: #<i>, for the change <name>, under #<parent>.` Its second line SHALL be `Issue: #<i>, <issue-url>. Branch: <name>. Change schema: <schema>. Flow schema: <flow schema>. <route line>`, where `<flow schema>` is the flow's schema, as *The step prompt names the flow's schema* says. Its sections SHALL follow in this order: `## What to run`, then `## Stack` when the story is stacked, then `## Questions` and `## The report`. It SHALL hold no `## Writing` section.

- `## What to run` SHALL tell the child to invoke the `lets-go` skill for this story run and stop where it stops. It SHALL say that the epic run has already claimed `#<i>`, routed it and checked the branch `<name>` out in the worktree `<path>`, which is the child's checkout and repository root, so the child claims nothing, routes nothing, stays on `<name>`, works only in `<path>`, and walks the step table.
- `## Questions` SHALL say that the question mode is `<mode>`, that the epic run applies it, so the child answers no step's question at either mode and passes each one up in its report with the step's recommendation, and that the child never asks the user in its session.
- `## The report` SHALL say to end with one step report, whose outcome is `done` with the pull request as its first evidence line, `needs-input` with the step's questions, or `failed` with the reason.

#### Scenario: The story prompt
- **WHEN** the user runs `lets go step-prompt --for story --name story-run-child-sessions --issue 284 --issue-url https://github.com/o/r/issues/284 --parent 278 --checkout .workspace/lets-go/worktrees/story-run-child-sessions --schema lets-minimal --route "Route: lets-minimal, because #284 is a Size S Story." --questions auto`, in a repository whose `openspec/config.yaml` says `schema: lets-standard`
- **THEN** it exits 0, the first line is `You run a story run of a lets-go epic run: #284, for the change story-run-child-sessions, under #278.`, the second is `Issue: #284, https://github.com/o/r/issues/284. Branch: story-run-child-sessions. Change schema: lets-minimal. Flow schema: lets-standard. Route: lets-minimal, because #284 is a Size S Story.`, and stdout names `The question mode is auto.` and the worktree `.workspace/lets-go/worktrees/story-run-child-sessions`

#### Scenario: The story prompt's sections
- **WHEN** the user runs `lets go step-prompt --for story` with the required flags and no stack flags
- **THEN** the `##` headings of stdout are, in order, `## What to run`, `## Questions` and `## The report`

### Requirement: lets go step-prompt only prints
`lets go step-prompt` SHALL write no file, start no session, ask no resolver, and run no command but `git rev-parse --show-toplevel`. It SHALL read only `openspec/config.yaml`, for the flow's schema, and whether the plain-language reference exists. It SHALL read neither the backlog nor the `lets` config.

#### Scenario: Nothing is written
- **WHEN** the user runs `lets go step-prompt --for plan` with the required flags in a repository
- **THEN** `git status --porcelain` prints the same before and after the run, and no file appears under `.workspace/`

#### Scenario: No outside program
- **WHEN** stand-ins for `gh`, `openspec` and every resolver's CLI are first on `PATH`, and the user runs `lets go step-prompt --for shape --idea "x" --branch main --questions ask`
- **THEN** no stand-in is called
