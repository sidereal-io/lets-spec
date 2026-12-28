## ADDED Requirements

### Requirement: The step prompt says what a step leaves when it stops to ask
For `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`, the prompt's `## Questions` section SHALL state the rule for a step that ends with a `needs-input` report: before it writes that report, the step leaves the records in agreement, so that `lets go records <name>`, with the change's name, prints an empty `disagreements` list. The section SHALL say how the step meets the rule:

- It commits each file that it wrote outside `.workspace/`, or discards an edit that its own skill says to discard before it asks, so that `git status` lists no path outside `.workspace/`.
- When `brainstorm.md` is committed and the branch has no pull request, it pushes the branch and opens the draft pull request, as the brainstorm instruction says, and as the prompt's `## Stack` section says when the prompt has one.
- It then runs `lets go records <name>` and checks that `disagreements` is empty.

The rule SHALL be the same at `--questions ask` and `--questions auto`, and with or without the stack flags. The `## Questions` section of `shape` SHALL NOT state the rule: the shape step runs before the change has a branch. The story prompt SHALL NOT state it either: a story run's child runs steps, and each step's own prompt states it.

#### Scenario: The plan prompt states the rule
- **WHEN** the user runs `lets go step-prompt --for plan --name lets-go-chore` with the other required flags
- **THEN** `## Questions` names `lets go records lets-go-chore`, `disagreements`, `.workspace/`, `brainstorm.md` and the draft pull request, and says to do this before the `needs-input` report

#### Scenario: Every step on a change branch states the rule
- **WHEN** the user runs `lets go step-prompt` with the required flags for each of `--for review-plan`, `--for build-contracts`, `--for test`, `--for build` and `--for review-build`, and `--name lets-go-chore`
- **THEN** each prompt's `## Questions` names `lets go records lets-go-chore` and `disagreements`

#### Scenario: The rule is the same at both question modes
- **WHEN** the user runs `lets go step-prompt --for plan --name lets-go-chore` once with `--questions ask` and once with `--questions auto`, with the other flags the same
- **THEN** the two prompts differ only in the `The question mode is` line

#### Scenario: The shape prompt does not state the rule
- **WHEN** the user runs `lets go step-prompt --for shape` with the required flags, for an issue or for an idea
- **THEN** stdout does not name `lets go records`

#### Scenario: The story prompt does not state the rule
- **WHEN** the user runs `lets go step-prompt --for story` with the required flags
- **THEN** stdout does not name `lets go records`
