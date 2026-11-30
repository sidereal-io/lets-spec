## Purpose

A backlog provider file lets a team use `lets backlog` with a backend lets does not ship. The file names the command lets runs for each adapter primitive and how lets reads its output, and lets runs those commands itself, with no agent in between.

## ADDED Requirements

### Requirement: lets checks the whole backlog provider file when it loads it
When the lets config selects a backlog provider file, each `lets backlog` command SHALL read and check the whole file before it runs any command the file names. The file SHALL be a YAML mapping that holds `version: 1`, a `description` string, a `key` mapping with a `pattern` string and a `label` string, and a `primitives` mapping. `primitives` SHALL hold an entry for each of the 12 adapter primitives, and no other entry: `list-candidates`, `read-item`, `search-titles`, `assignees`, `signed-in-login`, `claims`, `post-claim`, `delete-claim`, `assign-self`, `unassign-self`, `set-status` and `complete`. Each entry SHALL hold a `command`, and each of the six reads, `list-candidates` through `claims`, SHALL also hold an `output` mapping that maps every field of that primitive's result, and no other field. When the file is missing, cannot be read, is not YAML, or breaks any of these rules, the command SHALL return the error `unknown-backlog-provider` and exit 1, with a `message` that names the file and the key at fault, and SHALL run no command the file names. A usage error SHALL still exit 2.

#### Scenario: A complete file
- **WHEN** `.lets/config.yaml` selects a backlog provider file that defines all 12 primitives, and a user runs `lets backlog ready`
- **THEN** lets runs the file's `list-candidates` command, prints `{ issues: [...] }`, and the exit code is 0

#### Scenario: A missing primitive
- **WHEN** the backlog provider file `.lets/jira.yaml` has no `primitives.claims` entry, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names `.lets/jira.yaml` and `primitives.claims`, no command the file names runs, and the exit code is 1

#### Scenario: A misspelled primitive
- **WHEN** the backlog provider file defines all 12 primitives and also an entry `claim`, and a user runs `lets backlog item 7`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the file and `primitives.claim`, and the exit code is 1

#### Scenario: A read with no output mapping
- **WHEN** the backlog provider file's `read-item` entry holds a `command` and no `output`, and a user runs `lets backlog find typo`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the file and `primitives.read-item.output`, and the exit code is 1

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
Each `command` SHALL be a non-empty list of strings: the program, then its arguments. lets SHALL run the program directly, with no shell, in the folder where `lets backlog` runs, with lets's own environment. A program named without a slash SHALL be looked up on `PATH`. lets SHALL replace each placeholder in an argument with its value, and a value SHALL never split one argument into several or join two into one. The placeholders SHALL be `{dir}`, the folder that holds the backlog provider file, in every command; `{key}`, the item's key, in every primitive but `list-candidates`, `search-titles` and `signed-in-login`; `{words}`, the search words joined by single spaces, in `search-titles`; `{blocked}` and `{started}`, each `true` or `false`, in `list-candidates`; `{token}`, the claim's token, in `post-claim`; `{id}`, the claim's ID, in `delete-claim`; and `{status}`, `Todo` or `In Progress`, in `set-status`. `{{` and `}}` SHALL stand for a literal `{` and `}`. A placeholder a primitive does not take, or a `command` that is not a non-empty list of strings, SHALL make the file fail its check, naming the key, such as `primitives.find.command`.

#### Scenario: Search words stay one argument
- **WHEN** a backlog provider file's `search-titles` command is `[node, "{dir}/backlog.mjs", find, "{words}"]`, and a user runs `lets backlog find fix "; rm -rf ."`
- **THEN** the script receives two arguments: `find`, and `fix ; rm -rf .` as one argument; no shell runs, and no file is removed

#### Scenario: The file's folder
- **WHEN** `.lets/config.yaml` sets `backlog.file` to `providers/jira.yaml`, and that file's `read-item` command is `["{dir}/jira.sh", "{key}"]`
- **THEN** `lets backlog item PROJ-12` runs `<repository root>/.lets/providers/jira.sh` with the one argument `PROJ-12`

#### Scenario: The status a claim writes
- **WHEN** a user runs `lets backlog claim 7`, the claim wins, and the file's `set-status` command is `[node, "{dir}/backlog.mjs", status, "{key}", "{status}"]`
- **THEN** the script receives `status`, `7` and `In Progress`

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

### Requirement: lets reads each read command's JSON by the paths the file names
Each read SHALL print one JSON value on stdout. The read's `output` SHALL name, for each field lets needs, a path into that value: names joined by dots, where a whole number picks a list entry and `.` alone is the value itself, such as `fields.priority.name`. A list SHALL be written as `list: <path>` with `each:` the mapping for one entry, read from that entry; a list of strings, such as `assignees`, MAY instead be a path to a JSON list of strings. A field that may be null, such as an item's `parent`, MAY be written as `at: <path>` with `as:` its mapping; it SHALL be null when nothing is at the path. A path with nothing at it SHALL give null for a field that may be null, and an empty list for a list. lets SHALL check each value against what the adapter needs, such as a string for `title`, a boolean for `free`, and a list of strings or null for `blockers`. When stdout is not JSON, or a field that may not be null is missing or has the wrong type, the command SHALL return `backend-failed`, with a `message` that names the file, the primitive and the field.

#### Scenario: A nested path
- **WHEN** the file's `read-item` output maps `priority` to `fields.priority.name`, and the command prints an item whose `fields.priority.name` is `Must`
- **THEN** `lets backlog item PROJ-12` prints `"priority": "Must"`

#### Scenario: A path with nothing at it
- **WHEN** the file's `read-item` output maps `size` to `fields.size.name`, and the command prints an item with no `fields.size`
- **THEN** `lets backlog item PROJ-12` prints `"size": null`

#### Scenario: A missing title
- **WHEN** the file's `list-candidates` output maps `title` to `summary`, and one entry the command prints has no `summary`
- **THEN** `lets backlog ready` prints `"error": "backend-failed"` with a `message` that names the file, `list-candidates` and `title`, and the exit code is 1

#### Scenario: The wrong type
- **WHEN** the file's `list-candidates` output maps `free` to `free`, and the command prints `"free": "yes"` for an entry
- **THEN** `lets backlog ready` prints `"error": "backend-failed"` with a `message` that names `free`, and the exit code is 1

#### Scenario: Output that is not JSON
- **WHEN** the `search-titles` command prints `no results`
- **THEN** `lets backlog find typo` prints `"error": "backend-failed"` with a `message` that names the file and `search-titles`, and the exit code is 1

### Requirement: A read command that fails is backend-failed, and exit code 3 is not-found
A read command that exits 0 SHALL count as an answer. One that exits 3 from a primitive that takes `{key}` SHALL mean the item does not exist: the `lets backlog` command SHALL return `not-found`. Any other exit code, a program that cannot start, or a run longer than 60 seconds SHALL return `backend-failed`, with a `message` that holds the command's standard error when it printed any, and otherwise the program and its exit code or the timeout.

#### Scenario: The backend rejects the read
- **WHEN** the `list-candidates` command prints `token expired` on standard error and exits 1
- **THEN** `lets backlog ready` prints `"error": "backend-failed"` with a `message` that holds `token expired`, and the exit code is 1

#### Scenario: The item does not exist
- **WHEN** the `read-item` command exits 3 for `PROJ-99`
- **THEN** `lets backlog item PROJ-99` prints `"error": "not-found"`, and the exit code is 1

#### Scenario: The program is missing
- **WHEN** the `read-item` command names a program that is not on `PATH`
- **THEN** `lets backlog item PROJ-12` prints `"error": "backend-failed"` with a `message` that names the program, and the exit code is 1

### Requirement: A write command that fails is a failed write
A write, `post-claim` through `complete`, SHALL succeed when its command exits 0, and lets SHALL ignore its stdout. Any other exit code, or a program that cannot start, SHALL be a failed write, whose `message` is the command's standard error, or the program and its exit code when it printed none. A write that runs longer than 60 seconds SHALL be stopped and be a failed write with the `message` `timed out; the write may have happened`. The `claim`, `release` and `complete` results SHALL report the failed write as they do for every backlog provider. `complete` SHALL count as a write: its command must itself write nothing when the item is done already.

#### Scenario: Assigning fails
- **WHEN** the `assign-self` command prints `no permission` on standard error and exits 1, and a user runs `lets backlog claim 7` on an item nobody has
- **THEN** stdout holds `"result": "failed"`, `"write": "assign"` and a `message` that holds `no permission`, and the exit code is 0

#### Scenario: Completing times out
- **WHEN** the `complete` command runs longer than 60 seconds
- **THEN** `lets backlog complete 7` prints `"result": "failed"` with the `message` `timed out; the write may have happened`, and the exit code is 0

### Requirement: The shared backlog rules apply to a backlog provider file unchanged
`lets backlog` SHALL apply the same ready, rank, claim, release, complete and waves rules to the data a backlog provider file's commands return as it applies to every backlog provider. A backlog provider file SHALL NOT change those rules.

#### Scenario: Ready ranks a file's items
- **WHEN** a file-based backlog holds three free Todo stories, one Should created first, one Must created second, and one Must created third, and a user runs `lets backlog ready`
- **THEN** stdout lists the second, then the third, then the first

#### Scenario: A claim on a taken item
- **WHEN** the `assignees` command prints one assignee, `ana`, for item 7, and a user runs `lets backlog claim 7`
- **THEN** stdout holds `"result": "taken"` and `"assignees": ["ana"]`, and no write command runs
