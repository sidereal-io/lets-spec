# go-change-name Specification

## Purpose
Says how `lets go change-name` tells whether an issue's change name can still be built, and whether a proposed change name is free, so that `lets-shape` gives an issue shaped again after its pull request closed or merged a new change name.

## Requirements

### Requirement: lets go change-name takes an issue or a proposed name
`lets go change-name` SHALL take exactly one of `--issue <i>` and `--name <name>`, each at most once. `<i>` is the issue's key as `lets backlog` prints it. When it is given neither option, both options, or an option more than once, it SHALL exit 2, print nothing on stdout, and print one line on stderr that starts with `lets go: ` and names the options. When `<name>` is not lower-case kebab-case, it SHALL exit 2, print nothing on stdout, and print `lets go: a change name is lower-case kebab-case, such as test-writer-step: <name>` on stderr. It SHALL check its options before it reads anything. It SHALL change no file, branch, backlog item or pull request.

#### Scenario: Neither option
- **WHEN** the user runs `lets go change-name`
- **THEN** it exits 2, stdout is empty, and stderr names `--issue` and `--name`

#### Scenario: Both options
- **WHEN** the user runs `lets go change-name --issue 429 --name test-writer-step`
- **THEN** it exits 2, stdout is empty, and stderr names `--issue` and `--name`

#### Scenario: A name that is not kebab-case
- **WHEN** the user runs `lets go change-name --name Test_Writer`
- **THEN** it exits 2, stdout is empty, gh is not run, and stderr is `lets go: a change name is lower-case kebab-case, such as test-writer-step: Test_Writer`

### Requirement: An issue whose pull request closed or merged needs a new change name
For `--issue <i>`, the command SHALL read the issue from the backlog. Its change name SHALL be the part of its title before ` — `, when that part is lower-case kebab-case, the same rule that `lets go request` uses; otherwise the name SHALL be null. When the name is not null, the command SHALL read the pull request whose head branch has that name, as `gh pr view <name>` finds it. On success it SHALL exit 0, write nothing on stderr, and print one JSON line on stdout, `{"issue":<key>,"name":<name>,"pull-request":<pr>,"rename":<rename>}`, with the keys in that order. `<pr>` SHALL be `{"number":<n>,"url":<url>,"state":<state>}`, with gh's state, or null when gh finds no pull request or the name is null. `<rename>` SHALL be true when the state is `CLOSED` or `MERGED`, and false otherwise.

#### Scenario: The pull request was closed
- **WHEN** issue #374 has the title `test-step — the test writer writes the failing tests`, and `gh pr view test-step` finds pull request 410 in state `CLOSED`
- **THEN** `lets go change-name --issue 374` exits 0, and stdout is `{"issue":"374","name":"test-step","pull-request":{"number":410,"url":"https://github.com/acme/app/pull/410","state":"CLOSED"},"rename":true}`

#### Scenario: The pull request was merged
- **WHEN** issue #374's change name `test-step` has pull request 410 in state `MERGED`
- **THEN** `lets go change-name --issue 374` exits 0, and its `rename` is true

#### Scenario: The pull request is open
- **WHEN** issue #374's change name `test-step` has pull request 410 in state `OPEN`
- **THEN** `lets go change-name --issue 374` exits 0, its `pull-request` has the state `OPEN`, and its `rename` is false

#### Scenario: No pull request has the name
- **WHEN** issue #374's change name is `test-writer-step`, and gh finds no pull request for it
- **THEN** `lets go change-name --issue 374` exits 0, and stdout is `{"issue":"374","name":"test-writer-step","pull-request":null,"rename":false}`

#### Scenario: A title with no change name
- **WHEN** issue #375 has the title `Fix the typo in the README`
- **THEN** `lets go change-name --issue 375` exits 0, its `name` and `pull-request` are null, its `rename` is false, and gh is not asked for a pull request

### Requirement: A proposed change name is usable only when nothing uses it
For `--name <name>`, the command SHALL check four places: the pull request whose head branch has that name, in any state, as `gh pr view <name>` finds it; a branch of that name in this repository; a branch of that name on origin; and the open issues whose title starts with `<name>` and ` — `. On success it SHALL exit 0, write nothing on stderr, and print one JSON line on stdout, `{"name":<name>,"pull-request":<pr>,"change-branch":{"here":<bool>,"origin":<bool>},"issues":<issues>,"usable":<usable>}`, with the keys in that order. `<pr>` SHALL have the form that `--issue` prints, or null. `<issues>` SHALL list each such open issue as `{"key":<key>,"label":<label>,"title":<title>}`, or be empty. `<usable>` SHALL be true only when `<pr>` is null, both branch values are false and `<issues>` is empty.

#### Scenario: A free name
- **WHEN** no pull request, no branch here, no branch on origin and no open issue title uses `test-writer-step`
- **THEN** `lets go change-name --name test-writer-step` exits 0, and stdout is `{"name":"test-writer-step","pull-request":null,"change-branch":{"here":false,"origin":false},"issues":[],"usable":true}`

#### Scenario: A closed pull request has the name
- **WHEN** pull request 410 in state `CLOSED` has the head branch `test-step`
- **THEN** `lets go change-name --name test-step` exits 0, its `pull-request` has the number 410, and its `usable` is false

#### Scenario: A branch on origin has the name
- **WHEN** origin has the branch `test-writer-step`, and nothing else uses the name
- **THEN** `lets go change-name --name test-writer-step` exits 0, its `change-branch` is `{"here":false,"origin":true}`, and its `usable` is false

#### Scenario: Another open issue has the name
- **WHEN** open issue #380 has the title `test-writer-step — the test writer reads the specs`, and nothing else uses the name
- **THEN** `lets go change-name --name test-writer-step` exits 0, its `issues` is `[{"key":"380","label":"#380","title":"test-writer-step — the test writer reads the specs"}]`, and its `usable` is false

#### Scenario: An open issue whose title only starts with the same words
- **WHEN** open issue #381 has the title `test-writer-step-two — more`, and nothing else uses the name
- **THEN** `lets go change-name --name test-writer-step` exits 0, its `issues` is empty, and its `usable` is true

### Requirement: lets go change-name fails as lets go request fails
When the backlog cannot answer, the command SHALL exit 1 and print on stdout the object that `lets backlog` prints for that error, such as `error: no-backlog`. When a git or gh read fails, other than gh finding no pull request, it SHALL exit 4, print nothing on stdout, and print one line on stderr that starts with `lets go: `.

#### Scenario: No backlog
- **WHEN** the repository has no backlog Project, and the user runs `lets go change-name --issue 374`
- **THEN** it exits 1, and stdout holds the object with `error: no-backlog`

#### Scenario: gh fails
- **WHEN** `gh pr view test-step` fails with a network error
- **THEN** `lets go change-name --issue 374` exits 4, stdout is empty, and stderr starts with `lets go: `

### Requirement: lets go change-name documents its output
`lets go --help` SHALL name `change-name`. `lets go change-name --help` SHALL name the options `--issue` and `--name`; the keys `issue`, `name`, `pull-request`, `rename`, `change-branch`, `issues` and `usable`; the states `CLOSED` and `MERGED` that make `rename` true; and the exit codes 0, 1, 2 and 4.

#### Scenario: The help names the command
- **WHEN** the user runs `lets go --help`
- **THEN** its output names `change-name`

#### Scenario: The help names the keys and the exit codes
- **WHEN** the user runs `lets go change-name --help`
- **THEN** its output names `--issue`, `--name`, the seven keys, `CLOSED`, `MERGED`, and the exit codes 0, 1, 2 and 4
