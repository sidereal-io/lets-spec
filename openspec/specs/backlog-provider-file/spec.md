# backlog-provider-file Specification

## Purpose
A backlog provider file lets a team use `lets backlog` with a backend lets does not ship. The file names the command lets runs for each adapter primitive and how lets reads its output, and lets runs those commands itself, with no agent in between.

## Requirements

### Requirement: lets checks the whole backlog provider file when it loads it
When the lets config selects a backlog provider file, each `lets backlog` command SHALL read and check the whole file before it runs any command the file names. The file SHALL be a YAML mapping that holds `version: 1`, a `description` string, a `key` mapping with a `pattern` string and a `label` string, and a `primitives` mapping. `primitives` SHALL hold an entry for each of the 12 adapter primitives, and no other entry: `list-candidates`, `read-item`, `search-titles`, `assignees`, `signed-in-login`, `claims`, `post-claim`, `delete-claim`, `assign-self`, `unassign-self`, `set-status` and `complete`. Each entry SHALL hold a `command`. Each of the six reads, `list-candidates` through `claims`, and `complete` SHALL also hold an `output` that maps every field of that primitive's result, and no other field, in the form *lets reads each command's JSON by the paths the file names* gives for the result's shape. `read-item`, `assignees` and `claims` SHALL also hold `found`, a path. An entry SHALL hold no other key. When the file is missing, cannot be read, is not YAML, or breaks any of these rules, the command SHALL return the error `unknown-backlog-provider` and exit 1, with a `message` that names the file and the key at fault, and SHALL run no command the file names. A usage error SHALL still exit 2.

#### Scenario: A missing primitive
- **WHEN** the backlog provider file `.lets/jira.yaml` has no `primitives.claims` entry, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names `.lets/jira.yaml` and `primitives.claims`, no command the file names runs, and the exit code is 1

#### Scenario: A misspelled primitive
- **WHEN** the backlog provider file defines all 12 primitives and also an entry `claim`, and a user runs `lets backlog item 7`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the file and `primitives.claim`, and the exit code is 1

#### Scenario: A read with no output mapping
- **WHEN** the backlog provider file's `read-item` entry holds a `command` and no `output`, and a user runs `lets backlog find typo`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the file and `primitives.read-item.output`, and the exit code is 1

#### Scenario: complete with no output mapping
- **WHEN** the backlog provider file's `complete` entry holds a `command` and no `output`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the file and `primitives.complete.output`, and the exit code is 1

#### Scenario: A read that names an item with no found path
- **WHEN** the backlog provider file's `claims` entry holds a `command` and an `output`, and no `found`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the file and `primitives.claims.found`, and the exit code is 1

#### Scenario: A write with an output mapping
- **WHEN** the backlog provider file's `assign-self` entry holds an `output`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the file and `primitives.assign-self.output`, and the exit code is 1

#### Scenario: A field with no mapping
- **WHEN** the backlog provider file's `read-item` output maps every field of an item but `size`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the file and `primitives.read-item.output.size`, no command the file names runs, and the exit code is 1

#### Scenario: The wrong version
- **WHEN** the backlog provider file holds `version: 2`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the file and says the version must be `1`, and the exit code is 1

#### Scenario: The file is not there
- **WHEN** the lets config sets `backlog.file` to `jira.yaml`, no such file exists beside it, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the full path lets looked for, and the exit code is 1

#### Scenario: A usage error with a broken file
- **WHEN** the backlog provider file has no `primitives` mapping, and a user runs `lets backlog item` with no key
- **THEN** the exit code is 2, and stdout is empty

### Requirement: lets runs each command as a list of arguments, with no shell
Each `command` SHALL be a non-empty list of strings: the program, then its arguments. lets SHALL run the program directly, with no shell, in the folder where `lets backlog` runs, with lets's own environment. A program named without a slash SHALL be looked up on `PATH`. lets SHALL replace each placeholder in an argument with its value, and a value SHALL never split one argument into several or join two into one. The placeholders SHALL be `{dir}`, the folder that holds the backlog provider file, in every command; `{key}`, the item's key, in every primitive but `list-candidates`, `search-titles` and `signed-in-login`; `{words}`, the search words joined by single spaces, in `search-titles`; `{blocked}` and `{started}`, each `true` or `false`, in `list-candidates`; `{token}`, the claim's token, in `post-claim`; `{id}`, the claim's ID, in `delete-claim`; and `{status}`, `Todo` or `In Progress`, in `set-status`. `{{` and `}}` SHALL stand for a literal `{` and `}`. A placeholder a primitive does not take, or a `command` that is not a non-empty list of strings, SHALL make the file fail its check, naming the key, such as `primitives.search-titles.command`.

#### Scenario: A complete file
- **WHEN** `.lets/config.yaml` selects a backlog provider file that defines all 12 primitives, and a user runs `lets backlog ready`
- **THEN** lets runs the file's `list-candidates` command, prints `{ issues: [...] }`, and the exit code is 0

#### Scenario: Search words stay one argument
- **WHEN** a backlog provider file's `search-titles` command is `[node, "{dir}/backlog.mjs", find, "{words}"]`, and a user runs `lets backlog find fix "; rm -rf ."`
- **THEN** the script receives two arguments: `find`, and `fix ; rm -rf .` as one argument; no shell runs, and no file is removed

#### Scenario: The file's folder
- **WHEN** `.lets/config.yaml` sets `backlog.file` to `providers/jira.yaml`, and that file's `read-item` command is `["{dir}/jira.sh", "{key}"]`
- **THEN** `lets backlog item PROJ-12` runs `<repository root>/.lets/providers/jira.sh` with the one argument `PROJ-12`

#### Scenario: A placeholder the primitive does not take
- **WHEN** the backlog provider file's `signed-in-login` command holds `{key}`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the file and `primitives.signed-in-login.command`, and the exit code is 1

### Requirement: The backlog provider file's key form decides which text is a key
The file's `key.pattern` SHALL be a regular expression that a text matches only as a whole. When it has a capture group, the first group's text SHALL be the key; otherwise the whole text SHALL be. The `key.label` SHALL be the item's label, with `{key}` replaced by the key. `lets backlog key` SHALL answer from these two alone and run no command. A command that names an item by text the pattern does not match SHALL return `not-found` and run no command the file names. A `pattern` that is not a valid regular expression, or a `label` without `{key}`, SHALL make the file fail its check.

#### Scenario: A Jira key
- **WHEN** the file holds `key.pattern: '[A-Z]+-[1-9][0-9]*'` and `key.label: '{key}'`, and a user runs `lets backlog key PROJ-12`
- **THEN** stdout holds `{"key":"PROJ-12","label":"PROJ-12"}`, no command the file names runs, and the exit code is 0

#### Scenario: A key in a capture group
- **WHEN** the file holds `key.pattern: '#?([1-9][0-9]*)'` and `key.label: '#{key}'`, and a user runs `lets backlog key '#7'`
- **THEN** stdout holds `{"key":"7","label":"#7"}`

#### Scenario: Text that is not a key
- **WHEN** the file holds `key.pattern: '[A-Z]+-[1-9][0-9]*'`, and a user runs `lets backlog item 12`
- **THEN** stdout holds `"error": "not-found"`, no command the file names runs, and the exit code is 1

### Requirement: Each key a read prints can be passed back
Each key a read prints SHALL be in a form a user can pass back to `lets backlog item`, `claim`, `release`, `complete` and `waves --only` unchanged. That covers the `key` of each candidate, item and search result, each entry of a candidate's `blockers`, and the `key` of each entry of an item's `blockedBy`, `parent` and `subIssues`. Each such key SHALL match `key.pattern` as a whole, SHALL parse to itself, SHALL hold no comma, SHALL not be empty, and SHALL not start or end with white space. When one does not, the `lets backlog` command SHALL return `backend-failed`, with a `message` that names the file, the primitive and the key. The check is of form only. A related item in another repository or project can have a key in this form that names a different item of this backlog; its `url` names it, as the `lets-backlog` requirement *item reads one issue with its Project fields* says.

#### Scenario: A key that does not parse to itself
- **WHEN** the file holds `key.pattern: 'PROJ-([0-9]+)'`, and the `list-candidates` command prints an entry whose key is `PROJ-12`
- **THEN** `lets backlog ready` prints `"error": "backend-failed"` with a `message` that names the file, `list-candidates` and `PROJ-12`, and the exit code is 1

#### Scenario: A key with white space at its start
- **WHEN** the file holds `key.pattern: ' ?PROJ-[0-9]+'`, and the `list-candidates` command prints an entry whose key is ` PROJ-12`
- **THEN** `lets backlog ready` prints `"error": "backend-failed"` with a `message` that names the file, `list-candidates` and the key, and the exit code is 1

#### Scenario: A key that holds a comma
- **WHEN** the file holds `key.pattern: '.+'`, and the `read-item` command prints an item whose `blockedBy` holds an entry with the key `A,B`
- **THEN** `lets backlog item X` prints `"error": "backend-failed"` with a `message` that names the file, `read-item` and `A,B`, and the exit code is 1

### Requirement: lets reads each command's JSON by the paths the file names
Each read, and `complete`, SHALL print one JSON value on stdout. A path SHALL be names joined by dots, where a whole number picks a list entry and `.` alone is the value itself, such as `fields.priority.name`. The `output` SHALL name where lets finds the result in that value, in the form of the result's shape:

- a string, number or boolean: a path;
- a list of strings: a path to a JSON list of strings, or `list: <path>` with `each:` a path read from each entry;
- a list of objects: `list: <path>` with `each:` the mapping for one entry, read from that entry;
- an object: a mapping that gives each field in its own form;
- an object that may be null, such as an item's `parent`: `at: <path>` with `as:` its mapping, read from the value at the path. It is null when the value at the path is null or nothing is there.

The result of `list-candidates`, `search-titles` and `claims` SHALL be a list of objects; of `read-item` and `complete`, an object; of `assignees`, a list of strings; and of `signed-in-login`, a string. Each claim's `id` SHALL be a safe integer, one that JSON carries exactly, and no two claims in one `claims` result SHALL share an `id`. A path with nothing at it SHALL give null for a field that may be null, such as an item's `size` or `parent`. For any other field, a list included, it SHALL return `backend-failed`: a command SHALL print `[]` for an empty list. lets SHALL check each value against what the adapter needs, such as a string for `title`, a boolean for `free`, and a list of strings or null for `blockers`. When stdout is not JSON, or a field is missing or has the wrong type, the read SHALL return `backend-failed`, with a `message` that names the file, the primitive and the field.

#### Scenario: A nested path
- **WHEN** the file's `read-item` output maps `priority` to `fields.priority.name`, and the command prints an item whose `fields.priority.name` is `Must`
- **THEN** `lets backlog item PROJ-12` prints `"priority": "Must"`

#### Scenario: A string result
- **WHEN** the file's `signed-in-login` output is `login`, the `claims` and `assignees` commands report the item found with no claim and no assignee, and the `signed-in-login` command prints `{"login": "ana"}`
- **THEN** `lets backlog claim PROJ-12` runs the `assign-self` command

#### Scenario: A field that may be null, with nothing at its path
- **WHEN** the file's `read-item` output maps `size` to `fields.size.name`, and the command prints an item with no `fields.size`
- **THEN** `lets backlog item PROJ-12` prints `"size": null`

#### Scenario: A list with nothing at its path
- **WHEN** the file's `assignees` output is `fields.assignee`, and the command prints `{"found": true, "fields": {}}`, and a user runs `lets backlog claim PROJ-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the file, `assignees` and the path, no write command runs, and the exit code is 1

#### Scenario: An empty backlog
- **WHEN** the file's `list-candidates` output is `{list: items, each: {...}}`, and the command prints `{"items": []}`
- **THEN** `lets backlog ready` prints `{"issues": []}`, and the exit code is 0

#### Scenario: A missing title
- **WHEN** the file's `list-candidates` output maps `title` to `summary`, and one entry the command prints has no `summary`
- **THEN** `lets backlog ready` prints `"error": "backend-failed"` with a `message` that names the file, `list-candidates` and `title`, and the exit code is 1

#### Scenario: The wrong type
- **WHEN** the file's `list-candidates` output maps `free` to `free`, and the command prints `"free": "yes"` for an entry
- **THEN** `lets backlog ready` prints `"error": "backend-failed"` with a `message` that names `free`, and the exit code is 1

#### Scenario: Two claims with one ID
- **WHEN** the `claims` command prints two claims whose `id` values are `9007199254740992` and `9007199254740993`, which JSON reads as one number, and a user runs `lets backlog claim 7`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the file, `claims` and `id`, and it does not hold `"result": "claimed"`

#### Scenario: Output that is not JSON
- **WHEN** the `search-titles` command prints `no results`
- **THEN** `lets backlog find typo` prints `"error": "backend-failed"` with a `message` that names the file and `search-titles`, and the exit code is 1

### Requirement: A read reports a missing item in its output
`read-item`, `assignees` and `claims` SHALL report whether the item exists at their `found` path, as a JSON boolean in the command's output. When it is `false`, the `lets backlog` command SHALL return `not-found` and exit 1, and lets SHALL read no other field of that output. When nothing is at the path, or the value is not a boolean, the read SHALL return `backend-failed`, with a `message` that names the file, the primitive and `found`.

#### Scenario: The item does not exist
- **WHEN** the file's `read-item` entry holds `found: found`, and the command prints `{"found": false}` for `PROJ-99`
- **THEN** `lets backlog item PROJ-99` prints `"error": "not-found"`, and the exit code is 1

#### Scenario: A claim on an item that does not exist
- **WHEN** the `claims` command prints `{"found": false}` for `PROJ-99`, and a user runs `lets backlog claim PROJ-99`
- **THEN** stdout holds `"error": "not-found"`, no write command runs, and the exit code is 1

#### Scenario: No answer at the found path
- **WHEN** the file's `read-item` entry holds `found: found`, and the command prints an item with no `found`
- **THEN** `lets backlog item PROJ-12` prints `"error": "backend-failed"` with a `message` that names the file, `read-item` and `found`, and the exit code is 1

### Requirement: A read command that fails is backend-failed
A read command that exits 0 SHALL count as an answer, which lets reads by its output. Any other exit code, a program that cannot start, or a run that passes the time limit SHALL return `backend-failed`, with a `message` that holds the command's standard error when it printed any, and otherwise the program and its exit code or the timeout. No exit code SHALL mean that the item does not exist.

#### Scenario: The backend rejects the read
- **WHEN** the `list-candidates` command prints `token expired` on standard error and exits 1
- **THEN** `lets backlog ready` prints `"error": "backend-failed"` with a `message` that holds `token expired`, and the exit code is 1

#### Scenario: Exit code 3 is a failure
- **WHEN** the `read-item` command exits 3 for `PROJ-12`, as `curl` does for a malformed URL
- **THEN** `lets backlog item PROJ-12` prints `"error": "backend-failed"`, and the exit code is 1

#### Scenario: The program is missing
- **WHEN** the `read-item` command names a program that is not on `PATH`
- **THEN** `lets backlog item PROJ-12` prints `"error": "backend-failed"` with a `message` that names the program, and the exit code is 1

#### Scenario: A read times out
- **WHEN** the `list-candidates` command passes the time limit
- **THEN** `lets backlog ready` prints `"error": "backend-failed"` with a `message` that names the timeout, and the exit code is 1

### Requirement: A write command that fails is a failed write
The writes `post-claim`, `delete-claim`, `assign-self`, `unassign-self` and `set-status` SHALL succeed when their command exits 0, and lets SHALL ignore their stdout. Any other exit code, or a program that cannot start, SHALL be a failed write, whose `message` is the command's standard error, or the program and its exit code when it printed none. A write that passes the time limit SHALL be a failed write with the `message` `timed out; the write may have happened`. The `claim` and `release` results SHALL report the failed write as they do for every backlog provider.

#### Scenario: The status a claim writes
- **WHEN** a user runs `lets backlog claim 7`, the claim wins, and the file's `set-status` command is `[node, "{dir}/backlog.mjs", status, "{key}", "{status}"]`
- **THEN** the script receives `status`, `7` and `In Progress`

#### Scenario: Assigning fails
- **WHEN** the `assign-self` command prints `no permission` on standard error and exits 1, and a user runs `lets backlog claim 7` on an item nobody has
- **THEN** stdout holds `"result": "failed"`, `"write": "assign"` and a `message` that holds `no permission`, and the exit code is 0

### Requirement: complete reports its outcome in its output
The `complete` command SHALL itself check whether the item is done, and SHALL write nothing when it is. Its `output` SHALL map two fields: `result`, one of `completed`, `already-done`, `not-found` and `backend-failed`; and `message`, a string or null. lets SHALL act on `result`:

- `completed` or `already-done`: `lets backlog complete` returns `"result": "completed"`, and exits 0.
- `not-found`: it returns the error `not-found`, and exits 1.
- `backend-failed`: the command could not read whether the item is done, and wrote nothing. It returns the error `backend-failed`, with the mapped `message`, and exits 1.

A `complete` command that exits non-zero, cannot start, or passes the time limit, or that exits 0 with output lets cannot read as one of these results, may have written. It SHALL be a failed write: `lets backlog complete` returns `"result": "failed"` with a `message`, and exits 0. For a timeout, the `message` SHALL be `timed out; the write may have happened`. For unreadable output, it SHALL name the file, `complete` and the field.

#### Scenario: Completing an open item
- **WHEN** the `complete` command prints `{"result": "completed"}` for item 7
- **THEN** `lets backlog complete 7` prints `"result": "completed"`, and the exit code is 0

#### Scenario: Completing an item that is done already
- **WHEN** the `complete` command prints `{"result": "already-done"}` for item 7
- **THEN** `lets backlog complete 7` prints `"result": "completed"`, and the exit code is 0

#### Scenario: Completing an item that does not exist
- **WHEN** the `complete` command prints `{"result": "not-found"}` for item 99
- **THEN** `lets backlog complete 99` prints `"error": "not-found"`, and the exit code is 1

#### Scenario: complete cannot read the item
- **WHEN** the `complete` command prints `{"result": "backend-failed", "message": "token expired"}` for item 7
- **THEN** `lets backlog complete 7` prints `"error": "backend-failed"` with a `message` that holds `token expired`, and the exit code is 1

#### Scenario: complete exits non-zero
- **WHEN** the `complete` command prints `close failed` on standard error and exits 1
- **THEN** `lets backlog complete 7` prints `"result": "failed"` with a `message` that holds `close failed`, and the exit code is 0

#### Scenario: complete prints a result lets does not know
- **WHEN** the `complete` command exits 0 and prints `{"result": "closed"}`
- **THEN** `lets backlog complete 7` prints `"result": "failed"` with a `message` that names the file, `complete` and `result`, and the exit code is 0

#### Scenario: Completing times out
- **WHEN** the `complete` command passes the time limit
- **THEN** `lets backlog complete 7` prints `"result": "failed"` with the `message` `timed out; the write may have happened`, and the exit code is 0

### Requirement: lets stops a command and every process it started at the time limit
lets SHALL give each command the file names 60 seconds. When a command passes that limit, or lets stops it for any other reason, such as too much output, lets SHALL stop the program and every process it started before it reports the result. On Linux and macOS, lets SHALL start each command in a process group of its own and stop the whole group, which reaches a child even after the program has exited; a process that leaves the group is not reached. On Windows, it SHALL stop the program's process tree as far as `taskkill /T` reaches it: a child whose parent has already exited is not reached.

#### Scenario: A child of the command is stopped too
- **WHEN** a command starts a child process that would write a file 2 seconds later, and the command passes its time limit before then
- **THEN** lets stops the child too, and the file is never written

#### Scenario: The program has exited, and its child has not
- **WHEN** a command starts a child that keeps the command's standard output open and would write a file 2 seconds later, and the command itself exits at once, and the time limit passes before the 2 seconds
- **THEN** lets stops the child too, and the file is never written

#### Scenario: A command with too much output
- **WHEN** a command starts a child that would write a file 2 seconds later, and then prints more output than lets accepts
- **THEN** lets stops the child too before it reports the result, and the file is never written

#### Scenario: Every command has the limit
- **WHEN** a user runs any `lets backlog` command against a backlog provider file
- **THEN** each command the file names runs with a 60-second limit, in a process group of its own

### Requirement: The shared backlog rules apply to a backlog provider file unchanged
`lets backlog` SHALL apply the same ready, rank, claim, release, complete and waves rules to the data a backlog provider file's commands return as it applies to every backlog provider. A backlog provider file SHALL NOT change those rules.

#### Scenario: Ready ranks a file's items
- **WHEN** a file-based backlog holds three free Todo stories, one Should created first, one Must created second, and one Must created third, and a user runs `lets backlog ready`
- **THEN** stdout lists the second, then the third, then the first

#### Scenario: A claim on a taken item
- **WHEN** the `assignees` command prints one assignee, `ana`, for item 7, and a user runs `lets backlog claim 7`
- **THEN** stdout holds `"result": "taken"` and `"assignees": ["ana"]`, and no write command runs
