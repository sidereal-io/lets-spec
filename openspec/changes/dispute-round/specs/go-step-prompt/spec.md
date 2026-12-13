## MODIFIED Requirements

### Requirement: lets go step-prompt prints a walk step's prompt
`lets go step-prompt --for <step>`, where `<step>` is `plan`, `review-plan`, `build-contracts`, `build`, `test` or `review-build`, SHALL take `--name <name>`, `--issue <i>`, `--issue-url <issue-url>`, `--schema <schema>`, `--route <route line>` and `--questions <mode>`, each required. `--schema` is the change's schema. It SHALL print the step's prompt on stdout and exit 0. The prompt's first line SHALL be `You run one step of a lets-go run: <step>, for the change <name>.` Its second line SHALL be `Issue: #<i>, <issue-url>. Branch: <name>. Change schema: <schema>. Flow schema: <flow schema>. <route line>`, where `<flow schema>` is the flow's schema, as *The step prompt names the flow's schema* says. Its third line SHALL be ``Key: `<i>` ``: the item's key as `--issue` gives it, alone in a code span, with no `#` in front, so the step can run `lets backlog` commands with it. Its sections SHALL follow in this order: `## What to run`, then `## Stack` when the story is stacked, then `## Dispute` when `--dispute-file` is given, then `## Writing`, `## Questions` and `## The report`. `## What to run` SHALL hold one sentence. For `build-contracts`, the build step's contracts round, it SHALL be ``Invoke the `lets-build` skill for the change `<name>`, for issue #<i>, in its contracts round, and stop where it stops.`` For every other step it SHALL be ``Invoke the `<skill>` skill for the change `<name>`, for issue #<i>, and stop where it stops.``, where `<skill>` is `lets-plan` for plan, `lets-review-plan` for review plan, `lets-build` for build, `lets-test` for the test step and `lets-review-build` for review build. Only the `build-contracts` prompt SHALL hold the words `contracts round`. `build-contracts` is a value of `lets go step-prompt` only: `lets-go` starts the round's session with `lets delegate step run --for build`. The prompt SHALL name no other skill, and no section of a skill.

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

#### Scenario: A stacked dispute round's prompt
- **WHEN** the user runs `lets go step-prompt --for test` with the required flags, `--blocker 140 --blocker-branch base-change --blocker-pr 141` and `--dispute-file d.md`
- **THEN** it exits 0, and the `##` headings of stdout are, in order, `## What to run`, `## Stack`, `## Dispute`, `## Writing`, `## Questions` and `## The report`

### Requirement: lets go step-prompt rejects flags that do not fit the step
`lets go step-prompt` SHALL exit 2, print nothing on stdout, and name the flag or value on stderr, in each of these cases:

- `--for` is missing, or is not `shape`, `plan`, `review-plan`, `build-contracts`, `build`, `test`, `review-build` or `story`.
- A flag the step requires is missing.
- A flag the step does not take is given, such as `--schema` or `--blocker` for shape, `--idea` for plan, or `--parent` for build.
- For shape, both `--issue` and `--idea` are given, or neither; `--issue` comes without `--issue-url`; or `--searched` comes without `--idea`.
- `--questions` is not `ask` or `auto`.
- A value other than `--idea` holds a line break.
- Only some of `--blocker`, `--blocker-branch` and `--blocker-pr` are given.
- `--dispute-file` is given for a step other than `test`, or names a file that cannot be read or that holds only white space.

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

#### Scenario: A build contracts prompt without its route
- **WHEN** the user runs `lets go step-prompt --for build-contracts` without `--route`
- **THEN** it exits 2, stdout is empty, and stderr names `--route`

#### Scenario: A flag the build contracts prompt does not take
- **WHEN** the user runs `lets go step-prompt --for build-contracts --parent 370` with the other required flags
- **THEN** it exits 2, stdout is empty, and stderr names `--parent`

#### Scenario: A dispute file for another step
- **WHEN** the user runs `lets go step-prompt --for build --dispute-file d.md` with the other required flags
- **THEN** it exits 2, stdout is empty, and stderr names `--dispute-file`

#### Scenario: A dispute file that is missing
- **WHEN** the user runs `lets go step-prompt --for test --dispute-file missing.md` with the other required flags, and `missing.md` does not exist
- **THEN** it exits 2, stdout is empty, and stderr names `--dispute-file` and `missing.md`

#### Scenario: An empty dispute file
- **WHEN** the user runs `lets go step-prompt --for test --dispute-file d.md` with the other required flags, and `d.md` holds only a line break
- **THEN** it exits 2, stdout is empty, and stderr names `--dispute-file`

### Requirement: The step-prompt help names the steps and flags
`lets go --help` SHALL name `step-prompt`. `lets go step-prompt --help` SHALL name each `--for` value, each flag and which steps take it, say that `build-contracts` is the build step's contracts round, say that the prompt goes to stdout and that the command writes no file, and name the exit codes 0 and 2.

#### Scenario: The group's help
- **WHEN** the user runs `lets go --help`
- **THEN** the output names `questions` and `step-prompt`

#### Scenario: The command's help
- **WHEN** the user runs `lets go step-prompt --help`
- **THEN** the output names `shape`, `plan`, `review-plan`, `build-contracts`, `build`, `test`, `review-build`, `story` and `contracts round`, each of `--name`, `--issue`, `--issue-url`, `--branch`, `--idea`, `--searched`, `--parent`, `--checkout`, `--schema`, `--route`, `--questions`, `--blocker`, `--blocker-branch`, `--blocker-pr` and `--dispute-file`, and the exit codes `0` and `2`

### Requirement: lets go step-prompt only prints
`lets go step-prompt` SHALL write no file, start no session, ask no resolver, and run no command but `git rev-parse --show-toplevel`. It SHALL read only `openspec/config.yaml`, for the flow's schema, whether the plain-language reference exists, and the file that `--dispute-file` names. It SHALL read neither the backlog nor the `lets` config.

#### Scenario: Nothing is written
- **WHEN** the user runs `lets go step-prompt --for plan` with the required flags in a repository
- **THEN** `git status --porcelain` prints the same before and after the run, and no file appears under `.workspace/`

#### Scenario: No outside program
- **WHEN** stand-ins for `gh`, `openspec` and every resolver's CLI are first on `PATH`, and the user runs `lets go step-prompt --for shape --idea "x" --branch main --questions ask`
- **THEN** no stand-in is called

#### Scenario: A dispute round's prompt writes nothing
- **WHEN** the user runs `lets go step-prompt --for test --dispute-file .workspace/lets-go/lets-go-story-test-dispute.md` with the required flags in a repository
- **THEN** `git status --porcelain` prints the same before and after the run, and the dispute file is unchanged

## ADDED Requirements

### Requirement: A dispute round's test prompt holds a Dispute section
`lets go step-prompt --for test` SHALL take `--dispute-file <path>`, which is optional. A relative `<path>` SHALL be read from the working directory, as `lets delegate step run` reads `--answers-file`. With it, the prompt SHALL hold a `## Dispute` section. The section SHALL say that the build step disputes one of the test step's tests, that this session is the dispute round for that test, and that the build agent's question follows. It SHALL then hold the file's text, unchanged, in a fenced block whose fence is at least three backticks long, and longer than any run of backticks in the text. The command SHALL read the file and write no file. `## What to run` SHALL stay as it is for the test step. Without `--dispute-file`, the test prompt SHALL hold no `## Dispute` section.

#### Scenario: A dispute round's prompt
- **WHEN** `d.md` holds the question ``The test `records print the plan key` in tests/go/records.test.ts expects `planned`.``, and the user runs `lets go step-prompt --for test --name lets-go-story --issue 152 --dispute-file d.md` with the other required flags
- **THEN** it exits 0, `## What to run` holds only ``Invoke the `lets-test` skill for the change `lets-go-story`, for issue #152, and stop where it stops.``, and the `## Dispute` section holds that question, unchanged, inside a fenced block

#### Scenario: A dispute that quotes a fence
- **WHEN** `d.md` holds a line of three backticks, and the user runs `lets go step-prompt --for test --dispute-file d.md` with the other required flags
- **THEN** the `## Dispute` section's fence is at least four backticks long, and the line of three backticks is inside the block

#### Scenario: A test prompt with no dispute
- **WHEN** the user runs `lets go step-prompt --for test` with the required flags and no `--dispute-file`
- **THEN** stdout holds no `## Dispute` heading
