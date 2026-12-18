<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## MODIFIED Requirements

### Requirement: Each step runs through lets delegate step
`lets-go` SHALL run shape, when it is needed, then plan, review plan, build contracts, test, build and review build, in that order. Build contracts and build are the build step's two build rounds: the contracts round and the code round. The test step runs between them. It SHALL run shape when *Check the issue* or *Start from an idea* sends the run to *Run the shape step*, before the walk. It SHALL run each other step when the walk of *lets-go walks the step table* reaches its row and finds it not done. For each step it SHALL write the prompt to `.workspace/lets-go/<session>-prompt.md`. `<step>` is `shape`, `plan`, `review-plan`, `build-contracts`, `test`, `build` or `review-build`. `<for>` is the `--for` value that starts the step's own session: `<step>` for shape, plan, test and build, `plan` for review plan, and `build` for build contracts and for review build. So the contracts round reads `delegate.build.guidance` and credits the build model, as the code round does, and the test step reads `delegate.test.guidance` and credits its own model. `lets-go` SHALL rank the test step's models as it ranks any other step's, and SHALL add no rule of its own about the build model's family: `lets delegate step instructions` already lists the models outside that family first, as *delegate-instructions* says. `lets-go` SHALL NOT pass `--for review-plan` or `--for review-build`, which start a read-only reviewer, as *delegate-step* says; the review step's own skill starts that reviewer. `<session>` is the step's session label: `<name>-<step>`, where `<name>` is the change's name, for every step but shape. For the shape step, it is `<shape-name>-shape`, where `<shape-name>` is the name `lets go shape-name` prints for the step's input, as *The shape step shapes an idea or an unshaped issue* says. It SHALL get the step's models from the `lets-choose-model` skill, for `--for <for>`, naming no author family, so the skill runs `lets delegate step instructions --for <for>`, leaves out a model the guidance rules out, and ranks the rest by the guidance first, then the order the options came in. `lets-go` SHALL hold no ranking rule of its own. When the skill returns `none-listed`, `lets-go` SHALL pass its own family as the one model. When it returns `none-allowed`, `lets-go` SHALL act as *lets-go asks which model to allow when the guidance allows none* says. It SHALL then run `lets delegate step run --for <for> --name <session> --prompt-file <that file> --effort high`, with one `--model` per ranked option, best first. `.workspace/lets-go/<session>-answers.yaml` can exist before the step's first round. When it holds at least one pair, that round SHALL add `--answers-file` with that file, as a resumed round does. An empty or unreadable answers file SHALL count as absent. Stdout SHALL go to `.workspace/lets-go/<session>-report.json` and stderr to `.workspace/lets-go/<session>-meta.txt`. When the skill returns `failed`, because `step instructions` exited non-zero, or `step run` exits non-zero other than 3, it SHALL show the user the command's stderr and stop.

#### Scenario: The skill names both commands
- **WHEN** a reader reads `skills/lets-go/SKILL.md`
- **THEN** the reader finds the `lets-choose-model` skill named in *Run a step*, `lets delegate step run --for <for>`, `delegate.plan.guidance`, `delegate.build.guidance` and `none-listed`, and does not find `delegate.step.` or `the guidance first, then the order the options came in`

#### Scenario: The skill names the key each review step reads
- **WHEN** a reader reads *Run a step* in `skills/lets-go/SKILL.md`
- **THEN** it says that the review plan step runs with `--for plan` and reads `delegate.plan.guidance`, that the review build step runs with `--for build` and reads `delegate.build.guidance`, and that `delegate.review-plan` and `delegate.review-build` steer the reviewers those steps start

#### Scenario: A step with a resolver
- **WHEN** `step instructions --for plan` lists `claude/claude-opus-5-5` and `gpt/gpt-6-luna`, and the guidance prefers `gpt`
- **THEN** `lets-go` runs `step run --for plan --name lets-go-chore-plan` with `--model gpt/gpt-6-luna --model claude/claude-opus-5-5`

#### Scenario: A run that starts at apply
- **WHEN** the first step the walk finds not done is build
- **THEN** `lets-go` writes no plan prompt and no review plan prompt, and the first `step run` is `--for build`

#### Scenario: An answers file from an interrupted run
- **WHEN** `.workspace/lets-go/lets-go-chore-plan-answers.yaml` exists with one pair before the plan step's first round
- **THEN** that round's `step run` carries `--answers-file .workspace/lets-go/lets-go-chore-plan-answers.yaml`

#### Scenario: An empty answers file
- **WHEN** `.workspace/lets-go/lets-go-chore-plan-answers.yaml` exists and is empty
- **THEN** the first round's `step run` carries no `--answers-file`

#### Scenario: A timeout
- **WHEN** `step run` exits 6
- **THEN** `lets-go` shows the user the meta file, names the step, and stops without running the step again

#### Scenario: The shape step's answers file
- **WHEN** the user runs `lets-go add a --quiet flag to lets sync` again after a run stopped, and `.workspace/lets-go/idea-add-a-quiet-flag-to-f1ade72f-shape-answers.yaml` holds two pairs
- **THEN** the shape step's first round carries `--answers-file` with that file

#### Scenario: The review plan step's name
- **WHEN** the walk reaches review plan for the change `lets-go-story` and finds it not done
- **THEN** `lets-go` writes `.workspace/lets-go/lets-go-story-review-plan-prompt.md`, and runs `step run --for plan --name lets-go-story-review-plan` with it

#### Scenario: The review build step's own session
- **WHEN** the walk reaches review build for the change `lets-go-story` and finds it not done
- **THEN** `lets-go` runs `step instructions --for build`, then `step run --for build --name lets-go-story-review-build`, and runs no `step run --for review-build`

#### Scenario: The contracts round's session
- **WHEN** the walk reaches build contracts for the change `lets-go-story` and finds it not done
- **THEN** `lets-go` writes `.workspace/lets-go/lets-go-story-build-contracts-prompt.md` with `lets go step-prompt --for build-contracts`, runs `step instructions --for build`, then `step run --for build --name lets-go-story-build-contracts`, and runs no `step run --for build-contracts`

#### Scenario: The test step's session
- **WHEN** the walk reaches test for the change `lets-go-story` and finds it not done
- **THEN** `lets-go` writes `.workspace/lets-go/lets-go-story-test-prompt.md` with `lets go step-prompt --for test`, runs `step instructions --for test`, then `step run --for test --name lets-go-story-test`

#### Scenario: The test step's guidance
- **WHEN** `lets delegate step instructions --for test` lists `claude/claude-opus-5-5` and `gpt/gpt-6-luna`, in that order, its `guidance` is `null`, and the build model was `claude/claude-opus-5-5`, but the contracts round's commit has no `Co-Authored-By` trailer that names a family, so the command kept the resolver's order
- **THEN** `lets-go` runs the test step with `--model claude/claude-opus-5-5 --model gpt/gpt-6-luna`, in that order, and moves no model ahead for its family

#### Scenario: The skill leaves the family order to the command
- **WHEN** a reader reads *The change's name* in `skills/lets-go/SKILL.md`
- **THEN** it says that `lets delegate step instructions` lists the models outside the builder's family first, and does not contain `no rule here ties them to the build model's family`

### Requirement: An epic run runs each story in a child session
After *Set the question mode* has set `<mode>` for the story the epic run picked, with the story's branch `<name>` checked out in its worktree `<path>`, `lets-go` SHALL start the story's run in a child `lets-go` session, in the background, in this order:

1. Write the story prompt to `.workspace/lets-go/<name>-story-prompt.md` in the epic run's checkout, by running `lets go step-prompt --for story --name <name> --issue <i> --issue-url <issue-url> --parent <parent> --checkout <path> --schema <schema> --route <route line> --questions <mode>` and sending its stdout to that file. The `go-step-prompt` capability says what the story prompt holds. For a stacked story, the command SHALL carry the same `--blocker`, `--blocker-branch` and `--blocker-pr` as the story's step prompts. For a story that is not stacked, it SHALL carry none of them. When the command exits non-zero, the epic run SHALL stop the story's run, with the command's stderr as the story's reason.
2. Remove `.workspace/lets-go/<name>-story-answers.yaml` in the epic run's checkout, and each `.workspace/lets-go/<name>-<step>-rounds.txt` in the worktree, where the child keeps them, so the story run starts with no answers and no counted rounds. Do this only before the story's first child session in this run, never when relaying its questions.
3. Get the story run's models from the `lets-choose-model` skill, for `--for story`, naming no author family, as *Run a step* gets a step's. When the skill returns `none-listed`, pass its own family as the one model. When it returns `none-allowed`, act as *lets-go asks which model to allow when the guidance allows none* says for the epic run. When it returns `failed`, stop the story's run, with the stderr as the story's reason.
4. Run `lets delegate step start --for story --name <name>-story --checkout <path> --prompt-file .workspace/lets-go/<name>-story-prompt.md --report-file .workspace/lets-go/<name>-story-report.json --meta-file .workspace/lets-go/<name>-story-meta.txt --effort high`, with one `--model` per ranked option, best first. It returns once the child has started, and the epic run goes on without waiting for it.

While children run, the epic run SHALL print only its own lines: the `Picked` or `Resumed` lines, the `Stacks on` lines, the `Questions` lines, the questions it relays and their answers, and the stories' lines. It SHALL NOT print a child's `Skipped`, `Done` or `Failed` lines.

#### Scenario: The story prompt
- **WHEN** an epic run on #278 has created the worktree `.workspace/lets-go/worktrees/story-run-child-sessions` for #284, on `lets-standard`, at the question mode `auto`, stacked on #282, whose pull request #293 is from `epic-run-resume`
- **THEN** `.workspace/lets-go/story-run-child-sessions-story-prompt.md` starts with `You run a story run of a lets-go epic run: #284, for the change story-run-child-sessions, under #278.`, names `lets-standard`, the question mode `auto` and the worktree `.workspace/lets-go/worktrees/story-run-child-sessions`, says that the epic run has already claimed #284, routed it and checked the branch out, and holds a `## Stack` section with `--base epic-run-resume` and `Stacked on #293; merge that first.`

#### Scenario: A story that is not stacked
- **WHEN** the epic run writes the story prompt for #279, which has no open blocker
- **THEN** its `lets go step-prompt --for story` command carries no `--blocker`, and the story prompt holds no `## Stack` section

#### Scenario: The child's command
- **WHEN** `lets delegate step instructions --for story` lists `claude/claude-opus-5-5` then `gpt/gpt-6-luna`, and its guidance is `null`
- **THEN** the epic run runs `lets delegate step start --for story --name story-run-child-sessions-story --checkout .workspace/lets-go/worktrees/story-run-child-sessions --prompt-file .workspace/lets-go/story-run-child-sessions-story-prompt.md --report-file .workspace/lets-go/story-run-child-sessions-story-report.json --meta-file .workspace/lets-go/story-run-child-sessions-story-meta.txt --effort high --model claude/claude-opus-5-5 --model gpt/gpt-6-luna`

#### Scenario: Story guidance ranks the models
- **WHEN** `options` lists `claude/claude-opus-5-5` then `gpt/gpt-6-luna`, and the guidance is `Prefer gpt.`
- **THEN** the first `--model` is `gpt/gpt-6-luna`

#### Scenario: The story starts with no answers
- **WHEN** an earlier epic run left `.workspace/lets-go/story-run-child-sessions-story-answers.yaml` in the epic run's checkout, and `.workspace/lets-go/story-run-child-sessions-plan-rounds.txt` in the story's worktree
- **THEN** the epic run removes both before the story's first `lets delegate step start --for story`

#### Scenario: The child's step lines stay in the child
- **WHEN** the child skips plan and runs build, which reports `done`
- **THEN** the epic run prints neither `Skipped plan:` nor `Done build:`

## ADDED Requirements

### Requirement: lets-go asks which model to allow when the guidance allows none
When the `lets-choose-model` skill returns `none-allowed` for a step's session, at the top level of a run, `lets-go` SHALL put the skill's question to the user, at either question mode, with no recommendation, and SHALL wait for the answer before it starts the session. The question shows the guidance and the listed models, and asks which listed model to allow for this run. `lets-go` SHALL then ask the skill again with the model the user allowed, and run the step with the models it returns. When the answer names no listed model, the skill returns `none-allowed` again, with a question that names the rejected answer; `lets-go` SHALL put that question to the user, and SHALL start no session before the user allows a listed model. The answer SHALL hold for that step's rounds in this session only: when *Relay the questions* runs a later round of the same step, `lets-go` SHALL ask the skill again with the same allowed model, and not ask the user again. `lets-go` SHALL write the answer to no file and change no config, and SHALL ask again at any later step where the skill returns `none-allowed`. An epic run SHALL ask the same way for a story run's own session, `--for story`, with `#<i>: ` before the question, as it does for the questions it relays. That answer SHALL hold for that story's run in this session, so when *Relay a story run's questions* starts the child again, the epic run SHALL ask the skill again with the same allowed model, and not ask the user again.

#### Scenario: The plan step's guidance rules out every listed model
- **WHEN** `lets-go` runs at `auto`, `lets delegate step instructions --for plan` lists `gpt/gpt-6-luna` only, and `delegate.plan.guidance` is `Use claude only.`
- **THEN** `lets-go` shows the user `Use claude only.` and `gpt/gpt-6-luna`, asks which listed model to allow for this run, and runs no `lets delegate step run` before the answer

#### Scenario: The user allows a model
- **WHEN** the user answers `gpt/gpt-6-luna` to that question
- **THEN** `lets-go` runs the plan step with `--model gpt/gpt-6-luna`, and the `lets` config is unchanged

#### Scenario: The user names a model that is not listed
- **WHEN** the user answers `claude/claude-opus-5-5` to that question
- **THEN** `lets-go` asks the user again, with the skill's question that names `claude/claude-opus-5-5` as not listed, and runs no `lets delegate step run` before the answer

#### Scenario: A later step
- **WHEN** the user allowed `gpt/gpt-6-luna` for the plan step, and the skill returns `none-allowed` for the build contracts round of the same run
- **THEN** `lets-go` asks the user again before it starts the contracts round

#### Scenario: A later round of the same step
- **WHEN** the user allowed `gpt/gpt-6-luna` for the plan step, and the plan step's first round ends with `needs-input`
- **THEN** `lets-go` runs the plan step's next round with `--model gpt/gpt-6-luna`, and does not ask which model to allow again

#### Scenario: A story run started again
- **WHEN** an epic run's user allowed `gpt/gpt-6-luna` for #284's story run, and the child ends with `needs-input`
- **THEN** the epic run starts the child again with `--model gpt/gpt-6-luna`, and does not ask which model to allow again

### Requirement: A story run's child stops when the guidance allows no listed model
A story run's child SHALL ask the user nothing. When the `lets-choose-model` skill returns `none-allowed` for one of the story's steps, the child SHALL start no session for that step, and SHALL end with a `failed` report whose reason starts `stopped: the guidance allows no listed model for <step name>`, followed by the guidance and the listed models. For a dispute round, `<step name>` SHALL be `dispute round`, and the reason SHALL NOT start `failed at dispute round: `, because no round ran. The epic run SHALL settle the story from that report, as after any other stop in a child, and SHALL go on with its other stories.

#### Scenario: The test step in a child
- **WHEN** a story run's child reaches the test step, `lets delegate step instructions --for test` lists `gemini/gemini-3-pro` only, and `delegate.test.guidance` is `Never use gemini.`
- **THEN** the child runs no `lets delegate step run --for test`, and ends with a `failed` report whose reason starts `stopped: the guidance allows no listed model for test` and holds `Never use gemini.` and `gemini/gemini-3-pro`

#### Scenario: A dispute round in a child
- **WHEN** a story run's child runs a dispute round, and the `lets-choose-model` skill returns `none-allowed` for its `--for test` session
- **THEN** the child starts no dispute round session, and ends with a `failed` report whose reason starts `stopped: the guidance allows no listed model for dispute round`

#### Scenario: The epic run goes on
- **WHEN** the child of #284 ends with that report, and the story #285 of the same wave does not depend on #284
- **THEN** the epic run settles #284 from the report and goes on with #285
