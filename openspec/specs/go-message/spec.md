# go-message Specification

## Purpose
Lets the coordinator of a `lets-go` run write a message to a delegate, and record what it did with a message that it does not pass on, so that `lets` keeps the whole exchange and the pull request shows each decision.

## Requirements

### Requirement: lets go message write records a message from the coordinator
`lets go message write --to <role> --text-file <path>` SHALL record a message from the coordinator in the open assignment record that the pointer `.workspace/lets-go/goal.json` of the repository root names. `<role>` SHALL be a `--for` value of `lets delegate step run` other than `shape` and `story`. The message's text SHALL be the text of the file, unchanged. A relative `<path>` SHALL be read from the working directory. The command SHALL give the message an id, 8 lowercase hexadecimal characters that no other message of the record has, and keep it as *The record holds each message and its result*, in *go-assignments*, says, with `coordinator` as its sender, unless it replaces a message.

`--answers <id>` SHALL record that the new message is the reply to the message `<id>`. It SHALL NOT give `<id>` a result.

The command SHALL print one JSON line with the keys `id`, `to`, `file`, the absolute path of the message's file, and `print`, in this order. `print` SHALL be `Message <id>, coordinator to <role>.`, also for a message that replaces one.

#### Scenario: A message about missed work
- **WHEN** the record of 486 is `open`, `m.md` holds `Task 2.4 is not ticked.`, and `lets go message write --to build --text-file m.md` runs
- **THEN** it exits 0, its line holds `"to":"build"` and an `id` of 8 hexadecimal characters, the file it names holds `Task 2.4 is not ticked.`, and `lets go assignments` lists the message with `"from":"coordinator"` and `"open":true`

#### Scenario: A reply
- **WHEN** the record holds the message `3f2a9c1d` from `build`, and `lets go message write --to build --answers 3f2a9c1d --text-file m.md` runs
- **THEN** `lets go assignments` lists the new message with `"answers":"3f2a9c1d"`, and the `result` of `3f2a9c1d` is unchanged

### Requirement: lets go message write can replace a message
`lets go message write --replaces <id>` SHALL record the new message, and give the open message `<id>` the result `replaced`, with the reason `message <new id>`. The coordinator uses it when a message must not be passed on as it is, such as a message to the test writer that holds code. The new message SHALL keep the sender of `<id>`, its role and its session, and its `answers` value, when it has them. So a reply to the new message still goes to the session that sent the first one, and the text of a delegate never arrives as the word of the coordinator.

#### Scenario: A message to the test writer that holds code
- **WHEN** the open message `3f2a9c1d` from the session `team-messages-build` to `test` holds a part of the build's code, and the coordinator runs `lets go message write --to test --replaces 3f2a9c1d --text-file m.md`
- **THEN** `lets go assignments` lists `3f2a9c1d` with `"result":"replaced"` and `"open":false`, and the new message with `"from":"build"`, `"session":"team-messages-build"` and `"open":true`

#### Scenario: A message that has a result
- **WHEN** the message `3f2a9c1d` is not open, and `lets go message write --to test --replaces 3f2a9c1d --text-file m.md` runs
- **THEN** it exits 2, stderr names `3f2a9c1d`, and the record is unchanged

### Requirement: lets go message settle records what the coordinator did
`lets go message settle <id> --result <result> --reason <reason>` SHALL give the open message `<id>` its result in the record. `<result>` SHALL be one of:

- `answered`: the coordinator answered the message itself;
- `no-work`: no work is needed;
- `decided`: the coordinator decided the dispute that the message is about;
- `raised`: the user answered a flag about the message.

The command SHALL print one JSON line with the keys `id`, `result`, `reason` and `print`, in this order. `reason` SHALL be `--reason` without the spaces around it. `print` SHALL be `Message <id>: <words>. <reason>`, where `<words>` is `answered`, `no work is needed`, `decided` or `the user answered`.

#### Scenario: No work is needed
- **WHEN** `3f2a9c1d` is open, and `lets go message settle 3f2a9c1d --result no-work --reason 'Commit 1a2b3c4 already fixed it.'` runs
- **THEN** it exits 0, its `print` is `Message 3f2a9c1d: no work is needed. Commit 1a2b3c4 already fixed it.`, and `lets go assignments` lists the message with `"result":"no-work"`, that reason and `"open":false`

#### Scenario: A message that has a result already
- **WHEN** `3f2a9c1d` has the result `answered`, and `lets go message settle 3f2a9c1d --result no-work --reason x` runs
- **THEN** it exits 2, stderr names `3f2a9c1d` and `answered`, and the record is unchanged

### Requirement: A decision of the coordinator is in the pull request
Before `lets go message settle --result decided` records the result, it SHALL write the decision to the open pull request of the current branch: one line in the `## Coordinator decisions` section of the description, in the form `- Message <id>, <from> to <to>: <reason>`, where `<from>` is the label of the session that sent the message, or `coordinator`, and `<to>` is the role that it was for. The section SHALL run from that heading to the next `## ` heading, or to the end of the body. When the section holds a line that starts `- Message <id>,`, an earlier call wrote the line and then could not record the result: the command SHALL put the new line in its place. Otherwise it SHALL add the line after the last line of the section, add the section at the end of the body when there is none, and change nothing else in the body. It SHALL read the body just before it writes it.

#### Scenario: The first decision
- **WHEN** the body of the pull request holds `Closes #486` and a `## Plan review` section, `3f2a9c1d` from the session `team-messages-build` to `test` is open, and `lets go message settle 3f2a9c1d --result decided --reason 'The test is right: the scenario A plan commit names the planned key.'` runs
- **THEN** the body ends with a `## Coordinator decisions` section that holds `- Message 3f2a9c1d, team-messages-build to test: The test is right: the scenario A plan commit names the planned key.`, and every other character of the body is unchanged

#### Scenario: A second decision
- **WHEN** the section holds one line, and a `## Code review` section follows it
- **THEN** the new line comes after the first one, and the `## Code review` section is unchanged

#### Scenario: The same decision again
- **WHEN** an earlier `lets go message settle 3f2a9c1d --result decided` wrote its line to the pull request and died before it recorded the result, and the command runs again with a different reason
- **THEN** the section holds one line for `3f2a9c1d`, with the new reason, and the message has the result `decided`

#### Scenario: The write fails
- **WHEN** `gh pr edit` fails
- **THEN** the command exits 4, stderr names the command that failed, and the message is still open

#### Scenario: No open pull request
- **WHEN** the current branch has no open pull request
- **THEN** the command exits 2, stderr names the branch, and the message is still open

### Requirement: lets go message's usage and exit codes
The exit codes of `lets go message write` and `lets go message settle` SHALL be:

- `0`: the message or the result is recorded, and one JSON line is on stdout.
- `2`: a usage error. stdout is empty, and nothing is written. It is a usage error when the checkout has no pointer to an `open` record; when the record does not hold the message that `<id>`, `--answers` or `--replaces` names; when a message to settle or to replace is not open; when `--to` or `--result` has another value than the ones above; when the text file cannot be read or holds only white space; when `--reason` is missing, blank, longer than 500 characters or holds a line break; when both `--answers` and `--replaces` are given; and when `decided` finds no open pull request.
- `4`: the working directory is not in a Git repository, a file cannot be read or written, or a `gh` command fails.

Both commands SHALL start no session, ask no resolver and read no lets config. `lets go --help` SHALL name `message`. The help of each command SHALL say what each flag, result, key and exit code means.

#### Scenario: Outside a run
- **WHEN** the checkout holds no `.workspace/lets-go/goal.json`, and `lets go message write --to build --text-file m.md` runs
- **THEN** it exits 2, and stderr says that no run is open in this checkout

#### Scenario: A message to a story run
- **WHEN** `lets go message write --to story --text-file m.md` runs
- **THEN** it exits 2, and stderr names `--to` and `story`

#### Scenario: A reason with a line break
- **WHEN** `lets go message settle 3f2a9c1d --result answered` runs with a `--reason` value that holds a line break
- **THEN** it exits 2, and stderr names `--reason`

#### Scenario: The help
- **WHEN** the user runs `lets go message settle --help`
- **THEN** the output names `answered`, `no-work`, `decided`, `raised`, `--reason`, `## Coordinator decisions` and the exit codes `0`, `2` and `4`
