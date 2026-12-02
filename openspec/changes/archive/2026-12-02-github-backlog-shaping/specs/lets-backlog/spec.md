## ADDED Requirements

### Requirement: create makes one issue and shapes it
`lets backlog create --title <title> --body-file <file> --kind <kind>` SHALL create one issue in this repository, with that title and the text of the file as its body, put it on the backlog, set its Kind, and return `"result": "created"` with the new issue's `key`, `label` and `url`. These options SHALL set more, each only when given: `--priority <priority>`, `--size <size>`, `--status <status>`, `--parent <key>`, which makes the issue a sub-issue of that issue, `--blocked-by <key>,<key>`, which marks the issue as blocked by each issue named, and `--assign-self`, which assigns the signed-in user. With the GitHub backlog provider, the issue is put on the backlog by adding it to the Project, and Kind, Priority, Size and Status are that Project's fields.

#### Scenario: A story with every option
- **WHEN** the backlog provider is GitHub, and a user runs `lets backlog create --title 'quiet-sync — lets sync prints nothing on success' --body-file packet.md --kind Story --priority Must --size S --status Todo --parent 52 --blocked-by 137`, and no issue has that title
- **THEN** it returns `"result": "created"` with the new issue's `key`, `label` and `url`; the issue's body is the text of `packet.md`; it is on the Project with Kind Story, Priority Must, Size S and Status Todo; it is a sub-issue of #52; and #137 blocks it

#### Scenario: An epic
- **WHEN** a user runs `lets backlog create --title 'Epic: Plugin backlog' --body-file parent.md --kind Epic`
- **THEN** the new issue is on the backlog with Kind Epic, and its Priority, Size and Status are unset

### Requirement: create and edit take only the agreed field values
`create` and `edit` SHALL accept only these values: Kind `Epic`, `Story`, `Bug` or `Chore`; Priority `Must`, `Should`, `Could` or `Wont`; Size `XS`, `S`, `M`, `L` or `XL`; and Status `Todo` or `In Progress`. Any other value, a missing `--title`, `--body-file` or `--kind` on `create`, or a body file lets cannot read, SHALL be a usage error: the exit code SHALL be 2, and the command SHALL run no backend command.

#### Scenario: An unknown Size
- **WHEN** a user runs `lets backlog create --title 'x — y' --body-file packet.md --kind Story --size Huge`
- **THEN** the exit code is 2, stdout is empty, and no `gh` command runs

#### Scenario: A body file that does not exist
- **WHEN** a user runs `lets backlog create --title 'x — y' --body-file missing.md --kind Chore`, and `missing.md` does not exist
- **THEN** the exit code is 2, and no issue is created

### Requirement: create and edit write in a fixed order, with Status last
`create` and `edit` SHALL make their writes in this order, skipping each write that no option asks for: create the issue (`create` only), or change its title and body (`edit` only); put the issue on the backlog; set Kind, then Priority, then Size; set the parent; add the blockers; assign the signed-in user; and set Status last. So an issue that `create` makes, or that `edit` moves to Todo from another Status or from none, is never Todo before its parent and its blockers are set. An issue that is already Todo stays Todo while `edit` adds them: the order does not keep it from being picked meanwhile. A backlog provider MAY make any of the writes from putting the issue on the backlog to adding the blockers in the create itself, as Jira sets the issue type when it makes an issue. `create` SHALL then make no separate write for that part, and SHALL make the others in the order above. A retried `create` that finds its issue SHALL make each write as a separate write.

#### Scenario: Status comes after the blockers
- **WHEN** a user runs `lets backlog create` with `--status Todo` and `--blocked-by 137`
- **THEN** the write that marks the issue as blocked by #137 comes before the write that sets Status to Todo

#### Scenario: A Chore that is taken at once
- **WHEN** a user runs `lets backlog create --title 'glossary-docs — define Backlog provider' --body-file chore.md --kind Chore --priority Should --size XS --assign-self --status 'In Progress'`
- **THEN** the signed-in user is assigned before Status is set to In Progress

#### Scenario: A backlog provider sets the Kind and the parent in its create
- **WHEN** the backlog provider makes an issue with its Kind, its parent and its place on the backlog in one write, and a user runs `lets backlog create` with `--kind Story`, `--priority Must`, `--parent` and `--status Todo`
- **THEN** `create` passes the Kind, the Priority and the parent to that one write, sets no Kind and no parent and does not put the issue on the backlog separately, then sets the Priority, and sets Status last

### Requirement: A retried create finds the issue it made
Before it creates an issue, `create` SHALL look for issues in this repository, open or closed, whose title is exactly the title given, including an issue created a moment before. When exactly one has that title, `create` SHALL create no issue and SHALL not change that issue's title or body. It SHALL make every other write the options ask for, in the order above, and return `"result": "found"` with the issue's `key`, `label` and `url`. When two or more have that title, `create` SHALL return `"result": "several"` with `issues`, each with its `key`, `label`, `title` and `url`, and SHALL make no write. A title that only contains the title given, or differs from it in case, SHALL not count. When the backlog provider cannot show that no issue has the title, `create` SHALL make no write and SHALL return the error `backend-failed`, with a message that says the title lookup was incomplete. With the GitHub backlog provider, that is when the title search returns as many issues as its limit and none of the issues read has exactly the title given.

#### Scenario: A title search that fills its limit
- **WHEN** the backlog provider is GitHub, the title search returns 100 issues, and neither it nor the newest issues hold one with exactly the title given
- **THEN** `create` creates no issue, makes no write, returns `"error": "backend-failed"` with a message that says the title lookup was incomplete, and the exit code is 1

#### Scenario: A retry after the Status write failed
- **WHEN** `lets backlog create --title 'quiet-sync — lets sync prints nothing on success' … --status Todo` made #390 and then failed to set Status, and the user runs the same command again
- **THEN** it creates no issue, sets #390's Status to Todo, and returns `"result": "found"` with `"key": "390"`

#### Scenario: A create that timed out
- **WHEN** a first `create` timed out while creating the issue, the issue was made a moment before, and the same `create` runs again
- **THEN** it returns `"result": "found"` with that issue's key, and the repository holds one issue with that title

#### Scenario: A closed issue with the same title
- **WHEN** the closed #200 has exactly the title given, and no other issue has it
- **THEN** `create` creates no issue, makes the other writes on #200, and returns `"result": "found"` with `"key": "200"`

#### Scenario: Two issues with the same title
- **WHEN** #200 and #301 both have exactly the title given
- **THEN** `create` returns `"result": "several"` with both issues in `issues`, and makes no write

#### Scenario: A longer title is another issue
- **WHEN** the only issue whose title contains `quiet-sync — lets sync prints nothing` is titled `quiet-sync — lets sync prints nothing on success, twice`
- **THEN** `create --title 'quiet-sync — lets sync prints nothing'` creates a new issue and returns `"result": "created"`

### Requirement: A parent, blocker or assignee already in place is not written again
`create` on an issue it found, and `edit`, SHALL write the parent only when the issue's parent is not already the issue `--parent` names. They SHALL add only the blockers `--blocked-by` names that do not already block the issue. They SHALL assign the signed-in user only when that user is not already assigned. They SHALL set each field an option names, even when it already holds that value. A parent or blocker is already in place only when it is the same issue as the one the option names, by its `key` and its `label` together: an issue in another repository can share a key with an issue in this one.

#### Scenario: A blocker in another repository with the same number
- **WHEN** #390 is blocked by `acme/lib#137`, and a user in `acme/app` runs `lets backlog edit 390 --blocked-by 137`
- **THEN** lets adds `acme/app#137` as a blocker of #390

#### Scenario: A blocker already in place
- **WHEN** #137 already blocks #390, and a user runs `lets backlog edit 390 --blocked-by 137,138`
- **THEN** lets adds only #138 as a blocker of #390

#### Scenario: The same parent
- **WHEN** #390 is already a sub-issue of #52, and a retried `create` with `--parent 52` finds #390
- **THEN** lets writes no parent

### Requirement: A failed create or edit write is reported, not repaired
When a write of `create` or `edit` fails, the command SHALL stop at that write and return `"result": "failed"`, with `write` naming the write that failed, one of `create`, `edit`, `add`, `kind`, `priority`, `size`, `parent`, `blocked-by`, `assign` or `status`, and `message` holding the backend's error. When the issue exists, the result SHALL also carry its `key`, `label` and `url`. The command SHALL not undo an earlier write and SHALL not retry. When a write times out, `message` SHALL say that the write may have happened. The exit code SHALL be 0.

#### Scenario: Setting Priority fails
- **WHEN** `create` made #390, and setting its Priority fails with `gh`'s error `field not found`
- **THEN** it returns `"result": "failed"`, `"write": "priority"`, a `message` that holds `field not found`, and `"key": "390"`, and it does not try to set Size, the parent, the blockers or Status

#### Scenario: Creating the issue times out
- **WHEN** creating the issue times out
- **THEN** it returns `"result": "failed"`, `"write": "create"` and `"message": "timed out; the write may have happened"`, with no `key`, and the exit code is 0

### Requirement: edit changes an existing issue
`lets backlog edit <i>` SHALL change the issue its key names, and return `"result": "edited"`. `--title <title>` SHALL set its title, and `--body-file <file>` SHALL set its body to the text of the file. `--kind`, `--priority`, `--size`, `--status`, `--parent`, `--blocked-by` and `--assign-self` SHALL do what they do for `create`. When any of `--kind`, `--priority`, `--size` or `--status` is given, `edit` SHALL first put the issue on the backlog. `edit` SHALL leave the title, the body and each field that no option names as they are. With no option, it SHALL be a usage error, exit 2. A key that names no issue SHALL return the error `not-found` and exit 1.

#### Scenario: A body only
- **WHEN** #390's Status is In Progress, and a user runs `lets backlog edit 390 --body-file folded.md`
- **THEN** #390's body is the text of `folded.md`; its title, Kind, Priority, Size and Status are unchanged; and it returns `"result": "edited"`

#### Scenario: A Priority only
- **WHEN** a user runs `lets backlog edit 390 --priority Should`
- **THEN** #390's Priority is Should, and lets writes no other field, no title and no body

#### Scenario: An issue not yet on the backlog
- **WHEN** #391 is not on the Project, and a user runs `lets backlog edit 391 --kind Bug --priority Must --size S --status Todo`
- **THEN** #391 is on the Project with those four fields

#### Scenario: No option
- **WHEN** a user runs `lets backlog edit 390`
- **THEN** the exit code is 2, and no `gh` command runs

### Requirement: add puts an existing issue on the backlog
`lets backlog add <i>` SHALL put the issue its key names on the backlog, and return `"result": "added"`. When the issue is on the backlog already, it SHALL return `"result": "added"` too and change nothing on it. It SHALL set no field. A failed write SHALL return `"result": "failed"`, `"write": "add"` and the backend's error as `message`, with exit code 0. A key that names no issue SHALL return the error `not-found`.

#### Scenario: An issue not on the Project
- **WHEN** the backlog provider is GitHub, #391 is not on the Project, and a user runs `lets backlog add 391`
- **THEN** #391 is on the Project with no Kind, Priority, Size or Status, and it returns `"result": "added"`

#### Scenario: An issue already on the Project
- **WHEN** #390 is on the Project with Status In Progress, and a user runs `lets backlog add 390`
- **THEN** it returns `"result": "added"`, and #390's Status is still In Progress

### Requirement: where names the backlog in use
`lets backlog where` SHALL return the backlog's `title`, its `url`, and `issuesUrl`, the address of the page that lists the repository's issues. It SHALL make no write. When there is no backlog, or several, it SHALL return the errors `no-backlog` or `several-backlogs` as every other command does. With the GitHub backlog provider, `title` and `url` SHALL be the Project's, and `issuesUrl` SHALL be the repository's issues page.

#### Scenario: One Project
- **WHEN** the backlog provider is GitHub, the repository is `acme/app`, and its one Project is titled `Backlog` at `https://github.com/users/acme/projects/7`
- **THEN** `lets backlog where` returns `"title": "Backlog"`, `"url": "https://github.com/users/acme/projects/7"` and `"issuesUrl": "https://github.com/acme/app/issues"`, and the exit code is 0

#### Scenario: No Project
- **WHEN** no open Project is linked to the repository
- **THEN** `lets backlog where` returns `"error": "no-backlog"`, and its message names `lets-setup-backlog`
