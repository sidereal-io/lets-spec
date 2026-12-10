## ADDED Requirements

### Requirement: lets go step-prompt prints the contracts round's prompt
`lets go step-prompt --for build-contracts` SHALL take the same flags as `--for build`, with the same rules, and print the prompt for the build step's contracts round. The prompt SHALL be built as *lets go step-prompt prints a walk step's prompt* says for a walk step, with `build-contracts` as `<step>`, except for its `## What to run` section. That section SHALL hold one sentence, ``Invoke the `lets-build` skill for the change `<name>`, for issue #<i>, in its contracts round, and stop where it stops.`` The prompt SHALL name no other skill. `build-contracts` SHALL be a value of `lets go step-prompt --for` only: `lets delegate` SHALL not take it.

#### Scenario: The contracts round's prompt
- **WHEN** the user runs `lets go step-prompt --for build-contracts --name lets-go-story --issue 152 --issue-url https://github.com/o/r/issues/152 --schema lets-standard --route "Route: lets-standard, because #152 is Size M." --questions auto`
- **THEN** it exits 0, the first line of stdout is `You run one step of a lets-go run: build-contracts, for the change lets-go-story.`, `## What to run` holds only ``Invoke the `lets-build` skill for the change `lets-go-story`, for issue #152, in its contracts round, and stop where it stops.``, and stdout names neither `lets-test` nor `lets-review-build`

#### Scenario: The build prompt names no round
- **WHEN** the user runs `lets go step-prompt --for build` with the required flags
- **THEN** stdout does not hold `contracts round`

#### Scenario: A stacked contracts round
- **WHEN** the user runs `lets go step-prompt --for build-contracts` with the required flags and `--blocker 140 --blocker-branch base-change --blocker-pr 141`
- **THEN** it exits 0, and the `##` headings of stdout are, in order, `## What to run`, `## Stack`, `## Writing`, `## Questions` and `## The report`

#### Scenario: lets delegate does not take the round
- **WHEN** the user runs `lets delegate step instructions --for build-contracts`
- **THEN** it exits 2, and stderr names `build-contracts`

## MODIFIED Requirements

### Requirement: lets go step-prompt rejects flags that do not fit the step
`lets go step-prompt` SHALL exit 2, print nothing on stdout, and name the flag or value on stderr, in each of these cases:

- `--for` is missing, or is not `shape`, `plan`, `review-plan`, `build-contracts`, `build`, `test`, `review-build` or `story`.
- A flag the step requires is missing.
- A flag the step does not take is given, such as `--schema` or `--blocker` for shape, `--idea` for plan, or `--parent` for build or build-contracts.
- For shape, both `--issue` and `--idea` are given, or neither; `--issue` comes without `--issue-url`; or `--searched` comes without `--idea`.
- `--questions` is not `ask` or `auto`.
- A value other than `--idea` holds a line break.
- Only some of `--blocker`, `--blocker-branch` and `--blocker-pr` are given.

#### Scenario: An unknown step
- **WHEN** the user runs `lets go step-prompt --for review --name x --issue 1 --issue-url u --schema s --route r --questions ask`
- **THEN** it exits 2, stdout is empty, and stderr names `--for` and `review`

#### Scenario: No step
- **WHEN** the user runs `lets go step-prompt --name x --issue 1 --issue-url u --schema s --route r --questions ask` without `--for`
- **THEN** it exits 2, stdout is empty, and stderr names `--for`

#### Scenario: A missing flag
- **WHEN** the user runs `lets go step-prompt --for plan` without `--route`
- **THEN** it exits 2, stdout is empty, and stderr names `--route`

#### Scenario: A flag the shape step does not take
- **WHEN** the user runs `lets go step-prompt --for shape --issue 180 --issue-url u --branch main --questions ask --schema lets-standard`
- **THEN** it exits 2, stdout is empty, and stderr names `--schema`

#### Scenario: An issue and an idea
- **WHEN** the user runs `lets go step-prompt --for shape --issue 180 --issue-url u --idea "x" --branch main --questions ask`
- **THEN** it exits 2, stdout is empty, and stderr names `--issue` and `--idea`

#### Scenario: Neither an issue nor an idea
- **WHEN** the user runs `lets go step-prompt --for shape --branch main --questions ask`
- **THEN** it exits 2, stdout is empty, and stderr names `--issue` and `--idea`

#### Scenario: An issue without its URL
- **WHEN** the user runs `lets go step-prompt --for shape --issue 180 --branch main --questions ask`
- **THEN** it exits 2, stdout is empty, and stderr names `--issue-url`

#### Scenario: A search without an idea
- **WHEN** the user runs `lets go step-prompt --for shape --issue 180 --issue-url u --searched --branch main --questions ask`
- **THEN** it exits 2, stdout is empty, and stderr names `--searched` and `--idea`

#### Scenario: A test step without its route
- **WHEN** the user runs `lets go step-prompt --for test` without `--route`
- **THEN** it exits 2, stdout is empty, and stderr names `--route`

#### Scenario: A flag the test step does not take
- **WHEN** the user runs `lets go step-prompt --for test --parent 370` with the other required flags
- **THEN** it exits 2, stdout is empty, and stderr names `--parent`

#### Scenario: A question mode lets does not know
- **WHEN** the user runs `lets go step-prompt --for plan` with `--questions loud` and the other required flags
- **THEN** it exits 2, stdout is empty, and stderr names `--questions` and `loud`

#### Scenario: A route line with a line break
- **WHEN** the user runs `lets go step-prompt --for plan` with a `--route` value that holds a line break
- **THEN** it exits 2, stdout is empty, and stderr names `--route`

#### Scenario: A flag the contracts round does not take
- **WHEN** the user runs `lets go step-prompt --for build-contracts --parent 370` with the other required flags
- **THEN** it exits 2, stdout is empty, and stderr names `--parent`

### Requirement: The step-prompt help names the steps and flags
`lets go --help` SHALL name `step-prompt`. `lets go step-prompt --help` SHALL name each `--for` value, say that `build-contracts` is the build step's contracts round, name each flag and which steps take it, say that the prompt goes to stdout and that the command writes no file, and name the exit codes 0 and 2.

#### Scenario: The group's help
- **WHEN** the user runs `lets go --help`
- **THEN** the output names `questions` and `step-prompt`

#### Scenario: The command's help
- **WHEN** the user runs `lets go step-prompt --help`
- **THEN** the output names `shape`, `plan`, `review-plan`, `build-contracts`, `build`, `test`, `review-build` and `story`, each of `--name`, `--issue`, `--issue-url`, `--branch`, `--idea`, `--searched`, `--parent`, `--checkout`, `--schema`, `--route`, `--questions`, `--blocker`, `--blocker-branch` and `--blocker-pr`, and the exit codes `0` and `2`
