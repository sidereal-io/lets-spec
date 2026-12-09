## RENAMED Requirements
- FROM: `### Requirement: A plan step's prompt names the model lets asks for`
- TO: `### Requirement: A plan or build step's prompt names the model lets asks for`

## MODIFIED Requirements

### Requirement: A plan or build step's prompt names the model lets asks for
When `--for` is `plan` or `build`, `lets delegate step run` SHALL add an author section to the prompt it sends for each `--model` it asks a resolver for. The section SHALL start with the heading `## Author`. It SHALL name that `--model` value, exactly as given, such as `claude/claude-opus-5-5` or `gemini`. It SHALL hold one line, `Co-Authored-By: <model>`, with that `--model` value as `<model>`. It SHALL tell the session to put that line in the trailer block of every commit it makes in this step: the message's last paragraph, after a blank line, together with any other trailer the session or its harness adds. The section SHALL be the same for `plan` and `build`. When a resolver refuses a model and `lets` asks for the next one, the prompt sent for the next model SHALL name the next model, not the refused one. For every other `--for` value, `shape`, `story`, `review-plan` and `review-build`, the prompt SHALL hold no author section.

#### Scenario: A plan step on a named model
- **WHEN** `p.md` holds `PROMPT TEXT`, and the user runs `lets delegate step run --for plan --prompt-file p.md --model claude/claude-opus-5-5` with the other required options
- **THEN** the prompt sent to the resolver starts with `PROMPT TEXT`, holds a `## Author` section after it, and holds the line `Co-Authored-By: claude/claude-opus-5-5`

#### Scenario: A plan step on a bare family
- **WHEN** the user runs `lets delegate step run --for plan --model gemini` with the other required options
- **THEN** the prompt sent to the resolver holds the line `Co-Authored-By: gemini`

#### Scenario: The first model is refused
- **WHEN** the user runs `lets delegate step run --for plan --model gpt/gpt-6-luna --model claude/claude-opus-5-5`, and the resolver refuses `gpt/gpt-6-luna`
- **THEN** the prompt sent for `claude/claude-opus-5-5` holds the line `Co-Authored-By: claude/claude-opus-5-5`, and does not name `gpt/gpt-6-luna`

#### Scenario: A build step on a named model
- **WHEN** `p.md` holds `PROMPT TEXT`, and the user runs `lets delegate step run --for build --prompt-file p.md --model gpt/gpt-6-luna` with the other required options
- **THEN** the prompt sent to the resolver is `PROMPT TEXT`, then the same `## Author` section that `--for plan --model gpt/gpt-6-luna` would send, holding the line `Co-Authored-By: gpt/gpt-6-luna`

#### Scenario: A build step after a refused model
- **WHEN** the user runs `lets delegate step run --for build --model gpt/gpt-6-luna --model claude/claude-opus-5-5`, and the resolver refuses `gpt/gpt-6-luna`
- **THEN** the prompt sent for `claude/claude-opus-5-5` holds the line `Co-Authored-By: claude/claude-opus-5-5`, and does not name `gpt/gpt-6-luna`

#### Scenario: Another step
- **WHEN** the user runs `lets delegate step run --for shape --prompt-file p.md --model claude/claude-opus-5-5` with the other required options
- **THEN** the prompt sent to the resolver is the prompt file's text, unchanged, with no `## Author` section

#### Scenario: A story step
- **WHEN** the user runs `lets delegate step run --for story --prompt-file p.md --model claude/claude-opus-5-5` with the other required options
- **THEN** the prompt sent to the resolver is the prompt file's text, unchanged, with no `## Author` section

#### Scenario: No resolver starts a session
- **WHEN** no resolver starts a session, so subagent saves the prompt and the command exits 3, and the user ran `lets delegate step run --for plan --model claude`
- **THEN** the saved prompt holds the line `Co-Authored-By: claude`

#### Scenario: No resolver starts a build session
- **WHEN** no resolver starts a session, so subagent saves the prompt and the command exits 3, and the user ran `lets delegate step run --for build --model claude`
- **THEN** the saved prompt holds the line `Co-Authored-By: claude`

### Requirement: Answers resume a step
`lets delegate step run` MAY take `--answers-file <path>`. The file SHALL be a YAML list of mappings, each with a string `question` and a string `answer`, and SHALL hold at least one. Each `question` and `answer` SHALL hold text other than white space. `lets` SHALL send the resolver the prompt file's text, then the author section when the step is `plan` or `build`, then one section that names each question and its answer, in order, and says those questions are settled and must not be asked again. A question or answer of several lines SHALL stay inside its own entry of that section. The caller SHALL be able to give the same `--prompt-file` as the run that reported `needs-input`. When the file cannot be read, is not such a list, is empty, or holds a blank question or answer, the command SHALL exit 2, name `--answers-file` on stderr, and ask no resolver.

#### Scenario: A resumed step
- **WHEN** `p.md` holds `PROMPT TEXT`, `a.yaml` holds one pair, question `Which schema?` and answer `lets-minimal`, and the user runs `lets delegate step run --for plan --prompt-file p.md --answers-file a.yaml` with the other required options
- **THEN** the prompt sent to the resolver starts with `PROMPT TEXT` and ends with a section that holds `Which schema?`, `lets-minimal`, and says the questions are settled

#### Scenario: A resumed plan step keeps the author section before the answers
- **WHEN** `a.yaml` holds one pair, and the user runs `lets delegate step run --for plan --prompt-file p.md --answers-file a.yaml --model claude/claude-opus-5-5` with the other required options
- **THEN** the `## Author` section comes after the prompt file's text and before the answers section

#### Scenario: A resumed build step keeps the author section before the answers
- **WHEN** `a.yaml` holds one pair, and the user runs `lets delegate step run --for build --prompt-file p.md --answers-file a.yaml --model claude/claude-opus-5-5` with the other required options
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
