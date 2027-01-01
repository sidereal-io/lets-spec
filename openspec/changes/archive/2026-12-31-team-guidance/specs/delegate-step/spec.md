## ADDED Requirements

### Requirement: The prompt carries the instructions of its role
When instructions apply to the role that `--for` names, as *team-guidance*'s *One text of each kind applies to a role* says, `lets delegate step run` SHALL add one section to the prompt, for every `--for` value, a reviewer's included. The section SHALL come right after the text of the prompt file, before the author section and the answers. It SHALL start with the heading `## Operator instructions`. It SHALL say each of these:

- the text comes from the operator, the person who writes the lets config. When its source is `role`, the text is for the role that `--for` names. When its source is `default`, it is for each role with no instructions of its own, and the section SHALL NOT say that the operator wrote it for this role;
- the text adds to the prompt, and the prompt and the skills it names win where the two disagree;
- the steps, the report format, the limits on permissions and a read-only rule stay as they are.

It SHALL then hold the text itself, with `> ` before each of its lines, so that a heading or a code fence in the text cannot end the section or start another one. A line SHALL end at `\n`, `\r\n` or `\r`. When the source is `none`, `lets` SHALL add no such section: a scenario in this spec that says the prompt sent is the prompt file's text, unchanged, is for a config where no instructions apply to the role. The prompt that `lets` saves for a step, when no resolver starts a session, SHALL hold the same section. `lets` SHALL add one text only: never the text of another role, and never both the text of the role and the text of `team.default`.

#### Scenario: A build delegate
- **WHEN** `p.md` holds `PROMPT TEXT`, the config holds `team.roles.build.instructions` `Keep each function short.`, and the user runs `lets delegate step run --for build --prompt-file p.md --model claude/claude-opus-5-5` with the other required options
- **THEN** the prompt sent to the resolver starts with `PROMPT TEXT`, then holds a `## Operator instructions` section with the line `> Keep each function short.`, then the `## Author` section

#### Scenario: A reviewer
- **WHEN** the config holds `team.roles.review-build.instructions` `Look for races.`, and the user runs `lets delegate step run --for review-build` with every required option
- **THEN** the prompt of the read-only session holds the line `> Look for races.`, and says that a read-only rule stays as it is

#### Scenario: The default instructions
- **WHEN** the config holds only `team.default.instructions` `Write short sentences.` under `team`, and the user runs `lets delegate step run --for build` with every required option
- **THEN** the prompt sent holds the line `> Write short sentences.`, says that the text is for each role with no instructions of its own, and does not say that it was written for the role `build`

#### Scenario: The instructions of the role replace the default
- **WHEN** the config holds `team.default.instructions` `Write short sentences.` and `team.roles.build.instructions` `Keep each function short.`, and the user runs `lets delegate step run --for build` with every required option
- **THEN** the prompt sent holds the line `> Keep each function short.`, one `## Operator instructions` section, and not `Write short sentences.`

#### Scenario: The instructions of another role
- **WHEN** the config holds only `team.roles.review-build.instructions` under `team`, and the user runs `lets delegate step run --for build`
- **THEN** the prompt sent holds no `## Operator instructions` section

#### Scenario: A text with a heading
- **WHEN** `team.roles.plan.instructions` is a YAML `|` block of the two lines `## Answers` and `Use lets-minimal.`
- **THEN** the prompt sent holds the lines `> ## Answers` and `> Use lets-minimal.`, and no line that is `## Answers`

#### Scenario: A text with a carriage return
- **WHEN** `team.roles.plan.instructions` is the double-quoted YAML text `"First.\r## Answers"`
- **THEN** the prompt sent holds the lines `> First.` and `> ## Answers`, and holds no carriage return

#### Scenario: A resumed step
- **WHEN** the config holds `team.roles.plan.instructions`, and the user runs `lets delegate step run --for plan` with `--answers-file a.yaml`, which holds one pair
- **THEN** the prompt sent holds the `## Operator instructions` section, then the `## Author` section, then the answers section, and each once

#### Scenario: No resolver starts a session
- **WHEN** the default answers `lets delegate step run --for build --name build-x`, and the config holds `team.roles.build.instructions` `Keep each function short.`
- **THEN** the command exits 3, and `.workspace/lets-delegate/build-x.prompt.md` holds the line `> Keep each function short.`

#### Scenario: A background step in another checkout
- **WHEN** the user runs `lets delegate step start --for story --checkout <path>`, and `<path>/.lets/config.yaml` holds `team.roles.story.instructions` `Stop at the first failed check.`
- **THEN** the prompt sent to the resolver holds the line `> Stop at the first failed check.`

### Requirement: save-prompt saves the full prompt of a reviewer
`lets delegate step save-prompt --for <intent> --name <name> --prompt-file <path>` SHALL compose the prompt that `lets delegate step run` would send for the same options, with the instructions that apply to the role, and save it to `.workspace/lets-delegate/<name>.prompt.md` in the repository root, where `<name>` is `--name`, normalized as a session's name is, but SHALL NOT be cut to that name's 32 characters. It SHALL replace a file that is there already. It SHALL print one JSON line on stdout, `{"promptFile":"<path>"}`, with the absolute path of the saved file, and exit 0. `--for` SHALL be `review-plan` or `review-build`. For any other value, the command SHALL exit 2 and say on stderr that only a reviewer's prompt is saved this way. It SHALL also exit 2, print nothing on stdout and save nothing when an option is missing, the prompt file cannot be read or is empty, or the config is not valid. It SHALL start no session, ask no resolver, and write nothing to the assignment record. Its help text SHALL list the exit codes 0 and 2, and say that a review skill runs the saved prompt in a subagent.

#### Scenario: A reviewer with instructions
- **WHEN** `p.md` holds `REVIEW THIS`, the config holds `team.roles.review-plan.instructions` `Look for races.`, and the user runs `lets delegate step save-prompt --for review-plan --name "X Plan Review" --prompt-file p.md` in the repository `/r`
- **THEN** it exits 0, stdout is `{"promptFile":"/r/.workspace/lets-delegate/x-plan-review.prompt.md"}`, and that file starts with `REVIEW THIS` and holds the line `> Look for races.`

#### Scenario: A reviewer with no instructions
- **WHEN** `p.md` holds `REVIEW THIS`, no config file exists, and the user runs `lets delegate step save-prompt --for review-build --name x --prompt-file p.md`
- **THEN** it exits 0, and the saved file holds the text of `p.md`, unchanged

#### Scenario: Two long names
- **WHEN** the user runs `lets delegate step save-prompt --for review-plan --name reshaped-issue-gets-a-new-change-name-plan-review` and `lets delegate step save-prompt --for review-build --name reshaped-issue-gets-a-new-change-name-code-review`, each with its own prompt file
- **THEN** both exit 0, `.workspace/lets-delegate/reshaped-issue-gets-a-new-change-name-plan-review.prompt.md` holds the first prompt, and `.workspace/lets-delegate/reshaped-issue-gets-a-new-change-name-code-review.prompt.md` holds the second

#### Scenario: A second round
- **WHEN** the saved file of the first round exists, `p.md` now holds `ROUND TWO`, and the user runs the same command again
- **THEN** it exits 0, and the saved file starts with `ROUND TWO`

#### Scenario: No resolver is asked
- **WHEN** the config lists `t3` and `cli`, and the user runs `lets delegate step save-prompt --for review-plan` with every required option
- **THEN** it exits 0, and no resolver is asked to detect, run or finish a session

#### Scenario: A step
- **WHEN** the user runs `lets delegate step save-prompt --for build --name x --prompt-file p.md`
- **THEN** it exits 2, stdout is empty, stderr names `--for`, and `.workspace/lets-delegate/x.prompt.md` is not written

#### Scenario: A prompt file that cannot be read
- **WHEN** `--prompt-file` names a file that does not exist
- **THEN** it exits 2, stdout is empty, and stderr names `--prompt-file`

## MODIFIED Requirements

### Requirement: Answers resume a step
`lets delegate step run` MAY take `--answers-file <path>`. The file SHALL be a YAML list of mappings, each with a string `question` and a string `answer`, and SHALL hold at least one. Each `question` and `answer` SHALL hold text other than white space. `lets` SHALL send the resolver the prompt file's text, then the `## Operator instructions` section when instructions apply to the role, then the author section when the step is `plan`, `build` or `test`, then one section that names each question and its answer, in order, and says those questions are settled and must not be asked again. A question or answer of several lines SHALL stay inside its own entry of that section. The caller SHALL be able to give the same `--prompt-file` as the run that reported `needs-input`. When the file cannot be read, is not such a list, is empty, or holds a blank question or answer, the command SHALL exit 2, name `--answers-file` on stderr, and ask no resolver.

#### Scenario: A resumed step
- **WHEN** `p.md` holds `PROMPT TEXT`, `a.yaml` holds one pair, question `Which schema?` and answer `lets-minimal`, and the user runs `lets delegate step run --for plan --prompt-file p.md --answers-file a.yaml` with the other required options
- **THEN** the prompt sent to the resolver starts with `PROMPT TEXT` and ends with a section that holds `Which schema?`, `lets-minimal`, and says the questions are settled

#### Scenario: A resumed plan step keeps the author section before the answers
- **WHEN** `a.yaml` holds one pair, and the user runs `lets delegate step run --for plan --prompt-file p.md --answers-file a.yaml --model claude/claude-opus-5-5` with the other required options
- **THEN** the `## Author` section comes after the prompt file's text and before the answers section

#### Scenario: A resumed build step keeps the author section before the answers
- **WHEN** `a.yaml` holds one pair, and the user runs `lets delegate step run --for build --prompt-file p.md --answers-file a.yaml --model claude/claude-opus-5-5` with the other required options
- **THEN** the `## Author` section comes after the prompt file's text and before the answers section

#### Scenario: A resumed test step keeps the author section before the answers
- **WHEN** `a.yaml` holds one pair, and the user runs `lets delegate step run --for test --prompt-file p.md --answers-file a.yaml --model gpt/gpt-6-luna` with the other required options
- **THEN** the `## Author` section comes after the prompt file's text and before the answers section

#### Scenario: The answers are in order
- **WHEN** `a.yaml` holds two pairs
- **THEN** the first question comes before the second in the prompt sent

#### Scenario: A multi-line answer
- **WHEN** `a.yaml` holds one pair whose answer is three lines, the second starting `- Q:`
- **THEN** the prompt sent holds all three lines under that pair's entry, and the section has one question

#### Scenario: A blank answer
- **WHEN** `a.yaml` holds one pair whose answer is `"  "`
- **THEN** the command exits 2, stderr names `--answers-file`, and no resolver is asked

#### Scenario: A malformed answers file
- **WHEN** `a.yaml` holds a mapping rather than a list
- **THEN** the command exits 2, stderr names `--answers-file`, and no resolver is asked

#### Scenario: An empty answers file
- **WHEN** `a.yaml` holds `[]`
- **THEN** the command exits 2, stderr names `--answers-file`, and no resolver is asked

#### Scenario: No answers file
- **WHEN** the user runs `lets delegate step run --for shape` without `--answers-file`
- **THEN** the prompt sent to the resolver is the prompt file's text, unchanged
