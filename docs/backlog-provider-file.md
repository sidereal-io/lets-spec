# Backlog provider file

A backlog provider file lets `lets backlog` use a backend that lets does
not ship, such as your team's own tracker or a JSON file in the
repository. The file names the command lets runs for each adapter
primitive, and where lets finds the answer in the command's JSON output.
lets runs those commands itself, with no agent in between, and applies
its usual ready, rank, claim, release, complete and waves rules to what
they print.

This page describes format version 1, for someone writing a file. Two
examples run as they ship, and the tests run them:

- [A file-based backlog](../examples/backlog-provider-files/file/backlog.yaml):
  a backlog kept in `backlog.json`, with a short script,
  [`backlog.ts`](../examples/backlog-provider-files/file/backlog.ts), that
  computes what lets needs and locks the file around each write.
- [GitHub through `gh`](../examples/backlog-provider-files/github/backlog.yaml):
  the backlog that lets has built in, as a file. Where one `gh` command
  prints what lets needs, the file names it directly;
  [`github.ts`](../examples/backlog-provider-files/github/github.ts) does
  the rest.

## Select the file

Set `backlog.provider` to `config`, and `backlog.file` to the file's path,
in your lets config or the repository's, `.lets/config.yaml`:

```yaml
version: 4
backlog:
  provider: config
  file: backlog.yaml
```

A relative path is read from the folder of the lets config file that sets
`backlog.file`. So in `.lets/config.yaml`, `backlog.yaml` means
`.lets/backlog.yaml`. When `backlog.provider` is anything other than
`config`, lets ignores `backlog.file`.

A file that the repository's lets config selects runs in every clone. The
[README](../README.md#a-repositorys-lets-config) says what that means.
`lets backlog --help` names the file in use and its `description`, and
runs none of its commands.

## The file at a glance

```yaml
version: 1
description: a file-based backlog in backlog.json
key:
  pattern: '#?([1-9][0-9]*)'
  label: '#{key}'
primitives:
  read-item:
    command: [node, '{dir}/backlog.ts', '{dir}/backlog.json', item, '{key}']
    found: found
    output:
      key: item.key
      title: item.title
      # …every other field of an item…
  assign-self:
    command: [node, '{dir}/backlog.ts', '{dir}/backlog.json', assign, '{key}']
  # …the other ten primitives…
```

lets reads the whole file before it runs any command, every time. When
the file is missing, is not YAML, or breaks any rule on this page, every
`lets backlog` command but a usage error fails with the error
`unknown-backlog-provider`. Its message names the file and the dotted key
at fault, such as `primitives.read-item.output.size`.

## The keys

| Key | What it holds |
|---|---|
| `version` | `1`. A later format will have another number. |
| `description` | Text that says what the backlog is. `lets backlog --help` shows it. |
| `key.pattern` | A regular expression that a key matches as a whole. When it has a capture group, the text of group 1 is the key; otherwise the whole text is. |
| `key.label` | How a person sees an item: text that holds `{key}`, which lets replaces with the key. |
| `primitives` | One entry for each of the 12 primitives below, and no other. |

lets decides from `key.pattern` alone whether text is a key, and runs no
command for it. `lets backlog key` answers from the pattern and the
label. A command such as `lets backlog item 12` with text the pattern
does not match returns `not-found` and runs nothing.

With `key.pattern` set to `#?([1-9][0-9]*)` and `key.label` to `#{key}`,
both `7` and `#7` name the key `7`, whose label is `#7`. With `key.pattern`
set to `[A-Z]+-[1-9][0-9]*` and `key.label` to `{key}`, the key `PROJ-12`
is its own label.

## The primitives

Each entry holds `command`. The six reads and `complete` also hold
`output`. `read-item`, `assignees` and `claims` also hold `found`. An
entry holds no other key.

| Primitive | Reads or writes | Placeholders besides `{dir}` | Its result |
|---|---|---|---|
| `list-candidates` | reads | `{blocked}`, `{started}` | a list of candidates |
| `read-item` | reads | `{key}` | one item |
| `search-titles` | reads | `{words}` | a list of search results |
| `assignees` | reads | `{key}` | a list of logins |
| `signed-in-login` | reads | none | the signed-in user's login |
| `claims` | reads | `{key}` | a list of claims |
| `post-claim` | writes | `{key}`, `{token}` | none |
| `delete-claim` | writes | `{key}`, `{id}` | none |
| `assign-self` | writes | `{key}` | none |
| `unassign-self` | writes | `{key}` | none |
| `set-status` | writes | `{key}`, `{status}` | none |
| `complete` | writes | `{key}` | its outcome |

### Commands and placeholders

A `command` is a list of strings: the program, then its arguments. lets
runs the program directly, with no shell, in the folder where
`lets backlog` runs, with lets's own environment. A program named without
a slash is looked up on `PATH`. So a file can name `gh`, `curl` or
`node`, and reach a script beside itself through `{dir}`.

lets replaces each placeholder inside its one argument, so a value never
splits an argument or joins two. `lets backlog find fix "; rm -rf ."`
gives the search command the one argument `fix ; rm -rf .`.

| Placeholder | Its value |
|---|---|
| `{dir}` | The folder that holds the backlog provider file. Every command may use it. |
| `{key}` | The item's key. |
| `{words}` | The search words, joined by single spaces. |
| `{blocked}` | `true` when lets also needs the unassigned items that open items block, otherwise `false`. |
| `{started}` | `true` when lets also needs the open items assigned to the signed-in user, otherwise `false`. |
| `{token}` | The new claim's token. |
| `{id}` | The ID of the claim to delete, as `claims` printed it. |
| `{status}` | `Todo` or `In Progress`. |

`{{` and `}}` stand for a literal `{` and `}`. A `gh api` path needs them,
such as `repos/{{owner}}/{{repo}}/issues/{key}/comments`, which gh expands
to the current repository. A placeholder that is not in the table, or one
the primitive does not take, fails the check.

## Map the output

Each read, and `complete`, prints one JSON value on standard output. Its
`output` says where lets finds each part of the result in that value.

A **path** is names joined by dots, such as `fields.priority.name`. A
segment of only digits picks a list entry, such as `items.0.key`. A path
of `.` alone is the value itself. There is no quoting, so a path cannot
reach a JSON key that holds a dot: have the command rename it.

lets knows the shape of each result, so the form of each mapping follows
from what it maps:

| The result or the part is | Its form in `output` |
|---|---|
| a string, number or boolean | a path |
| a list of strings | a path to a JSON list of strings, or `{ list: <path>, each: <path> }` |
| a list of objects | `{ list: <path>, each: <mapping> }`, the mapping read from each entry |
| an object | a mapping, part by part |
| an object that may be null | `{ at: <path>, as: <mapping> }`, the mapping read from the value at the path |

So `signed-in-login` takes a path, `assignees` a path or `{ list, each }`,
`complete` and `read-item` a mapping, and `list-candidates`,
`search-titles` and `claims` take `{ list, each }`. A mapping names every
part of its object, and no other.

When nothing is at a path, because a key is missing or the path leads
through a null, lets reads null for a part that may be null, such as an
item's `size` or `parent`. For any other part it is `backend-failed`,
lists included: a command prints `[]` for an empty list, never nothing.
A part of the wrong type, such as text where lets needs `true` or
`false`, is `backend-failed` too, and so is output that is not JSON. Each
message names the file, the primitive and the part. All of this holds for
the reads. For `complete`, such output is a failed write instead, since
the command may have written: see [Outcomes](#outcomes).

## What each result holds

### A candidate

`list-candidates` prints every item of the backlog that `lets backlog ready`
may rank. Each candidate holds:

| Part | What it holds |
|---|---|
| `key`, `label`, `title`, `url` | Strings. `url` names the item for a person. |
| `kind`, `priority`, `size`, `status` | A string or null. `ready` lists only a `priority` of `Must`, `Should` or `Could`, leaves out a `kind` of `Epic`, and needs a `status` of `Todo`, or `In Progress` for a started item. |
| `free` | `true` when the item is open, nobody is assigned to it, and no open item blocks it. |
| `mine` | `true` when the item is open and the signed-in user is assigned to it. The command reads this only when `{started}` is `true`; otherwise it is `false` for every item. |
| `blockers` | The keys of the open items that block this one, for an unassigned item that open items block when `{blocked}` is `true`, and for an item that is `mine`. It is `[]` for such an item that nothing blocks. It is null when any blocker sits outside this backlog, so it is never met, and null for every other item. For an item that is not `mine`, a list says nobody is assigned. |
| `created` | When the item was created, in ISO 8601. `ready` ranks the oldest first within a priority. It may be `''` only for an item that is neither free, nor `mine`, nor blocked in the `{blocked}` sense, which can never be ready. |

### An item

`read-item` prints one item. It holds `key`, `label`, `title`, `body`,
`url` and `state`, which are strings; `kind`, `priority`, `size` and
`status`, each a string or null; `assignees`, a list of logins;
`blockedBy` and `subIssues`, each a list of related items with `key`,
`label`, `title`, `url` and `state`; and `parent`, a related item with
`key`, `label`, `title`, `url` and `body`, or null. A related item can sit
in another backlog; its `url` names it.

Each `state`, of the item and of each related item, is `OPEN` or
`CLOSED`: whether the item is open, not its workflow `status`. Have the
command turn the tracker's own words, such as `Open` or `Resolved`, into
these two, since lets compares `state` with `OPEN` exactly. `waves` counts
only a blocker whose `state` is `OPEN`, and `lets backlog item` lists the
sub-items whose `state` is `OPEN` apart from the others. A blocker whose
`state` is `Open` would be dropped from `waves`, with no error.

### The other results

- `search-titles`: a list of `key`, `label` and `title`, for the open items
  whose titles hold the words.
- `assignees`: the login of each user assigned to the item.
- `signed-in-login`: the login of the user lets acts as. The claim and
  release rules compare it with each claim's login.
- `claims`: the item's active session claims, each with `id`, `login` and
  `token`. Each `id` is a safe integer, one that JSON carries exactly, and
  no two claims share one. The IDs must grow in the order the claims were
  posted, a deleted claim's included: the claim rule elects the claim with
  the lowest ID. `delete-claim` gets the `id` back as `{id}`.
- `complete`: its outcome, below.

### found

`read-item`, `assignees` and `claims` name an item, which may not exist.
Their `found` is a path to `true` or `false` in the same JSON. When it is
`false`, the `lets backlog` command returns `not-found`, and lets reads
nothing else of that output. So `{"found": false}` is a whole answer.
When nothing is at the path, or the value is not `true` or `false`, the
read is `backend-failed`.

## Outcomes

No exit code but 0 is a success, and no exit code means that an item is
missing: tools such as `curl` and `gh` use their own codes, which would
collide. Everything else travels in the JSON.

- **A read** that exits 0 is an answer, which lets reads by its `output`.
  Any other exit, a program that cannot start, or a run past the time
  limit is `backend-failed`, with the command's standard error, or else
  the program and its exit code, or the timeout.
- **A write** other than `complete` that exits 0 succeeded, and lets
  ignores what it printed, so a file can name a command such as
  `gh issue edit`. Any other exit, or a program that cannot start, is a
  failed write, whose message is the command's standard error, or else the
  program and its exit code. A write past the time limit is a failed write
  with the message `timed out; the write may have happened`. `claim` and
  `release` report a failed write as they do for every backlog provider.
- **`complete`** checks itself whether the item is done, writes nothing
  when it is, and prints its outcome. Its `output` maps `result` and
  `message`, a string or null. The `result` is one of these:
  - `completed` or `already-done`: `lets backlog complete` returns
    `completed`.
  - `not-found`: it returns the error `not-found`.
  - `backend-failed`: the command could not read whether the item is done,
    and wrote nothing. It returns the error `backend-failed`, with the
    `message`.

  A `complete` command that exits other than 0, cannot start or runs past
  the time limit may have written, and so may one whose output lets
  cannot read, or whose `result` is anything else. Each is a failed write.

## Keys a read prints

A user passes the keys that `ready`, `item` and `find` print back to
`item`, `claim`, `release`, `complete` and `waves --only`, unchanged. So
each key a read prints must:

- match `key.pattern` and parse to itself: with `key.pattern` set to
  `PROJ-([0-9]+)`, the key `PROJ-12` parses to `12`, and fails;
- hold no comma, since `--only` splits on commas;
- not be empty; and
- not start or end with white space.

lets checks each candidate's key and each entry of its `blockers`, the
item's key and the key of each entry of its `blockedBy`, `parent` and
`subIssues`, and each search result's key. A key that fails is
`backend-failed`, and the message names the file, the primitive and the
key. The check is of form only: a related item in another backlog may
have a key in the same form that names a different item here.

## The time limit

Each command has 60 seconds, as each `gh` call of the built-in provider
does. When a command runs past them, or prints more output than lets
accepts, lets stops the program and every process it started before it
reports the result. So a child such as a `curl` cannot land a write after
lets has reported the command failed.

On Linux and macOS, lets starts each command in a process group of its
own and stops the whole group, which reaches a child even after the
program has exited. On Windows, lets stops the program's process tree as
far as `taskkill /T` reaches it: a child whose parent has already exited
is not reached, so a script there should wait for its children before it
exits.

## Limits

- A path cannot reach a JSON key that holds a dot. Have the command
  rename it.
- A process that leaves its process group, such as one started with
  `setsid` or as a daemon, outlives the time limit. A script should not
  detach its children.
- Linux and macOS are the tested platforms. The Windows process-tree stop
  has no test.
- Shaping and backlog setup still work only with GitHub. A backlog
  provider file covers what `lets backlog` does.
