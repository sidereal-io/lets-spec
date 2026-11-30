## Context

`lets backlog` builds one adapter per run. `selectProvider` in
`lets/src/backlog/config.ts` reads `backlog.provider` from the merged lets
config, looks the name up in `PROVIDERS` (`providers.ts`), and returns a
`Selection`. `commands.ts` reads the selection before it parses the
command line, so the help can name the provider. It holds a selection
error until a command has parsed, so a usage error still exits 2. A
`Provider` has three parts: a `description` for the help, a `parseKey`
that runs no backend command, and a `create` that builds the `Adapter`.

The `Adapter` type in `adapter.ts` has 12 methods: six reads and six
writes. A read returns typed data or throws `BacklogError`. A write
returns nothing or throws `WriteFailed`. `complete` may also throw
`BacklogError`: `not-found` for a missing item, and `backend-failed`
when it cannot read whether the item is done, having written nothing.
`policy.ts` holds every shared rule and only calls those methods. The
GitHub adapter in `github.ts` shows the shape to copy: a runner around
`io.execFile` with a 60-second timeout, `read` that turns a failure into
`backend-failed` and a missing issue into `not-found`, and `write` that
turns a failure into `WriteFailed`, with `TIMED_OUT_WRITE` for a
timeout.

`io.execFile` in `lets/src/io.ts` stops a command at its timeout with
`child.kill`, which signals only the program it started. A child of
that program keeps running.

`mergeDocuments` in `lets/src/delegate/config.ts` gives `fileOf(key)`,
the lets config file that set the value in effect at a dotted key. That
is how lets resolves `backlog.file` against the file that set it (D6),
and names that file when the value is bad.

The black-box tests in `tests/backlog/` run `lets` as a program in a
temporary Git repository. `standIn` in `tests/support/lets.ts` puts a
stand-in program of any name on `PATH`, answering from a table or from
an answer function with state, and logging each call. The fixture stops
`lets` after 30 seconds, so a test of the 60-second limit cannot run
there. `tests/lets/backlog/commands.test.ts` already keeps the `gh`
timeout tests in process for that reason.

## Goals / Non-Goals

**Goals:**

- A `Provider` built from a backlog provider file, so `commands.ts` and
  `policy.ts` treat it like `github`.
- One checker that reads the whole file at load and names the file and
  the dotted key of the first fault (D8).
- One runner that turns a command's exit code and JSON output into the
  adapter's result or error, as `github.ts` does for `gh` (D14).
- A path reader small enough to need no dependency (D9).
- A timeout that stops a command and everything it started (D18).
- Two example files that the tests run as they ship (D10, D13).

**Non-Goals:**

- No change to `Adapter`, `policy.ts`, `waves.ts` or the JSON that
  `lets backlog` prints.
- No new error code. Every fault in the file is
  `unknown-backlog-provider`, as every other config fault already is.
- No sandbox for the commands: lets runs what the file names, as the
  user's own shell would (D7).
- No moving the GitHub adapter into a file.

## Test Seams

- **Primary test seam:** `lets backlog`, run as a program by the
  existing black-box fixture in `tests/backlog/`. Each test writes a
  lets config and a backlog provider file, puts a stand-in command on
  `PATH`, runs a `lets backlog` command, and reads its JSON, its exit
  code and the stand-in's call log.
- **In-process seam, for the time limit only:** `run(argv, deps)` from
  `lets/src/backlog/commands.ts`, with the fake `io` of
  `tests/lets/backlog/fixtures/fake-gh.ts`. Its `backlogDeps` gains a
  way to answer programs other than `gh`, so a test can serve a lets
  config and a backlog provider file from its `files`, return
  `timedOut` for one command, and read the options each command ran
  with. This is how the existing `gh` timeout tests work.
- **`realIo().execFile`, for stopping the process group:**
  `tests/lets/io.test.ts` already runs real processes with a short
  timeout. A new test there runs a script that starts a child, and
  checks that the child is stopped at the deadline.
- **Existing seams reused:** `tests/backlog/github.ts` (the `backlog`
  fixture, `json`, `fail`, the Project lookup rows and the stand-in
  issue with state) and `standIn` from `tests/support/lets.ts`. The
  GitHub example's test reuses the same stand-in `gh` rows that the
  built-in adapter's tests use, so it can compare the two outputs.

## Scrutiny Tier & Blast Radius

- **Tier:** high. The file format is a new, versioned contract that
  teams will write by hand. A committed lets config can now make lets
  run commands in every clone, which is a trust boundary (D7).
- **Blast radius:** `lets/src/backlog/` (`config.ts`, `providers.ts`,
  `commands.ts`, and two new modules), one new option in
  `lets/src/io.ts`, the help text, the README, and a new `examples/`
  folder. The GitHub path does not change: it does not pass the new
  option.

## Decisions

### 1. The file is a provider, not a fourth kind of thing

`selectProvider` gains one branch: when `backlog.provider` is `config`,
it reads `backlog.file`, resolves it with
`resolve(dirname(fileOf('backlog.file')), file)`, loads the file, and
returns a `Selection` whose `provider` comes from the file. `name` is
`config`. The provider's `description` is
`the backlog provider file <path>: <file's description>`, so the
existing help line reads naturally. `commands.ts` needs only the new
`SETTING` text. `config` is reserved: it never goes in `PROVIDERS`, and
the unknown-provider message lists it after the shipped names.

An absent or null `backlog.file` has no file of its own, so its message
names the file that set `provider`. A `backlog.file` that is set but is
not a non-empty string names `fileOf('backlog.file')`, the file that
holds the bad value, as *delegate-config* requires of every message.

Loading reads the file once and runs none of its commands, so `--help`
can name the file and its `description` with an empty call log.

*Alternatives:* a separate code path in `commands.ts` for file
providers, which would duplicate the deferred-error handling; or
registering each file under its own name (rejected by the user, D6).

When `backlog.provider` is not `config`, lets ignores `backlog.file`.
Leaf-by-leaf merging means a user's `backlog.file` can sit under a
repository's `provider: github`. Failing there would break that user in
every GitHub repository.

### 2. New modules: `provider-file.ts` and `output-paths.ts`

- `lets/src/backlog/provider-file.ts`: the `ProviderFile` type, `loadProviderFile(io, path)`
  (read, parse and check the whole file, or throw
  `unknown-backlog-provider` naming `<path>: <dotted key>`), `fileKeyParser(file)`,
  and `createFileAdapter(file, io, cwd)`.
- `lets/src/backlog/output-paths.ts`: the path grammar, the result shape
  of each read and of `complete`, the load-time check of an `output`
  against its shape, and `readOutput(shape, mapping, json)`, which
  returns typed data or the field at fault.

The checker is hand-written, as `checkConfig` in
`lets/src/delegate/config.ts` is. The repository has no schema library,
and a message must name the exact dotted key, which a hand-written
check does most simply. YAML is parsed with the `yaml` package lets
already uses, with the same options as `parseDocument`: unique keys,
and no custom tags.

### 3. The file format, version 1

```yaml
version: 1
description: a file-based backlog in backlog.json
key:
  pattern: '#?([1-9][0-9]*)'   # matches the whole text; group 1 is the key
  label: '#{key}'
primitives:
  list-candidates:
    command: [node, '{dir}/backlog.ts', '{dir}/backlog.json', list, '{blocked}', '{started}']
    output:
      list: items
      each: { key: key, label: label, title: title, url: url, kind: kind,
              priority: priority, size: size, status: status, free: free,
              mine: mine, blockers: blockers, created: created }
  read-item:
    command: [node, '{dir}/backlog.ts', '{dir}/backlog.json', item, '{key}']
    found: found                                # a path to a boolean
    output:
      key: item.key
      # …every Item field…
      assignees: item.assignees                 # a path to a list of strings
      blockedBy: { list: item.blockedBy, each: { key: key, label: label, title: title, url: url, state: state } }
      parent: { at: item.parent, as: { key: key, label: label, title: title, url: url, body: body } }
  assignees:
    command: [node, '{dir}/backlog.ts', '{dir}/backlog.json', assignees, '{key}']
    found: found
    output: assignees                           # a list of strings
  signed-in-login:
    command: [node, '{dir}/backlog.ts', '{dir}/backlog.json', login]
    output: login                               # a string
  assign-self:
    command: [node, '{dir}/backlog.ts', '{dir}/backlog.json', assign, '{key}']
  complete:
    command: [node, '{dir}/backlog.ts', '{dir}/backlog.json', complete, '{key}']
    output: { result: result, message: message }
  # …the other six primitives…
```

Primitive names are the adapter's method names in kebab case, as lets
config keys already are, such as `review-build`. Each entry holds
`command`; the six reads and `complete` add `output`; `read-item`,
`assignees` and `claims` add `found` (D14). The five other writes hold
`command` alone (D15).

The result of each primitive that has an `output` has a fixed shape that
lets knows: a list of candidates, an item, a list of refs, a list of
strings, a string, a list of claims, or `complete`'s outcome. lets
therefore never guesses which form a mapping uses, and the load check
can name the form a field needs:

| The result or field is | Its form in `output` |
|---|---|
| a string, number or boolean | a path |
| a list of strings | a path, or `{list, each}` with `each` a path |
| a list of objects | `{list, each}` with `each` a mapping |
| an object | a mapping, field by field |
| an object that may be null | `{at, as}` |

So `signed-in-login` and `assignees` take a path, `complete` takes a
mapping, and `list-candidates`, `search-titles` and `claims` take
`{list, each}`. Each claim's `id` must be a safe integer, and the IDs in
one `claims` result must differ: the election in `policy.ts` compares
them, and two IDs that JSON reads as one number would let two sessions
win, so lets treats either fault as `backend-failed`, as `github.ts`
already checks `Number.isSafeInteger`. That IDs grow in the order the
claims were posted is the command's promise, which the format page
states. `found` is a path, read from the same JSON as `output`,
but it sits beside `output` because it is not a field of the result: for
`assignees`, the result is a bare list, which has no room for it.

`complete` prints its outcome (D14). Its `result` is one of `completed`,
`already-done`, `not-found` and `backend-failed`; its `message` is a
string or null. lets turns `completed` and `already-done` into a normal
return, `not-found` into `BacklogError('not-found')`, and
`backend-failed` into `BacklogError('backend-failed', message)`, which
the main spec requires to mean nothing was written. Every other outcome
of `complete` is `WriteFailed`, because the command may have written
(Decision 6).

*Alternatives:* jq filters (rejected, D9); a fixed JSON shape with no
mapping (rejected, D9); camelCase primitive names, which would be the
only camelCase keys in a lets YAML file; exit codes for not-found and
for a failed read (rejected by the user, D14, since a wrapped tool's
own exit codes would collide with them); a 13th primitive that reads
whether an item is done (ruled out, D3).

### 4. Paths

A path is names joined by `.`. A segment of only digits picks a list
entry. `.` alone is the value itself. There is no quoting, so a JSON key
that holds a `.` cannot be reached, and the command must rename it. A
path that leads through a missing key, a null, or a non-object gives
"nothing". Nothing becomes null for a field that may be null. For any
other field, lists included, it is a `backend-failed` error that names
the file, the primitive, the field and the path (D16). A command prints
`[]` for an empty list.

### 5. Placeholders and running

`{name}` in an argument is replaced by its value as text. `{{` and `}}`
are literal braces, which a command such as
`gh api repos/{{owner}}/{{repo}}/…` needs. The load check rejects an
unknown or unclosed placeholder, and one the primitive does not take.
The runner calls
`io.execFile(program, args, { cwd, timeoutMs: 60_000, group: true })`:
no shell, lets's own environment, and the folder where `lets backlog`
runs. `{dir}` lets a command reach a script beside the file without
lets resolving relative program paths.

`group: true` is a new `ExecOptions` field in `lets/src/io.ts` (D18).
On Linux and macOS, `realIo().execFile` then starts the program with
`detached: true`, which gives it a process group of its own. Whenever
lets stops the command itself, it sends `SIGKILL` to the whole group
with `process.kill(-pid)` before it returns: at the timeout, at its own
output limit, and when Node's `maxBuffer` limit ends the run, where
Node signals only the program. The group outlives its first process,
so this reaches a child that still holds the output open after the
program has exited.
`SIGKILL` cannot be caught, so a script that traps `SIGTERM` cannot keep
its children alive. On Windows, where `detached` opens a new console
instead, it starts the program as usual and runs
`taskkill /pid <pid> /T /F` at the same points, which stops the
program's process tree. `taskkill /T` finds children through their
parent, so it cannot reach a child whose parent has already exited.
The spec and the format page say so. Without
`group`, `execFile` behaves as today, so the `gh` path does not change.

*Alternative:* resolving a program path that starts with `./` against
the file's folder. That is a hidden rule. `{dir}` is explicit and also
works for data-file arguments, such as `{dir}/backlog.json`.

### 6. Outcomes

Every outcome other than plain success or failure travels in the
command's JSON output, never in an exit code (D14):

- A read that exits 0 is an answer. For `read-item`, `assignees` and
  `claims`, lets reads `found` first: `false` is `not-found`, and lets
  reads nothing else. Any other exit, a program that cannot start, or a
  timeout is `backend-failed`, with the command's standard error, or
  the program and its exit code, or the timeout.
- A write other than `complete` that exits 0 succeeded, and lets ignores
  its output (D15). Any other exit or a program that cannot start is
  `WriteFailed` with standard error. A timeout is `WriteFailed` with
  `TIMED_OUT_WRITE`, which `github.ts` exports and the runner reuses.
- `complete` that exits 0 is read as Decision 3 says. A non-zero exit, a
  program that cannot start, a timeout, or output lets cannot read is
  `WriteFailed`.

### 7. Keys

`fileKeyParser` builds `new RegExp(`^(?:${pattern})$`, 'u')` once, at
load time. A pattern that does not compile fails the check, as does a
`label` with no `{key}`. When the pattern has a capture group, group 1
is the key. When group 1 does not take part in the match, the text is
not a key.

The adapter checks every key a read returns before it returns it (D17,
D19):
each candidate's `key` and `blockers` entries, the item's `key` and the
`key` of each `blockedBy`, `parent` and `subIssues` entry, and each
search result's `key`. A key must parse, through `fileKeyParser`, to
itself, must hold no comma, must not be empty, and must not start or
end with white space. `waves --only` splits its value on commas and
trims each part before any backlog provider sees it (`keyList` in
`commands.ts`), and every key argument rejects the empty string
(`itemKey`). The check is of form only: as for GitHub, a related item
in another repository can have a key that names a different item here,
and its `url` names it. A key that fails is `backend-failed`, naming the file,
the primitive and the key. So a pattern whose capture group drops part
of the key, such as `PROJ-([0-9]+)`, fails on the first read, not on a
later `lets backlog item`.

### 8. Two examples under `examples/backlog-provider-files/`

- `file/`: `backlog.yaml`, `backlog.ts` and `backlog.json`. The script
  keeps the backlog in the JSON file it is given. It computes `free`,
  `mine` and `blockers` itself, from each item's assignees and blockers
  and from `$BACKLOG_USER`. It prints `found: false` for a missing item,
  and `complete`'s outcome as Decision 3 says.

  Every write takes an exclusive lock before it reads the backlog, and
  holds it until the new file is in place. The lock is a file beside
  the backlog, `backlog.json.lock`, created with the `wx` flag, which
  fails when the file exists. A write that cannot take the lock within
  10 seconds exits 1 with a message that names the lock file. The
  script writes the new backlog to a temporary file and renames it over
  the old one, so a read without the lock sees one whole version. Claim
  IDs come from a counter in the backlog, `nextClaimId`, which only
  grows, so a deleted claim's ID is never given again and the election
  in `policy.ts` sees IDs in the order the claims were posted. The
  script does not remove a lock that a killed write left behind: it
  cannot tell that lock from one in use, so the message tells the
  person to remove it when no `lets backlog` command is running. The
  script uses only Node's standard library.
- `github/`: `backlog.yaml` and `github.ts`. Where one `gh` call is
  enough and prints what lets reads, the YAML names it directly:
  `assign-self`, `unassign-self`, `post-claim` and `delete-claim` (both
  with `{{owner}}/{{repo}}`, which `gh api` expands to the current
  repository), and `signed-in-login` (`gh api user`, with `output:
  login`). The script does the rest: the Project lookup,
  `list-candidates`, `read-item`, `search-titles`, `assignees`,
  `claims`, `set-status` and `complete`. Each runs the same `gh`
  commands as `github.ts`, so the existing stand-in rows answer them.
  It prints `found: false`, or `complete`'s `not-found`, where
  `github.ts` throws `not-found`, by the same `gh` message.

The stand-in `gh` in `tests/backlog/issue.ts` expands `{owner}` and
`{repo}` in a `gh api` path to `acme` and `app`, as `gh` does, so the
example's `post-claim` and `delete-claim` reach the same routes as
`github.ts`.

Both scripts are TypeScript. Node 26, which lets already requires, runs
them directly, and `tsconfig.json` adds `examples` to its `include`, so
`pnpm check` type-checks them. The reference for the format is a new
page, `docs/backlog-provider-file.md`, which the README links to.

### 9. A decision record

ADR-021 left open how an adapter could come from outside lets. This
change settles it (D5), and the format is a contract that teams will
write by hand, so the ADR step records it as ADR-035.

## Risks / Trade-offs

- [A committed `.lets/config.yaml` makes everyone who runs `lets backlog`
  in a clone run its commands] → The user accepted this, as like running
  the repository's tests (D7). The README says so beside the setting,
  and `lets backlog --help` names the backlog provider file in use.
- [The GitHub example copies logic from `github.ts`, and the two can
  drift] → The example's test runs the same stand-in rows through both
  providers for `ready`, `item`, `find`, `claim`, `release` and
  `complete`, and asserts equal JSON. A successful `claim` prints a new
  token each run, so the test replaces the `claim` value before it
  compares, and checks that each token was posted and that `release`
  with it returns `released`.
- [Two writes to the file example's backlog at once] → The lock
  serializes them (Decision 8). A test runs two `lets backlog claim`
  commands at once against one backlog, as two users, and checks that
  exactly one reports `claimed` and that its claim and assignment are
  the only ones left.
- [A process that leaves its process group, such as one started with
  `setsid` or as a daemon, outlives the timeout] → lets stops only the
  group or the tree. The format page says so. A script should not
  detach its children.
- [On Windows, a child whose parent has exited outlives the limit] →
  `taskkill /T` cannot find it. The format page says so, and tells a
  script author on Windows to wait for its children before it exits.
- [The Windows process-tree stop has no test in CI, which runs Linux]
  → It is a short branch beside the tested one, and the format page
  names Linux and macOS as the tested platforms.
- [A command's output can be large or slow] → Every command has the
  60-second limit `gh` has. The output size limit is `io.execFile`'s
  default, as for `gh`.
- [Format version 1 becomes hard to change once teams depend on it] →
  `version` is required, so a later format can tell the two apart. The
  ADR records the shape.
- [A path cannot reach a JSON key that holds a dot] → The command
  renames the key, and the format page says so.

## Migration & Rollback

N/A for data. No existing config changes meaning. To roll back, revert
the change. A lets config that sets `backlog.provider: config` then
fails with `unknown-backlog-provider`, which names the value. The team
removes the two keys to return to GitHub.
