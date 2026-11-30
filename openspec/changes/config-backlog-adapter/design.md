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
returns nothing or throws `WriteFailed`. `policy.ts` holds every shared
rule and only calls those methods. The GitHub adapter in `github.ts`
shows the shape to copy: a runner around `io.execFile` with a 60-second
timeout, `read` that turns a failure into `backend-failed` and a missing
issue into `not-found`, and `write` that turns a failure into
`WriteFailed`, with `TIMED_OUT_WRITE` for a timeout.

`mergeDocuments` in `lets/src/delegate/config.ts` gives `fileOf(key)`,
the lets config file that set the value in effect at a dotted key. That
is how lets resolves `backlog.file` against the file that set it (D6).

The black-box tests in `tests/backlog/` run `lets` as a program in a
temporary Git repository. `standIn` in `tests/support/lets.ts` puts a
stand-in program of any name on `PATH`, answering from a table or from
an answer function with state, and logging each call.

## Goals / Non-Goals

**Goals:**

- A `Provider` built from a backlog provider file, so `commands.ts` and
  `policy.ts` treat it like `github`.
- One checker that reads the whole file at load and names the file and
  the dotted key of the first fault (D8).
- One runner that turns a command's exit code and output into the
  adapter's result or error, as `github.ts` does for `gh`.
- A path reader small enough to need no dependency (D9).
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
- **Existing seams reused:** `tests/backlog/github.ts` (the `backlog`
  fixture, `json`, `fail`, the Project lookup rows and the stand-in
  issue with state) and `standIn` from `tests/support/lets.ts`. The
  GitHub example's test reuses the same stand-in `gh` rows that the
  built-in adapter's tests use, so it can compare the two outputs
  directly.

## Scrutiny Tier & Blast Radius

- **Tier:** high. The file format is a new, versioned contract that
  teams will write by hand. A committed lets config can now make lets
  run commands in every clone, which is a trust boundary (D7).
- **Blast radius:** `lets/src/backlog/` (`config.ts`, `providers.ts`,
  `commands.ts`, and two new modules), the help text, the README, and a
  new `examples/` folder. The GitHub path does not change.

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
- `lets/src/backlog/output-paths.ts`: the path grammar, the result shape of each read
  primitive, the load-time check of an `output` mapping against its
  shape, and `readOutput(shape, mapping, json)`, which returns typed
  data or the field at fault.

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
    output:
      key: key
      # …every Item field…
      assignees: assignees                      # a path to a list of strings
      blockedBy: { list: blockedBy, each: { key: key, label: label, title: title, url: url, state: state } }
      parent: { at: parent, as: { key: key, label: label, title: title, url: url, body: body } }
  signed-in-login:
    command: [node, '{dir}/backlog.ts', '{dir}/backlog.json', login]
    output: login
  assign-self:
    command: [node, '{dir}/backlog.ts', '{dir}/backlog.json', assign, '{key}']
  # …the other eight primitives…
```

Primitive names are the adapter's method names in kebab case, as lets
config keys already are, such as `review-build`. The `output` of each
read has a fixed shape that lets knows: a list of candidates, an item,
a list of refs, a list of strings, a string, or a list of claims. lets
therefore never guesses which form a mapping uses. At a field whose
shape is a list of objects, lets expects `{list, each}`. At a field
that may be a null object, it expects `{at, as}` or a path. At a field
whose shape is a list of strings, it takes either a path or
`{list, each}`. At a scalar, it expects a path. Every other YAML
mapping is an object, field by field.

*Alternatives:* jq filters (rejected, D9); a fixed JSON shape with no
mapping (rejected, D9); camelCase primitive names, which would be the
only camelCase keys in a lets YAML file.

### 4. Paths

A path is names joined by `.`. A segment of only digits picks a list
entry. `.` alone is the value itself. There is no quoting, so a JSON key
that holds a `.` cannot be reached, and the command must rename it. A
path that leads through a missing key, a null, or a non-object gives
"nothing". Nothing becomes null for a field that may be null, `[]` for
a list that may not be null, and a `backend-failed` error for any other
field.

### 5. Placeholders and running

`{name}` in an argument is replaced by its value as text. `{{` and `}}`
are literal braces, which a command such as
`gh api repos/{{owner}}/{{repo}}/…` needs. The load check rejects an
unknown or unclosed placeholder, and one the primitive does not take.
The runner calls `io.execFile(program, args, { cwd, timeoutMs: 60_000 })`:
no shell, lets's own environment, and the folder where `lets backlog`
runs. `{dir}` lets a command reach a script beside the file without
lets resolving relative program paths.

*Alternative:* resolving a program path that starts with `./` against
the file's folder. That is a hidden rule. `{dir}` is explicit and also
works for data-file arguments, such as `{dir}/backlog.json`.

### 6. Exit codes

For a read, exit 0 is an answer. Exit 3 from a primitive that takes
`{key}` is `not-found`, and any other exit code is `backend-failed`
with the command's standard error. For a write, exit 0 is success, and
anything else is `WriteFailed`. A timed-out write is `WriteFailed` with
`TIMED_OUT_WRITE`, which `github.ts` exports and the runner reuses.
Exit 3 was chosen because 1 and 2 are common general and usage errors,
so they cannot mean "no such item".

`complete` is one command and so one write. Its command must itself
check whether the item is done already. A failure is reported as
`result: failed`, never as `backend-failed`. That is weaker than the
GitHub adapter, which tells a failed read from a failed write. A split
into a read primitive and a write primitive would add a 13th primitive,
which the story rules out (D3).

### 7. Keys

`fileKeyParser` builds `new RegExp(`^(?:${pattern})$`, 'u')` once, at
load time. A pattern that does not compile fails the check, as does a
`label` with no `{key}`. When the pattern has a capture group, group 1
is the key. When group 1 does not take part in the match, the text is
not a key.

### 8. Two examples under `examples/backlog-provider-files/`

- `file/`: `backlog.yaml`, `backlog.ts` and `backlog.json`. The script
  keeps the backlog in the JSON file it is given. It computes `free`,
  `mine` and `blockers` itself, from each item's assignees and blockers
  and from `$BACKLOG_USER`. It writes the file atomically, through a
  temporary file and a rename. It uses only Node's standard library.
- `github/`: `backlog.yaml` and `github.ts`. Where one `gh` call is
  enough, the YAML names it directly: `assign-self`, `unassign-self`,
  `delete-claim` (with `{{owner}}/{{repo}}`), `post-claim` and
  `signed-in-login`. The script does the rest: the Project lookup,
  `list-candidates`, `read-item` (exit 3 for a missing issue),
  `search-titles`, `assignees`, `claims`, `set-status` and `complete`.
  Each runs the same `gh` commands as `github.ts`, so the existing
  stand-in rows answer them.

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
  providers and asserts equal JSON for `ready`, `item`, `find`, `claim`
  and `complete`.
- [A command's output can be large or slow] → Every command has the
  60-second timeout `gh` has. The output size limit is `io.execFile`'s
  default, as for `gh`.
- [Format version 1 becomes hard to change once teams depend on it] →
  `version` is required, so a later format can tell the two apart. The
  ADR records the shape.
- [`complete` cannot tell a failed read from a failed write] → Accepted
  (Decision 6), and the format page says so.
- [A path cannot reach a JSON key that holds a dot] → The command
  renames the key, and the format page says so.

## Migration & Rollback

N/A for data. No existing config changes meaning. To roll back, revert
the change. A lets config that sets `backlog.provider: config` then
fails with `unknown-backlog-provider`, which names the value. The team
removes the two keys to return to GitHub.
