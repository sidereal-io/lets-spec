<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## ADDED Requirements

### Requirement: A plugin gives the discovery methods
Under `apiVersion` 1, a plugin's adapter SHALL have four more required methods: `listParents`, which lists the open items that carry the discovery-parent mark; `listIssues`, which lists every issue of the backlog's repository, open and closed; `markDiscoveryParent`, which gives an item the mark; and `closeNotPlanned`, which closes an item as not planned with a reason. The plugin SHALL store the mark in its backend's own way, such as a label or a front-matter tag, and SHALL return from `listParents` every open item that carries it and no other. When the adapter lacks one of these methods, or holds one with a value that is not a function, every command that builds the adapter SHALL return `backend-failed`, with a `message` that names the module and the method, as for any other required method. `lets backlog parents` SHALL run `listParents`, `lets backlog list`, with or without `--after` or `--match`, SHALL run `listIssues`, `--discovery-parent` SHALL run `markDiscoveryParent`, and `lets backlog supersede` SHALL run `closeNotPlanned`, and each SHALL then apply lets's own rules, as *lets-backlog* says. Lets SHALL keep every entry `listParents` returns, whatever its body holds. For a plugin, `lets backlog unmarked` SHALL return `"unmarked": []` before lets builds the adapter, and run no plugin method, the plugin's `create` included.

#### Scenario: A plugin without listIssues
- **WHEN** a plugin's adapter has every other required method and no `listIssues`, and a user runs `lets backlog item ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module and `listIssues`, and the exit code is 1

#### Scenario: lets lists what the plugin marks
- **WHEN** a plugin's `listParents` returns `ACME-1`, whose body holds the line `> Input: rewrite the backlog`, and `ACME-2`, whose body has no `Input:` line, and a user runs `lets backlog parents`
- **THEN** `parents` holds `ACME-1` and then `ACME-2`, and the exit code is 0

#### Scenario: A plugin marks a new parent
- **WHEN** a user runs `lets backlog create --title 'Epic: Plugin backlog' --body-file parent.md --kind Epic --discovery-parent` through a plugin, and its `createIssue` returns the key `ACME-7`
- **THEN** the plugin's `markDiscoveryParent` receives `ACME-7` before `addToBacklog` and `setField` run

#### Scenario: supersede through a plugin
- **WHEN** a plugin's `parseKey` reads `ACME-3` as the label `ACME-3`, and a user runs `lets backlog supersede ACME-2 --by ACME-3 --reason 'merged'`
- **THEN** the plugin's `closeNotPlanned` receives the key `ACME-2` and the reason `Superseded by ACME-3: merged`, and stdout holds `"result": "closed"`

### Requirement: Lets checks the issues a plugin lists
Lets SHALL check what `listParents` and `listIssues` return before it uses it, as it checks every other result. Each SHALL be a list. No two entries of `listIssues` SHALL have the same `key`. Each entry of `listParents` SHALL have a `key`, `label`, `title`, `url` and `body` that are strings. Each entry of `listIssues` SHALL have those five, a `state` that is `OPEN` or `CLOSED`, a `closedAs` that is null when `state` is `OPEN` and `completed` or `not-planned` when it is `CLOSED`, an `assignees` list of strings, and a `parent` that is null or holds a `key` and a `label` that are strings. Every key SHALL pass the key checks of *Lets checks the keys a plugin returns*. A value that fails SHALL return `backend-failed`, exit 1, with a `message` that names the module, the method and the field. Lets SHALL keep the entries of `listParents` in the order the plugin gives, put the entries of `listIssues` in the order the plugin's `compareKeys` gives, as *A plugin orders its own keys* says, build each anew from these fields only, and drop every other field. An error either method throws SHALL be reported as any read's error is.

#### Scenario: An open issue with a closedAs
- **WHEN** a plugin's `listIssues` returns an entry whose `state` is `OPEN` and whose `closedAs` is `completed`, and a user runs `lets backlog list`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module, `listIssues` and `closedAs`, and the exit code is 1

#### Scenario: A parent with no label
- **WHEN** a plugin's `listIssues` returns an entry whose `parent` is `{ "key": "ACME-1" }`, and a user runs `lets backlog list`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module, `listIssues` and `parent.label`, and the exit code is 1

#### Scenario: Two issues with one key
- **WHEN** a plugin's `listIssues` returns two entries whose `key` is `ACME-4`, and a user runs `lets backlog list`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module, `listIssues` and `ACME-4`, and the exit code is 1

#### Scenario: An incomplete read
- **WHEN** a plugin's `listParents` throws an error with `code: "backend-failed"` and message `page 3 is missing`, and a user runs `lets backlog parents`
- **THEN** stdout holds `"error": "backend-failed"` and `"message": "page 3 is missing"`, and the exit code is 1

### Requirement: closeNotPlanned fails in two ways
`closeNotPlanned` SHALL fail as `complete` does. An error with one of the plugin error codes SHALL mean its read of whether the item is closed failed: `lets backlog supersede` SHALL return that `error` and exit 1. Any other error SHALL be a failed close that may have landed: the command SHALL return `"result": "failed"`, `"write": "close"` and the error's message, and exit 0.

#### Scenario: The read fails
- **WHEN** a plugin's `closeNotPlanned` throws an error with `code: "not-found"`, and a user runs `lets backlog supersede ACME-99 --by ACME-3 --reason 'merged'`
- **THEN** stdout holds `"error": "not-found"`, and the exit code is 1

#### Scenario: The close fails
- **WHEN** a plugin's `closeNotPlanned` throws a plain `Error('HTTP 504')`, and a user runs `lets backlog supersede ACME-2 --by ACME-3 --reason 'merged'`
- **THEN** stdout holds `"result": "failed"`, `"write": "close"` and `"message": "HTTP 504"`, and the exit code is 0

### Requirement: A plugin orders its own keys
Under `apiVersion` 1, a plugin's default export SHALL have a required `compareKeys(a, b)`, beside `parseKey`. It SHALL order two of the plugin's keys from the keys alone: a negative number when `a` comes before `b`, a positive number when it comes after, and zero only when `a` and `b` are the same key. Its order SHALL be total and SHALL not change from one call to the next, so that a page that starts after a key holds every issue that comes later. Like `parseKey`, it SHALL do no backend work and write nothing to stdout. Lets SHALL order keys only through it, for `lets backlog list` and its `--after`, and SHALL never take a key apart. When `compareKeys` throws, or returns a value that is not a finite number, the command SHALL return `backend-failed`, exit 1, with a `message` that names the module and `compareKeys`. When it returns zero for two different keys, whether both came from `listIssues` or one is the `--after` key, the command SHALL return `backend-failed`, exit 1, with a `message` that names the module, `compareKeys` and both keys, and SHALL print no page. No other command SHALL call it.

#### Scenario: compareKeys throws
- **WHEN** a plugin's `compareKeys` throws `Error('bad key')`, and a user runs `lets backlog list`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module and `compareKeys` and holds `bad key`, and the exit code is 1

#### Scenario: compareKeys returns a text
- **WHEN** a plugin's `compareKeys` returns `"-1"`, and a user runs `lets backlog list`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module and `compareKeys`, and the exit code is 1

#### Scenario: compareKeys puts two keys level
- **WHEN** a plugin's `listIssues` returns `ACME-4` and `acme-4`, its `compareKeys` returns 0 for them, and a user runs `lets backlog list`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module, `compareKeys`, `ACME-4` and `acme-4`, and the exit code is 1

#### Scenario: compareKeys puts a key level with the cursor
- **WHEN** a plugin's `listIssues` returns `acme-100` and no `ACME-100`, its `compareKeys` returns 0 for `acme-100` and `ACME-100`, and a user runs `lets backlog list --after ACME-100`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module, `compareKeys`, `ACME-100` and `acme-100`, and the exit code is 1

#### Scenario: Other commands do not call compareKeys
- **WHEN** a plugin's `compareKeys` throws on every call, and a user runs `lets backlog ready`
- **THEN** `ready` returns its candidates, the plugin's log shows no call of `compareKeys`, and the exit code is 0

## MODIFIED Requirements

### Requirement: Lets checks a plugin's default export before it runs any backend command
Before it runs any backend command, lets SHALL check that the plugin module loads and that its default export is an object with an `apiVersion` this release supports, a `description` that is a string that is not empty, and a `parseKey`, a `compareKeys` and a `create` that are functions. The only `apiVersion` this release supports SHALL be the whole number `1`. When the module cannot be loaded, or any of these checks fails, the command SHALL return `unknown-backlog-provider` and exit 1, with a `message` that names the module and the fault, and SHALL run no backend command. For an unsupported `apiVersion`, the `message` SHALL name the value found and each `apiVersion` this release supports.

#### Scenario: A plugin that throws while it loads
- **WHEN** the plugin module throws `Error('boom')` at load, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the module and holds `boom`, no backend command runs, and the exit code is 1

#### Scenario: No default export
- **WHEN** the plugin module has named exports only, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the module and says it has no default export, and the exit code is 1

#### Scenario: An unsupported apiVersion
- **WHEN** the plugin's default export has `apiVersion: 2`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the module, `2` and `1`, no backend command runs, and the exit code is 1

#### Scenario: A missing or wrong field
- **WHEN** the plugin's default export has `apiVersion: 1` but no `create`, or `apiVersion: "1"`, or an empty `description`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the module and the field, and the exit code is 1

#### Scenario: No compareKeys
- **WHEN** the plugin's default export has every other field and no `compareKeys`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the module and `compareKeys`, no backend command runs, and the exit code is 1

### Requirement: The release ships a declaration file for plugin authors
The release tarball SHALL hold `types/backlog-provider.d.ts`, a TypeScript declaration file that declares the default export a plugin gives, with `apiVersion: 1`, and the adapter and every shape its methods take and return, such as candidates, items and claims. The file SHALL import nothing, so an author can copy it alone into a plugin's repository. It SHALL declare the error codes a plugin may throw, the `projects` a `several-backlogs` error carries, and the `execFile` lets gives `create`. It SHALL type each `state` as `'OPEN' | 'CLOSED'`. Its comments SHALL name the checks lets makes at run time that the types cannot express: a `description` that is not empty, keys that are not empty, have no white space at either end and hold no comma and no NUL character, claim IDs that are unique safe integers, and the meaning of `free`, `mine` and `blockers`. Its comments SHALL say how a plugin reports each failure with the error codes it declares, and SHALL name no class of lets's own, which a plugin cannot import. For `complete`, they SHALL show both cases: an error with a `code` when the read of whether the item is done fails, and a plain `Error` when the close fails. They SHALL say that a write that timed out throws an error whose message says the write may have happened. They SHALL mark the two comment methods, `readThread` and `postComment`, as optional, say that a plugin gives both or neither, and say that `readThread` returns every comment, oldest first, and throws an error with the code `backend-failed` when it cannot show it read every comment. They SHALL say that a plugin leaves both out only when its backend keeps no comments, because without them `lets-go` reads every issue as having no comments. They SHALL say that `association` decides whose reply marks a thread read: a plugin gives `OWNER`, `MEMBER` or `COLLABORATOR` only to an author who may shape the backlog's items, as a GitHub collaborator with write access may, and `NONE` to an author who may only file items or comment, and to a deleted account. They SHALL give the form of a timestamp that lets checks. They SHALL declare `compareKeys` on the default export, and `listParents`, `listIssues`, `markDiscoveryParent` and `closeNotPlanned` on the adapter, all as required. For `compareKeys`, they SHALL say that it orders two keys from the keys alone, returns zero only for the same key, gives a total order that does not change between calls, and, like `parseKey`, does no backend work and writes nothing to stdout, and that lets orders keys only through it. They SHALL say that the discovery-parent mark is what makes an item a discovery parent, that the plugin stores it in its backend's own way, such as a label or a front-matter tag, that `markDiscoveryParent` changes nothing on an item that carries the mark already, that `listParents` returns every open item that carries the mark and no other, whatever its body holds, and that `listParents` and `listIssues` each throw an error with the code `backend-failed` when they cannot show they read every issue. For `closeNotPlanned`, they SHALL say that the plugin records the reason where its backend keeps the reason for a close, that it writes nothing when the item is closed already, and that it fails in the two ways `complete` does. The README's *Write a backlog provider plugin* section SHALL say the same.

#### Scenario: The tarball holds the file
- **WHEN** the release folder is built
- **THEN** it holds `types/backlog-provider.d.ts`, and the file has no `import` and no `/// <reference` line

#### Scenario: A plugin written against the file
- **WHEN** a plugin's source imports its types only from `types/backlog-provider.d.ts`, type-checks, has a `description` that is not empty, and is named in the lets config as the JavaScript Node runs
- **THEN** `lets backlog ready` uses it, and returns no `unknown-backlog-provider`

#### Scenario: The file marks the comment methods optional
- **WHEN** a reader reads `types/backlog-provider.d.ts`
- **THEN** the `Adapter` type declares `readThread?` and `postComment?`, and their comments say that a plugin gives both or neither, and gives neither only when its backend keeps no comments

#### Scenario: The file declares the discovery methods
- **WHEN** a reader reads `types/backlog-provider.d.ts`
- **THEN** the `Adapter` type declares `listParents`, `listIssues`, `markDiscoveryParent` and `closeNotPlanned` with no `?`, their comments say that `listParents` returns the open items that carry the mark, and that a read that cannot show it read every issue throws an error with the code `backend-failed`

#### Scenario: The file declares compareKeys
- **WHEN** a reader reads `types/backlog-provider.d.ts`
- **THEN** the `Provider` type declares `compareKeys(a: string, b: string): number` with no `?`, and its comment says that it returns zero only for the same key and does no backend work

#### Scenario: The file says which association to give
- **WHEN** a reader reads `types/backlog-provider.d.ts`
- **THEN** the comment on `association` says to give `OWNER`, `MEMBER` or `COLLABORATOR` only to an author who may shape the backlog's items, and `NONE` to a reporter and to a deleted account

### Requirement: A plugin's errors are reported as lets backlog's own
When a plugin's `create` or an adapter method that reads throws an error whose `code` is `no-backlog`, `several-backlogs`, `backend-failed` or `not-found`, the command SHALL return that `error`, with the error's message as its `message`, and exit 1. Any other error a read throws SHALL be `backend-failed`, with a `message` that names the module and holds the error's message. Every error an adapter method that writes throws, with a `code` or without, SHALL be a failed write, reported as *lets-backlog* reports a failed write, with the error's message. The exceptions are `complete` and `closeNotPlanned`: an error with one of those codes means the method's read of whether the item is done, or closed, failed, so the command SHALL return that `error` and exit 1, as *lets-backlog* says for that read. A `several-backlogs` error SHALL also carry `projects`, a list of objects that each hold a `title` and a `url`, both strings. Lets SHALL print that list, with only those two fields in each entry, beside the `error` and the `message`, as it does for the shipped GitHub provider. A `several-backlogs` error whose `projects` is missing or has another shape SHALL be `backend-failed`, with a `message` that names the module and `projects`. Lets SHALL keep no other field of a plugin's error. When a write times out, the plugin's error message SHALL say that the write may have happened; the declaration file and the README SHALL tell plugin authors so, because lets passes the message on as it is.

#### Scenario: A plugin finds several backlogs
- **WHEN** a plugin's `create` throws an error with `code: "several-backlogs"`, message `2 boards match`, and `projects` holding `{ "title": "Ops", "url": "https://jira.example/ops" }` and `{ "title": "Web", "url": "https://jira.example/web" }`, the first with an extra field `id`, and a user runs `lets backlog where`
- **THEN** stdout is exactly `{"error":"several-backlogs","message":"2 boards match","projects":[{"title":"Ops","url":"https://jira.example/ops"},{"title":"Web","url":"https://jira.example/web"}]}` and a newline, and the exit code is 1

#### Scenario: A several-backlogs error with no projects
- **WHEN** a plugin's `create` throws an error with `code: "several-backlogs"` and no `projects`, and a user runs `lets backlog where`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module and `projects`, and the exit code is 1

#### Scenario: A read reports not-found
- **WHEN** a plugin's `readItem` throws an error with `code: "not-found"` and message `ACME-99 does not exist`, and a user runs `lets backlog item ACME-99`
- **THEN** stdout holds `"error": "not-found"` and `"message": "ACME-99 does not exist"`, and the exit code is 1

#### Scenario: A read throws a plain error
- **WHEN** a plugin's `listCandidates` throws `Error('HTTP 503')`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module and holds `HTTP 503`, and the exit code is 1

#### Scenario: A write throws a plain error
- **WHEN** a plugin's `assignSelf` throws `Error('HTTP 403')`, and a user runs `lets backlog claim ACME-12` on an issue nobody has
- **THEN** stdout holds `"result": "failed"`, `"write": "assign"` and a `message` that holds `HTTP 403`, and the exit code is 0

#### Scenario: A write throws an error with a code after the claim is posted
- **WHEN** a plugin's `setStatus` throws an error with `code: "backend-failed"` and message `HTTP 503`, and a user runs `lets backlog claim ACME-12` on an issue nobody has
- **THEN** stdout holds `"result": "failed"`, `"write": "status"`, a `message` that holds `HTTP 503` and the `claim` token, and the exit code is 0

#### Scenario: complete cannot read whether the item is done
- **WHEN** a plugin's `complete` throws an error with `code: "backend-failed"`, and a user runs `lets backlog complete ACME-12`
- **THEN** stdout holds `"error": "backend-failed"`, and the exit code is 1

#### Scenario: complete cannot close the item
- **WHEN** a plugin's `complete` throws `Error('HTTP 504')`, and a user runs `lets backlog complete ACME-12`
- **THEN** stdout holds `"result": "failed"` and a `message` that holds `HTTP 504`, and the exit code is 0

#### Scenario: complete's close times out
- **WHEN** a plugin's `complete` runs its close command through lets's `execFile`, the command times out, and the plugin throws `Error('timed out; the write may have happened')`, and a user runs `lets backlog complete ACME-12`
- **THEN** stdout holds `"result": "failed"` and `"message": "timed out; the write may have happened"`, and the exit code is 0
