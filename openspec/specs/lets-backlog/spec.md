# lets-backlog Specification

## Purpose
`lets backlog` reads, shapes, claims and completes work on the repository's backlog for the skills, so a skill never runs the backlog provider's commands itself for what these commands cover. The lets config selects the backlog provider: the repository's lets config, `.lets/config.yaml`, when it sets one, and the user's lets config otherwise. GitHub, issues on the one Project linked to the repository, is the default, and the only one this release ships.

## Requirements

### Requirement: Each backlog command prints one JSON object
Each `lets backlog` command SHALL print one JSON object on stdout, followed by a newline, and exit 0 when it has a result. When the backlog cannot answer, it SHALL print one JSON object with an `error` code and a `message` that says what to do, and exit 1. A usage error, such as a missing key or an unknown flag, SHALL exit 2, as every other `lets` command does.

#### Scenario: A result
- **WHEN** a user runs `lets backlog item 136` and #136 exists
- **THEN** stdout holds one JSON object with `"key": "136"`, and the exit code is 0

#### Scenario: A missing argument
- **WHEN** a user runs `lets backlog item` with no key
- **THEN** the exit code is 2, and stdout is empty

#### Scenario: gh is not signed in
- **WHEN** a user runs `lets backlog ready` and `gh` reports that it is not authenticated
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that holds `gh`'s error, and the exit code is 1

### Requirement: The backlog is the one Project linked to the repository
With the GitHub backlog provider, each command except `key` and `settings`, with or without `--check`, SHALL use the open Project linked to the current repository, as the repository's own Project list or as an owner's Project that links back to the repository. When there is none, the command SHALL return the error `no-backlog`, whose message says to run the `lets-setup-backlog` skill. When there are two or more, it SHALL return the error `several-backlogs` with a `projects` list holding each one's `title` and `url`, and SHALL never pick one.

#### Scenario: A user-owned Project that links back
- **WHEN** the repository's own Project list is empty, and its owner has one open Project that lists the repository
- **THEN** `lets backlog ready` uses that Project

#### Scenario: No Project
- **WHEN** no open Project is linked to the repository
- **THEN** `lets backlog ready` returns `"error": "no-backlog"`, and its message names `lets-setup-backlog`

#### Scenario: Two Projects
- **WHEN** two open Projects are linked to the repository
- **THEN** `lets backlog claim 136` returns `"error": "several-backlogs"` with both titles and URLs, and assigns no one

#### Scenario: settings reads no Project
- **WHEN** no open Project is linked to the repository, and a user runs `lets backlog settings` or `lets backlog settings --check`
- **THEN** no `gh` command runs, and the result holds no `no-backlog` error

### Requirement: ready lists the ready issues in rank order
`lets backlog ready` SHALL return `issues`: the open issues of this repository on the Project that pass every one of these filters:

- Status is Todo.
- Kind is not Epic.
- Priority is Must, Should or Could.
- Nobody is assigned.
- No open issue blocks it, other than the issues `--met-blockers <key>,<key>` names.

It SHALL rank them Must, then Should, then Could, then by creation time, oldest first. Each issue SHALL carry `key`, `label`, `title`, `url`, `kind`, `priority` and `size`. `--only <key>,<key>` SHALL keep only the issues named. `--exclude <key>,<key>` SHALL leave out the issues named. `--met-blockers` SHALL count each issue it names as a met blocker: an issue whose every open blocker is named there passes the blocker filter, and still needs every other filter. A blocker in another repository SHALL never count as named: its key can name an issue of this repository. `--started <key>,<key>` SHALL name issues the caller has started: an issue it names that is assigned to the signed-in user SHALL pass the Status filter when its Status is Todo or In Progress, and SHALL pass the assignee filter, whoever else is assigned. It still needs every other filter, the blocker filter included, and ranks with the other issues. An issue `--started` names that is not assigned to the signed-in user SHALL get no exception. A key in `--only`, `--exclude`, `--met-blockers` or `--started` that names no ready issue, no blocker, or no issue assigned to the signed-in user, SHALL be ignored. Without `--met-blockers`, an issue with an open blocker SHALL never be listed. An issue from another repository on the same Project SHALL never be listed.

#### Scenario: Rank
- **WHEN** the ready issues are #160 Should, #120 Must and #110 Should, each created in the order of its number
- **THEN** `issues` lists the keys `120`, `110`, `160`, in that order

#### Scenario: Left out
- **WHEN** #149 is Todo and Must, but has an assignee, #150 is blocked by an open issue, #151 is a Wont, and #152 is an Epic
- **THEN** `issues` holds none of them

#### Scenario: Only the shaped stories
- **WHEN** a user runs `lets backlog ready --only 191,192,193`, and #120 is also ready
- **THEN** `issues` holds only those of #191, #192 and #193 that are ready

#### Scenario: Lost claims left out
- **WHEN** a user runs `lets backlog ready --exclude 149`, and #149 is still ready
- **THEN** `issues` does not hold #149

#### Scenario: Nothing ready
- **WHEN** no issue is ready
- **THEN** `issues` is an empty list, and the exit code is 0

#### Scenario: Ties break by creation time, not by key
- **WHEN** a backlog provider's ready items are `PROJ-9` and `PROJ-12`, both Must, and `PROJ-12` was created first
- **THEN** `issues` lists `PROJ-12`, then `PROJ-9`

#### Scenario: Keys that are not numbers in --only
- **WHEN** a user runs `lets backlog ready --only PROJ-9,PROJ-12`, and `PROJ-3` is also ready
- **THEN** `issues` holds only those of `PROJ-9` and `PROJ-12` that are ready

#### Scenario: A blocker named as met
- **WHEN** #280 is Todo, Must and unassigned, its only open blocker is #279, and a user runs `lets backlog ready --met-blockers 279`
- **THEN** `issues` holds #280

#### Scenario: One open blocker not named
- **WHEN** #281 is Todo, Must and unassigned, its open blockers are #279 and #280, and a user runs `lets backlog ready --met-blockers 279`
- **THEN** `issues` does not hold #281

#### Scenario: A met blocker does not skip the other filters
- **WHEN** #282's only open blocker is #279, #282 is assigned to `octocat`, and a user runs `lets backlog ready --met-blockers 279`
- **THEN** `issues` does not hold #282

#### Scenario: A blocker in another repository is never met
- **WHEN** #283's only open blocker is `other-org/tools#279`, and a user runs `lets backlog ready --met-blockers 279`
- **THEN** `issues` does not hold #283

#### Scenario: A started issue of the signed-in user
- **WHEN** the signed-in user is `octocat`, #282 is Should, In Progress, assigned to `octocat` and has no open blocker, #283 is Must, Todo and unassigned, and a user runs `lets backlog ready --started 282`
- **THEN** `issues` lists `283`, then `282`

#### Scenario: A started issue assigned to someone else
- **WHEN** the signed-in user is `octocat`, #285 is In Progress and assigned only to `hubot`, and a user runs `lets backlog ready --started 285`
- **THEN** `issues` does not hold #285

#### Scenario: A started issue with an open blocker
- **WHEN** #282 is In Progress, assigned to the signed-in user, and its only open blocker is #281
- **THEN** `lets backlog ready --started 282` does not hold #282, and `lets backlog ready --started 282 --met-blockers 281` does

#### Scenario: A started issue that is Done
- **WHEN** #282 is open, assigned to the signed-in user, and its Status is Done
- **THEN** `lets backlog ready --started 282` does not hold #282

#### Scenario: An assigned issue not named
- **WHEN** #282 is In Progress and assigned to the signed-in user, and a user runs `lets backlog ready` with no `--started`
- **THEN** `issues` does not hold #282

### Requirement: item reads one issue with its Project fields
`lets backlog item <key>` SHALL return the issue's `key`, `label`, `title`, `body`, `url` and `state`, and its Project fields `kind`, `priority`, `size` and `status`. A field that is unset, or an issue that is not on the Project, SHALL give `null` for each field it lacks. It SHALL return `assignees`, the login of each assigned user. It SHALL return `blockedBy`, each blocker's `key`, `label`, `title`, `state` and `url`. It SHALL return `parent` as `null`, or with the parent's `key`, `label`, `title`, `url` and `body`. It SHALL return `subIssues`, each open sub-issue's `key`, `label`, `title` and `url`. It SHALL return `closedSubIssues`, each closed sub-issue's `key`, `label`, `title` and `url`, in the same form. An issue with no sub-issues SHALL return both as empty lists. A caller can then tell an epic with no sub-issues from an epic whose sub-issues are all closed. A related issue can sit in another repository, where its `key` alone names another issue, so its `url` names it, and its `label` names its repository. A parent that cannot be read SHALL return the error `backend-failed`, whose message names the parent, never `not-found`. An issue that does not exist SHALL return the error `not-found`.

#### Scenario: A shaped story with a parent
- **WHEN** #136 is a Story with Priority Must, Size M and Status In Progress, its parent is #52, and #135 blocks it and is closed
- **THEN** `item` returns `"kind": "Story"`, `"priority": "Must"`, `"size": "M"`, `"status": "In Progress"`, a `parent` with `"key": "52"`, `"label": "#52"` and its body, and `blockedBy` with #135 and `"state": "CLOSED"`

#### Scenario: An assigned story
- **WHEN** `octocat` is assigned to #192
- **THEN** `item 192` returns `"assignees": ["octocat"]`

#### Scenario: An epic
- **WHEN** #52 is an Epic with open sub-issues #136 and #137, and a closed sub-issue #135
- **THEN** `item 52` returns `subIssues` with #136 and #137 and not #135, and `closedSubIssues` with #135 alone

#### Scenario: An epic with no sub-issues
- **WHEN** #60 is an Epic with no sub-issues
- **THEN** `item 60` returns `"subIssues": []` and `"closedSubIssues": []`

#### Scenario: An epic whose sub-issues are all closed
- **WHEN** #61 is an Epic whose only sub-issues, #62 and #63, are closed
- **THEN** `item 61` returns `"subIssues": []`, and `closedSubIssues` with #62 and #63, each with its `key`, `label`, `title` and `url`

#### Scenario: A blocker in another repository
- **WHEN** #52 is blocked by `acme/lib#7`
- **THEN** `item 52` returns `blockedBy` with `"key": "7"`, `"label": "acme/lib#7"` and `"url": "https://github.com/acme/lib/issues/7"`

#### Scenario: A parent that cannot be read
- **WHEN** #136's parent sits in a repository the signed-in user cannot read
- **THEN** `item 136` returns `"error": "backend-failed"` with a message that names the parent, and the exit code is 1

#### Scenario: Not on the Project
- **WHEN** #200 is an open issue that is not on the Project
- **THEN** `item 200` returns its title and body, and `null` for `kind`, `priority`, `size` and `status`

#### Scenario: No such issue
- **WHEN** a user runs `lets backlog item 99999` and no such issue exists
- **THEN** it returns `"error": "not-found"`, and the exit code is 1

#### Scenario: A key that is not a number
- **WHEN** a backlog provider holds the item `PROJ-12`, and a user runs `lets backlog item PROJ-12`
- **THEN** it returns `"key": "PROJ-12"` and `"label": "PROJ-12"`, and the exit code is 0

#### Scenario: A GitHub key that is not a number
- **WHEN** the backlog provider is GitHub, and a user runs `lets backlog item PROJ-12`
- **THEN** it returns `"error": "not-found"`, runs no `gh` command, and the exit code is 1

### Requirement: find searches open issue titles
`lets backlog find <words>` SHALL return `issues`: each open issue of this repository whose title matches the words, with its `key`, `label` and `title`. It SHALL not filter the matches further. The caller decides which match, if any, is the issue it wants.

#### Scenario: A change's branch
- **WHEN** a user runs `lets backlog find github-backlog-build`, and #136's title is `github-backlog-build — Take an existing GitHub story through the shared backlog boundary`
- **THEN** `issues` holds `"key": "136"`, `"label": "#136"` and that title

#### Scenario: No match
- **WHEN** no open issue's title matches
- **THEN** `issues` is an empty list, and the exit code is 0

### Requirement: claim assigns the issue only when nobody has it
`lets backlog claim <i>` SHALL read claims before assignees. If anyone is assigned, it SHALL return `taken` with their logins and write nothing. Otherwise it SHALL assign the signed-in user and post a unique claim token. It SHALL exclude claims seen before the empty-assignee check and elect the lowest remaining comment ID. The winner SHALL delete the excluded abandoned comments. Only the winner SHALL set Status to In Progress and return `claimed` with its token as `claim`. A loser SHALL delete its comment, recheck claims and return `taken` with the winner's login. It SHALL remove its assignment unless another claim shares its login, and set Status to Todo only if no claim remains. A missing own comment or unreadable election SHALL never grant ownership.

#### Scenario: Claimed
- **WHEN** nobody is assigned to #149 and its Status is Todo
- **THEN** `claim 149` assigns the signed-in user, sets Status to In Progress, and returns `"result": "claimed"`

#### Scenario: Abandoned claim
- **WHEN** nobody is assigned but a previous claim comment remains
- **THEN** a new claim ignores that comment and can win

#### Scenario: Release after reclaiming
- **WHEN** a new session reclaims an issue with an abandoned comment under the same or a different login, then releases its token
- **THEN** no claim comments remain, its assignment is removed, and Status is Todo

#### Scenario: Taken
- **WHEN** `octocat` is assigned to #149
- **THEN** `claim 149` returns `"result": "taken"` with `"assignees": ["octocat"]`, and changes neither the assignees nor the Status

#### Scenario: Two sessions use one login
- **WHEN** two sessions read an empty assignee list and post different claim tokens under the same login
- **THEN** only the earliest comment's session returns claimed, the loser deletes its own comment, and the shared assignment remains

#### Scenario: Two sessions use different logins
- **WHEN** two sessions read an empty assignee list and post different claim tokens under different logins
- **THEN** only the earliest comment's session returns claimed, and the loser removes only its own comment and assignment without writing Status

### Requirement: A failed claim write is reported, not repaired
When a write of `claim` fails, the command SHALL stop at that write and return `"result": "failed"`, with `write` naming the failed write (`assign`, `claim`, `delete-claim`, `unassign` or `status`), and `message` holding the backend's error. It SHALL not undo an earlier write, retry, or keep a local claim record. A failure after posting SHALL carry the claim token for recovery; the comment can remain until explicitly released. The exit code SHALL be 0, because `failed` is a result the caller acts on.

#### Scenario: Status write fails
- **WHEN** `claim 149` assigns the user, and setting Status fails with `gh`'s error `field not found`
- **THEN** it returns `"result": "failed"`, `"write": "status"` and a `message` that holds `field not found`, and #149 stays assigned to the user

#### Scenario: Assign fails
- **WHEN** assigning the user to #149 fails
- **THEN** it returns `"result": "failed"` and `"write": "assign"`, and does not try to set the Status

#### Scenario: Assign times out
- **WHEN** assigning the user times out and no claim comment was posted
- **THEN** the result has no claim token, and no claim comment is posted

### Requirement: release gives the issue back
`lets backlog release <key> --claim <token>` SHALL require the token returned by claim. If no comment matches the token and signed-in login, it SHALL return `not-found` and write nothing. Otherwise it SHALL delete that comment and recheck claims. It SHALL preserve its assignment if another claim shares its login, or remove it otherwise. It SHALL preserve Status if any claim remains, or set it to Todo otherwise. After successful writes it SHALL return `released`. It SHALL never remove another user's assignment. A failed write SHALL return `failed`, with `write` naming `delete-claim`, `unassign` or `status`, and `message` holding the backend's error.

#### Scenario: Released
- **WHEN** the signed-in user is assigned to #149, its Status is In Progress, and their claim comment holds `<token>`
- **THEN** `release 149 --claim <token>` removes the assignment, sets Status to Todo, and returns `"result": "released"`

#### Scenario: Another user stays
- **WHEN** the signed-in user and `octocat` are assigned to #149
- **THEN** `release 149 --claim <token>` removes only the signed-in user, and `octocat` stays assigned

#### Scenario: A stale release uses the winner's login
- **WHEN** a loser has already deleted its comment and later releases its own token while the winner under the same login is active
- **THEN** release returns `not-found` and changes neither the winner's comment nor its assignment nor Status

### Requirement: key says whether text is one of the backlog provider's keys
`lets backlog key <text>` SHALL return `key` and `label` when the text names an item in the backlog provider's own form, and `"key": null` and `"label": null` when it does not. It SHALL decide from the text alone, and SHALL run no backend command. Text after `--` SHALL be read as the text, even when it starts with `-`. With the GitHub backlog provider, a whole number above zero, with or without a leading `#`, SHALL give that number as `key` and `#` and the number as `label`.

#### Scenario: A GitHub number
- **WHEN** the backlog provider is GitHub, and a user runs `lets backlog key 149`
- **THEN** it returns `"key": "149"` and `"label": "#149"`, and the exit code is 0

#### Scenario: A GitHub number with its hash
- **WHEN** the backlog provider is GitHub, and a user runs `lets backlog key '#149'`
- **THEN** it returns `"key": "149"` and `"label": "#149"`

#### Scenario: Words
- **WHEN** the backlog provider is GitHub, and a user runs `lets backlog key refactor`
- **THEN** it returns `"key": null` and `"label": null`, and the exit code is 0

#### Scenario: Text that looks like an option
- **WHEN** the backlog provider is GitHub, and a user runs `lets backlog key -- --help`
- **THEN** it returns `"key": null` and `"label": null`, and prints no help

#### Scenario: No Project needed
- **WHEN** no Project is linked to the repository, and a user runs `lets backlog key 149`
- **THEN** it returns `"key": "149"`, and runs no `gh` command

### Requirement: complete marks the work item done
`lets backlog complete <key>` SHALL mark the item its key names as done on the backlog provider in use, and return `"result": "completed"`. When the item is already done, it SHALL write nothing and return `"result": "completed"` too.

It SHALL check only that the key names an item. It SHALL not look for a merged pull request. It SHALL complete an epic, or an item someone is assigned to, like any other item. A key the backlog provider does not use, or an item that does not exist, SHALL return the error `not-found` and exit 1. When it cannot read whether the item is done, it SHALL return the error `backend-failed`, exit 1, and write nothing.

With the GitHub backlog provider, done is a closed issue. `complete` SHALL close an open issue with the reason completed, and SHALL write no Project field.

#### Scenario: An open issue
- **WHEN** the backlog provider is GitHub, #258 is open, and a user runs `lets backlog complete 258`
- **THEN** #258 is closed with the reason completed, it returns `"result": "completed"`, and the exit code is 0

#### Scenario: An issue already closed
- **WHEN** the backlog provider is GitHub, #258 is closed, and a user runs `lets backlog complete 258`
- **THEN** it returns `"result": "completed"`, writes nothing, and the exit code is 0

#### Scenario: No Project field written
- **WHEN** the backlog provider is GitHub, #258 is open with Status In Progress, and a user runs `lets backlog complete 258`
- **THEN** lets writes no Status, Kind, Priority or Size on the Project

#### Scenario: An assigned epic
- **WHEN** the backlog provider is GitHub, #52 is an open Epic, `octocat` is assigned to it, and a user runs `lets backlog complete 52`
- **THEN** #52 is closed with the reason completed, and it returns `"result": "completed"`

#### Scenario: No such issue
- **WHEN** the backlog provider is GitHub, and a user runs `lets backlog complete 99999` and no such issue exists
- **THEN** it returns `"error": "not-found"`, and the exit code is 1

#### Scenario: A GitHub key that is not a number
- **WHEN** the backlog provider is GitHub, and a user runs `lets backlog complete PROJ-12`
- **THEN** it returns `"error": "not-found"`, runs no `gh` command, and the exit code is 1

#### Scenario: The read times out
- **WHEN** reading #258's state times out, and a user runs `lets backlog complete 258`
- **THEN** it returns `"error": "backend-failed"`, does not try to close #258, and the exit code is 1

### Requirement: A failed complete write is reported
When the write of `complete` fails, the command SHALL return `"result": "failed"` with `message` holding the backend's error, and exit 0. When the write times out, `message` SHALL say that the write may have happened. It SHALL not retry the write.

#### Scenario: Closing fails
- **WHEN** #258 is open, and closing it fails with `gh`'s error `Resource not accessible by integration`
- **THEN** it returns `"result": "failed"` and a `message` that holds `Resource not accessible by integration`, and the exit code is 0

#### Scenario: Closing times out
- **WHEN** #258 is open, and closing it times out
- **THEN** it returns `"result": "failed"` and `"message": "timed out; the write may have happened"`, tries to close #258 once, and the exit code is 0

### Requirement: The lets config selects the backlog provider
Each `lets backlog` command SHALL read `backlog.provider` from the `lets` config: the repository's lets config, `.lets/config.yaml` in the repository root, merged over the user's lets config, `$XDG_CONFIG_HOME/lets/config.yaml`, or `~/.config/lets/config.yaml` when `XDG_CONFIG_HOME` is unset or empty, as *delegate-config* says. It SHALL use the backlog provider in effect: the repository's value when it sets one, and the user's value otherwise. When neither file sets it, because a file, its `backlog` section, or `provider` is absent or null, the backlog provider SHALL be `github`. It SHALL read the value in effect in this order. A name this release ships, such as `github`, SHALL select that backlog provider, even when a file or a package of that name exists, so a plugin can never replace a shipped provider. Otherwise the value SHALL name a backlog provider plugin: by its file path when it starts with `./` or `../`, and by its npm package name otherwise, as *backlog-provider-plugins* says. When the value names no plugin that lets can find, the command SHALL return the error `unknown-backlog-provider` and exit 1, with a `message` that names the value, the file that set it and each backlog provider the release ships, and SHALL run no backend command. When either file cannot be read, is not YAML, or is not a mapping with `version: 4`, or the `backlog` in effect is not a mapping, or the `provider` in effect is not a string, the command SHALL return `unknown-backlog-provider` too, with a `message` that names the file that holds the fault and what is wrong, and SHALL run no backend command. It SHALL never read the backlog provider from `openspec/config.yaml`. The help text SHALL name the backlog provider in use, by the value of `backlog.provider`, with its `description`, and the file that set it, or say it is the default.

#### Scenario: No config file
- **WHEN** the user has no lets config, the repository has no `.lets/config.yaml`, and the user runs `lets backlog ready`
- **THEN** it reads the GitHub Project

#### Scenario: No backlog section
- **WHEN** the lets config holds `version: 4` and a `delegate` section, and no `backlog`
- **THEN** `lets backlog ready` reads the GitHub Project

#### Scenario: GitHub named
- **WHEN** the lets config holds `backlog:` with `provider: github`
- **THEN** `lets backlog ready` reads the GitHub Project

#### Scenario: A shipped name wins over a package of that name
- **WHEN** `.lets/config.yaml` sets `backlog.provider` to `github`, and `node_modules/github` at the repository root holds a valid backlog provider plugin
- **THEN** `lets backlog ready` reads the GitHub Project, and the plugin is never loaded

#### Scenario: An unknown backlog provider
- **WHEN** the user's lets config sets `backlog.provider` to `jria`, no package named `jria` can be found, the repository has no `.lets/config.yaml`, and a user runs `lets backlog item 136`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names `jria`, the user's lets config file and `github`, no `gh` command runs, and the exit code is 1

#### Scenario: A config lets cannot read
- **WHEN** the lets config sets `backlog.provider` to `[jira]`, or the file is not YAML, and a user runs `lets backlog claim 136`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the file, no `gh` command runs, and the exit code is 1

#### Scenario: openspec/config.yaml is not read
- **WHEN** `openspec/config.yaml` holds `lets:` with `backlog:` and `provider: jria`, the user has no lets config, and the repository has no `.lets/config.yaml`
- **THEN** `lets backlog ready` reads the GitHub Project

#### Scenario: The repository's backlog provider wins
- **WHEN** the user's lets config sets `backlog.provider` to `jria`, and `.lets/config.yaml` holds `version: 4` and `backlog.provider: github`
- **THEN** `lets backlog ready` reads the GitHub Project, and returns no error

#### Scenario: An unknown backlog provider in the repository's lets config
- **WHEN** the user's lets config sets `backlog.provider` to `github`, `.lets/config.yaml` sets it to `jria`, no package named `jria` can be found, and a user runs `lets backlog item 136`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names `jria`, `.lets/config.yaml` and `github`, no `gh` command runs, and the exit code is 1

#### Scenario: A repository's lets config with the old version
- **WHEN** `.lets/config.yaml` holds `version: 3`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names `.lets/config.yaml` and says the version must be `4`, no `gh` command runs, and the exit code is 1

#### Scenario: The help names the file that set the provider
- **WHEN** `.lets/config.yaml` holds `version: 4` and `backlog.provider: github`, and the user runs `lets backlog --help`
- **THEN** the output says the backlog provider is `github`, set in `.lets/config.yaml`

#### Scenario: The help names a plugin in use
- **WHEN** `.lets/config.yaml` sets `backlog.provider` to `./jira.mjs`, whose plugin's `description` is `the backlog is a Jira Data Center project`, and the user runs `lets backlog --help`
- **THEN** the output says the backlog provider is `./jira.mjs`, set in `.lets/config.yaml`, and holds `the backlog is a Jira Data Center project`

### Requirement: waves sorts the named items into waves
`lets backlog waves --only <keys>` SHALL read each item that `--only` names, and return `waves`: a list of waves, in order, each with a list of `stories`. Every named item SHALL be in exactly one wave, once, even when `--only` names it twice. Within a wave, the stories SHALL keep the order `--only` gives. Each story SHALL carry its `key` and `label`, and `waitsFor` and `reason`. For a story in the first wave, `waitsFor` and `reason` SHALL be `null`. For a story in a later wave, `waitsFor` SHALL hold the `key` and `label` of the story it waits for, and `reason` SHALL say why, as *waves places each item in the earliest wave it fits* says. `--only` SHALL be required: without it, or with an empty key, the command is a usage error and exits 2. An item that does not exist SHALL return the error `not-found`. The command SHALL write nothing to the backlog. `lets backlog --help` SHALL list `waves` and its result.

#### Scenario: Two independent items
- **WHEN** a user runs `lets backlog waves --only 283,285`, neither blocks the other, #283's **Relevant code** names `skills/lets-shape/SKILL.md` and #285's names `lets/src/backlog/commands.ts`
- **THEN** stdout holds `{"waves":[{"stories":[{"key":"283","label":"#283","waitsFor":null,"reason":null},{"key":"285","label":"#285","waitsFor":null,"reason":null}]}]}`, and the exit code is 0

#### Scenario: A key named twice
- **WHEN** a user runs `lets backlog waves --only 283,283`
- **THEN** `waves` holds #283 once

#### Scenario: No --only
- **WHEN** a user runs `lets backlog waves` with no `--only`
- **THEN** the exit code is 2, and stdout is empty

#### Scenario: An item that does not exist
- **WHEN** a user runs `lets backlog waves --only 283,99999`, and no issue #99999 exists
- **THEN** it returns `"error": "not-found"`, and the exit code is 1

#### Scenario: The help lists waves
- **WHEN** a user runs `lets backlog --help`
- **THEN** the help names `waves` and `{ waves: [{ stories: [{ key, label, waitsFor, reason }] }] }`

### Requirement: waves orders an item after each of its blockers
In `lets backlog waves`, a named item SHALL be another named item's blocker when the other item's `blockedBy`, as `lets backlog item` returns it, holds an open issue whose `key` and `label` are those of the named item. A closed blocker, an issue that `--only` does not name, and an issue in another repository whose `key` matches a named item's SHALL not count. Each item SHALL go in a later wave than each of its blockers, so a chain of these links orders every item along it. A chain through an issue that `--only` does not name SHALL order nothing.

#### Scenario: A chain of blockers
- **WHEN** a user runs `lets backlog waves --only 1,2,3`, #2 is blocked by the open #1, #3 is blocked by the open #2, and no two of them name overlapping paths
- **THEN** wave 1 holds #1, wave 2 holds #2, and wave 3 holds #3

#### Scenario: A chain through an issue not named
- **WHEN** a user runs `lets backlog waves --only 1,3`, #2 is blocked by #1, #3 is blocked by #2, and no two of them name overlapping paths
- **THEN** wave 1 holds #1 and #3, and there is no wave 2

#### Scenario: A closed blocker
- **WHEN** a user runs `lets backlog waves --only 1,2`, #2's only blocker is #1, #1 is closed, and they name no overlapping paths
- **THEN** wave 1 holds #1 and #2

#### Scenario: A blocker in another repository with the same number
- **WHEN** a user runs `lets backlog waves --only 7,9`, #9 is blocked by the open `acme/lib#7`, whose `key` is `7` and whose `label` is `acme/lib#7`, and #7 and #9 name no overlapping paths
- **THEN** wave 1 holds #7 and #9

### Requirement: waves reads an item's paths from its packet's Changed paths, or else its Relevant code
`lets backlog waves` SHALL read an item's paths from the `- **Changed paths**:` list item of its body when that list item names at least one path. Otherwise it SHALL read them from the `- **Relevant code**:` list item. A **Changed paths** list item that names no path SHALL count as no list item. In either list item, waves SHALL read the first such list item of the body: that line, and the indented lines that continue it. A path SHALL be a code span with no space in it that holds a `/`, or that ends in a file extension: a `.` followed by letters or digits, such as `README.md`. A leading `./` SHALL be dropped from a longer path, so `./README.md` and `README.md` are the same path. Every other code span, such as `ready --only` or `subIssues`, SHALL be ignored, and so SHALL all text outside code spans, such as section names in parentheses. When waves reads an item's **Changed paths**, it SHALL ignore that item's **Relevant code**. Two paths SHALL overlap when they are the same once a trailing `/` is dropped, or when one, with a `/` after it, starts the other: one is a folder that holds the other. The repository's root, `./` or `/`, SHALL hold every path. Two items SHALL overlap when any of their paths overlap. An item SHALL overlap every other item when it has no paths: its body has no **Changed paths** list item that names a path, and no **Relevant code** list item that names one, such as `new`.

#### Scenario: Section names and other code spans are ignored
- **WHEN** #279's body holds ``- **Relevant code**: `skills/lets-go/SKILL.md` (*Check the issue*), `lets/src/backlog/commands.ts` (`ready --only`, `subIssues`)``, and no **Changed paths** list item
- **THEN** waves reads the paths `skills/lets-go/SKILL.md` and `lets/src/backlog/commands.ts` for #279, and no other

#### Scenario: Changed paths take the place of Relevant code
- **WHEN** #328's body holds ``- **Relevant code**: `lets/src/main.ts`, `lets/src/delegate/step.ts` `` and ``- **Changed paths**: `lets/src/delegate/step.ts` ``
- **THEN** waves reads the path `lets/src/delegate/step.ts` for #328, and no other

#### Scenario: Two stories that only read the same file
- **WHEN** #321's **Relevant code** names `lets/src/main.ts` and its **Changed paths** names `lets/src/backlog/waves.ts`, and #328's **Relevant code** names `lets/src/main.ts` and its **Changed paths** names `lets/src/delegate/step.ts`
- **THEN** #321 and #328 do not overlap

#### Scenario: A changed path that another packet's Relevant code names
- **WHEN** #5's **Changed paths** names `lets/src/main.ts`, and #6 has no **Changed paths** list item and its **Relevant code** names `lets/src/main.ts`
- **THEN** #5 and #6 overlap

#### Scenario: A Changed paths line that names no path
- **WHEN** #5's body holds `- **Changed paths**: none` and its **Relevant code** names `README.md`, and #6's **Relevant code** names `README.md` too
- **THEN** waves reads the path `README.md` for #5, and #5 and #6 overlap

#### Scenario: New files under Changed paths
- **WHEN** #2's **Relevant code** is `new`, its **Changed paths** names `lets/src/report/`, and #3's **Changed paths** names `lets/src/backlog/waves.ts`
- **THEN** #2 and #3 do not overlap

#### Scenario: Two items name the same file
- **WHEN** #283's **Relevant code** holds ``- **Relevant code**: `skills/lets-go/references/shape.md` (*What shape runs*)``, and #287's holds ``- **Relevant code**: `skills/lets-go/references/shape.md` (*Pick the first ready story*)``, and neither has a **Changed paths** list item
- **THEN** #283 and #287 overlap

#### Scenario: A folder holds a file
- **WHEN** #5's **Relevant code** names `lets/src/backlog/`, and #6's names `lets/src/backlog/commands.ts`
- **THEN** #5 and #6 overlap

#### Scenario: A folder name that only starts another name
- **WHEN** #5's **Relevant code** names `skills/lets-go`, and #6's names `skills/lets-go-extra/SKILL.md`
- **THEN** #5 and #6 do not overlap

#### Scenario: The repository's root holds every path
- **WHEN** #5's **Relevant code** names `./`, and #6's names `lets/src/main.ts`
- **THEN** #5 and #6 overlap

#### Scenario: A file name with no folder
- **WHEN** #5's **Relevant code** names `README.md`, and #6's names `README.md` too
- **THEN** #5 and #6 overlap

#### Scenario: A packet that names no path
- **WHEN** #2's **Relevant code** is `new`, and #2 has no **Changed paths** list item
- **THEN** #2 overlaps every other named item

### Requirement: waves places each item in the earliest wave it fits
`lets backlog waves` SHALL place the items one at a time. Each time, it SHALL take the first item, in the order `--only` gives, that is not placed yet and whose blockers are all placed. It SHALL put that item in the earliest wave after every wave that holds one of its blockers. While the item overlaps a story already in that wave, it SHALL move the item to the next wave, and open a new wave after the last one when it needs to.

A story that this sort placed in a later wave SHALL carry the story it waits for in the wave just before its own, and the reason:

- When that wave holds one of its blockers, `waitsFor` SHALL be the first such blocker in that wave, and `reason` SHALL be `blocked by <label>`, such as `blocked by #285`.
- Otherwise `waitsFor` SHALL be the first story in that wave that the item overlaps. When the item names no path, `reason` SHALL be `its packet names no Relevant code`. When that story names no path, `reason` SHALL be `<label>'s packet names no Relevant code`. Otherwise take the item's first path, in its packet's order, that overlaps a path of that story, and the first such path of that story. When the two are the same, `reason` SHALL be `both name <path>`. When one holds the other, `reason` SHALL be `<folder> holds <path>`.

When items are left that cannot be placed, because their blockers form a loop or depend on one, waves SHALL place them in the order `--only` gives, each in a new wave of its own after the last one. For each of these that is not in the first wave, `waitsFor` SHALL be its first blocker, in the order `--only` gives, that was left, and `reason` SHALL be `blocked by <label>, through a loop of blocked-by links`. That blocker can be in a later wave than the item's own.

#### Scenario: The waves of an epic
- **WHEN** a user runs `lets backlog waves --only 283,285,286,287`, #283's **Relevant code** names `skills/lets-shape/SKILL.md` and `skills/lets-go/references/shape.md`, #285's names `lets/src/backlog/commands.ts`, #286 is blocked by the open #285 and names `lets/src/delegate/step.ts`, and #287 names `skills/lets-go/references/shape.md`
- **THEN** wave 1 holds #283 and #285, with `null` reasons, and wave 2 holds #286, waiting for #285 with `blocked by #285`, then #287, waiting for #283 with `both name skills/lets-go/references/shape.md`

#### Scenario: A blocker later in --only
- **WHEN** a user runs `lets backlog waves --only 10,11`, #10 is blocked by the open #11, and they name no overlapping paths
- **THEN** wave 1 holds #11, and wave 2 holds #10, waiting for #11 with `blocked by #11`

#### Scenario: An item that fits an earlier wave
- **WHEN** a user runs `lets backlog waves --only 1,2,3`, #1 and #2 both name `README.md`, #3 names `lets/src/main.ts`, and none of them is blocked
- **THEN** wave 1 holds #1 and #3, and wave 2 holds #2

#### Scenario: An item whose packet names no path
- **WHEN** a user runs `lets backlog waves --only 1,2,3`, #2's **Relevant code** is `new`, and #1 and #3 name no overlapping paths
- **THEN** wave 1 holds #1 and #3, and wave 2 holds only #2, waiting for #1 with `its packet names no Relevant code`

#### Scenario: An item after one whose packet names no path
- **WHEN** a user runs `lets backlog waves --only 1,2`, and #1's body has no **Relevant code** list item
- **THEN** wave 1 holds #1, and wave 2 holds #2, waiting for #1 with `#1's packet names no Relevant code`

#### Scenario: A folder holds a path
- **WHEN** a user runs `lets backlog waves --only 5,6`, #5 names `lets/src/backlog/`, and #6 names `lets/src/backlog/commands.ts`
- **THEN** wave 2 holds #6, waiting for #5 with `lets/src/backlog/ holds lets/src/backlog/commands.ts`

#### Scenario: A loop of blockers
- **WHEN** a user runs `lets backlog waves --only 7,8`, #7 is blocked by the open #8, #8 is blocked by the open #7, and they name no overlapping paths
- **THEN** wave 1 holds #7, with `null` reasons, and wave 2 holds #8, waiting for #7 with `blocked by #7, through a loop of blocked-by links`

#### Scenario: A loop after a placed item
- **WHEN** a user runs `lets backlog waves --only 1,7,8`, #1 is not blocked, #7 is blocked by the open #8, #8 is blocked by the open #7, and no two of them name overlapping paths
- **THEN** wave 1 holds #1, wave 2 holds #7, waiting for #8 with `blocked by #8, through a loop of blocked-by links`, and wave 3 holds #8, waiting for #7 with `blocked by #7, through a loop of blocked-by links`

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

### Requirement: item returns the work item reference
`lets backlog item <key>` SHALL return `reference`, the item's work item reference: the whole line a pull request's description holds to name the item, as the backlog provider writes it. Lets SHALL print it as the backlog provider gives it, and change no character of it. For the GitHub backlog provider, `reference` SHALL be `Closes ` followed by the item's `label`: `Closes #<n>` for an issue of this repository, and `Closes <owner>/<repo>#<n>` for an issue whose URL names another repository. The `item` line of `lets backlog --help` SHALL name `reference`.

#### Scenario: An issue of this repository
- **WHEN** the backlog provider is GitHub, and a user runs `lets backlog item 261` for issue #261 of this repository
- **THEN** it returns `"label": "#261"` and `"reference": "Closes #261"`, and the exit code is 0

#### Scenario: An issue whose URL names another repository
- **WHEN** the backlog provider is GitHub, and `gh` gives issue 12 the URL `https://github.com/acme/lib/issues/12`
- **THEN** `lets backlog item 12` returns `"label": "acme/lib#12"` and `"reference": "Closes acme/lib#12"`

#### Scenario: A plugin's reference
- **WHEN** a backlog provider plugin's `readItem` returns the item `ACME-12` with the reference `Refs ACME-12`, and a user runs `lets backlog item ACME-12`
- **THEN** it returns `"reference": "Refs ACME-12"`, and the exit code is 0

#### Scenario: The help names the field
- **WHEN** a user runs `lets backlog --help`
- **THEN** the shape on the `item <i>` line holds `reference`
