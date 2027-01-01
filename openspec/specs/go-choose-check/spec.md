# go-choose-check Specification

## Purpose
Says how `lets go choose-check` records in the pull request whether a review of a change runs or is omitted, with the commit and the reason, so that the user sees each choice before the merge and a new run can read it.

## Requirements

### Requirement: lets go choose-check records a choice in the pull request
`lets go choose-check <name> --check <check> --choice <choice> --reason <reason>` SHALL record one choice in the description of the pull request of the branch `<name>`, and exit 0. `<check>` is `plan-review` or `code-review`, and `<choice>` is `run` or `omit`. The record SHALL be one line in the section `## Check choices`, in the form that *The checks key holds a recorded choice while it stands* in the `go-records` capability reads:

- `- **Plan review:** ` for `plan-review`, or `- **Code review:** ` for `code-review`;
- then `run` for `run`, or `omitted` for `omit`;
- then `, chosen at <sha>. <reason>`, where `<sha>` is the short hash of `HEAD`, and `<reason>` is the value of `--reason` without the spaces around it.

The section SHALL hold at most one line for each review, the plan review first. A new choice SHALL replace the earlier line of the same review, and SHALL leave the line of the other review as it is.

#### Scenario: The first choice
- **WHEN** `HEAD` is `7d16565`, the body of open pull request #167 is `Closes #149` and a line break, and the user runs `lets go choose-check lets-go-chore --check plan-review --choice omit --reason 'task-list: the plan holds only a ledger and a task list.'`
- **THEN** it exits 0, and the body holds `Closes #149`, then the line `## Check choices`, then the line `- **Plan review:** omitted, chosen at 7d16565. task-list: the plan holds only a ledger and a task list.`

#### Scenario: The second review
- **WHEN** the section holds a line for the plan review, and the user records `--check code-review --choice run`
- **THEN** the section holds the line of the plan review, unchanged, and after it one line that starts `- **Code review:** run, chosen at `

#### Scenario: A new choice for the same review
- **WHEN** the section holds `- **Plan review:** run, chosen at 2bbc7d0. requirement: the change adds a requirement.`, `HEAD` is `7d16565`, and the user records `--check plan-review --choice omit --reason 'I ignored requirement: the edit of design.md only corrects a path.'`
- **THEN** the section holds one line that starts `- **Plan review:** `, and it names `omitted` and `7d16565`

#### Scenario: The records read the choice
- **WHEN** the command exits 0 for `--check plan-review --choice omit`, in a repository on the standard flow whose change state is `ready`, and `lets go records lets-go-chore` runs next
- **THEN** the `plan-review` entry of `checks` holds a `choice` with the `omit`, the commit and the reason that the command recorded, and `done` maps `review-plan` to `true`

### Requirement: lets go choose-check changes only its own section
The command SHALL read the body of the pull request just before it writes it, with `gh`. The section runs from the line `## Check choices` to the next line that starts `## `, or to the end of the body. When there is no such section, the command SHALL add it at the end. It SHALL leave every character before and after the section as it was, except for line breaks that separate an added section from the text before it. Inside the section, it SHALL keep each line that does not start with the bold name of one of the two reviews. It SHALL find the section also in a body whose lines end with a carriage return and a line feed. It SHALL write nothing else: no file, no commit, no label and no other field of the pull request.

#### Scenario: A section between two others
- **WHEN** the body holds a **Plan review** section, then the **Check choices** section, then a **Code review** section, and the user records a choice
- **THEN** the **Plan review** and the **Code review** section are the same as before, and the **Check choices** section is between them

#### Scenario: Line ends from a web form
- **WHEN** each line of the body ends with a carriage return and a line feed, the body holds a **Check choices** section with a line for the plan review, then a **Code review** section, and the user records a new choice for the plan review
- **THEN** the body holds one line `## Check choices` and one line for the plan review, and the **Code review** section is the same as before, its line ends included

#### Scenario: Other text in the section
- **WHEN** the **Check choices** section is the last one of the body, holds a line for the plan review and then the line `Closes #12`, and the user records a choice for the code review
- **THEN** the body still holds the line `Closes #12` and the line for the plan review

#### Scenario: The repository stays as it was
- **WHEN** the command records a choice in a repository with a clean tree
- **THEN** `git status --porcelain` prints nothing afterwards, and `HEAD` is the same commit

### Requirement: lets go choose-check prints the line to show
On success, the command SHALL print one JSON line on stdout: an object with the keys `check`, `choice`, `commit`, `reason` and `print`, in this order. `check` and `choice` are the values of the flags, `commit` is the short hash of `HEAD`, and `reason` is the recorded reason. `print` SHALL be the recorded line without its Markdown: `Plan review: ` or `Code review: `, then the text after the bold name.

#### Scenario: An omitted code review
- **WHEN** `HEAD` is `9c0ffee`, and the user runs `lets go choose-check bump-yaml --check code-review --choice omit --reason 'dependencies: only package.json and the lock file changed.'`
- **THEN** stdout is `{"check":"code-review","choice":"omit","commit":"9c0ffee","reason":"dependencies: only package.json and the lock file changed.","print":"Code review: omitted, chosen at 9c0ffee. dependencies: only package.json and the lock file changed."}`

### Requirement: lets go choose-check refuses a choice that cannot hold
The command SHALL exit 2, print nothing on stdout and leave the pull request as it was in each of these cases. stderr SHALL be one line that names the cause:

- `<name>`, `--check`, `--choice` or `--reason` is missing, `<name>` is not lower-case kebab-case, or `--check` or `--choice` has another value;
- `--reason` is empty, holds only spaces, or holds a line feed or a carriage return;
- the `schema:` line of `openspec/config.yaml` is not `lets-standard`, because the other flows have no review to choose;
- the branch has no pull request, or its pull request is merged or closed;
- the choice is `omit` for the plan review, and the last plan review is not finished, as *The checks key holds a recorded choice while it stands* in the `go-records` capability defines it.

When a read or the write fails, the command SHALL exit 4, print nothing on stdout, and name the command that failed and its error on stderr. Each of these lines SHALL start `lets go: `, except the one for a missing argument or flag.

#### Scenario: No reason
- **WHEN** the user runs the command with `--reason " "`
- **THEN** it exits 2, stdout is empty, stderr names `--reason`, and `gh pr edit` was not called

#### Scenario: The minimal flow
- **WHEN** `openspec/config.yaml` says `schema: lets-minimal`
- **THEN** the command exits 2, stderr names `openspec/config.yaml`, and `gh pr edit` was not called

#### Scenario: No pull request
- **WHEN** `gh` finds no pull request for the branch `lets-go-chore`
- **THEN** the command exits 2, and stderr says that `lets-go-chore` has no open pull request

#### Scenario: An open review cannot be omitted
- **WHEN** the **Plan review** section says `- **Verdict:** REVISE`, and the user runs the command with `--check plan-review --choice omit`
- **THEN** the command exits 2, stderr names `REVISE`, and `gh pr edit` was not called, also when git finds no commit by the hash after `Reviewed: `

#### Scenario: The write fails
- **WHEN** `gh pr edit` exits 1 with `HTTP 502` on stderr
- **THEN** the command exits 4, stdout is empty, and stderr starts `lets go: ` and holds `HTTP 502`

### Requirement: The choose-check help names its flags and its section
`lets go --help` SHALL name `choose-check`. `lets go choose-check --help` SHALL name each flag and its values, the section **Check choices**, the form of its line, the keys of the JSON line, and the exit codes 0, 2 and 4.

#### Scenario: The command's help
- **WHEN** the user runs `lets go choose-check --help`
- **THEN** the output names `--check`, `plan-review`, `code-review`, `--choice`, `run`, `omit`, `--reason`, `Check choices`, `print`, and the exit codes `0`, `2` and `4`
