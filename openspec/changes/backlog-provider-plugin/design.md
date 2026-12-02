<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- `lets/src/backlog/providers.ts` holds `PROVIDERS`, the providers this
  release ships: today only `github`. Each `Provider` has a
  `description`, a `parseKey` and a `create(io, cwd)` that returns an
  `Adapter`.
- `lets/src/backlog/config.ts` `selectProvider` reads `backlog.provider`
  from the merged lets config. `fileOf('backlog.provider')` gives the
  file that set it. A name not in `PROVIDERS` is
  `unknown-backlog-provider`.
- `lets/src/backlog/commands.ts` `run` selects the provider before it
  parses the command, so the help can name it. A selection error waits
  until a command has parsed, so a usage error still exits 2. All
  backend work is inside one `try` that turns a `BacklogError` into
  `{ error, message }` and exit 1.
- `lets/src/backlog/policy.ts` trusts the adapter's results. It relies
  on claim IDs being unique numbers it can compare with `<`, and on
  the meaning of `free`, `mine` and `blockers` in `adapter.ts`. It tells
  a failed write from a read failure by `instanceof WriteFailed` and
  `instanceof BacklogError`.
- Lets ships as one esbuild bundle with no `node_modules`. A plugin
  cannot import lets's classes: a bundle exports nothing, and two
  copies of a class never pass `instanceof`.
- `lets/src/io.ts` `execFile` stops only the program at a deadline, not
  the children it started. Branch `config-backlog-adapter` (closed PR
  #369) holds the fix: the `group` option in 1a682350 (its type only),
  aefbf523 and 48852ebb. That fix stops the group only at the deadline
  or an output limit. `execInGroup` settles, and clears its timer, when
  the direct child's `close` event fires (`48852ebb:lets/src/io.ts:211-222`).
  A worker whose output is redirected does not hold that event back, so
  it can outlive the command and the deadline.
- On Node 26, `import.meta.resolve(name, parentUrl)` ignores
  `parentUrl` unless Node runs with `--experimental-import-meta-resolve`,
  and no launcher of lets passes that flag: `lets/bin/lets`, the
  `makeWrapper` in `flake.nix` and the `dist` check. A resolve hook
  registered with `module.registerHooks` can set `parentURL` for one
  specifier, and it needs no flag. On Node 26.13.1 it found an
  import-only package under the folder of a config file, and the same
  lookup without the hook did not. `createRequire(...).resolve` fails on
  such a package with `ERR_PACKAGE_PATH_NOT_EXPORTED`.
- `policy.ts` and `commands.ts` compare a state with `'OPEN'`
  (`policy.ts:50`, `commands.ts:219`), and spread the adapter's objects
  into the output (`policy.ts:52`, `policy.ts:250`).
- `BacklogError` carries extra fields that `run` prints beside `error`
  and `message` (`adapter.ts:143-151`, `commands.ts:342`). The GitHub
  adapter's `several-backlogs` carries `projects`, a list of
  `{ title, url }` (`github.ts:108-110`), which the help promises
  (`commands.ts:74-75`) and from which `lets-shape` and `lets-go` list
  each Project for the user.
- `policy.ts` returns `result: failed` for a write only when the write
  throws `WriteFailed`. The GitHub adapter turns every failure inside a
  write, its inner reads included, into `WriteFailed`
  (`github.ts:84-89`, `github.ts:151-158`). The one exception is
  `complete`: a failed read of whether the item is done is a
  `BacklogError`.

## Goals / Non-Goals

**Goals:**

- One module, `lets/src/backlog/plugin.ts`, owns everything a plugin
  adds: naming, finding, loading, checking the module, checking results,
  translating errors and the plugin's `execFile`.
- `PROVIDERS`, `policy.ts` and the GitHub adapter do not change
  behavior. A plugin's adapter, once wrapped, is just another `Adapter`.
- One source of truth for the plugin contract: the declaration file is
  where lets's own shared types come from too, so the two cannot drift.

**Non-Goals:**

- Running the GitHub adapter through the result checks. It ships with
  lets and its own tests cover it.
- Moving `gh` calls to the process-group `execFile`. Only a plugin's
  commands use it in this change.
- Carrying any extra field of a plugin's error other than the
  `projects` of `several-backlogs` (Decision 7).
- Caching, sandboxing or signing a plugin (D11).

## Test Seams

- **Primary test seam:** the black-box backlog suite in
  `tests/backlog/`, which runs `lets/bin/lets backlog …` as a program.
  Its `backlog(t, rows, { config, repoConfig, files })` helper already
  writes the user's and the repository's lets config and any repository
  file. A new `tests/backlog/plugin.test.ts` copies a fake plugin into
  the test repository, as a path or as a package under `node_modules`,
  names it in the lets config, and asserts stdout and the exit code.
  The fake plugin, `tests/backlog/fixtures/fake-plugin.ts`, imports its
  types only from `lets/types/backlog-provider.d.ts`. It reads what to
  return, faults included, from a JSON file beside it, and logs each
  method it runs, as the `gh` stand-in does. It logs its load and each
  `parseKey` call apart from the adapter's calls, so a test can tell
  load, `parseKey` and backend work apart. Two sessions that share its
  JSON file share its backlog, so a claim race runs through it. It saves
  that file one write at a time, under a lock, so two sessions never
  lose each other's writes. When its JSON asks, it holds each session
  after its `assignees` read until a test lets it go, as the `gh`
  stand-in's `held` and `open` do in `tests/backlog/race.test.ts:33-38`.
  When
  its JSON asks, it adds fields the declaration file does not give,
  such as a `bigint`, which JSON alone cannot hold.
- **The fixture runs as JavaScript.** Node refuses to strip types from
  a file under `node_modules` (`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`).
  So the tests copy the fixture as JavaScript, stripped with Node's
  `module.stripTypeScriptTypes` at copy time, both as a path and as a
  package. `tsc --noEmit` type checks the `.ts` source. The package is
  import-only: its `package.json` exports it under the `import`
  condition alone. It sits only under the folder of the lets config
  that names it, so lets can find it from nowhere else.
- **Existing seams reused:** `tests/lets/io.test.ts` for the process
  group, with the cases from #369. The `dist` check in `flake.nix` for
  the declaration file in the release folder, and for one plugin run
  through the bundled `lets`. `tsc --noEmit`, through `pnpm test`, type
  checks the fake plugin against the declaration file.

## Scrutiny Tier & Blast Radius

- **Tier:** high. The change adds a public contract, `apiVersion: 1`,
  that outside code builds against. It also runs code that a repository
  commits, with the rights of whoever runs `lets backlog`.
- **Blast radius:** `lets backlog` provider selection and every
  `lets backlog` command when a plugin is named; `lets/src/io.ts`
  `execFile` when `group` is set; the release folder, which gains
  `types/`. GitHub users see a different message only for an unknown
  name, which now also tries a package of that name.

## Decisions

### 1. A plugin is an ES module that lets imports in its own process

Lets loads the module with dynamic `import()` and calls it directly.
This settles what ADR-021 left open. It gets an ADR: it is the public
extension point, and costly to reverse.

- *Alternatives:* a YAML file of command templates (closed PR #369),
  where the plan review found too much contract left to the author; a
  separate program speaking JSON (ADR-021, Alternative 4), which needs a
  protocol, supervision and a conformance kit; an agent that runs a
  provider definition (ADR-015), which lets cannot check.

### 2. Classify the value in a fixed order: a shipped name, then a path, then a package

`resolvePlugin(value, configFile)` in `plugin.ts` runs only when
`Object.hasOwn(PROVIDERS, value)` is false, so a shipped name always
wins (D9). A value that starts with `./` or `../` is a path. Any other
value must match npm's package name rule, `@scope/name` included, at
most 214 characters:

```
^(?:@[a-z0-9-~][a-z0-9-._~]*/)?[a-z0-9-~][a-z0-9-._~]*$
```

Anything else is refused before any module loads: an absolute path, a
`file:` URL, `node:fs`, a Windows path with `\`, or a package subpath
such as `lets-jira/provider`.

- *Why the strict rule:* `import.meta.resolve` would accept an absolute
  path, a URL or a Node built-in as is. D10 rejected absolute paths, and
  a built-in is never a plugin.

### 3. Find a path or a package from the folder of the lets config file that set it

The base is `dirname(fileOf('backlog.provider'))`: `.lets/` for the
repository's lets config, the lets config folder for the user's (D10).

- A path is `resolve(base, value)`. Lets checks it exists with
  `io.exists` first, so the message can say "no file at <path>".
- A package is found through a one-off resolve hook. Lets registers a
  hook with `module.registerHooks` whose `resolve` passes
  `parentURL: pathToFileURL(configFile)` for that one specifier and
  leaves every other specifier alone. It calls `import.meta.resolve(value)`,
  then deregisters the hook in a `finally`. Node then searches
  `node_modules` from `base` upward, with the `import` condition, as it
  would for an `import` in a module there. This works with no Node flag,
  through every launcher.
- *Alternative:* `import.meta.resolve(value, parentURL)`. Rejected: Node
  26 ignores the second argument without
  `--experimental-import-meta-resolve`, so lets would look from its own
  folder instead.
- *Alternative:* `createRequire(configFile).resolve(value)`. Rejected:
  it uses the `require` condition, so an ESM-only package fails.

### 4. Io gains two methods for modules

`Io` gains `resolveModule(specifier, parentPath): string | null` and
`importModule(url): Promise<unknown>`. `realIo` implements them with
the resolve hook of Decision 3 and `import()`. In-process tests can then give a
module without touching the file system, as they give a fake
`execFile`. Each import error is caught and becomes
`unknown-backlog-provider`, naming the module and quoting the error's
first line.

### 5. Check the default export, then wrap the provider

`checkPluginExport(value, module)` checks, in order: an object; `apiVersion`
is in `SUPPORTED_API_VERSIONS`, which is `[1]`, with `===`, so `"1"`
fails; `description` is a string that is not empty; `parseKey` and
`create` are functions. The first fault is the message (D12, D13).

It returns a `Provider` whose `parseKey` and `create` are wrapped:

- `parseKey` checks the result is `null` or `{ key, label }` with two
  strings, and the key passes the key check (Decision 6). A fault, or a
  throw, is `backend-failed`. D13 names only the adapter's results for
  `backend-failed`. `parseKey` is plugin code that runs at run time,
  after the module checks passed, so its faults go the same way.
- `create(io, cwd)` gets the plugin `execFile` (Decision 8), not lets's
  own `io`. Its result goes through `checkedAdapter` (Decision 6), and
  its errors through `translateError` (Decision 7).

`Selection.name` is the value as written, such as `./jira.mjs`, so the
help and the messages name the plugin as the user wrote it.

### 6. `checkedAdapter` checks each result before policy sees it

`checkedAdapter(adapter, module)` returns an `Adapter` whose every
method calls the plugin's, then checks the result:

- **Shape:** each field the declaration file gives, by type: strings,
  `string | null`, booleans, arrays and nested objects. `created` is a
  string. `createIssue`'s `set` holds only `CreatePart` values. A
  missing method on the adapter is found when `create` returns, not
  when a command first calls it.
- **States:** an item's `state`, and the `state` of each entry of its
  `blockedBy` and `subIssues`, is `'OPEN'` or `'CLOSED'`. Any other
  value, such as `'Open'`, would count as closed in `waves` and `item`,
  so it is a fault.
- **Plain values:** the layer builds each result anew from the declared
  fields only, nested objects included, and drops every other field. A
  plugin's extra field, such as a `bigint` that `JSON.stringify` cannot
  print, or a `result` in what `createIssue` returns, never reaches
  `policy.ts` or the output.
- **Keys:** every key is a string that is not empty, equals its own
  `trim()`, and holds no comma and no NUL character (`\0`). This covers candidates and their
  `blockers`, items, `blockedBy`, `parent`, `subIssues`, search and
  title results and a created issue (D3). `keyList` in `commands.ts`
  splits `--only` and `--blocked-by` at each comma, and assumes no
  backlog provider's key holds one (`commands.ts:113-117`). Without the
  comma check, a plugin's key `OPS,42` would work with `item` but split
  in two in `waves --only`, which breaks ADR-025's promise that a key
  can be passed back as it came (D25). A NUL character breaks the same
  promise for any command, because a process argument cannot hold one
  (D34).
- **Claims:** each `id` is `Number.isSafeInteger`, no two share an
  `id` in one answer, and `login` and `token` are strings (D3).
- **Blockers:** the rules the spec lists, checked against the
  `listCandidates` options of that call (D3).

The message names the module, the method and the fault, such as
`./jira.mjs: listCandidates returned a candidate whose key is "": a
key must not be empty.` Each check is a small pure function, so the
fake plugin tests drive each one once and the rest stay in the code.

- *Alternative:* check inside `policy.ts`. Rejected: policy would then
  need to know which adapter it has, and GitHub would pay for checks it
  does not need.

### 7. A plugin signals an error with a `code` property

`translateError(error, kind)` maps what a plugin throws:

| Thrown | From a read, or `create` | From `complete` | From any other write |
|---|---|---|---|
| An error whose `code` is `no-backlog`, `several-backlogs`, `backend-failed` or `not-found` | `BacklogError` with that code and the error's message | the same | `WriteFailed(<message>)` |
| Any other error | `BacklogError('backend-failed', "<module>: <method>: <message>")` | `WriteFailed(<message>)` | `WriteFailed(<message>)` |

The writes are `postClaim`, `deleteClaim`, `assignSelf`,
`unassignSelf`, `setStatus`, `complete`, `createIssue`, `editIssue`,
`addToBacklog`, `setField`, `setParent` and `addBlockers`. Every error a
write throws is a failed write, with a code or without, as the GitHub
adapter does: a write's own inner reads fail the write
(`github.ts:151-158`). So a plugin whose `setStatus` throws
`code: 'backend-failed'` after the claim is posted gives `claim`'s
`result: failed`, `write: status` and the claim token, with exit 0, as
the main spec requires.

`complete` is the one exception, matching what `adapter.ts` says. A
coded error from it means its read of whether the item is done failed,
so it stays a `BacklogError` with that code: `complete` writes nothing
and exits 1. Any other error from `complete` is a failed write.

The declaration file declares `PluginErrorCode`, the four codes. A
plugin throws `Object.assign(new Error(message), { code })`.
`unknown-backlog-provider` is not one of them: it is about the config,
not the backend.

A `several-backlogs` error also carries `projects`, a list of
`{ title: string; url: string }`, declared in the declaration file
(D30). `translateError` checks it as `checkedAdapter` checks a result:
an array of objects, each with a string `title` and a string `url`. It
rebuilds each entry from those two fields and passes the list as the
`BacklogError`'s extra, so `run` prints it as it prints GitHub's. A
missing or bad `projects` is `backend-failed`, naming the module and
`projects`. No other field of a plugin's error reaches the output. A
black-box test runs `lets backlog where` and asserts the whole stdout.

A write that times out may still have happened. Lets passes a
plugin's message on as it is, so the declaration file and the README
tell authors to say so in the message, as GitHub's
`'timed out; the write may have happened'` does (`github.ts:15`,
`github.ts:87-89`), and as the main spec requires for `complete`,
`create` and `edit` (D33). A test covers a close in `complete` that
times out.

A plugin author who reads "throw errors with a `code`" and applies it
to every failure would turn a failed close into a failed read, though
the close may have landed. So the declaration file, in its comments on
`complete`, and the README both show the two cases: throw an error with
a `code`, such as `backend-failed`, when the read of whether the item
is done fails; throw a plain `Error` when the close fails or times out
(D27). A test covers each case.

- *Alternative:* pass `BacklogError` and `WriteFailed` to `create`.
  Rejected: it changes `create`'s signature away from the `Provider`
  that D1 names. Also, a `code` property is how Node's own errors work.

### 8. A plugin's `execFile` always runs the command in a process group

`pluginExec(io)` returns `execFile(cmd, args, options)` that calls
`io.execFile` with `group: true`. `timeoutMs` is the plugin's when it is
a safe integer from 1 to 2_147_483_647, and `60_000` otherwise,
matching `READ_TIMEOUT_MS`. Node sets a timer above 2_147_483_647 ms to
1 ms, with only a `TimeoutOverflowWarning`, so a larger deadline would
end a command almost as soon as it starts.

When the command exits before the deadline, `execInGroup` stops every
process still in its group, with the same `stopGroup`, before it
settles (D29). Until then a worker the command started with its output
redirected, which does not hold back the `close` event, could run on
past the command and its deadline. `stopGroup` on a group with no
process left does nothing. The result keeps the command's own exit
code and output. A process that leaves the group, such as one that
calls `setsid`, is outside the guarantee, and the README says so. A
new `tests/lets/io.test.ts` case starts a helper that starts a worker
with its output redirected and exits; the worker would write a file 2
seconds later, and the test asserts the file is never written.

The guarantee covers Linux and macOS, the platforms `flake.nix` builds
lets for. Lets makes no promise for Windows: the Windows branch of
`execInGroup` in aefbf523 comes along with the rest, but no test covers
it. It passes `cwd`, `env`, `input` and `maxBytes`, and
drops anything else, such as `killSignal`, which a group stop does not
use.

`io.ts` takes the `group` option and `execInGroup` from 1a682350 (the
`ExecOptions` hunk only), aefbf523 and 48852ebb, with their
`tests/lets/io.test.ts` cases, and adds the stop on exit above. It does
not take the provider-file tests (D4).

### 9. The declaration file is the source of the shared types

`lets/types/backlog-provider.d.ts` declares `Provider` (with
`apiVersion: 1`), `Adapter`, `Candidate`, `Item`, `Ref`, `Related`,
`Named`, `NewIssue`, `CreatePart`, `Field`, `Status`, `Backlog`,
`Claim`, `ExecFile`, `ExecOptions`, `ExecResult` and `PluginErrorCode`.
It imports nothing and uses no `NodeJS` namespace: a signal is a
`string`. The comments that explain `free`, `mine`, `blockers` and each
method move from `adapter.ts` into this file, because plugin authors
read it. They are rewritten as they move, so they name no class of
lets's own: `adapter.ts:102-111` say a write "throws WriteFailed" and
a failed read "throws BacklogError", which a plugin cannot import. The
moved comments say which errors to throw in terms of `PluginErrorCode`
and a plain `Error`, as Decision 7 gives (D27). The file types `Item.state`, and the `state` of each
`blockedBy` and `subIssues` entry, as `'OPEN' | 'CLOSED'`. gh prints
those two values, so the GitHub adapter's casts in `github.ts` keep
working.

The file's comments also state the rules the types cannot, which
Decisions 12 and 13 give: what `claims` must return, and what a plugin
may do at load and in `parseKey`. They also name the run-time checks a
plugin that type-checks can still fail, starting with a `description`
that is not empty.

`lets/src/backlog/adapter.ts` re-exports the shared types with
`export type { … } from '../../types/backlog-provider.d.ts'` and keeps
`ErrorCode`, `BacklogError` and `WriteFailed`. The internal `Provider`
in `providers.ts` keeps no `apiVersion`, because a shipped provider
needs none. `tsconfig.json` includes `lets/types`. Node strips a
type-only re-export at run time, which was checked on Node 24. esbuild
drops it as well.

- *Alternative:* write the `.d.ts` by hand beside the internal types,
  and add a type test that the two match. Rejected: two copies of the
  comments drift even when the types match.
- *Alternative:* generate it with `tsc --emitDeclarationOnly`. Rejected:
  it would emit many files, with imports, for one contract.

### 10. The release folder carries the file at `types/backlog-provider.d.ts`

In `flake.nix`, `dist` installs `${./lets/types/backlog-provider.d.ts}`
to `$out/types/backlog-provider.d.ts` with mode 644. The `dist` check
asserts the file is there and has no `import` and no `/// <reference`
line. It then runs the bundled `lets backlog key ACME-1` against the
fake plugin, stripped to JavaScript as the tests strip it, once by path
and once as an import-only package that sits only under the folder of
the lets config that names it. This proves that the bundle keeps the
resolve hook, `import.meta.resolve` and `import()` working, which the
source tests cannot show. The release workflow tars the whole `dist` folder,
so the file reaches the tarball with no workflow change.

### 11. Help and messages name the forms a value can take

`SETTING` in `commands.ts` says that `backlog.provider` is a shipped
name, a path starting with `./` or `../` relative to the lets config
file, or a package name. The unknown-name message for a value that
names no package becomes: `<file> sets backlog.provider to 'jria'. No
backlog provider ships with that name, and no package 'jria' can be
found from <folder>. The backlog providers this release ships: github.`
It keeps the existing scenario's three names.

### 12. Lets loads the plugin for every `lets backlog` command

`run` in `commands.ts` selects the provider before it parses the
command, so the help can name it (`commands.ts:140-150`). Selecting a
plugin loads it. So every `lets backlog` command loads the plugin:
`--help`, `key` and a call that fails to parse included.

A plugin that cannot be used keeps the exit codes `run` already gives a
selection error (D26). `run` keeps the error until a command has
parsed (`commands.ts:140-150`). A parse error then returns 2 with
nothing on stdout (`commands.ts:309-315`). `lets backlog --help` prints
the problem in the help, through `backlogHelp`, and exits 0
(`commands.ts:95-98`). Only the group's help carries that line
(`commands.ts:167`), as it does today for a lets config lets cannot
read. A subcommand's help, such as `lets backlog ready --help`, still
exits 0, without the line (D32).
Only a command whose arguments parse returns `unknown-backlog-provider`
and exit 1. The spec says so, and task 2.3 tests the usage error, the
group's help and a subcommand's help with a plugin that throws at load. No code in `run` changes for
this.

Lets cannot
stop a module's top-level code, so the contract states the rules
instead. The declaration file and the README say that loading the
module and `parseKey` do no backend work and write nothing to stdout,
and that a plugin writes its diagnostics to stderr. A black-box test
asserts the whole stdout of `key` and `--help`, and reads the fake
plugin's log to show that `key` loaded it and called `parseKey`, and
called nothing else.

- *Alternative:* select the provider after parsing. Rejected: the help
  could no longer name the provider in use, which the main spec
  requires.

### 13. What `claims` must return under `apiVersion` 1

Lets elects the lowest claim ID among the claims it reads
(`policy.ts:95-98`). That is safe only when each read sees every claim
posted before it. The GitHub adapter reads every comment page
(`github.ts:251-264`). Lets cannot check this of a plugin from one
answer, so the declaration file, as doc comments on `claims`, and the
README's plugin section state the `apiVersion` 1 rules:

- `claims` returns every active claim on the item, by any user,
  including one posted a moment before.
- IDs rise in the order the backend accepted the posts.
- A read that cannot show it saw every claim, such as a cached,
  paged or filtered read, throws an error with `code: 'backend-failed'`.

A black-box test runs two sessions, as two users, that claim one item
at once through the fake plugin, sharing its state. The fake plugin
holds both until both have read that nobody is assigned, so each goes
on to post a claim and the election decides (D31). Without the hold,
the second session could read the first's assignment and return
`taken` without posting (`policy.ts:84-87`), and the test would pass
with the election broken. The test asserts that both posted a claim,
that exactly one gets `result: claimed`, and that the other gets
`result: taken` naming the winner's login. A second test has `claims` throw
`code: 'backend-failed'` and asserts the error, exit 1 and no write.
No skill changes.

The promise that one session wins holds when the plugin keeps these
rules and its `assignees` read is current, the same condition the spec
states. The rules cover `claims` only. They say nothing of `assignees` or of
how `assignSelf` and `unassignSelf` treat other assignees, and the
two-session test does not check who stays assigned. A plugin whose
`assignees` read lags, or whose backend holds one assignee, such as
Jira, can still let two sessions win or leave the winner unassigned.
That is the plugin author's to handle, as the user decided (D23, D24).
GitHub's `assignees` read is current, and GitHub keeps every assignee.

## Risks / Trade-offs

- [A committed `.lets/config.yaml` runs repository code on every
  `lets backlog` command, `--help` included] → The README warns, as D11
  decided. The repository's own scripts already carry the same risk.
  Lets imports nothing unless the value names a plugin.
- [esbuild rewrites `import.meta.resolve` or a dynamic `import()` in
  the bundle] → The `dist` check runs a plugin through the bundled
  `lets` (Decision 10).
- [`module.registerHooks` changes in a later Node] → The black-box
  tests and the `dist` check both find an import-only package that only
  the config's folder can reach, so a change fails a check, not a user.
- [`module.stripTypeScriptTypes` is experimental and prints a warning]
  → Only the tests and the `dist` check use it, to copy the fixture.
  Lets itself never calls it.
- [A plugin's `claims` misses a claim posted a moment before, and two
  sessions both win] → Lets cannot see this. The declaration file and
  the README state the rules (Decision 13), and a read that cannot
  show it saw every claim throws `backend-failed`.
- [A plugin's `assignees` read lags, or its `assignSelf` replaces the
  one assignee, and two sessions win or the winner ends unassigned]
  → Accepted. The contract states no rule for these, and lets cannot
  see them; the plugin's author owns them (D23, D24, Decision 13).
- [A plugin's command starts a worker that leaves the process group,
  such as with `setsid`] → Lets cannot see it. The README says to run
  every helper's work inside the command, and the spec limits the
  guarantee to the group (Decision 8).
- [A plugin logs or connects while it loads, on every command]
  → The declaration file and the README forbid it (Decision 12).
- [`tsc` 7 refuses `export type … from '….d.ts'`] → The first task
  runs `pnpm test` straight after the move. Fall back to a hand-written
  file and a type equality test (Decision 9, first alternative) if it
  does.
- [A plugin that hangs in a web call blocks `lets backlog` forever] →
  The README says a plugin that calls a web API owns its own timeouts
  (D6). Lets only bounds commands run through its `execFile`.
- [A loaded plugin's module stays in memory for the process] → Each
  `lets backlog` command is its own process, so nothing outlives it.
- [The shape checks cost time on large candidate lists] → They are
  linear checks on data already in memory. A backlog read is network
  bound.
- [A future `apiVersion: 2` needs both versions side by side] → The
  check uses a list of supported versions, and the declaration file
  names its version in `Provider`, so a second file can sit beside it.

## Migration & Rollback

No data changes shape. A lets config that names `github` or nothing
behaves as before. A config that names an unknown value still fails
with `unknown-backlog-provider`. Lets now also looks for a package of
that name first, so the message changes. A value lets used to reject,
such as `jira`, may now load an installed package of that name and
run its top-level code, on every `lets backlog` command, `--help`
included, before lets checks what it exports. A repository that sets
such a value and has such a package installed runs that package's code
after the upgrade. The README warns of this in its upgrade note (D36). Rollback is a revert of the
change: plugins stop loading, and a config that names one fails with
`unknown-backlog-provider`, as it did before.

## Open Questions

- The exact first line of the import error to quote, when Node's
  message spans several lines. This is wording only: the tests assert
  that the message names the module and holds the thrown message.
