## Why

lets ships one backlog provider, GitHub. A team whose backlog lives
elsewhere cannot use `lets backlog` until someone writes a code adapter
and lets releases it. ADR-021 left open how an adapter could come from
outside lets, as long as lets is the one that runs it (D5). #136 shipped
the lean adapter interface this needs, and #257 the key that selects a
backlog provider, so the extension point can now be small.

## What Changes

- A new kind of backlog provider: a **backlog provider file**, a YAML
  file that names, for each adapter primitive, the command lets runs
  and how lets reads that command's JSON output. The term is defined in
  `openspec/glossary.md` (D11).
- The lets config selects one with `backlog.provider: config` and a new
  key, `backlog.file: <path>`. The path is relative to the lets config
  file that sets it. Leaving `backlog.provider` unset still means
  GitHub (D6). Either the repository's lets config or the user's lets
  config may select a file (D7).
- lets runs each command itself, with no agent in between, and turns
  its exit code and output into the adapter's result (D2). The shared
  rules for ready, rank, claim, release and complete do not change
  (D3).
- The file must define all 12 adapter primitives and the backlog
  provider's key form. lets checks the whole file when it loads it. An
  incomplete or invalid file stops every `lets backlog` command with an
  error that names the file and the key (D8).
- The output mapping names a path into each command's JSON for each
  field lets needs, such as `fields.priority.name`. lets reads the paths
  itself and needs no other tool. A field lets would have to compute,
  such as `free` or `blockers`, must be printed by the command (D9).
- Two example backlog provider files, each with a short script beside
  it: one for a small file-based backlog, and one for GitHub through
  `gh`. The tests run both (D10, D13). A third example, for an outside
  backend such as Jira, comes later and has no issue yet (D12).
- `lets backlog --help` names the backlog provider file in use, and the
  README says how to write one.

Nothing is **BREAKING**. A lets config that sets no backlog provider,
or sets `github`, works as before.

## Capabilities

### New Capabilities

- `backlog-provider-file`: what a backlog provider file holds, how lets
  checks it when it loads it, how lets runs each primitive's command,
  and how lets reads the command's exit code and JSON output.

### Modified Capabilities

- `lets-backlog`: *The lets config selects the backlog provider* gains
  the value `config` for `backlog.provider`, the key `backlog.file`, and
  the errors for a missing or unusable file. Its help text names the
  backlog provider file in use.

## Impact

- Code: `lets/src/backlog/config.ts` (reading `backlog.file`),
  `lets/src/backlog/providers.ts` and `commands.ts` (selecting the new
  provider, the help text), and a new runner in `lets/src/backlog/`
  that loads a backlog provider file and builds an adapter from it.
  `adapter.ts` and `policy.ts` do not change.
- Examples: two new example folders, each with a backlog provider file
  and a script, and a JSON backlog for the file-based one.
- Tests: new black-box tests of `lets backlog` with a backlog provider
  file, under `tests/backlog/`, that run the file-based example as it
  is and the GitHub example against a stand-in `gh`.
- Docs: the README's backlog and lets config sections, its *Layout*
  table, and a new decision record on loading a backlog provider from
  outside lets.
- Specs: `openspec/specs/lets-backlog/spec.md`, and a new
  `openspec/specs/backlog-provider-file/spec.md`.
- Glossary: `openspec/glossary.md` already holds **Backlog provider
  file**, committed on this branch.
- Out of scope: new adapter primitives and any change to the shared
  rules; agent-run provider definitions (ADR-015's hybrid); moving the
  GitHub adapter into a file; shaping and setup on a backend other than
  GitHub (#137); the pull request's work-item reference (#261); the
  Jira example.
