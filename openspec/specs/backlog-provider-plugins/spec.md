# backlog-provider-plugins Specification

## Purpose
Lets a team use `lets backlog` on a backlog that lets does not ship, by
naming a backlog provider plugin in the lets config. Lets finds and checks
the plugin, checks what its adapter returns, and runs its commands safely.

## Requirements

### Requirement: A plugin path is relative to the lets config file that names it
When the `backlog.provider` in effect starts with `./` or `../` and is not a name this release ships, lets SHALL read it as the file path of a backlog provider plugin, relative to the folder of the lets config file that set it: `.lets/` in the repository root for the repository's lets config, and the lets config folder, such as `~/.config/lets/`, for the user's lets config. Lets SHALL load the module at that path. When no file is there, the command SHALL return `unknown-backlog-provider` and exit 1, with a `message` that names the value, the file that set it and the path lets looked at, and SHALL run no backend command.

#### Scenario: A path in the repository's lets config
- **WHEN** `.lets/config.yaml` sets `backlog.provider` to `./jira.mjs`, `.lets/jira.mjs` is a valid plugin, and a user runs `lets backlog ready` from a folder inside the repository
- **THEN** lets loads `.lets/jira.mjs`, and stdout holds the plugin's ready issues

#### Scenario: A path in the user's lets config
- **WHEN** `XDG_CONFIG_HOME` is `/home/mo/.config`, the user's lets config sets `backlog.provider` to `../plugins/jira.mjs`, the repository sets no provider, and a user runs `lets backlog ready`
- **THEN** lets loads `/home/mo/.config/plugins/jira.mjs`

#### Scenario: No file at the path
- **WHEN** `.lets/config.yaml` sets `backlog.provider` to `./missing.mjs`, no such file exists, and a user runs `lets backlog item 136`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names `./missing.mjs`, `.lets/config.yaml` and the path under `.lets/`, no backend command runs, and the exit code is 1

### Requirement: A plugin package is found as Node finds it from the lets config's folder
When the `backlog.provider` in effect is not a name this release ships and does not start with `./` or `../`, lets SHALL read it as the name of an npm package, `@scope/name` included, and SHALL find the package as Node finds an `import` of that name from a module in the folder of the lets config file that set it, with the `import` condition. It SHALL find it there with no Node flag, through every way lets is launched, and SHALL not look for it from the folder lets is installed in. Lets SHALL never install a package. When no package of that name can be found, the command SHALL return `unknown-backlog-provider` and exit 1, with a `message` that names the value, the file that set it and each backlog provider this release ships, and SHALL run no command.

#### Scenario: A package installed in the repository
- **WHEN** `.lets/config.yaml` sets `backlog.provider` to `@acme/lets-jira`, `node_modules/@acme/lets-jira` at the repository root holds a valid plugin whose `package.json` exports it only under the `import` condition, no other folder that Node searches from lets's own files holds that package, and a user runs `lets backlog ready`
- **THEN** lets loads that package, and stdout holds the plugin's ready issues

#### Scenario: A package that is not installed
- **WHEN** the user's lets config sets `backlog.provider` to `lets-jira`, no folder that Node searches from the lets config folder holds a package named `lets-jira`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names `lets-jira`, the user's lets config file and `github`, no command runs, and the exit code is 1

### Requirement: A value that is neither a path nor a package name is refused
When the `backlog.provider` in effect is not a name this release ships, does not start with `./` or `../`, and is not a valid npm package name, the command SHALL return `unknown-backlog-provider` and exit 1, with a `message` that says a plugin is named by a path starting with `./` or `../` or by a package name, and SHALL load no module and run no command.

#### Scenario: An absolute path
- **WHEN** `.lets/config.yaml` sets `backlog.provider` to `/opt/jira.mjs`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names `/opt/jira.mjs` and says to start a path with `./` or `../`, no module loads, and the exit code is 1

#### Scenario: A URL or a Node built-in
- **WHEN** `backlog.provider` is `file:///opt/jira.mjs` or `node:fs`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"`, no module loads, and the exit code is 1

### Requirement: Lets checks a plugin's default export before it runs any backend command
Before it runs any backend command, lets SHALL check that the plugin module loads and that its default export is an object with an `apiVersion` this release supports, a `description` that is a string that is not empty, and a `parseKey`, a `compareKeys` and a `create` that are functions. The only `apiVersion` this release supports SHALL be the whole number `1`. When the module cannot be loaded, or any of these checks fails, the command SHALL return `unknown-backlog-provider` and exit 1, with a `message` that names the module and the fault, and SHALL run no backend command. For an unsupported `apiVersion`, the `message` SHALL name the value found and each `apiVersion` this release supports. The default export can also hold a `name` and a `settings` field. Both are optional: a plugin that leaves both out SHALL pass these checks as before. When the default export has no `settings` field, lets SHALL ignore its `name`, as it ignores any other field it does not know, so a plugin written for an earlier release keeps passing whatever its `name` holds. When present, `settings` SHALL be a mapping from each setting's key to a declaration with a `type` that is `string`, `boolean`, `integer` or `secret`, and an optional `default` of that type; a `secret`'s default SHALL be the name of an environment variable. Each key SHALL start with a lowercase letter and hold only lowercase letters, digits, `_` and `-`. When `settings` declares at least one setting, `name` SHALL be present. When `settings` is present and `name` is present, `name` SHALL start with a lowercase letter, hold only lowercase letters, digits and `-`, and be neither the name of a backlog provider this release ships, such as `github`, nor `provider`. A `name` or `settings` that fails these checks SHALL fail the default export's check, as any other field does.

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

#### Scenario: Settings without a name
- **WHEN** the plugin's default export declares `settings` with one setting and has no `name`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the module and `name`, no backend command runs, and the exit code is 1

#### Scenario: A shipped provider's name
- **WHEN** the plugin's default export declares `settings` with one setting, and has `name: github` or `name: provider`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the module and the name, and the exit code is 1

#### Scenario: A bad setting declaration
- **WHEN** the plugin's default export declares a setting whose `type` is `number`, or an `integer` setting whose `default` is `"50"`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the module and the setting's key, and the exit code is 1

#### Scenario: A name without settings
- **WHEN** the plugin's default export has `name: "Jira Server"`, or `name: github`, and no `settings`, and a user runs `lets backlog ready`
- **THEN** stdout holds the plugin's ready issues, and the exit code is 0

#### Scenario: A plugin with neither field
- **WHEN** the plugin's default export has `apiVersion: 1`, a `description`, a `parseKey`, a `compareKeys` and a `create`, and no `name` or `settings`, and a user runs `lets backlog ready`
- **THEN** stdout holds the plugin's ready issues, and the exit code is 0

### Requirement: A valid plugin serves every lets backlog command as a shipped provider does
When the plugin passes the checks, every `lets backlog` command SHALL use it as it uses a backlog provider this release ships: `key` and every typed key SHALL go through the plugin's `parseKey`, the adapter SHALL come from the plugin's `create`, and lets SHALL rank, filter, claim and shape with its own rules, as *lets-backlog* says.

#### Scenario: ready ranks a plugin's candidates by lets's rules
- **WHEN** a valid plugin's adapter lists two free, unassigned Stories, one with Priority `Should` and one with Priority `Must`, and a user runs `lets backlog ready`
- **THEN** stdout lists the `Must` Story first

#### Scenario: key uses the plugin's parseKey
- **WHEN** a valid plugin's `parseKey` reads `ACME-12` as key `ACME-12` and label `ACME-12`, and a user runs `lets backlog key ACME-12`
- **THEN** stdout holds `{"key":"ACME-12","label":"ACME-12"}`, the plugin's `create` is not called, and the exit code is 0

### Requirement: Lets loads the plugin for every lets backlog command
When `backlog.provider` names a plugin, every `lets backlog` command SHALL load the plugin before it parses its arguments, so the help can name it: `--help`, `key` and a call whose arguments do not parse included. When the plugin cannot be used, because lets cannot find it or load it, or its default export fails the checks, a command whose arguments parse SHALL return `unknown-backlog-provider` and exit 1, as this spec says. A call whose arguments do not parse SHALL stay a usage error: it SHALL exit 2, with nothing on stdout. `lets backlog --help` SHALL exit 0, and its help SHALL say why the backlog provider cannot be used, as it does for a lets config lets cannot read. A subcommand's help, such as `lets backlog ready --help`, SHALL exit 0 too; it need not show the problem. Lets SHALL call no adapter method for `--help`, for `key`, or for a call whose arguments do not parse. The declaration file and the README SHALL say that loading the module and calling `parseKey` must do no backend work and write nothing to stdout, and that a plugin writes its diagnostics to stderr.

#### Scenario: key loads the plugin and calls only parseKey
- **WHEN** `.lets/config.yaml` names a valid plugin, and a user runs `lets backlog key ACME-12`
- **THEN** the plugin's log shows that the module loaded and `parseKey` ran, and that neither `create` nor any adapter method ran, and stdout holds exactly one line, `{"key":"ACME-12","label":"ACME-12"}`

#### Scenario: The help loads the plugin and calls no backend
- **WHEN** `.lets/config.yaml` names a valid plugin, and a user runs `lets backlog --help`
- **THEN** the plugin's log shows that the module loaded, and that neither `create` nor any adapter method ran, and the exit code is 0

#### Scenario: A usage error with a plugin that fails to load
- **WHEN** `.lets/config.yaml` names a plugin that throws `Error('boom')` at load, and a user runs `lets backlog claim` with no key
- **THEN** stdout is empty, and the exit code is 2

#### Scenario: The help with a plugin that fails to load
- **WHEN** `.lets/config.yaml` names a plugin that throws `Error('boom')` at load, and a user runs `lets backlog --help`
- **THEN** the help says the backlog provider cannot be used and holds `boom`, and the exit code is 0

#### Scenario: A subcommand's help with a plugin that fails to load
- **WHEN** `.lets/config.yaml` names a plugin that throws `Error('boom')` at load, and a user runs `lets backlog ready --help`
- **THEN** the output is the help of `ready`, and the exit code is 0

### Requirement: Lets checks the keys a plugin returns
Lets SHALL check every key that the plugin's `parseKey` or adapter returns before its own rules use it: each key SHALL be a string that is not empty, has no white space at either end, and holds no comma and no NUL character. A key holds no comma so that it can be passed back in a list of keys, such as `--only` or `--blocked-by`, which lets splits at each comma. It holds no NUL character because a process argument cannot hold one, so such a key could not be passed back at all. This covers the key of each candidate, item, search result, blocker, parent, sub-issue and created issue, and each entry of a candidate's `blockers`. When a key fails, the command SHALL return `backend-failed` and exit 1, with a `message` that names the module, the method and the bad key.

#### Scenario: An empty key from listCandidates
- **WHEN** a plugin's adapter lists a candidate whose key is `""`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module and `listCandidates`, and the exit code is 1

#### Scenario: A key with white space at one end
- **WHEN** a plugin's `readItem` returns an item whose `parent` has key `" ACME-1"`, and a user runs `lets backlog item ACME-12`
- **THEN** stdout holds `"error": "backend-failed"`, and the exit code is 1

#### Scenario: A key with a comma
- **WHEN** a plugin's adapter lists a candidate whose key is `OPS,42`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module, `listCandidates` and `OPS,42`, and the exit code is 1

#### Scenario: A key with a NUL character
- **WHEN** a plugin's adapter lists a candidate whose key is `OPS` followed by a NUL character and `42`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module and `listCandidates`, and the exit code is 1

### Requirement: Lets checks the claims a plugin returns
Lets SHALL check each answer of the plugin adapter's `claims` before its own rules use it: each claim's `id` SHALL be a safe integer, no two claims in one answer SHALL share an `id`, and each claim's `login` and `token` SHALL be strings. When a claim fails, the command SHALL return `backend-failed` and exit 1, with a `message` that names the module and the fault.

#### Scenario: Two claims with one ID
- **WHEN** a plugin's `claims` returns two claims with `id` 7, and a user runs `lets backlog claim ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module and `7`, no write runs, and the exit code is 1

#### Scenario: An ID that is not a safe integer
- **WHEN** a plugin's `claims` returns a claim whose `id` is `2 ** 53`, or `1.5`, or `"7"`, and a user runs `lets backlog claim ACME-12`
- **THEN** stdout holds `"error": "backend-failed"`, no write runs, and the exit code is 1

### Requirement: The plugin contract states what claims must return
Lets cannot check from one answer that a plugin's `claims` saw every claim. The declaration file, in its comments on `claims`, and the README's plugin section SHALL state these rules for `apiVersion` 1. `claims` returns every active claim on the item, by any user, including one posted a moment before. Claim IDs rise in the order the backend accepted the posts. A read that cannot show it saw every claim, such as a cached, paged or filtered read, throws an error with `code` `backend-failed`. When a plugin keeps these rules, and its `assignees` read is current, two sessions that claim one item at once SHALL not both get `"result": "claimed"`. How a plugin's `assignees` and `assignSelf` behave when two sessions race is left to the plugin's author: the contract states no rule for them.

#### Scenario: Two sessions claim one item through a plugin
- **WHEN** two sessions run `lets backlog claim ACME-12` at once, as two users, through one plugin whose backend both share and whose `claims` and `assignees` reads are current, on an item nobody has, and both sessions have read that nobody is assigned before either assigns itself
- **THEN** both sessions post a claim, exactly one stdout holds `"result": "claimed"`, and the other holds `"result": "taken"` and names the winner's login

#### Scenario: A claims read that cannot show it saw every claim
- **WHEN** a plugin's `claims` throws an error with `code: "backend-failed"` and message `claims read was incomplete`, and a user runs `lets backlog claim ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` and `"message": "claims read was incomplete"`, no write runs, and the exit code is 1

### Requirement: Lets checks that a plugin's candidates keep the meaning of blockers
Lets SHALL check each candidate a plugin adapter's `listCandidates` returns against the meaning the adapter interface gives `free`, `mine` and `blockers`, before its own rules use it. A candidate SHALL NOT be both `free` and `mine`. A candidate SHALL be `mine` only when the call asked for the started items. A candidate's `blockers` SHALL be `null` when the call asked for neither the blocked nor the started items, and `null` for a `free` candidate. A `blockers` that is not `null`, on a candidate that is not `mine`, SHALL hold at least one key, and the call SHALL have asked for the blocked items. When a candidate fails, the command SHALL return `backend-failed` and exit 1, with a `message` that names the module, the candidate's key and the fault.

#### Scenario: Blockers on a free candidate
- **WHEN** a plugin's `listCandidates` returns a `free` candidate whose `blockers` is `["ACME-3"]`, and a user runs `lets backlog ready --met-blockers ACME-3`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the candidate's key, and the exit code is 1

#### Scenario: Blockers nobody asked for
- **WHEN** a plugin's `listCandidates` returns a candidate whose `blockers` is `[]`, and a user runs `lets backlog ready` with no option
- **THEN** stdout holds `"error": "backend-failed"`, and the exit code is 1

#### Scenario: A mine candidate when the started items were not asked for
- **WHEN** a plugin's `listCandidates` returns a candidate with `mine: true`, and a user runs `lets backlog ready` with no `--started`
- **THEN** stdout holds `"error": "backend-failed"`, and the exit code is 1

### Requirement: Lets checks the shape of a plugin's results
Lets SHALL check that each value a plugin's `parseKey`, `create` or adapter method returns has the shape the declaration file gives it, such as a string where a string is due and an array where an array is due, before its own rules use it. An item's `state`, and the `state` of each entry of its `blockedBy` and `subIssues`, SHALL be `OPEN` or `CLOSED`. A plugin written in JavaScript skips the type check, so this check SHALL hold for it too. When a value fails, the command SHALL return `backend-failed` and exit 1, with a `message` that names the module, the method and the field. Lets SHALL build each value it uses from the fields the declaration file gives, nested objects included, and SHALL drop every other field, so a field the plugin adds never reaches the output or changes a field lets sets.

#### Scenario: A title that is not a string
- **WHEN** a plugin's `readItem` returns an item whose `title` is `42`, and a user runs `lets backlog item ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module, `readItem` and `title`, and the exit code is 1

#### Scenario: An adapter with a method missing
- **WHEN** a plugin's `create` returns an object with no `claims`, and a user runs `lets backlog claim ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module and `claims`, and the exit code is 1

#### Scenario: A state that is neither OPEN nor CLOSED
- **WHEN** a plugin's `readItem` returns an item one of whose `blockedBy` entries has `state` `"Open"`, and a user runs `lets backlog item ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module, `readItem` and `state`, and the exit code is 1

#### Scenario: waves keeps a plugin's open blocker
- **WHEN** a plugin's `readItem` returns `ACME-1`, with key and label `ACME-1`, whose body holds the line ``- **Relevant code**: `src/a.ts` ``, and `ACME-2`, whose body holds the line ``- **Relevant code**: `src/b.ts` `` and whose `blockedBy` holds `ACME-1` with `state` `OPEN`, and a user runs `lets backlog waves --only ACME-1,ACME-2`
- **THEN** `ACME-1` is in the first wave and `ACME-2` in the second, the `waitsFor` of `ACME-2` holds the key `ACME-1`, its `reason` is `blocked by ACME-1`, and the exit code is 0

#### Scenario: A field the declaration file does not give
- **WHEN** a plugin's `readItem` returns a valid item that also holds a field `jiraId` whose value is a `bigint`, and a user runs `lets backlog item ACME-12`
- **THEN** stdout holds the item with no `jiraId`, and the exit code is 0

#### Scenario: createIssue returns a result field
- **WHEN** a plugin's `createIssue` returns a valid created issue that also holds `result: "oops"`, and a user runs `lets backlog create --title 'New work' --body-file body.md --kind Story`, where `body.md` is a file lets can read and no issue has the title `New work`
- **THEN** stdout holds `"result": "created"`, holds no `oops`, and the exit code is 0

### Requirement: A plugin's errors are reported as lets backlog's own
When a plugin's `create` or an adapter method that reads throws an error whose `code` is `no-backlog`, `several-backlogs`, `backend-failed` or `not-found`, the command SHALL return that `error`, with the error's message as its `message`, and exit 1. Any other error a read throws SHALL be `backend-failed`, with a `message` that names the module and holds the error's message. Every error an adapter method that writes throws, with a `code` or without, SHALL be a failed write, reported as *lets-backlog* reports a failed write, with the error's message. The exceptions are `complete` and `closeNotPlanned`: an error with one of those codes means the method's read of whether the item is done, or closed, failed, so the command SHALL return that `error` and exit 1, as *lets-backlog* says for that read. A `several-backlogs` error SHALL also carry `projects`, a list of objects that each hold a `title` and a `url`, both strings. Lets SHALL print that list, with only those two fields in each entry, beside the `error` and the `message`, as it does for the shipped GitHub provider. A `several-backlogs` error whose `projects` is missing or has another shape SHALL be `backend-failed`, with a `message` that names the module and `projects`. Lets SHALL keep no other field of a plugin's error. When a write times out, the plugin's error message SHALL say that the write may have happened; the declaration file and the README SHALL tell plugin authors so, because lets passes the message on as it is. Each `message` this requirement keeps from a plugin's error SHALL first have each secret value removed, as *backlog-provider-settings* says, when the plugin declares a `secret` setting; that applies to an error `create` throws too. Lets SHALL change nothing else in the message.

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

### Requirement: Each command a plugin runs through lets runs in its own process group, with a deadline
On Linux and macOS, the platforms lets ships for, each command a plugin runs through the `execFile` that lets gives its `create` SHALL start in a process group of its own. It SHALL have the deadline the plugin gives, when that is a safe integer from 1 to 2147483647 milliseconds, and 60 seconds otherwise. At the deadline or at an output limit, lets SHALL stop the whole group, not only the command, before `execFile` returns, and SHALL report the command as timed out or over its output limit. When the command exits first, lets SHALL stop every process still running in its group before `execFile` returns, and SHALL report the command's own exit code and output. A process that leaves the group, such as one that starts a session of its own, is outside this guarantee. A command that cannot start, including one Node refuses to start, such as an empty program name or an argument with a NUL byte, SHALL be reported with a `null` exit code and a message, not thrown.

#### Scenario: A child of the command outlives its deadline
- **WHEN** a plugin runs, through lets, a command that starts a child which would write a file 2 seconds later, and the plugin gives a deadline of 300 milliseconds
- **THEN** `execFile` reports the command as timed out, and the file is never written

#### Scenario: The command exits and leaves a worker running
- **WHEN** a plugin runs, through lets, a command that starts a worker with its output redirected away from lets and then exits with code 0, and the worker would write a file 2 seconds later
- **THEN** `execFile` returns exit code 0, and the file is never written

#### Scenario: No deadline given
- **WHEN** a plugin runs a command through lets and gives no `timeoutMs`
- **THEN** the command's deadline is 60 seconds

#### Scenario: A deadline too large for a timer
- **WHEN** a plugin runs a command through lets with `timeoutMs` `2147483648`
- **THEN** the command's deadline is 60 seconds

#### Scenario: A program Node refuses to start
- **WHEN** a plugin runs, through lets, a command whose program name is empty
- **THEN** `execFile` returns an exit code of `null` and a message that is not empty, and does not throw

### Requirement: The release ships a declaration file for plugin authors
The release tarball SHALL hold `types/backlog-provider.d.ts`, a TypeScript declaration file that declares the default export a plugin gives, with `apiVersion: 1`, and the adapter and every shape its methods take and return, such as candidates, items and claims. The file SHALL import nothing, so an author can copy it alone into a plugin's repository. It SHALL declare the error codes a plugin may throw, the `projects` a `several-backlogs` error carries, and the `execFile` lets gives `create`. It SHALL type each `state` as `'OPEN' | 'CLOSED'`. Its comments SHALL name the checks lets makes at run time that the types cannot express: a `description` that is not empty, keys that are not empty, have no white space at either end and hold no comma and no NUL character, claim IDs that are unique safe integers, and the meaning of `free`, `mine` and `blockers`. Its comments SHALL say how a plugin reports each failure with the error codes it declares, and SHALL name no class of lets's own, which a plugin cannot import. For `complete`, they SHALL show both cases: an error with a `code` when the read of whether the item is done fails, and a plain `Error` when the close fails. They SHALL say that a write that timed out throws an error whose message says the write may have happened. They SHALL mark the two comment methods, `readThread` and `postComment`, as optional, say that a plugin gives both or neither, and say that `readThread` returns every comment, oldest first, and throws an error with the code `backend-failed` when it cannot show it read every comment. They SHALL say that a plugin leaves both out only when its backend keeps no comments, because without them `lets-go` reads every issue as having no comments. They SHALL say that `association` decides whose reply marks a thread read: a plugin gives `OWNER`, `MEMBER` or `COLLABORATOR` only to an author who may shape the backlog's items, as a GitHub collaborator with write access may, and `NONE` to an author who may only file items or comment, and to a deleted account. They SHALL give the form of a timestamp that lets checks. They SHALL declare the optional `name` and `settings` fields on the default export, the four setting types and an optional third parameter of `create`, the settings in effect, which lets always passes. The parameter SHALL be optional, so a plugin's own code that calls `create` with two arguments keeps type-checking. Their comments SHALL say that a plugin with settings must declare a `name`, which names lets refuses, that its settings live under `backlog.<name>` in the lets config, that a setting with no `default` is required, that a `secret` setting holds the name of an environment variable whose value lets passes to `create` and never prints, that a plugin must never print or log that value, return it in any field of an adapter method's result, or put it in an error message in any form, such as percent-encoded in a URL, since lets removes it from a message only as written and as JSON escapes it, and that `parseKey` and `compareKeys` receive no settings. They SHALL declare `compareKeys` on the default export, and `listParents`, `listIssues`, `markDiscoveryParent` and `closeNotPlanned` on the adapter, all as required. For `compareKeys`, they SHALL say that it orders two keys from the keys alone, returns zero only for the same key, gives a total order that does not change between calls, and, like `parseKey`, does no backend work and writes nothing to stdout, and that lets orders keys only through it. They SHALL say that the discovery-parent mark is what makes an item a discovery parent, that the plugin stores it in its backend's own way, such as a label or a front-matter tag, that `markDiscoveryParent` changes nothing on an item that carries the mark already, that `listParents` returns every open item that carries the mark and no other, whatever its body holds, and that `listParents` and `listIssues` each throw an error with the code `backend-failed` when they cannot show they read every issue. For `closeNotPlanned`, they SHALL say that the plugin records the reason where its backend keeps the reason for a close, that it writes nothing when the item is closed already, and that it fails in the two ways `complete` does. The README's *Write a backlog provider plugin* section SHALL say the same.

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

#### Scenario: The file declares settings
- **WHEN** a reader reads `types/backlog-provider.d.ts`
- **THEN** the `Provider` type declares `name?` and `settings?`, its `create` takes an optional third parameter that holds the settings in effect, and the comments say that a `secret` setting holds the name of an environment variable

#### Scenario: An existing plugin still type-checks
- **WHEN** a plugin's source written for the previous release, whose `create` takes two parameters, whose own code calls `create` with two arguments, and which declares no `name` or `settings`, is type-checked with `tsc --noEmit` against the declaration file
- **THEN** it type-checks with no change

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

### Requirement: A plugin gives each item's work item reference
Under `apiVersion` 1, the item a plugin's `readItem` returns SHALL hold `reference`: the item's work item reference, the whole line a pull request's description holds to name the item, written as the plugin's backend expects to find it there. Lets SHALL check that `reference` is a string that is not empty, has no white space at either end and holds no line break. When `reference` is missing or fails that check, every command that reads an item through `readItem` SHALL return `backend-failed` and exit 1, with a `message` that names the module, `readItem` and `reference`. Lets SHALL write no reference of its own for a plugin's item. The declaration file SHALL declare `reference: string` on the `Item` type, with no `?`. Its comment SHALL say that the plugin writes the whole line, with the closing word when its backend uses one, that lets copies the line unchanged into the pull request, and which checks lets makes. The README's *Write a backlog provider plugin* section SHALL say the same, and the `readItem` of its example plugin SHALL return a `reference`, so a plugin copied from the example passes the check.

#### Scenario: A plugin written before the reference
- **WHEN** a plugin's `readItem` returns an item that is valid in every other field and has no `reference`, and a user runs `lets backlog item ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names the module, `readItem` and `reference`, and the exit code is 1

#### Scenario: Another command that reads the item
- **WHEN** a plugin's `readItem` returns an item with no `reference`, and a user runs `lets backlog waves --only ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names `readItem` and `reference`, and the exit code is 1

#### Scenario: A reference with a line break
- **WHEN** a plugin's `readItem` returns an item whose `reference` is `"Refs ACME-12\nmore"`, and a user runs `lets backlog item ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names `reference`, and the exit code is 1

#### Scenario: An empty reference
- **WHEN** a plugin's `readItem` returns an item whose `reference` is `""`, and a user runs `lets backlog item ACME-12`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that names `reference`, and the exit code is 1

#### Scenario: The file declares the reference
- **WHEN** a reader reads `types/backlog-provider.d.ts`
- **THEN** the `Item` type declares `reference: string` with no `?`, and its comment says that lets copies the line unchanged into the pull request

#### Scenario: The README's example gives a reference
- **WHEN** a reader reads the example plugin in the README's *Write a backlog provider plugin* section
- **THEN** the line that defines `readItem` names `reference`
