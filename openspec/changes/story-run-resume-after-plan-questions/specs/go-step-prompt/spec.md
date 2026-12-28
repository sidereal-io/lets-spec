## ADDED Requirements

### Requirement: The step prompt says what a step leaves when it stops to ask
For `plan`, `review-plan`, `build-contracts`, `test`, `build` and `review-build`, the prompt's `## Questions` section SHALL state the rule for a step that ends with a `needs-input` report: before it writes that report, the step leaves the records in agreement and the step not done, so that `lets go records <name>`, with the change's name, prints an empty `disagreements` list and maps the step's key under `done` to `false`. The section SHALL say how the step meets the rule:

- It discards, and does not commit, work that would make the step done, such as `tasks.md` for plan, and for build contracts and test, the edits of the one commit that carries the step's `Lets-Step` trailer.
- It commits each other file that it wrote outside `.workspace/`, or discards an edit that its own skill says to discard before it asks, so that `git status` lists no path outside `.workspace/`.
- When it commits `brainstorm.md`, it commits it as the brainstorm instruction's commit paragraph says: on its own as `docs:`, with the `issue_kind` line in the change's `.openspec.yaml`. When the branch then has no pull request, it pushes the branch and opens the draft pull request, as the brainstorm instruction says, and as the prompt's `## Stack` section says when the prompt has one. When the branch already has a pull request, it opens no second one.
- It then runs `lets go records <name>` and checks that `disagreements` is empty and that the step's key under `done` is `false`.

The rule SHALL be the same for each of these six steps, at `--questions ask` and `--questions auto`, and with or without the stack flags. The `## Questions` section of `shape` SHALL NOT state the rule: the shape step runs before the change has a branch. The story prompt SHALL NOT state it either: a story run's child runs steps, and each step's own prompt states it.

A pull request that the plan step opens at a round of questions can hold only the plan while the change waits for answers. It stays a draft until review build marks it ready, and GitHub does not merge a draft.

#### Scenario: The plan prompt states the rule
- **WHEN** the user runs `lets go step-prompt --for plan --name lets-go-chore` with the other required flags
- **THEN** `## Questions` names `lets go records lets-go-chore`, `disagreements`, `done`, `.workspace/`, `tasks.md`, `brainstorm.md`, `issue_kind` and the draft pull request, and says to do this before the `needs-input` report

#### Scenario: Every step on a change branch states the rule
- **WHEN** the user runs `lets go step-prompt` with the required flags for each of `--for review-plan`, `--for build-contracts`, `--for test`, `--for build` and `--for review-build`, and `--name lets-go-chore`
- **THEN** each prompt's `## Questions` names `lets go records lets-go-chore`, `disagreements` and `done`

#### Scenario: The test prompt says to discard the step's commit
- **WHEN** the user runs `lets go step-prompt --for test --name lets-go-chore` with the other required flags
- **THEN** `## Questions` names `Lets-Step` and says to discard, not commit, the edits of that commit

#### Scenario: The rule is the same at both question modes
- **WHEN** the user runs `lets go step-prompt --for plan --name lets-go-chore` once with `--questions ask` and once with `--questions auto`, with the other flags the same
- **THEN** both prompts' `## Questions` name `lets go records lets-go-chore`, and the two prompts differ only in the `The question mode is` line

#### Scenario: The shape prompt does not state the rule
- **WHEN** the user runs `lets go step-prompt --for shape` with the required flags, for an issue or for an idea, and `lets go step-prompt --for plan` with the same `--questions` value
- **THEN** the shape prompt does not name `lets go records`, and the plan prompt does

#### Scenario: The story prompt does not state the rule
- **WHEN** the user runs `lets go step-prompt --for story` with the required flags, and `lets go step-prompt --for plan` with the same `--questions` value
- **THEN** the story prompt does not name `lets go records`, and the plan prompt does
