<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## MODIFIED Requirements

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

### Requirement: The release ships a declaration file for plugin authors
The release tarball SHALL hold `types/backlog-provider.d.ts`, a TypeScript declaration file that declares the default export a plugin gives, with `apiVersion: 1`, and the adapter and every shape its methods take and return, such as candidates, items and claims. The file SHALL import nothing, so an author can copy it alone into a plugin's repository. It SHALL declare the error codes a plugin may throw, the `projects` a `several-backlogs` error carries, and the `execFile` lets gives `create`. It SHALL type each `state` as `'OPEN' | 'CLOSED'`. Its comments SHALL name the checks lets makes at run time that the types cannot express: a `description` that is not empty, keys that are not empty, have no white space at either end and hold no comma and no NUL character, claim IDs that are unique safe integers, and the meaning of `free`, `mine` and `blockers`. Its comments SHALL say how a plugin reports each failure with the error codes it declares, and SHALL name no class of lets's own, which a plugin cannot import. For `complete`, they SHALL show both cases: an error with a `code` when the read of whether the item is done fails, and a plain `Error` when the close fails. They SHALL say that a write that timed out throws an error whose message says the write may have happened. They SHALL mark the two comment methods, `readThread` and `postComment`, as optional, say that a plugin gives both or neither, and say that `readThread` returns every comment, oldest first, and throws an error with the code `backend-failed` when it cannot show it read every comment. They SHALL say that a plugin leaves both out only when its backend keeps no comments, because without them `lets-go` reads every issue as having no comments. They SHALL say that `association` decides whose reply marks a thread read: a plugin gives `OWNER`, `MEMBER` or `COLLABORATOR` only to an author who may shape the backlog's items, as a GitHub collaborator with write access may, and `NONE` to an author who may only file items or comment, and to a deleted account. They SHALL give the form of a timestamp that lets checks. They SHALL declare the optional `name` and `settings` fields on the default export, the four setting types and an optional third parameter of `create`, the settings in effect, which lets always passes. The parameter SHALL be optional, so a plugin's own code that calls `create` with two arguments keeps type-checking. Their comments SHALL say that a plugin with settings must declare a `name`, which names lets refuses, that its settings live under `backlog.<name>` in the lets config, that a setting with no `default` is required, that a `secret` setting holds the name of an environment variable whose value lets passes to `create` and never prints, that a plugin must never print or log that value, or return it in any field of an adapter method's result, and that `parseKey` and `compareKeys` receive no settings. They SHALL declare `compareKeys` on the default export, and `listParents`, `listIssues`, `markDiscoveryParent` and `closeNotPlanned` on the adapter, all as required. For `compareKeys`, they SHALL say that it orders two keys from the keys alone, returns zero only for the same key, gives a total order that does not change between calls, and, like `parseKey`, does no backend work and writes nothing to stdout, and that lets orders keys only through it. They SHALL say that the discovery-parent mark is what makes an item a discovery parent, that the plugin stores it in its backend's own way, such as a label or a front-matter tag, that `markDiscoveryParent` changes nothing on an item that carries the mark already, that `listParents` returns every open item that carries the mark and no other, whatever its body holds, and that `listParents` and `listIssues` each throw an error with the code `backend-failed` when they cannot show they read every issue. For `closeNotPlanned`, they SHALL say that the plugin records the reason where its backend keeps the reason for a close, that it writes nothing when the item is closed already, and that it fails in the two ways `complete` does. The README's *Write a backlog provider plugin* section SHALL say the same.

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
