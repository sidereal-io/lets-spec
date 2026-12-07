<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## ADDED Requirements

### Requirement: parents lists the open discovery parents
`lets backlog parents` SHALL return `parents`: every open discovery parent of this repository, each with its `key`, `label`, `title`, `url` and `body`. A discovery parent here SHALL be an open issue whose body has an `Input:` line: a line that, after any `>` quote markers and spaces at its start, begins with `Input:`. An issue whose body names `Input:` only inside a line SHALL not be listed. A closed issue SHALL never be listed. The command SHALL write nothing. With the GitHub backlog provider, it SHALL list the issues lowest number first. It SHALL not read the `Input:` line, the status line or the `Map:` line for the caller: the skills match them in `body`. `lets backlog --help` SHALL list `parents` and its result.

#### Scenario: A parent in progress and a finished epic
- **WHEN** the backlog provider is GitHub, open #300's body starts with `> Discovery status: in-progress — next phase: moscow` and then `> Input: rewrite the backlog around a plugin model`, open #278's body holds `> Input: #180` and no status line, and a user runs `lets backlog parents`
- **THEN** `parents` holds #278 and then #300, each with its whole `body`, and the exit code is 0

#### Scenario: An issue that mentions Input inside a line
- **WHEN** open #310's body holds the line `The Input: line names the idea.` and no line that begins with `Input:`
- **THEN** `lets backlog parents` does not list #310

#### Scenario: A closed parent
- **WHEN** #250's body holds `> Input: #240`, and #250 is closed
- **THEN** `lets backlog parents` does not list #250

#### Scenario: No parents
- **WHEN** no open issue's body has an `Input:` line
- **THEN** `lets backlog parents` returns `"parents": []`, and the exit code is 0

#### Scenario: The help lists parents
- **WHEN** a user runs `lets backlog --help`
- **THEN** the help lists `parents` with the fields `parents`, `key`, `label`, `title`, `url` and `body`

### Requirement: list lists every issue of the repository
`lets backlog list` SHALL return `issues`: every issue of this repository, open and closed, each with its `key`, `label`, `title`, `url`, `state`, `closedAs`, `body`, `assignees` and `parent`. `state` SHALL be `OPEN` or `CLOSED`. `closedAs` SHALL be null for an open issue; for a closed issue, `not-planned` when it was closed as not planned, and `completed` otherwise. `assignees` SHALL hold the login of each user assigned to the issue. `parent` SHALL be the `key` and `label` of the issue's parent, or null when it has none. The command SHALL write nothing. `lets backlog --help` SHALL list `list` and its result.

With the GitHub backlog provider, `list` SHALL list the repository's issues whether or not they are on the Project, and SHALL list no pull request. It SHALL list them lowest number first. An issue GitHub closed as not planned or as a duplicate SHALL have `closedAs` `not-planned`.

#### Scenario: A shipped story, a superseded one and an open one
- **WHEN** the backlog provider is GitHub, #301 was closed as completed, #302 was closed as not planned, #303 is open and assigned to `octocat`, all three are sub-issues of #300, and a user runs `lets backlog list`
- **THEN** `issues` holds #301 with `"state": "CLOSED"` and `"closedAs": "completed"`, #302 with `"closedAs": "not-planned"`, and #303 with `"state": "OPEN"`, `"closedAs": null` and `"assignees": ["octocat"]`, each with `parent` holding the key `300` and the label `#300`

#### Scenario: A duplicate
- **WHEN** the backlog provider is GitHub, and GitHub closed #304 as a duplicate
- **THEN** `lets backlog list` gives #304 `"closedAs": "not-planned"`

#### Scenario: An issue not on the Project
- **WHEN** the backlog provider is GitHub, and #305 is an open issue of the repository that is not on the Project
- **THEN** `lets backlog list` lists #305

#### Scenario: The help lists list
- **WHEN** a user runs `lets backlog --help`
- **THEN** the help lists `list` with the fields `issues`, `state`, `closedAs`, `body`, `assignees` and `parent`

### Requirement: parents and list read every issue or fail
`lets backlog parents` and `lets backlog list` SHALL read every page the backend gives and return every issue they match, however many there are. They SHALL have no limit on the number of issues. When lets cannot show that it read every page, the command SHALL return the error `backend-failed`, exit 1, and return no partial list.

#### Scenario: More than 500 issues
- **WHEN** the backlog provider is GitHub, the repository has 620 issues, and a user runs `lets backlog list`
- **THEN** `issues` holds 620 entries, and the exit code is 0

#### Scenario: A parent past the first page
- **WHEN** the backlog provider is GitHub, the repository has 250 open issues, which GitHub returns as pages of 100, 100 and 50, and only the last open issue, #390, has an `Input:` line
- **THEN** `lets backlog parents` lists #390

#### Scenario: A page that cannot be read
- **WHEN** the second page of the repository's issues fails with `HTTP 502`, and a user runs `lets backlog list`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that holds `HTTP 502`, and no `issues`, and the exit code is 1

#### Scenario: A last page that does not say it is the last
- **WHEN** the backlog provider is GitHub, `gh` exits 0, and the last page of the repository's open issues holds issues but no `hasNextPage`
- **THEN** `lets backlog parents` returns `"error": "backend-failed"`, and no `parents`

### Requirement: supersede closes an issue as not planned with its reason
`lets backlog supersede <i> --by <m> --reason <text>` SHALL close the issue `<i>` as not planned, record the reason `Superseded by <label>: <text>` with it, where `<label>` is the label of `<m>`, and return `"result": "closed"`. The backlog provider SHALL decide where the reason goes. When `<i>` is closed already, however it was closed, the command SHALL write nothing and return `"result": "closed"` too. `--by` and `--reason` SHALL be required. `<m>` SHALL be one of the backlog provider's keys, or the command SHALL return `not-found` before any backend command; lets SHALL not read `<m>`. A `--reason` that is empty, or that holds a line break, SHALL be a usage error, exit 2, with nothing written. A key `<i>` that names no issue SHALL return the error `not-found`, exit 1, with nothing written. When lets cannot read whether `<i>` is closed, the command SHALL return `backend-failed`, exit 1, and write nothing. `lets backlog --help` SHALL list `supersede` and its result.

With the GitHub backlog provider, `supersede` SHALL close the issue with the reason not planned and post the reason as the close's comment, in one `gh issue close` command, and SHALL write no Project field.

#### Scenario: An open story
- **WHEN** the backlog provider is GitHub, #302 is open, and a user runs `lets backlog supersede 302 --by 391 --reason 'merged into the plugin story'`
- **THEN** #302 is closed with the reason not planned, its newest comment is `Superseded by #391: merged into the plugin story`, it returns `"result": "closed"`, and the exit code is 0

#### Scenario: A story closed already
- **WHEN** #302 is closed, and a user runs `lets backlog supersede 302 --by 391 --reason 'merged into the plugin story'`
- **THEN** it returns `"result": "closed"`, closes nothing, posts no comment, and the exit code is 0

#### Scenario: A reason with a line break
- **WHEN** a user runs `lets backlog supersede 302 --by 391` with a `--reason` that holds a line break
- **THEN** the exit code is 2, stdout is empty, and no backend command runs

#### Scenario: A --by that is not a key
- **WHEN** the backlog provider is GitHub, and a user runs `lets backlog supersede 302 --by PROJ-1 --reason 'merged'`
- **THEN** it returns `"error": "not-found"`, runs no `gh` command, and the exit code is 1

#### Scenario: An issue that does not exist
- **WHEN** a user runs `lets backlog supersede 999 --by 391 --reason 'merged'`, and #999 does not exist
- **THEN** it returns `"error": "not-found"`, closes nothing, and the exit code is 1

#### Scenario: The help lists supersede
- **WHEN** a user runs `lets backlog --help`
- **THEN** the help lists `supersede <i> --by <m> --reason <text>` with `result: closed` and `write: close`

### Requirement: A failed supersede write is reported
When the close of `supersede` fails, the command SHALL return `"result": "failed"`, `"write": "close"` and `message` holding the backend's error, and exit 0. When the close times out, `message` SHALL say that the write may have happened. The command SHALL not retry the close. Run again, it SHALL write nothing when the first close landed.

#### Scenario: The close fails
- **WHEN** #302 is open, and closing it fails with `gh`'s error `Resource not accessible by integration`
- **THEN** `lets backlog supersede 302 --by 391 --reason 'merged'` returns `"result": "failed"`, `"write": "close"` and a `message` that holds `Resource not accessible by integration`, and the exit code is 0

#### Scenario: The close times out and is run again
- **WHEN** closing #302 times out, the close landed, and the user runs the same `lets backlog supersede 302 --by 391 --reason 'merged'` again
- **THEN** the first run returns `"result": "failed"` and `"message": "timed out; the write may have happened"`, and the second returns `"result": "closed"`, closes nothing and posts no comment
