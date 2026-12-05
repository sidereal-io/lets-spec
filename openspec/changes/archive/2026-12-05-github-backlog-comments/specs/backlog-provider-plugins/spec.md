## ADDED Requirements

### Requirement: A plugin may leave out the comment methods
The adapter methods `readThread`, which reads an issue's comment thread, and `postComment`, which posts a comment, SHALL be optional under `apiVersion` 1. A plugin SHALL give both or neither. When a plugin's adapter has neither, lets SHALL still use the plugin for every other command. `lets backlog thread <i>` SHALL then return the error `unsupported` with a `message` that names the module and `readThread`, and `lets backlog comment <i> --body-file <file>` SHALL return `unsupported` with a `message` that names the module and `postComment`; each SHALL exit 1 and write nothing. When an adapter has one of the two methods and not the other, or holds either name with a value that is not a function, every command that builds the adapter SHALL return `backend-failed`, with a `message` that names the module and the method at fault, as for a required method that is missing.

#### Scenario: A plugin with no comments reads an item
- **WHEN** a plugin's adapter has neither `readThread` nor `postComment`, and a user runs `lets backlog item ACME-12`, where `ACME-12` exists
- **THEN** stdout holds the item, and the exit code is 0

#### Scenario: A plugin with no comments is asked for a thread
- **WHEN** a plugin's adapter has neither `readThread` nor `postComment`, and a user runs `lets backlog thread ACME-12`
- **THEN** stdout holds `"error": "unsupported"` with a `message` that names the module and `readThread`, and the exit code is 1

#### Scenario: A plugin with no comments is asked to post
- **WHEN** a plugin's adapter has neither `readThread` nor `postComment`, `reply.md` is a file lets can read, and a user runs `lets backlog comment ACME-12 --body-file reply.md`
- **THEN** stdout holds `"error": "unsupported"` with a `message` that names the module and `postComment`, the plugin's adapter receives no call, and the exit code is 1

#### Scenario: A plugin with only one of the two
- **WHEN** a plugin's adapter has `readThread` and no `postComment`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module and `postComment`, and the exit code is 1

#### Scenario: A comment method that is not a function
- **WHEN** a plugin's adapter has `readThread: 42` and a `postComment` function, and a user runs `lets backlog thread ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module and `readThread`, and the exit code is 1

### Requirement: Lets checks the thread a plugin returns
Lets SHALL check what a plugin's `readThread` returns before it prints it. A timestamp here is an ISO 8601 date and time with a time zone, such as `2026-11-03T10:00:00Z`. `createdAt` SHALL be a timestamp; `lastEditedAt` SHALL be a timestamp or null; `comments` SHALL be a list in which each entry has a string `url`, an `author` that is a string or null, a boolean `bot`, a string `association`, a `createdAt` that is a timestamp, a `lastEditedAt` that is a timestamp or null, and a string `body`. An empty string is not a timestamp. Lets SHALL keep the comments in the order the plugin gives. A value that fails SHALL return `backend-failed`, exit 1, with a `message` that names the module, `readThread` and the field, as for any other result. Lets SHALL build the thread anew from these fields only, and SHALL drop every other field. An error `readThread` throws SHALL be reported as any read's error is. Before `postComment`, lets SHALL read the item with `readItem`, so a `not-found` from that read is the command's error and `postComment` receives no call. An error `postComment` throws, with a `code` or without, SHALL be a failed write: `"result": "failed"`, `"write": "comment"` and the error's message.

#### Scenario: A bot flag that is not a boolean
- **WHEN** a plugin's `readThread` returns a thread whose first comment has `bot` `"no"`, and a user runs `lets backlog thread ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module, `readThread` and `comments[0].bot`, and the exit code is 1

#### Scenario: An empty edit time
- **WHEN** a plugin's `readThread` returns a thread whose `lastEditedAt` is `""`, and a user runs `lets backlog thread ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module, `readThread` and `lastEditedAt`, and the exit code is 1

#### Scenario: A post on an item that does not exist
- **WHEN** a plugin's `readItem` throws an error with `code: "not-found"` for `ACME-99`, `reply.md` is a file lets can read, and a user runs `lets backlog comment ACME-99 --body-file reply.md`
- **THEN** stdout holds `"error": "not-found"`, the plugin's `postComment` receives no call, and the exit code is 1

#### Scenario: A field the declaration file does not give
- **WHEN** a plugin's `readThread` returns a valid thread whose first comment also holds a field `jiraId`, and a user runs `lets backlog thread ACME-12`
- **THEN** stdout holds the thread with no `jiraId`, and the exit code is 0

#### Scenario: A thread read that reports not-found
- **WHEN** a plugin's `readThread` throws an error with `code: "not-found"` and message `ACME-99 does not exist`, and a user runs `lets backlog thread ACME-99`
- **THEN** stdout holds `"error": "not-found"` and `"message": "ACME-99 does not exist"`, and the exit code is 1

#### Scenario: A post that throws a plain error
- **WHEN** a plugin's `postComment` throws `Error('HTTP 403')`, `reply.md` is a file lets can read, and a user runs `lets backlog comment ACME-12 --body-file reply.md`
- **THEN** stdout holds `"result": "failed"`, `"write": "comment"` and a `message` that holds `HTTP 403`, and the exit code is 0

## MODIFIED Requirements

### Requirement: The release ships a declaration file for plugin authors
The release tarball SHALL hold `types/backlog-provider.d.ts`, a TypeScript declaration file that declares the default export a plugin gives, with `apiVersion: 1`, and the adapter and every shape its methods take and return, such as candidates, items and claims. The file SHALL import nothing, so an author can copy it alone into a plugin's repository. It SHALL declare the error codes a plugin may throw, the `projects` a `several-backlogs` error carries, and the `execFile` lets gives `create`. It SHALL type each `state` as `'OPEN' | 'CLOSED'`. Its comments SHALL name the checks lets makes at run time that the types cannot express: a `description` that is not empty, keys that are not empty, have no white space at either end and hold no comma and no NUL character, claim IDs that are unique safe integers, and the meaning of `free`, `mine` and `blockers`. Its comments SHALL say how a plugin reports each failure with the error codes it declares, and SHALL name no class of lets's own, which a plugin cannot import. For `complete`, they SHALL show both cases: an error with a `code` when the read of whether the item is done fails, and a plain `Error` when the close fails. They SHALL say that a write that timed out throws an error whose message says the write may have happened. They SHALL mark the two comment methods, `readThread` and `postComment`, as optional, say that a plugin gives both or neither, and say that `readThread` returns every comment, oldest first, and throws an error with the code `backend-failed` when it cannot show it read every comment. They SHALL say that a plugin leaves both out only when its backend keeps no comments, because without them `lets-go` reads every issue as having no comments. They SHALL say that `association` decides whose reply marks a thread read: a plugin gives `OWNER`, `MEMBER` or `COLLABORATOR` only to an author who may shape the backlog's items, as a GitHub collaborator with write access may, and `NONE` to an author who may only file items or comment, and to a deleted account. They SHALL give the form of a timestamp that lets checks. The README's *Write a backlog provider plugin* section SHALL say the same.

#### Scenario: The tarball holds the file
- **WHEN** the release folder is built
- **THEN** it holds `types/backlog-provider.d.ts`, and the file has no `import` and no `/// <reference` line

#### Scenario: A plugin written against the file
- **WHEN** a plugin's source imports its types only from `types/backlog-provider.d.ts`, type-checks, has a `description` that is not empty, and is named in the lets config as the JavaScript Node runs
- **THEN** `lets backlog ready` uses it, and returns no `unknown-backlog-provider`


#### Scenario: The file marks the comment methods optional
- **WHEN** a reader reads `types/backlog-provider.d.ts`
- **THEN** the `Adapter` type declares `readThread?` and `postComment?`, and their comments say that a plugin gives both or neither, and gives neither only when its backend keeps no comments

#### Scenario: The file says which association to give
- **WHEN** a reader reads `types/backlog-provider.d.ts`
- **THEN** the comment on `association` says to give `OWNER`, `MEMBER` or `COLLABORATOR` only to an author who may shape the backlog's items, and `NONE` to a reporter and to a deleted account
