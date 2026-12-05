<!-- Plain language: Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

Lets ships one backlog provider, GitHub. A team whose backlog is
elsewhere, such as Jira Data Center, cannot use `lets backlog` until a
lets release adds that provider. #136 already put every provider behind
the small `Provider` interface and the `PROVIDERS` registry. This change
opens that registry to a module the team writes itself, so a new backlog
needs no lets release (D2).

Closed PR #369 tried a YAML file of command templates instead. Its plan
review showed how much of the adapter contract a file author had to get
right by hand. A typed module gets most of that from the type check, and
lets checks the rest at run time (D3).

## What Changes

- `backlog.provider` can name a **backlog provider plugin**: a module
  whose default export is a `Provider` with an `apiVersion` (D1, D12).
  Lets reads the value in this order (D9):
  - a name lets ships, such as `github`, always wins;
  - a value that starts with `./` or `../` is a file path, relative to
    the folder of the lets config file that set it (D10);
  - anything else is an npm package name, `@scope/name` included, found
    as Node would find an `import` of it from that folder, with no Node
    flag. Lets never installs a package (D10, D15).
- Lets loads the plugin for every `lets backlog` command, `--help`
  included. Loading it and its `parseKey` must do no backend work and
  write nothing to stdout (D20).
- Lets checks a plugin before it runs any backend command: that the
  module loads, that its default export is a valid `Provider`, and that
  lets supports its `apiVersion`, which is `1` for now. A plugin that
  fails is `error: unknown-backlog-provider`, and the message names the
  module and the fault (D13). A usage error still exits 2, and
  `lets backlog --help` exits 0 and prints the problem (D26, D32).
- Lets checks what a plugin's adapter returns before policy uses it:
  claim IDs are unique safe integers, keys are not empty, have no
  white space at either end and hold no comma and no NUL character,
  each `state` is `OPEN` or `CLOSED`, and `blockers` keeps the meaning
  `adapter.ts` gives it. A result that fails is `error: backend-failed`
  (D3, D13, D18, D25, D34). Lets keeps only the
  fields the declaration file gives, so a plugin's extra field never
  reaches the output (D19).
- What a plugin throws becomes lets's own result. Every error from a
  write is a failed write, as with the GitHub adapter, except a coded
  error from `complete`, which means its read failed (D17). The
  declaration file and the README show `complete`'s two cases (D27).
- A plugin's `several-backlogs` error carries the `projects` list that
  `lets-shape` and `lets-go` show the user, checked as other results
  are (D30). A plugin says in its message when a write that timed out
  may have happened (D33).
- The declaration file and the README state what `claims` must return,
  which lets cannot check from one answer. A plugin that keeps these
  rules, and whose `assignees` read is current, never lets two sessions
  both win a claim (D16, D31). How `assignees` and `assignSelf` behave
  when two sessions race is left to the plugin's author (D23, D24).
- On Linux and macOS, each command a plugin runs through lets runs in
  a process group of its own, with a deadline from 1 to 2147483647 ms,
  or 60 seconds. At the deadline or an output limit, lets stops the
  whole group, not only the command. When the command exits, lets
  stops whatever it left running in its group (D29). This takes the
  two `lets/src/io.ts` fixes from #369 and their tests (D4, D21).
- The release tarball holds a TypeScript declaration file,
  `types/backlog-provider.d.ts`, for `Provider`, `Adapter` and the
  shapes they return. A fake plugin in `tests/` is written against that
  same file (D5, D14).
- The README says how to write a plugin, where to copy the declaration
  file from, and that a plugin which calls a web API itself owns its own
  timeouts. It gives a minimal example, from the copied declaration
  file to the JavaScript entry Node imports, and says a path plugin may
  be a `.ts` file while a package plugin publishes JavaScript (D22). It warns that lets runs a plugin with your rights, like any
  script in the repository, and needs no opt-in (D6, D11).
- An unknown name such as `jria` is now read as a package name. It
  still fails with `unknown-backlog-provider`, and the message still
  names the value, the file and the providers lets ships. A value lets
  used to reject, such as `jira`, may now load an installed package of
  that name and run its code before lets checks what it exports. The
  README warns of this (D36).

Out of scope (D7): provider settings and their overrides (#384), the
Jira Data Center plugin itself, and mirroring one backlog into another.

## Capabilities

### New Capabilities

- `backlog-provider-plugins`: how lets finds, loads and checks a backlog
  provider plugin, what it checks in the plugin adapter's results, how
  the plugin's commands run, and the declaration file the release ships
  for plugin authors.

### Modified Capabilities

- `lets-backlog`: the requirement *The lets config selects the backlog
  provider* changes. `backlog.provider` may now name a plugin by a path
  or a package as well as a shipped name. A shipped name wins. The help
  names a plugin in use.

## Impact

- **Code:** `lets/src/backlog/config.ts` (selection), a new
  `lets/src/backlog/plugin.ts` (loading, module checks, result checks
  and the plugin's `execFile`), `lets/src/backlog/adapter.ts` (takes
  its shared types from the declaration file),
  `lets/src/backlog/commands.ts` (help text), `lets/src/io.ts` (the
  process-group option).
- **Release:** a new `lets/types/backlog-provider.d.ts`; `flake.nix`
  copies it into the release folder at `types/backlog-provider.d.ts`,
  and its dist check looks for it. `tsconfig.json` includes it.
- **Tests:** `tests/lets/io.test.ts` (the process-group cases from
  #369), and new plugin tests with a fake plugin written against the
  declaration file.
- **Docs:** `README.md`; an ADR that settles what ADR-021 left open,
  loading an adapter from outside lets.
- **Security:** a plugin named in a repository's committed
  `.lets/config.yaml` runs as code with the rights of whoever runs
  `lets backlog`. The README says so (D11).
- **Dependencies:** none new. Lets finds a package with Node's own
  `module.registerHooks` and loads a plugin with dynamic `import()`.
