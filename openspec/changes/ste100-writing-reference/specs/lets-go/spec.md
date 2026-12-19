<!-- Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## MODIFIED Requirements

### Requirement: lets-go writes each step's prompt with lets go step-prompt
Before it runs a step, *Run a step* SHALL create `.workspace/lets-go` when it is missing, run `lets go step-prompt --for <step>` from the repo root with the step's values, and send its stdout to `.workspace/lets-go/<session>-prompt.md`. The `go-step-prompt` capability says what each prompt holds. The values SHALL be the ones the run holds for the step:

- For every step but shape: `--name <name> --issue <i> --issue-url <issue-url> --schema <schema> --route <route line> --questions <mode>`. In a story run's child, `<schema>`, the route line and `<mode>` are the ones the story prompt gives.
- For shape on an issue: `--issue <i> --issue-url <issue-url> --branch <default> --questions <mode>`.
- For shape on an idea: `--idea <idea> --branch <default> --questions <mode>`, and `--searched` only when *Start from an idea* ran its title search and the search or the user found no match.
- For a stacked story, the stack flags that *A stacked story's pull request targets its blocker's branch* names.

When the command exits non-zero, `lets-go` SHALL show the user its stderr, name the step, and stop, and SHALL run no `lets delegate step` command for that step. No file of `skills/lets-go/` SHALL hold a copy of a prompt's text for `lets-go` to fill in.

#### Scenario: The plan prompt
- **WHEN** the walk reaches plan for the change `lets-go-chore`, issue `149`, on `lets-minimal`, at the question mode `auto`
- **THEN** `lets-go` runs `lets go step-prompt --for plan --name lets-go-chore --issue 149` with `--issue-url`, `--schema lets-minimal`, the route line as `--route` and `--questions auto`, sends its stdout to `.workspace/lets-go/lets-go-chore-plan-prompt.md`, and then runs `lets delegate step run --for plan --name lets-go-chore-plan --prompt-file .workspace/lets-go/lets-go-chore-plan-prompt.md`

#### Scenario: The shape prompt for a searched idea
- **WHEN** *Start from an idea* searched the open issue titles for `add a --quiet flag to lets sync` and found no match, on a repository whose default branch is `main`, at `auto`
- **THEN** `lets-go` runs `lets go step-prompt --for shape --idea "add a --quiet flag to lets sync" --branch main --questions auto --searched`, and sends its stdout to `.workspace/lets-go/idea-add-a-quiet-flag-to-shape-prompt.md`

#### Scenario: The shape prompt for an issue
- **WHEN** the shape step runs for `#180` on a repository whose default branch is `main`
- **THEN** its `lets go step-prompt` command carries `--issue 180`, `--branch main` and no `--idea`, `--schema` or `--route`

#### Scenario: The command fails
- **WHEN** `lets go step-prompt` exits 2 because the writing reference is not installed
- **THEN** `lets-go` shows the user its stderr, names the step, stops, and runs no `lets delegate step instructions` and no `lets delegate step run` for it

#### Scenario: No prompt frame in the skill
- **WHEN** a reader reads `skills/lets-go/SKILL.md` and every file in `skills/lets-go/references/`
- **THEN** the reader finds `lets go step-prompt` in *Run a step* and in *Start the story run*, and no line `The question mode is <mode>. At auto, the lets-go session answers each` and no line `You run a story run of a lets-go epic run: #<i>, for the change <name>, under #<parent>.`
