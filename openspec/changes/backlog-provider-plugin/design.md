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
  aefbf523 and 48852ebb.
- Node resolves an ESM-only package from a chosen folder with
  `import.meta.resolve(name, parentUrl)`. `createRequire(...).resolve`
  fails on such a package with `ERR_PACKAGE_PATH_NOT_EXPORTED`. This was
  checked on Node 24, and lets needs Node 26.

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
- Carrying extra error fields from a plugin, such as the `projects` of
  `several-backlogs`. A plugin's error gives a `code` and a message
  only.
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
  method it runs, as the `gh` stand-in does.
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
- A package is `import.meta.resolve(value, pathToFileURL(configFile))`.
  Node then searches `node_modules` from `base` upward, with the
  `import` condition, as it would for an `import` in a module there.
- *Alternative:* `createRequire(configFile).resolve(value)`. Rejected:
  it uses the `require` condition, so an ESM-only package fails.

### 4. Io gains two methods for modules

`Io` gains `resolveModule(specifier, parentPath): string | null` and
`importModule(url): Promise<unknown>`. `realIo` implements them with
`import.meta.resolve` and `import()`. In-process tests can then give a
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
- **Keys:** every key is a string that is not empty and equals its own
  `trim()`. This covers candidates and their `blockers`, items,
  `blockedBy`, `parent`, `subIssues`, search and title results and a
  created issue (D3).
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

| Thrown | From a read, or `create` | From a write |
|---|---|---|
| An error whose `code` is `no-backlog`, `several-backlogs`, `backend-failed` or `not-found` | `BacklogError` with that code and the error's message | the same |
| Any other error | `BacklogError('backend-failed', "<module>: <method>: <message>")` | `WriteFailed(<message>)` |

The writes are `postClaim`, `deleteClaim`, `assignSelf`,
`unassignSelf`, `setStatus`, `complete`, `createIssue`, `editIssue`,
`addToBacklog`, `setField`, `setParent` and `addBlockers`. A plugin's
`complete` that cannot read whether the item is done throws with
`code: 'backend-failed'`, matching what `adapter.ts` says.

The declaration file declares `PluginErrorCode`, the four codes. A
plugin throws `Object.assign(new Error(message), { code })`.
`unknown-backlog-provider` is not one of them: it is about the config,
not the backend.

- *Alternative:* pass `BacklogError` and `WriteFailed` to `create`.
  Rejected: it changes `create`'s signature away from the `Provider`
  that D1 names. Also, a `code` property is how Node's own errors work.

### 8. A plugin's `execFile` always runs the command in a process group

`pluginExec(io)` returns `execFile(cmd, args, options)` that calls
`io.execFile` with `group: true`. `timeoutMs` is the plugin's when it is
a positive finite number, and `60_000` otherwise, matching
`READ_TIMEOUT_MS`. It passes `cwd`, `env`, `input` and `maxBytes`, and
drops anything else, such as `killSignal`, which a group stop does not
use.

`io.ts` takes the `group` option and `execInGroup` from 1a682350 (the
`ExecOptions` hunk only), aefbf523 and 48852ebb, with their
`tests/lets/io.test.ts` cases. It does not take the provider-file tests
(D4).

### 9. The declaration file is the source of the shared types

`lets/types/backlog-provider.d.ts` declares `Provider` (with
`apiVersion: 1`), `Adapter`, `Candidate`, `Item`, `Ref`, `Related`,
`Named`, `NewIssue`, `CreatePart`, `Field`, `Status`, `Backlog`,
`Claim`, `ExecFile`, `ExecOptions`, `ExecResult` and `PluginErrorCode`.
It imports nothing and uses no `NodeJS` namespace: a signal is a
`string`. The comments that explain `free`, `mine`, `blockers` and each
method move from `adapter.ts` into this file, because plugin authors
read it.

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
line. It then runs the bundled `lets backlog key ACME-1` against a tiny
plugin, once by path and once as a package. This proves that the bundle
keeps `import.meta.resolve` and `import()` working, which the source
tests cannot show. The release workflow tars the whole `dist` folder,
so the file reaches the tarball with no workflow change.

### 11. Help and messages name the forms a value can take

`SETTING` in `commands.ts` says that `backlog.provider` is a shipped
name, a path starting with `./` or `../` relative to the lets config
file, or a package name. The unknown-name message for a value that
names no package becomes: `<file> sets backlog.provider to 'jria'. No
backlog provider ships with that name, and no package 'jria' can be
found from <folder>. The backlog providers this release ships: github.`
It keeps the existing scenario's three names.

## Risks / Trade-offs

- [A committed `.lets/config.yaml` runs repository code on every
  `lets backlog` command, `--help` included] → The README warns, as D11
  decided. The repository's own scripts already carry the same risk.
  Lets imports nothing unless the value names a plugin.
- [esbuild rewrites `import.meta.resolve` or a dynamic `import()` in
  the bundle] → The `dist` check runs a plugin through the bundled
  `lets` (Decision 10).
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
that name first, so the message changes. Rollback is a revert of the
change: plugins stop loading, and a config that names one fails with
`unknown-backlog-provider`, as it did before.

## Open Questions

- The exact first line of the import error to quote, when Node's
  message spans several lines. This is wording only: the tests assert
  that the message names the module and holds the thrown message.
