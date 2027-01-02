## MODIFIED Requirements

### Requirement: lets go step-prompt prints a walk step's prompt
`lets go step-prompt --for <step>`, where `<step>` is `plan`, `review-plan`, `build-contracts`, `build`, `test` or `review-build`, SHALL take `--name <name>`, `--issue <i>`, `--issue-url <issue-url>`, `--schema <schema>`, `--route <route line>` and `--questions <mode>`, each required. `--schema` is the change's schema. It SHALL print the step's prompt on stdout and exit 0. The prompt's first line SHALL be `You run one step of a lets-go run: <step>, for the change <name>.` Its second line SHALL be `Issue: #<i>, <issue-url>. Branch: <name>. Change schema: <schema>. Flow schema: <flow schema>. <route line>`, where `<flow schema>` is the flow's schema, as *The step prompt names the flow's schema* says. Its third line SHALL be ``Key: `<i>` ``: the item's key as `--issue` gives it, alone in a code span, with no `#` in front, so the step can run `lets backlog` commands with it. Its sections SHALL follow in this order: `## What to run`, then `## Stack` when the story is stacked, then `## Omitted review` when `--omit-code-review` is given, then `## Writing`, `## Questions` and `## The report`. `## What to run` SHALL hold one sentence. For `build-contracts`, the build step's contracts round, it SHALL be ``Invoke the `lets-build` skill for the change `<name>`, for issue #<i>, in its contracts round, and stop where it stops.`` For every other step it SHALL be ``Invoke the `<skill>` skill for the change `<name>`, for issue #<i>, and stop where it stops.``, where `<skill>` is `lets-plan` for plan, `lets-review-plan` for review plan, `lets-build` for build, `lets-test` for the test step and `lets-review-build` for review build. Only the `build-contracts` prompt SHALL hold the words `contracts round`. `build-contracts` is a value of `lets go step-prompt` only: `lets-go` starts the round's session with `lets delegate step run --for build`. The prompt SHALL name no other skill, and no section of a skill.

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
- **WHEN** the user runs `lets go step-prompt --for build` with the required flags and `--blocker 140 --blocker-branch base-change --blocker-pr 141`, for a build that ran before
- **THEN** it exits 0, and the `##` headings of stdout are, in order, `## What to run`, `## Stack`, `## Writing`, `## Questions` and `## The report`: the missed work is in a message, not in this prompt

#### Scenario: A stacked dispute round's prompt
- **WHEN** the user runs `lets go step-prompt --for test` with the required flags and `--blocker 140 --blocker-branch base-change --blocker-pr 141`, after the build disputed a test
- **THEN** it exits 0, and stdout holds no `## Dispute` heading: the dispute is in a message, not in this prompt

### Requirement: The step prompt gives the report rules
For every step but `story`, the prompt's `## The report` section SHALL say to end the final message with one step report: a fenced block tagged `step-report` that holds one YAML mapping. It SHALL show one example each of `outcome: done`, with `evidence`, `outcome: needs-input`, with `questions`, and `outcome: failed`, with `reason`. It SHALL say that a `done` report's evidence lists the commits made, and the pull request when the step opened or changed it. For shape, the first evidence line is `issue #<i>: <title>`, or `epic #<parent>: <title>` followed by a `story #<story>: <title>` line for each story. For review plan, the first line is `Plan review: <verdict> for <sha>`. It SHALL say to write the report last, to quote a line that holds `#` or `: `, and to put no other `step-report` block in the message.

For every step but `shape` and `story`, the section SHALL also say how the step sends a message to a different delegate, and show one example of a `needs-input` report with `messages`. It SHALL say:

- **When:** a fix is needed in work that a different delegate made, or the step does not agree with that work, whatever it is: a plan, a design, a test, code or a finding of a review. A fix in its own work, the step makes itself.
- **What:** `to`, the role of the delegate that made the work; `text`, what is wrong; `evidence`, where the proof is; and, in a reply, `answers`, the id of the message.
- **The outcome:** `needs-input` when the step cannot go on before the reply, also with no question, and `done` otherwise.
- **A message to the test writer** holds no code, and no text of the plan except the specs.
- **A reply that the step does not agree with:** it sends one more message only with new evidence. Otherwise it says that it does not agree, and the coordinator decides.

#### Scenario: How to send a message
- **WHEN** the user runs `lets go step-prompt --for build` with the required flags
- **THEN** `## The report` holds a `step-report` block with `messages`, `to`, `text` and `evidence`, names `answers`, and says that a message to the test writer holds no code

#### Scenario: The shape step sends no message
- **WHEN** the user runs `lets go step-prompt --for shape --idea "x" --branch main --questions ask`
- **THEN** stdout does not hold `messages:`

#### Scenario: The report section
- **WHEN** the user runs `lets go step-prompt --for review-plan` with the required flags
- **THEN** `## The report` holds a block tagged `step-report` with each of `outcome: done`, `outcome: needs-input` and `outcome: failed`, and names `Plan review: <verdict> for <sha>`, `issue #<i>: <title>` and `epic #<parent>: <title>`

### Requirement: lets go step-prompt rejects flags that do not fit the step
`lets go step-prompt` SHALL exit 2, print nothing on stdout, and name the flag or value on stderr, in each of these cases:

- `--for` is missing, or is not `shape`, `plan`, `review-plan`, `build-contracts`, `build`, `test`, `review-build` or `story`.
- A flag the step requires is missing.
- A flag the step does not take is given, such as `--schema` or `--blocker` for shape, `--idea` for plan, or `--parent` for build.
- For shape, both `--issue` and `--idea` are given, or neither; `--issue` comes without `--issue-url`; or `--searched` comes without `--idea`.
- `--questions` is not `ask` or `auto`.
- A value other than `--idea` holds a line break.
- Only some of `--blocker`, `--blocker-branch` and `--blocker-pr` are given.
- `--dispute-file`, `--missed-by`, `--missed-work` or `--missed-evidence` is given: the command has none of these flags.

#### Scenario: An unknown step
- **WHEN** the user runs `lets go step-prompt --for review --name x --issue 1 --issue-url u --schema s --route r --questions ask`
- **THEN** it exits 2, stdout is empty, and stderr names `--for` and `review`

#### Scenario: No step
- **WHEN** the user runs `lets go step-prompt --name x --issue 1 --issue-url u --schema s --route r --questions ask` without `--for`
- **THEN** it exits 2, stdout is empty, and stderr names `--for`

#### Scenario: A flag for missed work
- **WHEN** the user runs `lets go step-prompt --for build --missed-by 'review plan'` with the other required flags
- **THEN** it exits 2, stdout is empty, and stderr names `--missed-by`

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
- **WHEN** the user runs `lets go step-prompt --for test --dispute-file missing.md` with the other required flags
- **THEN** it exits 2, stdout is empty, and stderr names `--dispute-file`

#### Scenario: An empty dispute file
- **WHEN** the user runs `lets go step-prompt --for test --dispute-file d.md` with the other required flags, and `d.md` is empty
- **THEN** it exits 2, stdout is empty, and stderr names `--dispute-file`

### Requirement: lets go step-prompt only prints
`lets go step-prompt` SHALL write no file, start no session, ask no resolver, and run no command but `git rev-parse --show-toplevel`. It SHALL read only `openspec/config.yaml`, for the flow's schema, and whether the writing reference exists. It SHALL read neither the backlog nor the `lets` config.

#### Scenario: Nothing is written
- **WHEN** the user runs `lets go step-prompt --for plan` with the required flags in a repository
- **THEN** `git status --porcelain` prints the same before and after the run, and no file appears under `.workspace/`

#### Scenario: No outside program
- **WHEN** stand-ins for `gh`, `openspec` and every resolver's CLI are first on `PATH`, and the user runs `lets go step-prompt --for shape --idea "x" --branch main --questions ask`
- **THEN** no stand-in is called

#### Scenario: A dispute round's prompt writes nothing
- **WHEN** the user runs `lets go step-prompt --for test` with the required flags, in a repository whose open record holds a message to `test`
- **THEN** `git status --porcelain` prints the same before and after the run, and the record is unchanged

### Requirement: The step-prompt help names the steps and flags
`lets go --help` SHALL name `step-prompt`. `lets go step-prompt --help` SHALL name each `--for` value, each flag and which steps take it, say that `build-contracts` is the build step's contracts round, say that the prompt goes to stdout and that the command writes no file, and name the exit codes 0 and 2.

#### Scenario: The group's help
- **WHEN** the user runs `lets go --help`
- **THEN** the output names `questions` and `step-prompt`

#### Scenario: The command's help
- **WHEN** the user runs `lets go step-prompt --help`
- **THEN** the output names `shape`, `plan`, `review-plan`, `build-contracts`, `build`, `test`, `review-build`, `story` and `contracts round`, each of `--name`, `--issue`, `--issue-url`, `--branch`, `--idea`, `--searched`, `--parent`, `--checkout`, `--schema`, `--route`, `--questions`, `--blocker`, `--blocker-branch`, `--blocker-pr` and `--omit-code-review`, does not name `--dispute-file` or `--missed-by`, and names the exit codes `0` and `2`

## REMOVED Requirements

### Requirement: A dispute round's test prompt holds a Dispute section
**Reason**: The dispute round is gone. A delegate disputes work with a message, and the session that did the work gets it.
**Migration**: `lets delegate step run --message <id>` puts a `## Messages` section in the prompt, as *The Messages section tells the session how to act*, in *delegate-step*, says.

### Requirement: A repeated build's prompt names the missed work
**Reason**: A message holds the same facts: who found the work, what is missing and the evidence.
**Migration**: `lets go message write --to build`, then `lets delegate step run --message <id>`, as *A repeated build gets a message about the missed work*, in *lets-go*, says.
