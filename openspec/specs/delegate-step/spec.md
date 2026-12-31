# delegate-step Specification

## Purpose
Says what `lets delegate step` does: the kind of session it asks a resolver for, a step's report or a reviewer's findings, which it prints, its exit codes, its record line, and how a caller runs a step in the background or resumes it with answers.

## Requirements

### Requirement: A step runs in a session that may write files
`lets delegate step run --for <intent>`, for every intent but `review-plan` and `review-build`, SHALL ask the resolver that answers for a `step` session: one that may write files in the repository, and whose final message the resolver waits for. It SHALL send the normalized `--name`, the prompt, the repository root as the working directory, the family and model of `--model`, and `--effort`. It SHALL NOT compare the tree before and after the session, and SHALL NOT fail because the session changed files. An adapter without `step` declines every such intent, and the next resolver in the chain answers. *A reviewer runs in a read-only session* says what `--for review-plan` and `--for review-build` ask for.

#### Scenario: The resolver is asked for a step session
- **WHEN** the config lists `t3`, which runs steps, and the user runs `lets delegate step run --for build --name Build X --prompt-file p.md --effort high --model gpt/gpt-6-luna`
- **THEN** `t3` is asked for a `step` session named `build-x`, with the prompt, the repository root, the family `gpt`, the model `gpt-6-luna` and the effort `high`

#### Scenario: The session changed files
- **WHEN** the resolver's step session ends with a `done` report, and `git status` shows files changed outside `.workspace/`
- **THEN** `lets delegate step run` exits 0 and prints the report

#### Scenario: A resolver that runs no step
- **WHEN** the config lists a resolver that runs no step, then `subagent`, and the user runs `lets delegate step run --for plan` with every required option
- **THEN** the first resolver is not asked for a session, and the default answers

### Requirement: The step's session ends its final message with a step report
For every intent but `review-plan` and `review-build`, the session's final message SHALL end with a step report. A reviewer writes none, as *A reviewer's final message is its findings* says. A step report SHALL be a fenced code block tagged `step-report`, holding one YAML mapping, at the end of the session's final message. The block SHALL open with a line of three or more backticks followed by `step-report`. It SHALL close with a line of at least as many backticks and nothing else, so a shorter fence inside the block does not close it. The mapping SHALL hold `outcome`, one of `done`, `needs-input` or `failed`. A `done` report SHALL hold `evidence`, a non-empty list of strings. A `needs-input` report SHALL hold `questions`, a non-empty list of mappings, each with a string `question`, an optional string `recommendation`, an optional boolean `ask` and an optional `dispute`. `ask: true` marks a question that the caller asks the user whatever its question mode. `dispute` marks a build agent's question about a test it disputes, which the caller sends back to the test writer before the user is asked. It SHALL be a mapping that holds a string `test`, the test's name, and a string `file`, the test's file, each with text other than white space. A `dispute` of `null` SHALL count as none. The help text of `lets delegate step run` SHALL name `dispute`, with its `test` and `file`, among a question's keys. A `failed` report SHALL hold a string `reason`. `lets delegate step run` SHALL read the last such block in the final message. It SHALL ignore the text before the block and after it.

#### Scenario: A done report
- **WHEN** the final message ends with a `step-report` block holding `outcome: done` and `evidence` listing `commit 3f2a1c0` and `pull request #164`
- **THEN** `lets delegate step run` reads a `done` report with those two evidence lines

#### Scenario: A needs-input report with a recommendation
- **WHEN** the block holds `outcome: needs-input` and one question `Which schema?` with the recommendation `lets-minimal`
- **THEN** the report read has one question, `Which schema?`, with the recommendation `lets-minimal`

#### Scenario: A needs-input report without a recommendation
- **WHEN** the block holds `outcome: needs-input` and one question with no `recommendation`
- **THEN** the report read has that question, and no recommendation

#### Scenario: A fence inside the block
- **WHEN** the block opens with four backticks and `step-report`, a `reason` inside it quotes three lines fenced with three backticks, and the block closes with four backticks
- **THEN** the report is read whole, and its `reason` holds the quoted lines

#### Scenario: Prose before the block
- **WHEN** the final message holds two paragraphs of prose, then a valid `step-report` block
- **THEN** the report is read from the block, and the prose is not part of it

#### Scenario: A question marked for the user
- **WHEN** the block holds `outcome: needs-input` and one question `Which schema?` with the recommendation `lets-minimal` and `ask: true`
- **THEN** the report read has that question, its recommendation, and `ask` true

#### Scenario: An ask that is not a boolean
- **WHEN** the block holds `outcome: needs-input` and one question with `ask: "yes"`
- **THEN** the report read is `failed`, and its `reason` names `questions[0].ask`

#### Scenario: A question about a disputed test
- **WHEN** the block holds `outcome: needs-input` and one question whose `dispute` holds `test: records print the plan key` and `file: tests/go/records.test.ts`
- **THEN** the report read has that question, and its `dispute` holds that `test` and that `file`

#### Scenario: The help text names dispute
- **WHEN** the user runs `lets delegate step run --help`
- **THEN** the output names `dispute`, `test` and `file`

#### Scenario: A dispute that is not a mapping
- **WHEN** the block holds `outcome: needs-input` and one question with `dispute: true`
- **THEN** the report read is `failed`, and its `reason` names `questions[0].dispute`

#### Scenario: A dispute with no file
- **WHEN** the block holds `outcome: needs-input` and one question whose `dispute` holds only `test: records print the plan key`
- **THEN** the report read is `failed`, and its `reason` names `questions[0].dispute`

### Requirement: The command prints the report as one JSON line
When the session ends with a valid step report, `lets delegate step run` SHALL exit 0 and print the report on stdout as one JSON line whose first field is `outcome`. A `done` report SHALL also carry `date`: the time `lets` printed it, in ISO 8601 UTC, such as `2026-11-04T09:30:00Z`. A `needs-input` report's `questions` SHALL keep their order, each `recommendation` given, and `"ask":true` on each question marked `ask: true`. A question with `ask: false`, or with no `ask`, SHALL have no `ask` in the line. A question with a `dispute` SHALL keep it in the line, as a mapping that holds only its `test` and its `file`. A question with no `dispute`, or a `null` one, SHALL have no `dispute` in the line. Exit 0 SHALL mean that a report is on stdout, whatever its outcome.

#### Scenario: A done report with its date
- **WHEN** the session ends with a `done` report, and the clock reads `2026-11-04T09:30:00Z`
- **THEN** stdout is one JSON line starting `{"outcome":"done",` that holds `"evidence"` and `"date":"2026-11-04T09:30:00Z"`

#### Scenario: A needs-input report
- **WHEN** the session ends with a `needs-input` report holding two questions, the second with a recommendation
- **THEN** the command exits 0, and stdout is one JSON line starting `{"outcome":"needs-input",` whose `questions` has the two questions in order, the second with its `recommendation`

#### Scenario: A failed report from the session
- **WHEN** the session ends with a `failed` report whose reason is `tests fail on main`
- **THEN** the command exits 0, and stdout is one JSON line starting `{"outcome":"failed",` with `"reason":"tests fail on main"`

#### Scenario: A needs-input report with a marked question
- **WHEN** the session ends with a `needs-input` report holding two questions, the first with `ask: true` and the second with `ask: false`
- **THEN** stdout is one JSON line whose first question holds `"ask":true`, and whose second question holds no `ask`

#### Scenario: A needs-input report with a disputed test
- **WHEN** the session ends with a `needs-input` report whose one question has a `dispute` that holds `test: records print the plan key`, `file: tests/go/records.test.ts` and `line: 12`
- **THEN** stdout is one JSON line whose question holds `"dispute":{"test":"records print the plan key","file":"tests/go/records.test.ts"}`, and no `line`

### Requirement: A session that gives no valid report is a failed report
For every intent but `review-plan` and `review-build`, a final message can hold no `step-report` block, a block that is not YAML, an `outcome` that is not one of the three, or a report that lacks a field its outcome requires. In each case `lets delegate step run` SHALL exit 0 and print a `failed` report. Its `reason` SHALL say what is missing or wrong, and its `message` SHALL hold the session's final message. When the resolver reports that the session failed, for any intent, the command SHALL exit 0 and print a `failed` report whose `reason` is the resolver's message. The resolver gives no handle in that case, so the command SHALL ask no resolver to finish the session, and the record's `handle` SHALL be `null`.

#### Scenario: No block
- **WHEN** the session's final message is prose with no `step-report` block
- **THEN** the command exits 0, and stdout is one JSON line with `"outcome":"failed"`, a `reason` that names `step-report`, and a `message` holding the final message

#### Scenario: A done report with no evidence
- **WHEN** the block holds `outcome: done` and no `evidence`
- **THEN** the command exits 0, and stdout is one JSON line with `"outcome":"failed"` and a `reason` that names `evidence`

#### Scenario: An unknown outcome
- **WHEN** the block holds `outcome: partial`
- **THEN** the command exits 0, and stdout is one JSON line with `"outcome":"failed"` and a `reason` that names `partial`

#### Scenario: The session failed
- **WHEN** the resolver reports that the session stopped to ask
- **THEN** the command exits 0, stdout is one JSON line with `"outcome":"failed"` and a `reason` that says the session stopped to ask, no resolver is asked to finish a session, and the record on stderr has `"handle":null`

### Requirement: The step's exit codes
`lets delegate step run` SHALL exit 0 when a report is on stdout. It SHALL exit 2 on a usage error, a bad config, or when every resolver declines. It SHALL exit 3 when every `--model` is refused, with one line per model on stderr. It SHALL exit 4 when the outcome is unknown, such as a tree check that `git` cannot run after a reviewer, and 6 when the session does not finish in time. These SHALL be its only exit codes, for every intent: a failed session and a reviewer that changed files are `failed` reports at exit 0, and `lets delegate step run` SHALL never exit 5 or 7. On every code but 0, stdout SHALL be empty. The help text of `lets delegate step run` SHALL list these codes and say that exit 0 carries a report whatever its outcome. Its entry for exit 3 SHALL say that, when no resolver started a session, the step can run in a subagent with the saved prompt, and that `lets delegate step read` reads the subagent's step report.

#### Scenario: Every model refused
- **WHEN** the resolver refuses `gpt/gpt-6-astra` and `gemini`
- **THEN** the command exits 3, stdout is empty, and stderr has a line starting `gpt/gpt-6-astra: ` and a line starting `gemini: `

#### Scenario: Timeout
- **WHEN** the resolver reports that the session did not finish in time
- **THEN** the command exits 6 and stdout is empty

#### Scenario: A resolver that breaks
- **WHEN** the resolver that answers a step fails with the message `boom`
- **THEN** the command exits 4, stdout is empty, and stderr contains `boom`

#### Scenario: The help text
- **WHEN** the user runs `lets delegate step run --help`
- **THEN** the output lists exit codes 0, 2, 3, 4 and 6, lists neither 5 nor 7, and says exit 0 carries a report whatever its outcome

#### Scenario: The help text names step read at exit 3
- **WHEN** the user runs `lets delegate step run --help`
- **THEN** the entry for exit 3 says `subagent` and names `lets delegate step read`

### Requirement: The step's time limit
`lets delegate step run` SHALL give the session 120 minutes at every effort for `--for shape`, `--for plan`, `--for build` and `--for test`, and 600 minutes for `--for story`, unless `--timeout-minutes` gives another whole number of minutes. *A reviewer has time to finish* gives the time for `--for review-plan` and `--for review-build`.

#### Scenario: The default
- **WHEN** the user runs `lets delegate step run --for build --effort low` with the other required options
- **THEN** the resolver is asked for a session with a time limit of 120 minutes

#### Scenario: The test step default
- **WHEN** the user runs `lets delegate step run --for test --effort high` with the other required options
- **THEN** the resolver is asked for a session with a time limit of 120 minutes

#### Scenario: The story default
- **WHEN** the user runs `lets delegate step run --for story --effort high` with the other required options
- **THEN** the resolver is asked for a session with a time limit of 600 minutes

#### Scenario: An override
- **WHEN** the user adds `--timeout-minutes 30`
- **THEN** the resolver is asked for a session with a time limit of 30 minutes

#### Scenario: An override for a story
- **WHEN** the user runs `lets delegate step run --for story --timeout-minutes 900` with the other required options
- **THEN** the resolver is asked for a session with a time limit of 900 minutes

#### Scenario: The help text
- **WHEN** the user runs `lets delegate step run --help`
- **THEN** the output says a step has 120 minutes, a story 600, and a reviewer 30, or 45 at effort `high`, unless `--timeout-minutes` says otherwise

### Requirement: The step hands its session back to the resolver that made it
After the session gives its final message, `lets delegate step run` SHALL ask the resolver that made it to finish it. It SHALL finish with ok when the report's outcome is `done`, and without ok otherwise. So a session that needs input or failed is kept for a person to read. When finishing fails, the report SHALL stand, and stderr SHALL say the session could not be finished, naming its handle.

#### Scenario: A done step
- **WHEN** `t3` answers a step with handle `thread t-1`, and the session ends with a `done` report
- **THEN** `t3` is asked to finish `thread t-1` with ok

#### Scenario: A step that needs input
- **WHEN** the session ends with a `needs-input` report
- **THEN** the resolver is asked to finish the session without ok

#### Scenario: Finishing fails
- **WHEN** the session ends with a `done` report, and finishing `thread t-1` fails
- **THEN** the command exits 0, prints the report, and stderr says it could not finish `thread t-1`

### Requirement: The step record names the session that ran it
When `lets delegate step run` exits 0, for every intent but `review-plan` and `review-build`, it SHALL print one JSON line on stderr that holds `for`, the intent `--for` gives, as its first field, then `resolver`, `family`, `model`, `handle` and `durationSeconds`, and nothing else. *The reviewer's record says what the review was for* gives a reviewer's record. `model` SHALL be the model the resolver ran, or the `--model` value when that value names only a family. `handle` SHALL be the session's handle, or `null` when the resolver reported the session failed without one.

#### Scenario: The record
- **WHEN** `t3` answers `lets delegate step run --for plan --model claude/claude-opus-5-5` with handle `thread t-1` and a valid report
- **THEN** stderr ends with one JSON line that starts `{"for":"plan",` and holds `"resolver":"t3"`, `"family":"claude"`, `"model":"claude-opus-5-5"`, the handle and `durationSeconds`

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

### Requirement: step start runs a step in the background
`lets delegate step start` SHALL take every option of `lets delegate step run`, plus `--report-file <path>` and `--meta-file <path>`, which are required, and `--checkout <path>`, which is optional. It SHALL start, in the background, the session that `lets delegate step run` would run with the same options, and return at once. The background step SHALL pick its resolver as `lets delegate step run` would in the process where `step start` ran: the first resolver in `delegate.resolvers` that answers. A resolver that would answer `step run` there, `t3` included, SHALL answer the background step too, except that `t3` declines once the T3 server that was an ancestor of `step start` has stopped. The session SHALL run with the repository root of `--checkout` as its working directory, or the repository root of the working directory when `--checkout` is not given. Every relative path SHALL be read from the working directory `step start` ran in. When the background step ends, the report file SHALL hold what `lets delegate step run` would have printed on stdout, and the meta file what it would have printed on stderr. Once the step has started, `step start` SHALL print one JSON line, `{"name":"<name>","pid":<pid>}`, with the normalized `--name` and the background process's id, and exit 0. The name SHALL be normalized as a session's name is, but SHALL NOT be cut to that name's 32 characters. It SHALL keep what it needs to know about the run under `.workspace/` in the repository root where it ran.

#### Scenario: A story run in a worktree
- **WHEN** the user runs `lets delegate step start --for story --name Fix X --checkout .workspace/lets-go/worktrees/fix-x --prompt-file p.md --report-file r.json --meta-file m.txt --effort high --model gpt/gpt-6-luna`
- **THEN** the command exits 0 at once, prints one JSON line starting `{"name":"fix-x","pid":`, and the resolver is asked for a `step` session named `fix-x` whose working directory is the root of `.workspace/lets-go/worktrees/fix-x`

#### Scenario: A story run started inside T3 Code
- **WHEN** the config's `delegate.resolvers` is `[t3, subagent]`, the running T3 server is an ancestor of the process, and the user runs `lets delegate step start --for story --name fix-x --prompt-file p.md --report-file r.json --meta-file m.txt --effort high --model claude/claude-opus-5-5`, then exits that process before the background step picks its resolver
- **THEN** `t3` is asked for the `step` session, and `subagent` is not asked

#### Scenario: A resolver listed before t3 inside T3 Code
- **WHEN** the config's `delegate.resolvers` is `[cli, t3]`, `claude` is on `PATH`, the running T3 server is an ancestor of the process, and the user runs `lets delegate step start --for build` with every required option and `--model claude`
- **THEN** `cli` is asked for the `step` session, as `lets delegate step run` with the same options would ask it, and no T3 thread is created

#### Scenario: A name longer than 32 characters
- **WHEN** the user runs `lets delegate step start --name openspec-cli-is-the-projects-own-story` with the other options
- **THEN** the command prints one JSON line starting `{"name":"openspec-cli-is-the-projects-own-story","pid":`, and `lets delegate step wait --name openspec-cli-is-the-projects-own-story` names the step by that same name once it ends

#### Scenario: Paths for a step in a worktree
- **WHEN** the user runs `lets delegate step start --for story --name Fix X --checkout .workspace/lets-go/worktrees/fix-x --prompt-file p.md --report-file r.json --meta-file m.txt --model gpt/gpt-6-luna` in the repository root `/repo`
- **THEN** the background `lets delegate step run` is given `--prompt-file /repo/p.md` and `--exit-file /repo/.workspace/lets-delegate/fix-x.exit.json`, and none of `--checkout`, `--report-file` and `--meta-file`

#### Scenario: The report once the step ends
- **WHEN** a step started with `--report-file r.json --meta-file m.txt` ends with a `done` report
- **THEN** `r.json` holds one JSON line starting `{"outcome":"done",`, and `m.txt` holds the record line that `lets delegate step run` prints on stderr

#### Scenario: A usage error starts nothing
- **WHEN** the user runs `lets delegate step start` with no `--report-file`
- **THEN** the command exits 2, prints nothing on stdout, and starts no background process

#### Scenario: A prompt file that cannot be read
- **WHEN** `--prompt-file` names a file that does not exist
- **THEN** the command exits 2, its stderr names the file, and no background process starts

#### Scenario: The help text
- **WHEN** the user runs `lets delegate step start --help`
- **THEN** the output names `--checkout`, `--report-file` and `--meta-file`, lists exit codes 0 and 2, and says that `lets delegate step wait` tells when the step ends

### Requirement: step start refuses a name that is still running
`lets delegate step start` SHALL exit 2, and start nothing, when a background step that it started with the same normalized `--name`, from the same repository root, has not ended yet. Its stderr SHALL name the step and the id of the process that runs it, so the user can find or stop that process. Once that step has ended, `step start` SHALL accept the name again, and the new run SHALL replace the old one.

#### Scenario: A name that runs
- **WHEN** a background step named `fix-x-story` runs, and the user runs `lets delegate step start --name fix-x-story` again
- **THEN** the command exits 2, stderr names `fix-x-story` and the id of its running process, and no second process starts

#### Scenario: A name that has ended
- **WHEN** the background step named `fix-x-story` has ended with a `needs-input` report, and the user runs `lets delegate step start --name fix-x-story --answers-file a.yaml` with the other options
- **THEN** the command exits 0, and a new background step starts with the answers

### Requirement: step wait names the next background step to end
`lets delegate step wait` SHALL take one or more `--name <name>`, each the name of a background step that `lets delegate step start` started from the same repository root. It SHALL wait until one of them has ended, print one JSON line, `{"name":"<name>","exit":<code>}`, and exit 0. `<code>` SHALL be the exit code that `lets delegate step run` gave for that step: 0 when a report is in its report file, whatever its outcome, or 2, 3, 4 or 6. When several of the named steps have ended, it SHALL name the one that ended first. A named step that ended before `step wait` started SHALL be named at once. `step wait` SHALL change neither the report file nor the meta file of a step that ended with an exit code.

#### Scenario: The first of two to end
- **WHEN** the background steps `a-story` and `b-story` run, and `b-story` ends first with a report
- **THEN** `lets delegate step wait --name a-story --name b-story` prints `{"name":"b-story","exit":0}` and exits 0

#### Scenario: A step that ended earlier
- **WHEN** the background step `a-story` ended with exit 3 before the user runs `lets delegate step wait --name a-story`
- **THEN** the command prints `{"name":"a-story","exit":3}` at once and exits 0

#### Scenario: Two ended steps
- **WHEN** `a-story` ended at 10:00 and `b-story` at 10:05, and the user runs `lets delegate step wait --name b-story --name a-story`
- **THEN** the command prints `{"name":"a-story","exit":0}`

### Requirement: step wait reports a background step that ended without an exit code
When the process of a named background step has ended without recording an exit code, such as a process that was killed, `lets delegate step wait` SHALL count the step as ended with exit 4, the code for an unknown outcome. It SHALL append one line to that step's meta file, `lets delegate: the background step ended without an exit code`, so the caller reads a reason there, as for any other exit 4.

#### Scenario: A killed process
- **WHEN** the process of the background step `a-story` was killed, and the step recorded no exit code
- **THEN** `lets delegate step wait --name a-story` prints `{"name":"a-story","exit":4}`, and the meta file ends with `lets delegate: the background step ended without an exit code`

### Requirement: step wait's exit codes
`lets delegate step wait` SHALL exit 0 when it names a step that ended. It SHALL exit 2 on a usage error, such as no `--name`, or a name that no `lets delegate step start` started from this repository root, and its stderr SHALL name that name. It SHALL wait with no time limit, unless `--timeout-minutes` gives a whole number of minutes. When that time passes and none of the named steps has ended, it SHALL exit 6, and leave every named step running. On every code but 0, stdout SHALL be empty. The help text of `lets delegate step wait` SHALL list these codes.

#### Scenario: An unknown name
- **WHEN** no background step named `c-story` was started here, and the user runs `lets delegate step wait --name c-story`
- **THEN** the command exits 2, stdout is empty, and stderr names `c-story`

#### Scenario: A time limit that passes
- **WHEN** the background step `a-story` runs for longer than 5 minutes, and the user runs `lets delegate step wait --name a-story --timeout-minutes 5`
- **THEN** the command exits 6 after 5 minutes, stdout is empty, and `a-story` still runs

#### Scenario: The help text
- **WHEN** the user runs `lets delegate step wait --help`
- **THEN** the output lists exit codes 0, 2 and 6, and says that the step's report is in the report file `lets delegate step start` was given

### Requirement: step read prints the step report from a final message
`lets delegate step read --message-file <path>` SHALL read the file at `<path>` as a session's final message, such as the final message of a subagent that ran a step. It SHALL print the report that `lets delegate step run` would print for a session that ended with that final message, by the rules of *The step's session ends its final message with a step report*, *The command prints the report as one JSON line* and *A session that gives no valid report is a failed report*. So a `done` report SHALL carry `date`, the time `lets` printed it, and a final message with no valid report SHALL be a `failed` report whose `reason` says what is wrong and whose `message` holds the final message. A relative `<path>` SHALL be read from the working directory. `step read` SHALL start no session, ask no resolver and read no lets config, so it runs wherever `step run` exited 3. At exit 0, it SHALL print nothing on stderr.

#### Scenario: A done report with its date
- **WHEN** `m.md` holds two paragraphs of prose, then a `step-report` block with `outcome: done` and `evidence` listing `commit 3f2a1c0`, the clock reads `2026-11-04T09:30:00Z`, and the user runs `lets delegate step read --message-file m.md`
- **THEN** the command exits 0, stdout is one JSON line starting `{"outcome":"done",` that holds `"evidence":["commit 3f2a1c0"]` and `"date":"2026-11-04T09:30:00Z"`, and stderr is empty

#### Scenario: A needs-input report with marked questions
- **WHEN** `m.md` ends with a `needs-input` report holding two questions, the first with `ask: true` and the recommendation `lets-minimal`, the second with `ask: false`
- **THEN** the command exits 0, and stdout is one JSON line starting `{"outcome":"needs-input",` whose first question holds `"recommendation":"lets-minimal"` and `"ask":true`, and whose second question holds no `ask`

#### Scenario: A failed report from the subagent
- **WHEN** `m.md` ends with a `failed` report whose reason is `tests fail on main`
- **THEN** the command exits 0, and stdout is `{"outcome":"failed","reason":"tests fail on main"}`

#### Scenario: No block
- **WHEN** `m.md` holds prose and no `step-report` block
- **THEN** the command exits 0, and stdout is one JSON line with `"outcome":"failed"`, a `reason` that names `step-report`, and a `message` holding the text of `m.md`

#### Scenario: A done report with no evidence
- **WHEN** `m.md` ends with a `step-report` block holding `outcome: done` and no `evidence`
- **THEN** the command exits 0, and stdout is one JSON line with `"outcome":"failed"` and a `reason` that names `evidence`

#### Scenario: The same report as step run
- **WHEN** a resolver's step session ends with the final message that `m.md` holds, and the clock reads the same time for both commands
- **THEN** `lets delegate step read --message-file m.md` prints the same line on stdout as `lets delegate step run` does for that session

#### Scenario: A config that is not valid
- **WHEN** the repository's `.lets/config.yaml` is not valid YAML, and `m.md` ends with a valid `done` report
- **THEN** `lets delegate step read --message-file m.md` exits 0 and prints the report

### Requirement: step read's exit codes
`lets delegate step read` SHALL exit 0 when a report is on stdout, whatever its outcome. It SHALL exit 2 on a usage error: no `--message-file`, or a file it cannot read. At exit 2, stdout SHALL be empty, and stderr SHALL name `--message-file`. The help text of `lets delegate step read` SHALL list these codes, say that exit 0 carries a report whatever its outcome, and say that it reads the report by the rules `lets delegate step run` uses.

#### Scenario: No message file
- **WHEN** the user runs `lets delegate step read` with no `--message-file`
- **THEN** the command exits 2, stdout is empty, and stderr names `--message-file`

#### Scenario: A file that cannot be read
- **WHEN** the user runs `lets delegate step read --message-file missing.md`, and `missing.md` does not exist
- **THEN** the command exits 2, stdout is empty, and stderr names `--message-file` and `missing.md`

#### Scenario: The help text
- **WHEN** the user runs `lets delegate step read --help`
- **THEN** the output names `--message-file`, lists exit codes 0 and 2, says exit 0 carries a report whatever its outcome, and names `lets delegate step run`

### Requirement: A plan, build or test step's prompt names the model lets asks for
When `--for` is `plan`, `build` or `test`, `lets delegate step run` SHALL add an author section to the prompt it sends for each `--model` it asks a resolver for. The section SHALL start with the heading `## Author`. It SHALL name that `--model` value, exactly as given, such as `claude/claude-opus-5-5` or `gemini`. It SHALL hold one line, `Co-Authored-By: <model>`, with that `--model` value as `<model>`. It SHALL tell the session to put that line in the trailer block of every commit it makes in this step: the message's last paragraph, after a blank line, together with any other trailer the session or its harness adds. The section SHALL be the same for `plan`, `build` and `test`. When a resolver refuses a model and `lets` asks for the next one, the prompt sent for the next model SHALL name the next model, not the refused one. For every other `--for` value, `shape`, `story`, `review-plan` and `review-build`, the prompt SHALL hold no author section.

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

#### Scenario: A test step on a named model
- **WHEN** `p.md` holds `PROMPT TEXT`, and the user runs `lets delegate step run --for test --prompt-file p.md --model gpt/gpt-6-luna` with the other required options
- **THEN** the prompt sent to the resolver is `PROMPT TEXT`, then the same `## Author` section that `--for plan --model gpt/gpt-6-luna` would send, holding the line `Co-Authored-By: gpt/gpt-6-luna`

#### Scenario: A test step after a refused model
- **WHEN** the user runs `lets delegate step run --for test --model gpt/gpt-6-luna --model claude/claude-opus-5-5`, and the resolver refuses `gpt/gpt-6-luna`
- **THEN** the prompt sent for `claude/claude-opus-5-5` holds the line `Co-Authored-By: claude/claude-opus-5-5`, and does not name `gpt/gpt-6-luna`

#### Scenario: Another step
- **WHEN** the user runs `lets delegate step run --for shape --prompt-file p.md --model claude/claude-opus-5-5` with the other required options
- **THEN** the prompt sent to the resolver is the prompt file's text, unchanged, with no `## Author` section

#### Scenario: A story run
- **WHEN** the user runs `lets delegate step run --for story --prompt-file p.md --model claude/claude-opus-5-5` with the other required options
- **THEN** the prompt sent to the resolver is the prompt file's text, unchanged, with no `## Author` section

#### Scenario: No resolver starts a session
- **WHEN** no resolver starts a session, so subagent saves the prompt and the command exits 3, and the user ran `lets delegate step run --for plan --model claude`
- **THEN** the saved prompt holds the line `Co-Authored-By: claude`

#### Scenario: No resolver starts a build session
- **WHEN** no resolver starts a session, so subagent saves the prompt and the command exits 3, and the user ran `lets delegate step run --for build --model claude`
- **THEN** the saved prompt holds the line `Co-Authored-By: claude`

### Requirement: A reviewer runs in a read-only session
`lets delegate step run --for review-plan` and `--for review-build` SHALL start a reviewer: they SHALL ask the resolver that answers for a read-only session, whose final message the resolver waits for. They SHALL send the normalized `--name`, the prompt, the repository root as the working directory, the family and model of `--model`, and `--effort`. A resolver that runs no `step` session SHALL still answer a reviewer. Before the session starts, the command SHALL note each file that `git status` shows as changed. After the session, it SHALL compare the tree again. A file the session changed outside `.workspace/`, that was not already changed before it started, SHALL make the report `failed`, with a `reason` that says the session changed files outside `.workspace/` and names the session's handle. The command SHALL then ask the resolver to finish the session without ok, so it is kept for a person to read.

#### Scenario: The resolver is asked for a read-only session
- **WHEN** the config lists `t3`, and the user runs `lets delegate step run --for review-plan --name X Plan Review --prompt-file p.md --source-family claude --effort medium --model gpt/gpt-6-luna`
- **THEN** `t3` is asked for a read-only session named `x-plan-review`, with the prompt, the repository root, the family `gpt`, the model `gpt-6-luna` and the effort `medium`, and is not asked for a `step` session

#### Scenario: A reviewer that changed a file
- **WHEN** the reviewer's session ends with a final message, and `git status` shows `src/a.ts` changed, which was not changed before it started
- **THEN** the command exits 0, stdout is one JSON line with `"outcome":"failed"` and a `reason` that says the session changed files outside `.workspace/`, and the resolver is asked to finish the session without ok

#### Scenario: A scratch file and the user's own change
- **WHEN** `src/b.ts` was changed before the reviewer started, and the session writes only `.workspace/notes.md`
- **THEN** the command exits 0 with a `done` report

#### Scenario: The tree cannot be checked
- **WHEN** the reviewer's session ends with a final message, and `git status` fails afterwards
- **THEN** the command exits 4, stdout is empty, stderr says the tree could not be checked and names the session's handle, and the resolver is asked to finish the session without ok

### Requirement: A reviewer's final message is its findings
For `--for review-plan` and `--for review-build`, the command SHALL NOT look for a `step-report` block. When the session ends with a final message that holds more than white space, and the tree check passes, the command SHALL exit 0 and print one JSON line on stdout, `{"outcome":"done","findings":<final message>,"date":<date>}`. `findings` SHALL be the whole final message, unchanged, a `step-report` block included. `date` SHALL be the time `lets` printed it, in ISO 8601 UTC, as for a step's `done` report. When the final message is empty or only white space, the report SHALL be `failed`, with a `reason` that says the session gave an empty final message and names the session's handle. A reviewer's report SHALL never be `needs-input`.

#### Scenario: Findings come back whole
- **WHEN** the reviewer's final message is three paragraphs of findings that end with the line `Read: /r 0123456789abcdef0123456789abcdef01234567`, and the clock reads `2026-11-04T09:30:00Z`
- **THEN** the command exits 0, and stdout is one JSON line that starts `{"outcome":"done",`, whose `findings` is the final message unchanged, and whose `date` is `2026-11-04T09:30:00Z`

#### Scenario: A reviewer that writes a step report
- **WHEN** the reviewer's final message ends with a `step-report` block holding `outcome: needs-input`
- **THEN** the command exits 0 with a `done` report, and its `findings` holds the block as text

#### Scenario: An empty final message
- **WHEN** the reviewer's final message is empty
- **THEN** the command exits 0, stdout is one JSON line with `"outcome":"failed"` and a `reason` that says the final message was empty, and the resolver is asked to finish the session without ok

### Requirement: The reviewer's record says what the review was for
When `lets delegate step run --for review-plan` or `--for review-build` exits 0, it SHALL print one JSON line on stderr that holds `for`, the intent `--for` gives, as its first field, then `resolver`, `family`, `model`, `independent`, `handle`, `checkout`, `commit`, `gitClean` and `durationSeconds`. `independent` SHALL be true when the family that answered is not the `--source-family`. `gitClean` SHALL be true when the session changed no file outside `.workspace/`, and false when it did. When the resolver reported the session failed without a handle, `handle`, `checkout` and `commit` SHALL be `null`.

#### Scenario: A code review
- **WHEN** a resolver answers `lets delegate step run --for review-build --source-family claude --model gpt` with a clean tree
- **THEN** the command exits 0, and its stderr ends with one JSON line that starts `{"for":"review-build",` and holds `"family":"gpt"`, `"independent":true`, `handle`, `checkout`, `commit`, `"gitClean":true` and `durationSeconds`

#### Scenario: A plan review by the author's family
- **WHEN** a resolver answers `lets delegate step run --for review-plan --source-family gpt --model gpt` with a clean tree
- **THEN** the command exits 0, and its stderr ends with one JSON line that starts `{"for":"review-plan",` and holds `"independent":false`

#### Scenario: A reviewer that changed the tree
- **WHEN** the reviewer's session changed `src/a.ts`
- **THEN** the record on stderr holds `"gitClean":false`

### Requirement: The reviewer's record names the checkout and commit the session read
The reviewer's record SHALL hold `checkout` and `commit`, for every resolver that runs a reviewer:
- `checkout` SHALL be the absolute path of the top level of the git checkout the session ran in, as the resolver reports it.
- `commit` SHALL be the full hash at that checkout's `HEAD`, read after the session ended.

When `lets` cannot tell the checkout, or cannot read its `HEAD`, the field SHALL be `null`, and the command SHALL still exit 0 and print the report.

#### Scenario: A review through the cli resolver
- **WHEN** the config's `delegate.resolvers` is `[cli]`, the user runs `lets delegate step run --for review-build` with every required option in the checkout `/r`, and `/r`'s `HEAD` is `0123456789abcdef0123456789abcdef01234567` when the session ends
- **THEN** the command exits 0, and its JSON line on stderr has `"checkout":"/r"` and `"commit":"0123456789abcdef0123456789abcdef01234567"`

#### Scenario: A reviewer that commits
- **WHEN** a resolver answers a reviewer in `/r`, whose `HEAD` is `aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa` when the command starts, and the session makes the commit `bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb` and leaves the tree clean
- **THEN** the command exits 0, and its JSON line on stderr has `"commit":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"`

#### Scenario: The checkout's HEAD cannot be read
- **WHEN** a resolver answers a reviewer and reports the checkout `/gone`, where `git rev-parse HEAD` fails
- **THEN** the command exits 0, prints a `done` report, and its JSON line on stderr has `"checkout":"/gone"` and `"commit":null`

### Requirement: A reviewer has time to finish
`lets delegate step run --for review-plan` and `--for review-build` SHALL give the session 30 minutes at effort `low` and `medium`, and 45 minutes at effort `high`, unless `--timeout-minutes` gives another whole number of minutes. This SHALL hold for every resolver. When the session has not finished in that time, the command SHALL exit 6.

#### Scenario: A medium review
- **WHEN** the user runs `lets delegate step run --for review-build --effort medium` with every other required option, and no `--timeout-minutes`
- **THEN** the resolver is given 30 minutes

#### Scenario: A low review
- **WHEN** the user runs `lets delegate step run --for review-plan --effort low` with no `--timeout-minutes`
- **THEN** the resolver is given 30 minutes

#### Scenario: A high review
- **WHEN** the user runs `lets delegate step run --for review-build --effort high` with no `--timeout-minutes`
- **THEN** the resolver is given 45 minutes

#### Scenario: The user sets the limit
- **WHEN** the user runs `lets delegate step run --for review-build --effort medium --timeout-minutes 7`
- **THEN** the resolver is given 7 minutes

#### Scenario: The session runs past the limit
- **WHEN** the user runs `lets delegate step run --for review-build --effort medium` with no `--timeout-minutes`
- **AND** the session has not finished after 30 minutes
- **THEN** the command exits 6, stdout is empty, and stderr says that no result came in time

### Requirement: Only a reviewer takes a source family
`lets delegate step run` and `lets delegate step start` SHALL require `--source-family <family>` for `--for review-plan` and `--for review-build`, where the family is `gpt`, `claude` or `gemini`: the family that wrote the work under review. For every other intent, `--source-family` SHALL be a usage error. In each case the command SHALL exit 2, name `--source-family` on stderr, and ask no resolver.

#### Scenario: A reviewer without a source family
- **WHEN** the user runs `lets delegate step run --for review-build` with every other required option and no `--source-family`
- **THEN** the command exits 2, stderr names `--source-family`, and no resolver is asked

#### Scenario: A step with a source family
- **WHEN** the user runs `lets delegate step run --for build --source-family claude` with every other required option
- **THEN** the command exits 2, stderr names `--source-family`, and no resolver is asked

#### Scenario: A test step with a source family
- **WHEN** the user runs `lets delegate step run --for test --source-family claude` with every other required option
- **THEN** the command exits 2, stderr names `--source-family`, and no resolver is asked

#### Scenario: A background reviewer
- **WHEN** the user runs `lets delegate step start --for review-plan --source-family claude` with every other required option
- **THEN** the command exits 0, and the background `lets delegate step run` is given `--source-family claude`

### Requirement: A reviewer takes no answers
A reviewer never reports `needs-input`, so `lets delegate step run` and `lets delegate step start` SHALL treat `--answers-file` with `--for review-plan` or `--for review-build` as a usage error: exit 2, name `--answers-file` on stderr, and ask no resolver.

#### Scenario: Answers for a reviewer
- **WHEN** the user runs `lets delegate step run --for review-plan --answers-file a.yaml` with every other required option, and `a.yaml` holds one valid pair
- **THEN** the command exits 2, stderr names `--answers-file`, and no resolver is asked

### Requirement: A step records its assignment in the assignment record
When the repository root that `lets delegate step run` or `lets delegate step start` runs in holds the pointer `.workspace/lets-go/goal.json`, and the record it names is `open`, the command SHALL record the session in that record, as the `go-assignments` capability says: once when the session starts, with its `--name`, `--for`, `--model` values, repository root, process and the process's start time, and once when it ends, with its exit code, the outcome of its report, and the `resolver`, `model` and `handle` of its record line. `step start` SHALL record the start, with the process of the background `lets delegate step run` and its start time, and that background run SHALL record only the end. When there is no pointer, or its record is `none` or `closed`, the command SHALL record nothing and act as before.

A session that a delegate starts SHALL go into the record too: a reviewer that a review step starts with `lets delegate step run --for review-plan` in the same checkout finds the same pointer.

#### Scenario: The plan step
- **WHEN** the run on 442 has started its record, and `lets delegate step run --for plan --name assignment-record-plan --model claude/claude-opus-5-5` runs in the same checkout and reports `done`
- **THEN** `lets go assignments 442` lists `assignment-record-plan` with `"role":"plan"`, `"state":"ended"`, `"outcome":"done"` and `"exit":0`

#### Scenario: A reviewer that a step starts
- **WHEN** the review plan step's own session runs `lets delegate step run --for review-plan --name assignment-record-plan-review` in the checkout of that run
- **THEN** `lets go assignments 442` lists `assignment-record-plan-review` with `"role":"review-plan"`

#### Scenario: Outside a run
- **WHEN** the checkout holds no `.workspace/lets-go/goal.json`, and `lets delegate step run --for review-plan` runs
- **THEN** the command writes no assignment record, and prints the same report and record line as before

### Requirement: A step refuses an assignment that a running delegate has
Before a session starts, `lets delegate step run` and `lets delegate step start` SHALL read the record that the pointer names. When the record is `open` and holds an assignment with the same `--name` whose `state` is `running` or `handed-back`, the command SHALL start no session, record nothing, name the session and its state on stderr, and exit 2. The background run that `step start` starts makes no such check: `step start` made it.

#### Scenario: A second start of the same child
- **WHEN** `assignment-record-story` is `running` in the record of 432, and `lets delegate step start --for story --name assignment-record-story` runs again
- **THEN** it exits 2, its stderr names `assignment-record-story` as running, and no second child starts

#### Scenario: A step that a subagent has
- **WHEN** `assignment-record-plan` is `handed-back` in the record of 442, and `lets delegate step run --for plan --name assignment-record-plan` runs
- **THEN** it exits 2, and starts no session

#### Scenario: A lost step runs again
- **WHEN** `assignment-record-build` is `lost` in the record of 442, and `lets delegate step run --for build --name assignment-record-build` runs
- **THEN** a session starts, and the record holds a second `assignment-record-build` session

#### Scenario: A name whose process id another process now has
- **WHEN** the record of 442 holds `assignment-record-build` with no end, started by process 4243, and process 4243 is alive but has another start time than the record holds
- **THEN** `lets delegate step run --for build --name assignment-record-build` starts a session, and the record holds a second `assignment-record-build` session

### Requirement: Exit 3 hands the assignment back to the coordinator
When `lets delegate step run` exits 3, and the record holds its session, it SHALL record the session as `handed-back`, not as `ended`. This holds for a run that `step start` started in the background too. A reviewer, `--for review-plan` or `--for review-build`, is the exception: at exit 3 it SHALL record an end with exit 3 and no outcome. A review skill runs its subagent without `lets delegate step read`, so nothing would end a reviewer's hand-off, and the next round of the review would be refused.

#### Scenario: No resolver starts a session
- **WHEN** the config lists only `subagent`, and `lets delegate step run --for plan --name assignment-record-plan` exits 3 in a run on 442
- **THEN** `lets go assignments 442` lists `assignment-record-plan` in `handed-back`, with `"exit":3`

#### Scenario: No resolver starts a reviewer
- **WHEN** the config lists only `subagent`, and `lets delegate step run --for review-plan --name assignment-record-plan-review` exits 3 in a run on 442
- **THEN** `lets go assignments 442` lists `assignment-record-plan-review` with `"state":"ended"`, `"exit":3` and `"outcome":null`, and the next `lets delegate step run --for review-plan --name assignment-record-plan-review` is not refused

### Requirement: step read ends the hand-off of its checkout
When `lets delegate step read` prints a report, and the pointer of its repository root names an `open` record, it SHALL record the end of the one `handed-back` assignment whose `checkout` is that repository root and whose `role` is not `story`, with the report's outcome. A story's hand-off does not count: the epic run walks that story's steps in the same checkout, and `lets go epic settle` ends it. When the record holds no such assignment, or more than one, it SHALL record nothing. It SHALL print the same report in each case.

#### Scenario: A subagent's report
- **WHEN** `assignment-record-plan` is `handed-back` with this checkout, and `lets delegate step read --message-file .workspace/lets-go/assignment-record-plan-message.md` prints a `needs-input` report
- **THEN** `lets go assignments 442` lists `assignment-record-plan` with `"state":"ended"` and `"outcome":"needs-input"`

#### Scenario: A walked story's step
- **WHEN** `assignment-record-story`, with `"role":"story"`, and `assignment-record-plan` are both `handed-back` with this checkout, and `lets delegate step read` prints a `done` report
- **THEN** `lets go assignments 432` lists `assignment-record-plan` as `ended` with `"outcome":"done"`, and `assignment-record-story` as `handed-back`

### Requirement: step start passes the record on to the checkout it runs in
When `lets delegate step start` records the session, and `--checkout` names a repository root other than its own, it SHALL write the pointer `.workspace/lets-go/goal.json` into that root, naming the same goal and record. So a story run's child, and every session that the child starts in its worktree, write to the record of the coordinator.

#### Scenario: A story run's worktree
- **WHEN** the run on 432 starts `lets delegate step start --for story --name assignment-record-story --checkout .workspace/lets-go/worktrees/assignment-record`
- **THEN** `.workspace/lets-go/worktrees/assignment-record/.workspace/lets-go/goal.json` names the goal `432` and the record in the coordinator's checkout, and the child's `lets delegate step run --for plan --name assignment-record-plan` goes into that record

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
