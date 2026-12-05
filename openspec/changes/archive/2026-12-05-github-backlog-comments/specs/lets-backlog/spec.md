## ADDED Requirements

### Requirement: thread reads an issue's whole comment thread
`lets backlog thread <i>` SHALL return the issue's `createdAt`, its `lastEditedAt` and `comments`. `createdAt` SHALL be when the issue was created, and `lastEditedAt` when its body was last edited, or null when the body was never edited, each in ISO 8601. `comments` SHALL hold every comment on the issue, oldest first. Each comment SHALL carry its `url`, its `author`, `bot`, its `association`, its `createdAt`, its `lastEditedAt` and its `body`. `author` SHALL be the author's login, or null when the author's account no longer exists. `bot` SHALL be true when the author is a bot, such as a GitHub App, and false otherwise. `association` SHALL be the author's association with the repository as the backend gives it, such as `OWNER`, `MEMBER`, `COLLABORATOR` or `NONE` on GitHub. A comment's `lastEditedAt` SHALL be null until someone edits it. The command SHALL return the thread as the backend holds it: it SHALL label, hide, skip and reorder no comment, and SHALL write nothing. A key that names no issue SHALL return the error `not-found`. `lets backlog --help` SHALL list `thread` and its result.

#### Scenario: A maintainer, a bot and a deleted account
- **WHEN** the backlog provider is GitHub, and #149 holds a comment from the MEMBER `andrewduckett`, then one from a GitHub App, then one from a deleted account, and a user runs `lets backlog thread 149`
- **THEN** `comments` holds three entries in that order: the first with `"author": "andrewduckett"`, `"bot": false` and `"association": "MEMBER"`, the second with `"bot": true`, the third with `"author": null`; and the exit code is 0

#### Scenario: An edited comment and a body never edited
- **WHEN** #149's body was never edited, it was created at `2026-11-03T10:00:00Z`, and its only comment was edited at `2026-11-05T08:00:00Z`
- **THEN** `lets backlog thread 149` returns `"createdAt": "2026-11-03T10:00:00Z"`, `"lastEditedAt": null`, and the comment's `"lastEditedAt": "2026-11-05T08:00:00Z"`

#### Scenario: No comments
- **WHEN** #149 has no comments
- **THEN** `lets backlog thread 149` returns `"comments": []`, and the exit code is 0

#### Scenario: An issue that does not exist
- **WHEN** a user runs `lets backlog thread 999`, and #999 does not exist
- **THEN** it returns `"error": "not-found"`, and the exit code is 1

#### Scenario: The help lists thread
- **WHEN** a user runs `lets backlog --help`
- **THEN** the help lists `thread <i>` with the fields `createdAt`, `lastEditedAt`, `comments`, `url`, `author`, `bot`, `association` and `body`

### Requirement: thread reads every page or fails
`lets backlog thread <i>` SHALL read every page of a thread longer than one page and return all its comments in one list. When it cannot show that it read the last page, the command SHALL return the error `backend-failed`, and SHALL return no partial list.

#### Scenario: A thread of two pages
- **WHEN** the backlog provider is GitHub, and #149 holds 150 comments, which GitHub returns as a page of 100 and a page of 50
- **THEN** `lets backlog thread 149` returns 150 comments, oldest first

#### Scenario: A page that cannot be read
- **WHEN** the second page of #149's thread fails with `HTTP 502`
- **THEN** `lets backlog thread 149` returns `"error": "backend-failed"` with a `message` that holds `HTTP 502`, and no `comments`

#### Scenario: A last page that does not say it is the last
- **WHEN** the backlog provider is GitHub, `gh` exits 0, and the last page of #149's thread holds comments but no `hasNextPage`
- **THEN** `lets backlog thread 149` returns `"error": "backend-failed"`, and no `comments`

### Requirement: comment posts a comment from a file
`lets backlog comment <i> --body-file <file>` SHALL post one comment on the issue, whose body is the file's text, and return `"result": "posted"`. lets SHALL read the file, relative to the folder the command runs in, before any backend command: a file it cannot read SHALL be a usage error, exit 2, with nothing posted. `--body-file` SHALL be required. A failed post SHALL return `"result": "failed"`, `"write": "comment"` and the backend's error as `message`, with exit code 0. When the post times out, `message` SHALL say that the write may have happened. The command SHALL not retry the post. lets SHALL read the item before it posts: a key that names no issue SHALL return the error `not-found` and exit 1, with nothing posted. A post that fails after that read SHALL be a failed write. `lets backlog --help` SHALL list `comment` and its result.

#### Scenario: A reply
- **WHEN** the backlog provider is GitHub, `.workspace/reply.md` holds `lets-shape read this thread.` and one `Dismissed:` line, and a user runs `lets backlog comment 149 --body-file .workspace/reply.md`
- **THEN** #149's newest comment holds exactly that text, it returns `"result": "posted"`, and the exit code is 0

#### Scenario: A body file that does not exist
- **WHEN** a user runs `lets backlog comment 149 --body-file missing.md`, and no file `missing.md` exists
- **THEN** the exit code is 2, stdout is empty, and no backend command runs

#### Scenario: The post fails
- **WHEN** posting on #149 fails with `gh`'s error `HTTP 403`
- **THEN** it returns `"result": "failed"`, `"write": "comment"` and a `message` that holds `HTTP 403`, and the exit code is 0

#### Scenario: The post times out
- **WHEN** posting on #149 times out
- **THEN** it returns `"result": "failed"`, `"write": "comment"` and `"message": "timed out; the write may have happened"`, runs the post command once, and the exit code is 0

#### Scenario: Comment on an issue that does not exist
- **WHEN** a user runs `lets backlog comment 999 --body-file .workspace/reply.md`, `.workspace/reply.md` is a file lets can read, and #999 does not exist
- **THEN** it returns `"error": "not-found"`, runs no `gh issue comment`, and the exit code is 1

### Requirement: A command the backlog provider cannot serve returns unsupported
When the backlog provider in use has no way to do what a command needs, the command SHALL return the error `unsupported` and exit 1, with a `message` that names the backlog provider and what it lacks. It SHALL write nothing. `lets backlog --help` SHALL list `unsupported` among the error values. The GitHub backlog provider SHALL serve every command, so it SHALL never return `unsupported`.

#### Scenario: The help lists the error
- **WHEN** a user runs `lets backlog --help`
- **THEN** the help names `unsupported` where it lists the error values

#### Scenario: GitHub serves the comment commands
- **WHEN** the backlog provider is GitHub, and a user runs `lets backlog thread 149`, where #149 exists
- **THEN** stdout holds no `"error": "unsupported"`, and the exit code is 0
