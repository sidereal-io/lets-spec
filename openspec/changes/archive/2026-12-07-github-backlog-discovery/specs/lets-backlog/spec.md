<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## ADDED Requirements

### Requirement: create and edit mark a discovery parent
`lets backlog create` and `lets backlog edit <i>` SHALL take `--discovery-parent`, which gives the issue the discovery-parent mark. An issue that carries the mark already SHALL keep it, and the command SHALL not fail for it. No option and no command SHALL remove the mark, and `edit` without `--discovery-parent` SHALL leave the mark as it is. `--discovery-parent` alone SHALL be enough for `edit`: it is not a usage error with no other option. A `create` that finds its issue, as *A retried create finds the issue it made* says, SHALL not mark it, though it makes the other writes its options ask for: an issue with the same title can be another input's parent, an older parent, or no parent at all. The caller reads the found issue, and marks it with `lets backlog edit <i> --discovery-parent` once it knows the issue is its own parent. For an item that carries the mark already, lets SHALL write nothing for the mark. The backlog provider SHALL decide how the mark is stored.

With the GitHub backlog provider, the mark SHALL be the repository label `lets-shape-discovery`. lets SHALL first read the issue's labels; when the issue carries `lets-shape-discovery`, it SHALL write nothing for the mark. Otherwise it SHALL read whether the repository has the label, create it only when it is missing, with a description that says the label marks a discovery parent, and then add it to the issue. So the label exists without any setup step. lets SHALL never change the color or the description of a label that exists. When the label's create fails because the label exists, as when another run created it a moment before, lets SHALL go on and add it to the issue. The mark SHALL not put the issue on the Project.

#### Scenario: A new parent
- **WHEN** the backlog provider is GitHub, the repository has no `lets-shape-discovery` label, and a user runs `lets backlog create --title 'Epic: Plugin backlog' --body-file parent.md --kind Epic --discovery-parent`
- **THEN** the repository has the `lets-shape-discovery` label, the new issue carries it, it returns `"result": "created"`, and a later `lets backlog parents` lists the issue

#### Scenario: An empty epic becomes its own parent
- **WHEN** #263 is an open epic without the mark, and a user runs `lets backlog edit 263 --body-file parent.md --discovery-parent`
- **THEN** #263's body is the text of `parent.md`, #263 carries the mark, and it returns `"result": "edited"`

#### Scenario: The mark alone
- **WHEN** a user runs `lets backlog edit 52 --discovery-parent`, and #52 exists
- **THEN** #52 carries the mark, its title, body and fields are unchanged, and it returns `"result": "edited"`

#### Scenario: Marked already
- **WHEN** #300 carries the mark, and a user runs `lets backlog edit 300 --discovery-parent`
- **THEN** #300 still carries the mark once, lets runs no write command, and it returns `"result": "edited"`

#### Scenario: The label exists already
- **WHEN** the backlog provider is GitHub, the repository has the `lets-shape-discovery` label with a color a maintainer chose, #301 does not carry it, and a user runs `lets backlog edit 301 --discovery-parent`
- **THEN** #301 carries the label, the label's color and description are unchanged, lets runs no `gh label create`, and it returns `"result": "edited"`

#### Scenario: Another run created the label first
- **WHEN** the backlog provider is GitHub, lets reads that the repository has no `lets-shape-discovery` label, and its `gh label create` then fails because the label exists
- **THEN** lets adds the label to the issue, and returns `"result": "edited"`

#### Scenario: A create that finds its issue does not mark it
- **WHEN** open #250, without the mark, has exactly the title `Epic: Returns`, and a user runs `lets backlog create --title 'Epic: Returns' --body-file parent.md --kind Epic --discovery-parent`
- **THEN** it returns `"result": "found"` with `"key": "250"`, #250 does not carry the mark, and a later `lets backlog parents` does not list #250 in `parents`

#### Scenario: A parent turned into one story keeps the mark
- **WHEN** #300 carries the mark, and a user runs `lets backlog edit 300 --title 'one-story — the whole run' --body-file story.md --kind Story --priority Should --size M --status Todo`
- **THEN** #300 still carries the mark

#### Scenario: The help lists the option
- **WHEN** a user runs `lets backlog --help`
- **THEN** the help names `--discovery-parent` for `create` and `edit`, and lists `discovery-parent` among the `write` values of each

### Requirement: parents lists the open discovery parents
`lets backlog parents` SHALL return `parents`: every open item of this repository that carries the discovery-parent mark, each with its `key`, `label`, `title`, `url` and `body`. It SHALL list an item by its mark alone, whatever its body holds, and SHALL list no item without the mark. A closed item SHALL never be listed. The command SHALL write nothing. It SHALL not read the `Input:` line, the status line or the `Map:` line for the caller: the skills match them in `body`. `lets backlog --help` SHALL list `parents` and its result.

With the GitHub backlog provider, `parents` SHALL read the repository's open issues that carry the `lets-shape-discovery` label through GraphQL's `repository.issues` connection, filtered by that label and the open state, and not through GitHub's issue search. It SHALL list them lowest number first.

#### Scenario: A parent in progress and a finished epic
- **WHEN** the backlog provider is GitHub, open #300 carries the `lets-shape-discovery` label and its body starts with `> Discovery status: in-progress — next phase: moscow` and then `> Input: rewrite the backlog around a plugin model`, open #278 carries the label and its body holds `> Input: #180` and no status line, and a user runs `lets backlog parents`
- **THEN** `parents` holds #278 and then #300, each with its whole `body`, and the exit code is 0

#### Scenario: An ordinary issue with an Input line
- **WHEN** the backlog provider is GitHub, and open #310 has no `lets-shape-discovery` label and its body holds a fenced reproduction with the line `Input: empty file`
- **THEN** `lets backlog parents` does not list #310

#### Scenario: An older parent without the mark
- **WHEN** the backlog provider is GitHub, and open #52 has no `lets-shape-discovery` label and its body starts with `> Input: conversation, 2026-10-21`
- **THEN** `lets backlog parents` does not list #52

#### Scenario: A marked parent with no Input line
- **WHEN** the backlog provider is GitHub, and open #320 carries the `lets-shape-discovery` label and its body has no `Input:` line
- **THEN** `lets backlog parents` lists #320 in `parents`

#### Scenario: A closed parent
- **WHEN** #250 carries the `lets-shape-discovery` label, and #250 is closed
- **THEN** `lets backlog parents` does not list #250

#### Scenario: No parents
- **WHEN** no open issue carries the mark
- **THEN** `lets backlog parents` returns `"parents": []`, and the exit code is 0

#### Scenario: The read uses the label filter
- **WHEN** the backlog provider is GitHub, and a user runs `lets backlog parents`
- **THEN** lets runs a `gh api graphql` query over `repository.issues` that names the `lets-shape-discovery` label and the open state, and runs no `gh issue list --search` and no GraphQL `search`

#### Scenario: The help lists parents
- **WHEN** a user runs `lets backlog --help`
- **THEN** the help lists `parents` with the fields `parents`, `key`, `label`, `title`, `url` and `body`

### Requirement: unmarked lists the older parents that lack the mark
`lets backlog unmarked` SHALL return `unmarked`: open issues that look like discovery parents written before the mark existed, and lack it, each with its `key`, `label`, `title`, `url` and `body`. An entry of `unmarked` SHALL not be a discovery parent: `parents` does not list it. The command SHALL write nothing. `lets backlog --help` SHALL list `unmarked` and its result, and say that an `unmarked` issue is not a discovery parent until it is marked.

With the GitHub backlog provider, `unmarked` SHALL hold every open issue without the `lets-shape-discovery` label whose opening quote block has an `Input:` line. The opening quote block is the run of lines at the start of the body, after any blank lines, that each begin with `>`; an `Input:` line there is a line that matches `^>[ \t>]*Input:`. lets SHALL read every open issue of the repository to find them, and SHALL list them lowest number first. With a backlog provider plugin, `unmarked` SHALL be `[]`. Lets SHALL answer it before it builds the plugin's adapter, so it calls no plugin method, the plugin's `create` included.

#### Scenario: An older parent
- **WHEN** the backlog provider is GitHub, and open #52 has no `lets-shape-discovery` label and its body starts with `> Input: conversation, 2026-10-21`
- **THEN** `lets backlog unmarked` lists #52 in `unmarked`, with its whole `body`, and the exit code is 0

#### Scenario: A marked parent
- **WHEN** the backlog provider is GitHub, and open #300 carries the `lets-shape-discovery` label and its body starts with `> Input: rewrite the backlog around a plugin model`
- **THEN** `lets backlog unmarked` does not list #300

#### Scenario: An Input line outside the opening quote block
- **WHEN** the backlog provider is GitHub, and open #310 has no label and its body holds a fenced reproduction with the line `Input: empty file`
- **THEN** `lets backlog unmarked` does not list #310

#### Scenario: A plugin
- **WHEN** the backlog provider is a plugin, and a user runs `lets backlog unmarked`
- **THEN** it returns `"unmarked": []`, and the exit code is 0

#### Scenario: A plugin whose adapter cannot be built
- **WHEN** the backlog provider is a plugin whose `create` throws `Error('no token')`, and a user runs `lets backlog unmarked`
- **THEN** it returns `"unmarked": []`, the plugin's `create` was not called, and the exit code is 0

#### Scenario: The help lists unmarked
- **WHEN** a user runs `lets backlog --help`
- **THEN** the help lists `unmarked` with the fields `unmarked`, `key`, `label`, `title`, `url` and `body`

### Requirement: list lists every issue of the repository, a page at a time
`lets backlog list` SHALL list every issue of this repository, open and closed, in pages that follow one another by key. Each command SHALL read the whole backlog again and return one page: `issues`, at most 100 issues, each with its `key`, `label`, `title`, `url`, `state`, `closedAs`, `assignees` and `parent`; `next`, the key to pass to `--after` for the next page, or null when no issue follows this page; and `total`, how many issues this read found, which can change from one page to the next. The issues SHALL come in the backlog provider's key order, the order its `compareKeys` gives, as *backlog-provider-plugins* says. Without `--after`, the page SHALL start at the first issue in that order. With `--after <key>`, it SHALL hold the issues that come after that key in that order, whether or not an issue with that key still exists. So an issue deleted or moved between two pages takes only itself out of the read, and no other issue is skipped. When no issue comes after the key, the page SHALL hold no issue and `next` SHALL be null. A `next` that is not null SHALL be the key of the page's last issue. The `<key>` of `--after` SHALL be one of the backlog provider's keys, or the command SHALL return `not-found` before any backend command. `list` SHALL print no issue's body. `state` SHALL be `OPEN` or `CLOSED`. `closedAs` SHALL be null for an open issue; for a closed issue, `not-planned` when it was closed as not planned, and `completed` otherwise. `assignees` SHALL hold the login of each user assigned to the issue. `parent` SHALL be the `key` and `label` of the issue's parent, or null when it has none. The command SHALL write nothing. `lets backlog --help` SHALL list `list` and its results.

Lets SHALL order keys only through the backlog provider's `compareKeys`, and SHALL never take a key apart to order it. A page after `--after <key>` SHALL hold the issues whose key `compareKeys` puts after that key. The GitHub backlog provider's `compareKeys` SHALL compare issue numbers, so its order is lowest number first.

`lets backlog list --match <term>` SHALL return the issues of this repository, open and closed, whose body holds at least one of the terms, each with its `key`, `label`, `title`, `state` and `matches`, the terms its body holds, in the order the command was given them. A term SHALL match when the body holds it, whatever the case of its letters. `--match` MAY be given more than once. Its result SHALL come in pages as the list does, with `issues`, `next` and `total`, where `total` counts the issues that match, and `--after <key>` SHALL work with it as it works without it. An empty term SHALL be a usage error, exit 2.

With the GitHub backlog provider, `list` SHALL list the repository's issues whether or not they are on the Project, and SHALL list no pull request. An issue GitHub closed as not planned or as a duplicate SHALL have `closedAs` `not-planned`.

#### Scenario: A shipped story, a superseded one and an open one
- **WHEN** the backlog provider is GitHub, #301 was closed as completed, #302 was closed as not planned, #303 is open and assigned to `octocat`, all three are sub-issues of #300, and a user runs `lets backlog list`
- **THEN** `issues` holds #301 with `"state": "CLOSED"` and `"closedAs": "completed"`, #302 with `"closedAs": "not-planned"`, and #303 with `"state": "OPEN"`, `"closedAs": null` and `"assignees": ["octocat"]`, each with `parent` holding the key `300` and the label `#300`, and no entry holds a `body`

#### Scenario: The first page
- **WHEN** the backlog provider is GitHub, the repository's issues are #1 to #250, and a user runs `lets backlog list`
- **THEN** it returns #1 to #100, lowest number first, `"next": "100"` and `"total": 250`

#### Scenario: The last page
- **WHEN** the backlog provider is GitHub, the repository's issues are #1 to #250, and a user runs `lets backlog list --after 200`
- **THEN** it returns #201 to #250, `"next": null` and `"total": 250`

#### Scenario: An issue deleted between two pages
- **WHEN** the backlog provider is GitHub, the repository's issues are #1 to #250, `lets backlog list` returned #1 to #100 with `"next": "100"`, and #40 and #100 are then deleted
- **THEN** `lets backlog list --after 100` returns #101 to #200, `"next": "200"` and `"total": 248`

#### Scenario: After the last issue
- **WHEN** the repository's last issue in key order is #250, and a user runs `lets backlog list --after 250`
- **THEN** it returns `"issues": []` and `"next": null`, and the exit code is 0

#### Scenario: A plugin's keys in its own key order
- **WHEN** a plugin's `listIssues` returns `ACME-9`, `ACME-100` and `ACME-10`, in that order, its `compareKeys` compares keys by their characters' code points, so it puts `ACME-10` before `ACME-100` and `ACME-100` before `ACME-9`, and a user runs `lets backlog list`
- **THEN** `issues` holds `ACME-10`, `ACME-100` and `ACME-9`, in that order

#### Scenario: A plugin's page after a key
- **WHEN** a plugin's `listIssues` returns `ACME-9`, `ACME-100` and `ACME-10`, its `compareKeys` compares keys by their characters' code points, and a user runs `lets backlog list --after ACME-100`
- **THEN** `issues` holds `ACME-9` alone, and `next` is null

#### Scenario: An --after that is not a key
- **WHEN** the backlog provider is GitHub, and a user runs `lets backlog list --after PROJ-1`
- **THEN** it returns `"error": "not-found"`, runs no `gh` command, and the exit code is 1

#### Scenario: Bodies that name a term
- **WHEN** #301's body holds `waves.ts`, #302's body holds `Lets Backlog Waves` and `waves.ts`, #303's body holds neither, and a user runs `lets backlog list --match waves.ts --match 'lets backlog waves'`
- **THEN** `issues` holds #301 with `"matches": ["waves.ts"]` and #302 with `"matches": ["waves.ts", "lets backlog waves"]`, and not #303

#### Scenario: Matches over two pages
- **WHEN** the backlog provider is GitHub, the bodies of #1 to #150 hold `waves.ts`, and a user runs `lets backlog list --match waves.ts`
- **THEN** it returns #1 to #100, `"next": "100"` and `"total": 150`, and `lets backlog list --match waves.ts --after 100` returns #101 to #150 and `"next": null`

#### Scenario: An empty term
- **WHEN** a user runs `lets backlog list --match ''`
- **THEN** the exit code is 2, stdout is empty, and no backend command runs

#### Scenario: A duplicate
- **WHEN** the backlog provider is GitHub, and GitHub closed #304 as a duplicate
- **THEN** `lets backlog list` gives #304 `"closedAs": "not-planned"`

#### Scenario: An issue not on the Project
- **WHEN** the backlog provider is GitHub, and #305 is an open issue of the repository that is not on the Project
- **THEN** `lets backlog list` lists #305

#### Scenario: The help lists list
- **WHEN** a user runs `lets backlog --help`
- **THEN** the help lists `list --after <key>` with the fields `issues`, `next`, `total`, `state`, `closedAs`, `assignees` and `parent`, and `list --match <term>` with the field `matches`

### Requirement: parents, unmarked and list read every issue or fail
`lets backlog parents`, `lets backlog unmarked` and `lets backlog list` SHALL read every page the backend gives and work from every issue they read, however many there are. They SHALL have no limit on the number of issues. When lets cannot show that it read every page, or every label or assignee of an issue it decides on, the command SHALL return the error `backend-failed`, exit 1, and return no partial list.

#### Scenario: More than 500 issues
- **WHEN** the backlog provider is GitHub, the repository's issues are #1 to #620, and a user runs `lets backlog list --after 600`
- **THEN** it returns #601 to #620, `"next": null` and `"total": 620`, and the exit code is 0

#### Scenario: A parent past the first page
- **WHEN** the backlog provider is GitHub, 250 open issues carry the `lets-shape-discovery` label, which GitHub returns as pages of 100, 100 and 50, and #390 is the last of them
- **THEN** `lets backlog parents` lists #390 in `parents`

#### Scenario: A page that cannot be read
- **WHEN** the second page GitHub returns for the repository's issues fails with `HTTP 502`, and a user runs `lets backlog list`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that holds `HTTP 502`, and no `issues`, and the exit code is 1

#### Scenario: A last page that does not say it is the last
- **WHEN** the backlog provider is GitHub, `gh` exits 0, and the last page of the repository's open issues holds issues but no `hasNextPage`
- **THEN** `lets backlog unmarked` returns `"error": "backend-failed"`, and no `unmarked`

#### Scenario: More labels than were read
- **WHEN** the backlog provider is GitHub, and an open issue's labels report a `totalCount` larger than the label names read
- **THEN** `lets backlog unmarked` returns `"error": "backend-failed"`, and no `unmarked`

### Requirement: supersede closes an issue as not planned with its reason
`lets backlog supersede <i> --by <m> --reason <text>` SHALL close the issue `<i>` as not planned, record the reason `Superseded by <label>: <text>` with it, where `<label>` is the label of `<m>`, and return `"result": "closed"`. The backlog provider SHALL decide where the reason goes. When `<i>` is closed already, however it was closed, the command SHALL write nothing and return `"result": "closed"` too. `--by` and `--reason` SHALL be required. `<m>` SHALL be one of the backlog provider's keys, or the command SHALL return `not-found` before any backend command; lets SHALL not read `<m>`. A `--reason` that is empty, or that holds a line break, SHALL be a usage error, exit 2, with nothing written. A key `<i>` that names no issue SHALL return the error `not-found`, exit 1, with nothing written. Only a state read as open SHALL lead to the close: when lets cannot read whether `<i>` is open or closed, or reads any other value, the command SHALL return `backend-failed`, exit 1, and write nothing. `lets backlog --help` SHALL list `supersede` and its result.

With the GitHub backlog provider, `supersede` SHALL read the issue's state, close the issue with the reason not planned and post the reason as the close's comment, in one `gh issue close` command, only when the state is `OPEN`, and SHALL write no Project field.

#### Scenario: An open story
- **WHEN** the backlog provider is GitHub, #302 is open, and a user runs `lets backlog supersede 302 --by 391 --reason 'merged into the plugin story'`
- **THEN** #302 is closed with the reason not planned, its newest comment is `Superseded by #391: merged into the plugin story`, it returns `"result": "closed"`, and the exit code is 0

#### Scenario: A story closed already
- **WHEN** #302 is closed, and a user runs `lets backlog supersede 302 --by 391 --reason 'merged into the plugin story'`
- **THEN** it returns `"result": "closed"`, closes nothing, posts no comment, and the exit code is 0

#### Scenario: A state that is neither open nor closed
- **WHEN** the backlog provider is GitHub, and `gh issue view 302 --json state` exits 0 with `{}`
- **THEN** `lets backlog supersede 302 --by 391 --reason 'merged'` returns `"error": "backend-failed"`, runs no `gh issue close`, and the exit code is 1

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

## MODIFIED Requirements

### Requirement: create and edit write in a fixed order, with Status last
`create` and `edit` SHALL make their writes in this order, skipping each write that no option asks for: create the issue (`create` only), or change its title and body (`edit` only); give it the discovery-parent mark; put the issue on the backlog; set Kind, then Priority, then Size; set the parent; add the blockers; assign the signed-in user; and set Status last. So an issue that `create` makes, or that `edit` moves to Todo from another Status or from none, is never Todo before its parent and its blockers are set, and a new discovery parent carries its mark before any other write that may fail. A `create` that finds its issue makes no mark write, as *create and edit mark a discovery parent* says. An issue that is already Todo stays Todo while `edit` adds them: the order does not keep it from being picked meanwhile. A backlog provider MAY make any of the writes from putting the issue on the backlog to adding the blockers in the create itself, as Jira sets the issue type when it makes an issue. `create` SHALL then make no separate write for that part, and SHALL make the others in the order above. A retried `create` that finds its issue SHALL make each write as a separate write.

#### Scenario: Status comes after the blockers
- **WHEN** a user runs `lets backlog create` with `--status Todo` and `--blocked-by 137`
- **THEN** the write that marks the issue as blocked by #137 comes before the write that sets Status to Todo

#### Scenario: A Chore that is taken at once
- **WHEN** a user runs `lets backlog create --title 'glossary-docs — define Backlog provider' --body-file chore.md --kind Chore --priority Should --size XS --assign-self --status 'In Progress'`
- **THEN** the signed-in user is assigned before Status is set to In Progress

#### Scenario: The mark comes right after the issue
- **WHEN** a user runs `lets backlog create --title 'Epic: Plugin backlog' --body-file parent.md --kind Epic --discovery-parent`
- **THEN** the write that gives the issue the mark comes after the create and before the writes that put it on the backlog and set its Kind

#### Scenario: A backlog provider sets the Kind and the parent in its create
- **WHEN** the backlog provider makes an issue with its Kind, its parent and its place on the backlog in one write, and a user runs `lets backlog create` with `--kind Story`, `--priority Must`, `--parent` and `--status Todo`
- **THEN** `create` passes the Kind, the Priority and the parent to that one write, sets no Kind and no parent and does not put the issue on the backlog separately, then sets the Priority, and sets Status last

### Requirement: A failed create or edit write is reported, not repaired
When a write of `create` or `edit` fails, the command SHALL stop at that write and return `"result": "failed"`, with `write` naming the write that failed, one of `create`, `edit`, `discovery-parent`, `add`, `kind`, `priority`, `size`, `parent`, `blocked-by`, `assign` or `status`, and `message` holding the backend's error. When the issue exists, the result SHALL also carry its `key`, `label` and `url`. The command SHALL not undo an earlier write and SHALL not retry. When a write times out, `message` SHALL say that the write may have happened. The exit code SHALL be 0.

#### Scenario: Setting Priority fails
- **WHEN** `create` made #390, and setting its Priority fails with `gh`'s error `field not found`
- **THEN** it returns `"result": "failed"`, `"write": "priority"`, a `message` that holds `field not found`, and `"key": "390"`, and it does not try to set Size, the parent, the blockers or Status

#### Scenario: Creating the issue times out
- **WHEN** creating the issue times out
- **THEN** it returns `"result": "failed"`, `"write": "create"` and `"message": "timed out; the write may have happened"`, with no `key`, and the exit code is 0

#### Scenario: The label cannot be added
- **WHEN** `create --discovery-parent` made #390, and adding the `lets-shape-discovery` label fails with `gh`'s error `Resource not accessible by integration`
- **THEN** it returns `"result": "failed"`, `"write": "discovery-parent"`, a `message` that holds that error, and `"key": "390"`, and it does not put #390 on the Project or set its Kind
