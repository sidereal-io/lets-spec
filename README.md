# 📐 Let's Spec

## 🧐 What is this thing?

This section is for anyone wondering what Let's Spec does.

Let's Spec (`lets-spec`) is a planning workflow for AI coding agents, built
on [OpenSpec](https://github.com/Fission-AI/OpenSpec). It gives each of
your projects the same agent skills, OpenSpec schema and working rules.
You talk to it through two skills:

- **`lets-shape`** shapes a big idea, or one bug, chore or story, into
  issues on the repository's GitHub Project.
- **`lets-go`** takes the next issue from that backlog, or the one you
  name, or an idea in words, to a pull request ready for review, in one
  run. It asks you its questions in the conversation you started. Run it
  again and it picks up where it stopped.

A third skill, **`lets-setup-backlog`**, creates that Project once per
repository. Five [step skills](#the-step-skills) do one step each, and
you can run them alone. The `lets sync` command copies the skills, schemas and rules
into your project, and keeps them up to date. You install it with a Nix
flake, or with [mise](https://mise.jdx.dev) from a release on GitHub. It
is a personal, unofficial project, and not part of OpenSpec.

- [🚀 Quick start](#-quick-start): from nothing to a committed setup
- [📦 Set it up](#-set-it-up): the requirements, and the details for Nix or mise
- [⚙️ Usage](#️-usage): the backlog, the skills and the flows
- [🧵 Reviews in a fresh session](#-reviews-in-a-fresh-session): reviews by another model family
- [📜 The working rules](#-the-working-rules) and [🔄 Updating](#-updating)
- [🛠️ Development](#️-development): working on Let's Spec itself

## ✨ Why

This section is for you if you are deciding whether it fits your projects.

Agents write better code when they plan first, but each project's copy of
the planning rules drifts. Let's Spec keeps one copy for all. It aims to:

- **Plan before code.** Every change starts with a brainstorm with you.
- **Keep work small.** One story is one change, branch and pull request.
- **Get a second opinion.** In `standard`, another family can review the work.
- **Share one backlog.** Sessions claim a story, so none builds it twice.
- **Update every project at once.** One pin moves skills, schema and rules.

## 🚀 Quick start

This section is for you if you want a project set up, fast.

1. Add Let's Spec to your project, [with Nix](#with-nix) or
   [with mise](#with-mise).
2. Enter the dev shell, or `cd` into the project with mise, and `lets sync`
   runs. The last line its first run prints is
   `lets-spec: wrote <n> files. Commit them.` If a list of problems to fix
   follows it, fix those first.
3. Commit what it wrote. From a clean working tree:
   `git add -A && git commit -m "chore: set up Let's Spec"`.
4. In your agent, run the `lets-setup-backlog` skill once. Then run
   `lets-shape` to fill the backlog, and `lets-go` to build the first
   story.

## 📦 Set it up

This section is for you if you want the details behind the Quick start.

### Requirements

| Tool | Version | Why |
|---|---|---|
| Nix with flakes, or mise | any | Installs the tools below, and runs `lets sync`. |
| GitHub repository | — | The backlog is a GitHub Project linked to it. |
| GitHub CLI (`gh`) | 2.102.0 or later | The skills set Project fields by name, and create sub-issues and "blocked by" links. |
| OpenSpec CLI | The version the release was generated from, or later | The `openspec-*` skills are generated from it, and run it. |
| Node | 26 or later | `lets` runs on it. |
| T3 Code, or `codex`, `claude` or `agy`, optional | any | Lets the resolvers built into `lets` run reviews in a [fresh session](#-reviews-in-a-fresh-session). Without one that reaches another model family, the reviews are not independent. |

The flake supplies `gh` and Node. With mise, you pin them. Every project
installs the OpenSpec CLI itself, with Nix or mise, as the sections below
show.

### With Nix

Add the flake inputs. `lets-spec` follows `main`, and your `flake.lock`
pins the commit. `nixpkgs-unstable` gives you the OpenSpec CLI:

```nix
inputs.lets-spec.url = "github:sidereal-io/lets-spec";
inputs.nixpkgs-unstable.url = "github:NixOS/nixpkgs/nixos-unstable";
```

The OpenSpec CLI must come from nixos-unstable. The stable channels will
not do: nixos-25.11 and older have no `openspec` package, and nixos-26.05
has 1.4.1, older than the CLI the releases are generated from.

With [flake-parts](https://flake.parts), import the module and use it:

```nix
imports = [ inputs.lets-spec.flakeModules.default ];
perSystem = { config, inputs', pkgs, ... }: {
  letsSpec = {
    flow = "standard";      # the default
    skills = "committed";   # the default, or "ignored"
  };
  devShells.default = pkgs.mkShell {
    packages = config.letsSpec.packages ++ [ inputs'.nixpkgs-unstable.legacyPackages.openspec ];
    shellHook = config.letsSpec.shellHook;
  };
};
```

Without flake-parts, add the package named for the flow, such as
`lets-spec.packages.${system}.standard`, and
`nixpkgs-unstable.legacyPackages.${system}.openspec` beside it. Run
`lets sync` in `shellHook` outside CI, and set `LETS_SPEC_SKILLS` for the
skills mode. `standard` and `committed` are the defaults;
[The flows](#the-flows) and
[Committed or ignored skills](docs/lets-sync.md#committed-or-ignored-skills)
explain the others.

If `lets sync` says the OpenSpec CLI is older than the release's, run
`nix flake update nixpkgs-unstable`.

### With mise

Add this to your project's `mise.toml`, then run `mise lock` and commit
`mise.lock`, so every clone and CI get the same release:

```toml
[tools]
node = "26"
gh = "2.102"
"npm:@fission-ai/openspec" = "latest"
"github:sidereal-io/lets-spec" = "latest"

[env]
LETS_SPEC_FLOW = "standard"         # the default
# LETS_SPEC_SKILLS = "ignored"      # the default is committed

[hooks]
enter = "lets sync"
```

`standard` and `committed` are the defaults, as with Nix. `latest` stays
on one release until `mise upgrade`; `auto_update` never moves it. The
`enter` hook needs `mise activate`; without it, run
`mise exec -- lets sync`.

### First run and commit

The first `lets sync` adds the working rules to `AGENTS.md`, creates
`openspec/config.yaml` for your flow, links `CLAUDE.md` and
`.claude/skills` so Claude Code reads the same files as other agents, and
copies the skills into `.agents/skills/` and the schemas into
`openspec/schemas/`.

Add your own instructions to `AGENTS.md`, outside the markers: what the
project is, its layout and how to run its checks. Then commit, as
[Quick start](#-quick-start) shows, so every clone has the skills, even
without Nix or mise. With the `ignored` skills mode, `lets sync` adds a
block to `.gitignore` instead: commit that, not the copies. After the
first run, `lets sync` prints nothing when all is well.

### Monorepos

Keep one set of skills and one `openspec/` directory at the repository
root. Group the specs by application, service or feature, and say in
`openspec/config.yaml` which code each group describes.
[Specs in a monorepo](docs/monorepo.md) shows the layout. A repository
that delivers several products keeps a discovery map for each, as
[Discovery maps](docs/monorepo.md#discovery-maps) says.

## ⚙️ Usage

This section is for you once it is set up, and you want to know what to run.

### The backlog

The backlog is the GitHub Project linked to your repository. Every piece
of work is an issue on it, with its Kind, Priority, Size and Status as
Project fields. An issue's **packet** is its body, filled in from its
Kind's template: `lets-shape` writes it, and `lets-go` checks it.
`lets-go` also sends comments shaping has not read to `lets-shape`.

| You want to | Run |
|---|---|
| Split or prioritize a large idea | `lets-shape` |
| File a bug, a chore or a single story, or finish an issue that has no packet | `lets-shape` |
| Start the next story, or carry on the change on your current branch | `lets-go` |
| Take a shaped story, bug or chore, or an idea in words, to a ready pull request in one run | `lets-go` |
| Review an existing PR as a collaborator | `lets-review-pr` |
| Set up or check this repository's backlog | `lets-setup-backlog` |

A backlog outside GitHub works through a backlog provider plugin, as
[A backlog that is not on GitHub](#a-backlog-that-is-not-on-github) says.

### A backlog that is not on GitHub

By default, the backlog is the GitHub Project linked to your repository.
To keep it somewhere else, such as in Jira, name a **backlog provider
plugin** in `backlog.provider`. A plugin is a JavaScript module that you
or your team write. It tells `lets backlog` how to read and change your
backlog, and nothing more: `lets` still ranks, claims and shapes the work
by its own rules. A new backlog needs no `lets` release.

`backlog.provider` takes one of three forms, read in this order:

| Value | Example | What `lets` loads |
|---|---|---|
| A name this release ships | `github` | That backlog provider. It always wins, even over a file or package of the same name. |
| A path that starts with `./` or `../` | `./jira-backlog.ts` | The file at that path, from the folder of the lets config file that sets it: `.lets/` for the repository's lets config, `~/.config/lets/` for yours. |
| An npm package name | `@acme/lets-jira` | The package, found as an `import` in a file in that same folder would find it. `lets` never installs a package. |

Any other value, such as an absolute path, a `file:` URL or `node:fs`,
stops every `lets backlog` command with
`error: unknown-backlog-provider`, and so does a plugin that `lets`
cannot find or load.

> [!WARNING]
> `lets` runs a plugin with your rights, like any script in the
> repository. This includes a plugin that a committed `.lets/config.yaml`
> names: anyone who runs a `lets backlog` command in that repository,
> `--help` included, runs its code. `lets` asks for no opt-in, so read a
> plugin before you name it.

**Upgrade note.** Before plugins, `lets` rejected any `backlog.provider`
value other than `github`. It now reads a value such as `jira` as a
package name. If a package of that name is installed where `lets` looks,
`lets` loads it and runs its code before it checks what the package
exports. Check that your lets configs name only a backlog provider you
mean to run.

#### Write a backlog provider plugin

1. **Copy the declaration file.** The release tarball holds
   `types/backlog-provider.d.ts`. Copy it into your plugin's repository.
   It depends on no other file. It declares everything below, with
   comments that say what each method must do.
2. **Export a `Provider`** as the module's default export, with
   `apiVersion: 1`, a `description` that is not empty, a `parseKey`, a
   `compareKeys` and a `create`. `create` returns the adapter: the methods that read and
   change your backend.
3. **Run the plugin as JavaScript.** A path plugin may be a `.ts` file:
   Node 26 runs it directly, with its types stripped. A package plugin
   publishes JavaScript, because Node does not strip types from a file
   under `node_modules`.

Here is part of a path plugin, `.lets/jira-backlog.ts`, beside the
copied `.lets/backlog-provider.d.ts`, for a command-line tool called
`acme-jira`. It shows three of the adapter's methods. It does not run
until you add the rest: `lets` checks that `create` returns every method
the declaration file does not mark optional, and says `backend-failed`
for the first one missing. The type check names each method still
missing.

```ts
import type { Adapter, ExecFile, Provider } from './backlog-provider.d.ts';

function adapterFor(execFile: ExecFile, cwd: string): Adapter {
  // A read that fails throws an error with a code, even when its output
  // cannot be read.
  const failedRead = (message: string) => Object.assign(new Error(message), { code: 'backend-failed' });
  const read = async (args: string[]) => {
    const result = await execFile('acme-jira', [...args, '--json'], { cwd, timeoutMs: 30_000 });
    if (result.code !== 0) throw failedRead(result.stderr || 'acme-jira failed');
    try {
      return JSON.parse(result.stdout);
    } catch {
      throw failedRead('acme-jira printed output that is not JSON');
    }
  };
  // A write that fails throws a plain Error.
  const write = async (args: string[]) => {
    const result = await execFile('acme-jira', args, { cwd, timeoutMs: 30_000 });
    if (result.timedOut) throw new Error('timed out; the write may have happened');
    if (result.code !== 0) throw new Error(result.stderr || 'acme-jira failed');
  };
  return {
    readItem: async (key) => ({ ...(await read(['issue', 'view', key])), reference: `Refs ${key}` }),
    assignSelf: (key) => write(['issue', 'assign', key, '--me']),
    async complete(key) {
      // A failed read of whether the item is done throws with a code, from read.
      const { status } = await read(['issue', 'view', key]);
      if (typeof status !== 'string') throw failedRead(`acme-jira gave ${key} no status`);
      if (status === 'Done') return;
      // A failed close throws a plain Error, from write: it may have landed.
      await write(['issue', 'move', key, 'Done']);
    },
    // ...and every other method the declaration file gives.
  };
}

const provider: Provider = {
  apiVersion: 1,
  description: 'the backlog is the ACME project in Jira',
  parseKey: (text) => (/^ACME-[1-9][0-9]*$/.test(text) ? { key: text, label: text } : null),
  // ACME-9 before ACME-10, by the number after ACME-. parseKey refuses a
  // leading zero, so two different keys never compare level.
  compareKeys: (a, b) => Number(a.slice(5)) - Number(b.slice(5)),
  create: async ({ execFile }, cwd) => adapterFor(execFile, cwd),
};

export default provider;
```

Name it in `.lets/config.yaml`:

```yaml
version: 5
backlog:
  provider: ./jira-backlog.ts
```

To publish it as a package instead, compile it to
JavaScript, such as `dist/index.js`, and give the package's
`package.json` an `exports` entry that Node's `import` finds, such as
`"exports": { ".": { "import": "./dist/index.js" } }`.

**Declare the settings your plugin needs,** such as a server address, a
project key or a token, beside a `name`, in the default export. The lets
config sets them under `backlog.<name>`, and `create` receives the
settings in effect as its third argument:

```ts
import type { Adapter, ExecFile, Provider, Settings } from './backlog-provider.d.ts';

// adapterFor, as in the example above, with the settings as a third
// parameter. It reads settings.url, settings.project, settings.page_size
// and settings.token_env, the token, where it calls the backend.
function adapterFor(execFile: ExecFile, cwd: string, settings: Settings): Adapter {
  // ...
}

const provider: Provider = {
  apiVersion: 1,
  description: 'the backlog is a project in Jira',
  name: 'jira',
  settings: {
    url: { type: 'string' },
    project: { type: 'string', default: 'ACME' },
    page_size: { type: 'integer', default: 50 },
    token_env: { type: 'secret', default: 'JIRA_TOKEN' },
  },
  parseKey: (text) => (/^[A-Z]+-[1-9][0-9]*$/.test(text) ? { key: text, label: text } : null),
  compareKeys: (a, b) => (a < b ? -1 : a > b ? 1 : 0),
  create: async ({ execFile }, cwd, settings) => adapterFor(execFile, cwd, settings),
};
```

- **`name`** says where the settings live: `backlog.jira` here. It starts
  with a lowercase letter and holds only lowercase letters, digits and
  `-`. `lets` refuses the name of a backlog provider it ships, such as
  `github`, and `provider`, which `backlog.provider` uses. A plugin that
  declares a setting must give a name. `lets` reads `name` only beside
  `settings`.
- **Each setting** has a `type`, which is `string`, `boolean`, `integer`
  or `secret`, and an optional `default` of that type. Its key starts
  with a lowercase letter and holds only lowercase letters, digits, `_`
  and `-`. A setting with no default is required: when no lets config
  file sets it, every command that reads or changes the backlog stops
  with `error: bad-backlog-settings`, before `create`.
- **A `secret` setting holds the name of an environment variable,** never
  the secret. Its default, when it has one, is a variable's name, such as
  `JIRA_TOKEN`. `lets` reads the variable, and passes its value to
  `create`. A command stops with `error: bad-backlog-settings` when the
  variable is unset or empty.
- **`create` receives the settings in effect:** every setting the plugin
  declares, by its key, with its value, and a secret's variable's value.
  A plugin with no settings receives an empty object. `parseKey` and
  `compareKeys` receive none: they work from the text alone.
- **Never print or log a secret.** Never return it in a field of a
  result, and never put it in an error message in any form, such as
  percent-encoded in a URL. `lets` removes it from the message of each
  failure it prints, but only as written and as JSON escapes it.

A declaration `lets` cannot use, such as a `type` of `number` or an
`integer` setting whose default is `"50"`, is
`error: unknown-backlog-provider`. A plugin written for an earlier
release keeps working with no change, unless its default export already
holds a field of its own named `settings`, its typed `name` is not a
string, its `create` takes a third parameter of its own, or its `create`
checks that it got exactly two arguments. Rename that field, move that
parameter into a setting, or drop that check.

A plugin keeps these rules:

- **Loading, `parseKey` and `compareKeys` do no backend work.** `lets`
  loads the plugin for every `lets backlog` command, `--help` included,
  calls `parseKey` for each key typed, and calls `compareKeys` to order
  the keys of `lets backlog list`. None of them may call the backend, and
  none may write to stdout, which carries the JSON that `lets backlog`
  prints. Write diagnostics to stderr.
- **`compareKeys` orders your keys.** It returns a negative number when
  its first key comes before its second, a positive number when it comes
  after, and zero only for the same key. The order must be total and must
  not change between calls, because `lets backlog list` pages the issues
  by it: a page after a key holds every issue that comes later. `lets`
  orders keys only through it, and never takes a key apart. A
  `compareKeys` that throws, returns something other than a finite
  number, or puts two different keys level makes `lets backlog list` say
  `backend-failed`.
- **Report a failure with an error.** A read, and `create`, throws an
  error whose `code` property is `no-backlog`, `several-backlogs`,
  `backend-failed` or `not-found`; `lets backlog` prints that code and the
  message. Any other error from a read is `backend-failed`. Every error
  from a write, with a code or without, is a failed write.
- **`complete` fails in two ways.** When its read of whether the item is
  done fails, throw an error with a code: nothing was written. When the
  close fails or times out, throw a plain `Error`: the close may have
  landed. The example above shows both.
- **The four discovery methods are required.** `listParents`,
  `listIssues`, `markDiscoveryParent` and `closeNotPlanned` serve
  `lets-shape` and `lets-go` when they find, resume and revise a
  discovery.
  - The discovery-parent mark is what makes an item a discovery parent.
    Store it in your backend's own way, such as a label or a front-matter
    tag. The GitHub backlog provider stores it as the repository label
    `lets-shape-discovery`. `markDiscoveryParent` gives an item the mark, and changes nothing
    on an item that carries it already.
  - `listParents` returns every open item that carries the mark, and no
    other, whatever its body holds. `listIssues` returns every issue of
    the backlog's repository, open and closed, each with its `closedAs`:
    null when it is open, and `completed` or `not-planned` when it is
    closed.
  - Both lists throw an error with the code `backend-failed` when they
    cannot show they read every issue, such as after a cached, paged or
    filtered read.
  - `closeNotPlanned` closes an item as not planned, and records its
    reason where your backend keeps the reason for a close. On an item
    that is closed already, it writes nothing. It fails in the two ways
    `complete` does: an error with a code when its read of whether the
    item is closed fails, and a plain `Error` when the close fails or
    times out.
- **`readItem` gives each item's work item reference.** Under
  `apiVersion` 1, the item `readItem` returns holds `reference`: the
  whole line a pull request's description holds to name the item,
  written as your backend expects to find it there, with the closing
  word when your backend uses one, such as `Refs ACME-12`. It is
  required. `lets backlog item` prints it, and the skills copy it
  unchanged into the pull request; `lets` writes no reference of its
  own. It must not be empty, have white space at either end, or hold a
  line break. A plugin written before this field fails every command
  that reads an item with `error: backend-failed`, and the message names
  `readItem` and `reference`.
- **Say when a write may have happened.** `lets` passes the message on as
  it is, so when a write times out, say in the message that it may have
  happened, as the example does.
- **Give the backlogs with `several-backlogs`.** When more than one backlog
  may be this repository's, throw the error with a `projects` property, a
  list of `{ title, url }`, one for each. The skills show it to the user.
- **`claims` sees every claim.** `lets` elects the claim with the lowest
  ID. Under `apiVersion` 1, `claims` returns every active claim on the
  item, by any user, including one posted a moment before. Claim IDs rise
  in the order the backend accepted the posts. A read that cannot show
  it saw every claim, such as a cached, paged or filtered read, throws an
  error with the code `backend-failed`. A plugin that keeps these rules,
  and whose `assignees` read is current, never lets two sessions both win
  a claim.
- **The comment methods are optional, and go together.** `readThread`
  reads an item's comment thread, and `postComment` posts one comment.
  Give both or neither: an adapter with only one of them, or with either
  set to something that is not a function, is `error: backend-failed` on
  every command. Leave both out only when your backend keeps no
  comments. Without them, `lets backlog thread` and `lets backlog comment`
  answer `error: unsupported`, and `lets-go` reads every item as having
  no comments, so it never stops on one it has not read.
- **`readThread` returns the whole thread.** It returns when the item was
  created, `createdAt`; when its body was last edited, `lastEditedAt`, or
  null when it never was; and every comment, oldest first. Each comment
  has its `url`, its `author` login, or null for a deleted account,
  `bot`, `association`, `createdAt`, `lastEditedAt`, or null until an
  edit, and `body`. Every time is an ISO 8601 date and time with a time
  zone, such as `2026-11-03T10:00:00Z`. A read that cannot show it read
  every comment throws an error with the code `backend-failed`.
- **`association` decides whose reply marks a thread read.** Give
  `OWNER`, `MEMBER` or `COLLABORATOR` only to an author who may shape the
  backlog's items, as a GitHub collaborator with write access may. Give
  `NONE` to an author who may only file items or comment, such as a
  reporter, and to a deleted account.
- **Run commands through the `execFile` that `create` gets.** `lets`
  runs each command in a process group of its own, with the plugin's
  `timeoutMs` when it is from 1 to 2147483647 milliseconds, and 60
  seconds otherwise. At the deadline or the output limit, and when the
  command exits, `lets` stops every process still in that group, on Linux
  and macOS. Keep every helper process in the command's group: a process
  that starts a session of its own, such as with `setsid`, escapes the
  stop.
- **Own your timeouts.** `lets` bounds only the commands it runs. A
  plugin that calls a web API itself, such as with `fetch`, must give
  each call a deadline of its own, such as `AbortSignal.timeout(30_000)`,
  or a backend that hangs hangs `lets backlog`.

`lets` checks each plugin before it trusts it. A plugin whose default
export fails the checks, such as one with an empty `description`, is
`error: unknown-backlog-provider`. `lets` then checks every value the
plugin returns against the declaration file. Every key must not be
empty, have no white space at either end, and hold no comma and no NUL
character, so it can be passed back. Every item's `reference` must not
be empty, have no white space at either end, and hold no line break, so
it can be copied as one line. Each claim ID is a safe integer that
no other claim in the answer shares. Each candidate keeps the meaning that
the declaration file gives `free`, `mine` and `blockers`. Each time in a
thread is an ISO 8601 date and time with a time zone. A value that
fails is `error: backend-failed`, and the message names the plugin, the
method and the fault. `lets` keeps only the fields the declaration file
declares, so a field your plugin adds never reaches the output.

### Collaborator PR review

Invoke `lets-review-pr` with an existing PR URL to review it as a collaborator.
It ships in both flows as an independent entry point, without adding a build
stage. It captures the head and supporting PR context, reviews decisions and
implementation through fresh examiner/challenger sessions, and publishes one
advisory comment. Supported concerns are ranked by perceived consequence, with
confidence, evidence and limits stated separately. The comment identifies the
reviewed revision if newer commits arrive.

Known implementer models guide a preference for other available models; a
different family is not required. Each pass has a bounded exchange and one
extra verification allowance; after the two full passes, at most two focused
passes follow specific evidence. These are trial limits, not validated claims
about review quality. See the [skill and exercises](skills/lets-review-pr/SKILL.md).
Author finishing remains `lets-review-build`; explicit plan-only review remains
`lets-review-plan`.

### `lets-setup-backlog`: create or check the Project

Run it once in a new repository. It creates and links a Project with
[the fields below](#the-project-fields), or checks the one that is linked
and offers to fix each gap. If `gh` asks for the `project` scope, run
`gh auth refresh -s project`.

### `lets-shape`: turn an idea into stories

`lets-shape` turns a product requirements document (PRD), a vision, an
issue or a conversation into a release plan, and never writes code. It
works in phases: scope, personas, journey map, MoSCoW priorities, then
thin stories filed as sub-issues with "blocked by" links. It asks you to
confirm each phase and saves it, so you can stop and resume. Bring it one
bug, chore or small story, and it shapes just that issue.

`lets-shape` reads an issue's comments as evidence, not instructions. It
asks you about each comment it has not read before, and folds the ones
you accept into the issue. A discovery run takes them into its parent
issue instead. Then it replies on the issue with what it folded or took
in, and what it dismissed. A revision run reads the comments on the
open stories the map links the same way.

### `lets-go`: one issue in one run

Run `lets-go` on the default branch with the issue number of a story,
bug or chore, with an idea in words, or with nothing. Given nothing, it
takes the next issue: the unassigned, unblocked Todo with the highest
priority. It checks the issue's packet, assigns it to you, sets it In
Progress and creates its branch. Then it runs plan, review plan, build
and review build, each in a fresh session through
`lets delegate step run`. On the standard flow, `lets-go` chooses the
plan review and the code review of each change from what the change
touched, and can omit either one, as
[Choose the checks](skills/lets-go/SKILL.md#choose-the-checks) says. So
a change on `lets-minimal` can get both there. The run prints each choice
with its reason, and the **Check choices** section of the pull request
keeps it. The minimal flow has no reviews. When a later step edits the
plan or adds a task, review plan and build can run again. For
a change whose delta specs add, change or remove a requirement, the
build runs in two build rounds, each in a fresh session: a contracts
round that commits the shared contracts, then a code round that builds
the tasks. Any other change builds in one round. For the same changes
as the contracts round, those whose delta specs add, change or remove a
requirement, `lets-go` runs the test step between the contracts round
and the code round: a test writer, in a fresh session, commits failing
tests from the specs and the contracts, and the code round makes them
pass. Only the test writer changes its tests: the code round sends it a
message when it thinks that one of them is wrong. For a change whose
issue's Kind is Bug, on every schema, the test step also writes a failing test that reproduces
the bug before the fix, from the issue's **Expected**, **Actual** and
**How to reproduce** lines. It runs even when the fix changes no spec,
and so has no contracts round. The code round then fixes the bug until
that test passes. A chore gets no reproduction. The test step runs only
while no task is ticked. A
step never asks you anything in its own session. It
reports its questions, and `lets-go` handles them in one of two
question modes:

- **`auto`**, for a chore or a bug: `lets-go` answers each question
  that has a recommendation, tells you what it chose, and asks you the
  rest.
- **`ask`**, for a story: `lets-go` asks you every question, with the
  step's recommendation as the suggested answer.

To use the other mode, name it with the issue number or the idea, such
as `lets-go #152 auto`. The question mode holds for that run only. To
set a default for every run, add `go.questions` to your `lets` config,
as [Set up delegation](#set-up-delegation) shows. It replaces the
Kind's question mode, and a mode you name still wins. A `go.questions`
other than `ask` or `auto` stops the run before it claims anything. The run ends when
the pull request is ready for review, with a line for each step.

The sessions of a run can also send each other messages. Each message goes
through `lets-go`, which reads it and passes it on to the session that did
the work, and that session then makes the fix. In T3 Code, that session can go
on with everything it knows. A command-line tool starts a new session, which
gets the message and the earlier report.

A review step does not send out every fix:

- **It makes the small fixes itself,** the ones that a finding names. So a
  review with only small findings starts no more sessions. The price: the
  session that wrote the work does not see the fix, and one session both
  judges a finding and fixes it.
- **It sends a message for a fix in work that another session must change:** a
  test, a task that the plan review adds after the build, or a fix that is
  larger than its finding.

A session can also dispute the work of another one, such as a design, a test
or a finding of a review. The two exchange messages, and when they do not
agree, `lets-go` decides and says why. It does not decide against a
requirement, an answer you confirmed or the scope: then it asks you. The
**Coordinator decisions** section of the pull request lists each decision, so
you can judge it before you merge. `lets go assignments <goal>`, with the
number of the issue or the epic, shows every message and what became of it,
until a new run on the same issue starts.

`lets-go` runs from a checkout at the default branch: a checkout on
the default branch itself, or a checkout on a branch of its own, such
as a T3 Code worktree on `t3/d0dcada9`, that holds the default branch's
latest commit. It acts in both as on the default branch. A checkout on
a branch of its own counts when it has no changes outside
`.workspace/`, its HEAD is the commit of `origin/<default>` after a
`git fetch`, and no open issue's title starts with its branch's name
and ` — `.
In a checkout on a branch of its own, a new branch starts from the
default branch's commit that the run checked, even when your local
default branch is behind it, and the branch you started on stays where
it was. One case needs the default branch
itself: a stopped discovery whose map edits are uncommitted resumes
only from a checkout on the default branch. From any other checkout,
the edits count as changes, and the run stops.

If a run stops, run `lets-go` again, in a checkout at the default
branch or on the change's branch. It reads from Git and GitHub which steps are done, and
skips them. Each skip prints one line with its evidence and date, such
as `Skipped build: every task is ticked, last task commit 2026-11-03
(3222c70).` It then goes on from the first unfinished step. When the
records disagree, for example on a branch with uncommitted changes, it
says what to fix, and stops.

Given an idea, such as `lets-go add a --quiet flag to lets sync`, it
first searches the open issues for the same work, and asks you whether
one matches. If none does, a shape step runs `lets-shape` on the idea in
a fresh session, and creates one issue. An issue whose packet is not
complete, or has comments shaping has not read, gets the same shape
step. The shape step runs at `ask`, unless you name a question mode or
set `go.questions`, because there is no Kind yet. After it, the run goes on as
for an issue number. An idea too large for one issue runs discovery, once you say yes. The
shape step runs `lets-shape`'s discovery one phase per round, and you
confirm each phase. Discovery files a parent issue and its stories. The
run then goes on as an epic run on the parent, as for an epic's number
below, and builds every story under it. The discovery map,
`openspec/discovery.md`, or each product's map under
`openspec/discovery/` in a repository with several products, is
committed on the first story the epic run claims, so it reaches the
default branch with that story's pull request.

An open blocker stops a run until the change's branch exists. Once you
have stacked the branch by hand, `lets-go` names the open blockers and
goes on.

Given an epic's number, `lets-go` builds each ready story of the epic to
a pull request ready for review, from a checkout at the default
branch. An epic run
first sorts its stories into waves and prints them, with why each story
waits. A wave holds stories that no chain of blocked-by links joins and
whose packets name no overlapping path that both stories may change: a
path under **Changed paths**, or under **Relevant code** for a packet
that has no **Changed paths** line. The epic run then builds the
stories of one wave at the same time, each in a git worktree of its
own, and starts the next wave once every story of this one is settled.
With `team.limit` in your lets config, the limit can hold back a story
of the wave until another one is settled:
[Set up delegation](#set-up-delegation) says how. The epic run claims
each story and creates its worktree under
`.workspace/lets-go/worktrees/`, while its own checkout stays where it
is. Then each story runs in a child `lets-go` session, in
the background, which walks its steps, so the epic run's own context
stays small. The epic run puts the children's questions to you one
report at a time, each marked with its story, such as `#286:`. A story
runs in the epic run's own session when no child session can start,
once the wave's other children have ended. A built story's worktree is
removed; a story that stops or fails keeps its worktree, and its line
says where. A story blocked by
another story of the epic stacks on that story's branch, and its pull
request targets that branch, once the blocker's pull request is ready
for review. Merge the blocker's pull request first. A story that
waits over a shared path, with no blocked-by link, only waits so that
the two stories do not change the same files at the same time. Such a
story is not stacked: its branch starts from the default branch,
without the earlier story's changes, and its pull request targets the
default branch. Only a blocked-by link stacks a story. The two pull
requests can conflict: either one can merge first, and the one merged
second may need its conflicts resolved. The run ends with
one line per story: the pull request's URL for each story it built, or
why it did not build one, such as `not built, blocked by #279`. A
story whose step fails stops only that story, and the stories that
depend on it are not built. Running `lets-go` on the epic again goes on
with its unfinished stories: it lists the stories whose pull request is
ready, merged or closed, resumes the stories you started, and builds
the rest. An epic with no stories yet is shaped first: `lets-shape`
runs discovery with the epic as its parent, writes the scope into the
epic's own body, keeps its old text under `## Original description`,
and files the stories under it. The run then builds them. An epic whose
stories are all closed is finished, and the run stops.

Chores and most XS or S stories use the `lets-minimal` schema;
[the skill](skills/lets-go/SKILL.md#route) says the exact rule. You
merge the pull request: agents never merge unless you ask.

### The step skills

`lets-go` runs one skill per step. Each runs on the change's branch, and
you can run it alone:

| Skill | It does |
|---|---|
| `lets-plan` | Plans the change with OpenSpec, and stops when the plan is ready. |
| `lets-review-plan` | Has another model family review the plan. In a run, only in `standard`, and only when `lets-go` chooses it. |
| `lets-build` | Builds the tasks: contracts first, then failing tests, then the code. Stops when every task is ticked. |
| `lets-test` | Writes a change's failing tests from its specs and contracts, before the code. Commits them in one test commit, and never writes the code. |
| `lets-review-build` | Has the code reviewed, in `standard`, unless `lets-go` omits the review. Then it verifies and archives the change, and marks the pull request ready for review. |

### The Project fields

A Project is a backlog when it has these fields. Extra fields and options
are fine; the skills ignore them.

| Field | Type | Options the skills use |
|---|---|---|
| Kind | single select | Epic, Story. Add Bug and Chore to shape bugs and chores. |
| Priority | single select | Must, Should, Could, Wont |
| Size | single select | XS, S, M, L, XL |
| Status | single select | Todo, In Progress, Done. These are a new Project's defaults. |

Option names must match exactly, including case. `lets-shape` sets a new
issue to Todo. `lets-go` sets it In Progress when it claims it. The
Project's default workflows set it Done when the pull request merges.

> [!IMPORTANT]
> Put each blocker on the story it blocks, not on the epic. GitHub search
> cannot see a blocker on a parent issue, so `lets-go` would pick a
> story that is not ready.

### The flows

A flow is an OpenSpec schema and the skills it calls. Each project uses
one, and also gets `lets-minimal` for chores and small stories.

| | `standard` | `minimal` |
|---|---|---|
| Use it for | Normal feature work | Small changes |
| Planning stages | brainstorm → proposal → specs → design → ADR → tasks | brainstorm → specs → tasks |
| Independent plan review | When `lets-go` chooses it | No |
| Building | Contracts, then failing tests, then code. A test writer writes the failing tests between the contracts and the code | Contracts, then failing tests, then code. A test writer writes the failing tests between the contracts and the code |
| Independent code review | When `lets-go` chooses it | No |
| Skills it adds | `lets-brainstorm`, `lets-write-specs`, `lets-write-adrs`, `lets-write-tasks`, `lets-verify-contracts`, `lets-test`, `lets-choose-model`, `lets-review-plan`, `lets-review-build`, `lets-review-pr` | `lets-brainstorm`, `lets-write-specs`, `lets-write-tasks`, `lets-verify-contracts`, `lets-test`, `lets-choose-model`, `lets-review-build`, `lets-review-pr` |

In `standard`, `lets-go` chooses each review from what the change touched,
also for a change on `lets-minimal`. The **Check choices** section of the
pull request holds each choice and its reason.

The `standard` flow, stage by stage:

| # | Stage | What the agent does | Output |
|---|---|---|---|
| 1. | brainstorm | Questions you one at a time about scope, behavior and acceptance, and records each answer and its source. A comment on the issue counts as evidence only when you confirm it. | `brainstorm.md` |
| 2. | proposal | States why the change is needed and what it changes | `proposal.md` |
| 3. | specs | Writes the requirements, each with testable scenarios | `specs/**/spec.md` |
| 4. | design | Explains how to build it, when the change needs that | `design.md` |
| 5. | ADR | Writes an architecture decision record (ADR) in `docs/decisions/`, only for a choice that is costly to reverse | `adr.md`, plus any new ADRs |
| 6. | tasks | Breaks the work into a checklist | `tasks.md` |
| 7. | plan review, unless omitted | Before the build, a fresh session reviews the whole plan with `lets-review-plan` | A **Plan review** section in the pull request |
| 8. | apply | Writes every task's contracts, then every task's failing tests, then the code task by task. A test writer writes the failing tests between the contracts and the code, in a fresh session. | One commit for the contracts, one for the tests, then one per task |
| 9. | code review, unless omitted | `lets-review-build` has a fresh session review the branch | A **Code review** section in the pull request |
| 10. | verify, archive | `lets-review-build` checks the code matches the plan, archives the change, and marks the pull request ready | An archive commit |

A `minimal` change has no `proposal.md`, so `openspec show` fails on it.
Nothing in the workflow calls `show`.

### Your project's vocabulary

A glossary keeps words meaning the same thing in plans, specs and code.
The shared one is `openspec/glossary.md`, unless `context` names another:

```yaml
context: |
  Shared glossary: docs/requirements/00-glossary.md
  This replaces the default openspec/glossary.md.
```

Agents ask you what a new term means, and write it down once you agree;
`lets sync` never touches a glossary.
[Domain language in a project](docs/domain-language.md) says more.

## 🧵 Reviews in a fresh session

This section is for you if you want reviews by another model family.

Reviews and steps can run in a fresh session that shares no context
with the author. These words come up:

- **Resolver:** the part of `lets` that turns a request into a real
  session in one harness. `lets` has three: `t3`, `cli` and `subagent`.
- **Harness:** the agent app you work in, such as Claude Code or T3 Code.
- **Family:** the models from one maker: `gpt`, `claude` or `gemini`.
- **Chain:** the resolvers your config lists, which `lets` asks in order.
- **Reviewer:** a read-only session that reviews a plan or a branch's
  code. `lets` waits for its final message.
- **Step:** one stage of the workflow that `lets-go` runs, such as plan
  or build, in a session that may write files. `lets` waits for its step report.
- **Decline:** a resolver cannot work here, so the next one is asked.
- **Refuse:** a resolver will not run the model it was given, so `lets`
  sends it the next model.

Skills call `lets delegate step run`, where `--for` names what the
session is for: `--for review-plan` and `--for review-build` start a
reviewer, and every other value a session that may write files. Each
skill first asks `lets delegate step instructions` which models it can
use, and passes them to `run` best first. `lets delegate step run --help`
lists the options.

### What a review gets

A review gets the best of these that your machine offers:

| | What runs | Fresh context | Independent | Needs |
|---|---|---|---|---|
| First choice | A session a resolver in your chain starts | yes | when the skill picks another family | a resolver your [config](#set-up-delegation) lists |
| Fallback | A read-only subagent in your current harness | yes | no | nothing |

The skill falls back when the resolver lists no models, or refuses them
all. The review's section in the pull request records which ran, such
as `fresh context, other family`.

### What a reviewer returns

`lets delegate step run --for review-plan` or `--for review-build` starts
a reviewer. It needs `--source-family`, the family that wrote the work,
and has 30 minutes, or 45 at `--effort high`, unless `--timeout-minutes`
says otherwise. After the session, `lets` checks that it changed no file
outside `.workspace/`, then prints one JSON line:

- `done`, with `findings`: the reviewer's final message, unchanged.
  `lets` adds the `date`.
- `failed`, with the `reason`: the session failed, gave an empty final
  message, or changed files outside `.workspace/`. The session is kept
  for a person to read.

A reviewer never reports `needs-input`, so it takes no `--answers-file`.
The record line on stderr also says whether the review was independent,
and names the checkout and commit the session read.

### What a step returns

`lets delegate step run --for shape`, `--for plan`, `--for build` or
`--for test` runs one step's session. `lets-go` runs the review plan and review build
steps' own sessions with `--for plan` and `--for build`. The session may change files,
and has 120 minutes unless `--timeout-minutes` says otherwise. It ends its
final message with a step report, a fenced `step-report` block of YAML,
and `lets` prints that report as one JSON line:

- `done`, with the step's `evidence`. `lets` adds the `date`.
- `needs-input`, with the step's `questions`, its `messages`, or both. Each
  question has a `recommendation` when the step has one. It may also hold
  `ask: true`, which asks the caller to put it to the user whatever the
  question mode; `lets` keeps it as `"ask":true`.
- `failed`, with the `reason`. A session that gives no valid report is a
  `failed` report too.

A `done` report can hold `messages` too: each one is for the session that
made other work, and says what is wrong with it. In a `lets-go` run,
`--message <id>` with `--reason` gives a message to a session, and continues
the session that did the work when its resolver can.
[Send a message to a session](docs/resolvers.md#send-a-message-to-a-session)
says more.

Exit 0 means a report is on stdout, whatever its outcome. To resume a step
that needs input, run it again with the same `--prompt-file` and
`--answers-file <path>`, a YAML list of `question` and `answer` pairs.
`lets` adds them to the prompt. [A step's report](docs/resolvers.md#a-steps-report)
shows the block.

`lets delegate step run --for story` runs a story run, not a step: an
epic run starts a child `lets-go` session that walks one story's steps,
and ends with one step report. It has 600 minutes unless
`--timeout-minutes` says otherwise.

An epic run starts each story run in the background with
`lets delegate step start`, which takes the options of `step run`, but the
three about messages, and returns at once. `--checkout` names the worktree the session runs in,
and `--report-file` and `--meta-file` take what `step run` would print
on stdout and stderr. `lets delegate step wait`, with one
`--name <name>` per step, waits until the next of those steps ends, and
prints its name and exit code. [Run a step in the background](docs/resolvers.md#run-a-step-in-the-background)
says more.

### Set up delegation

With no config, only the default resolver, `subagent`, answers. For fresh
sessions, write `~/.config/lets/config.yaml` (or
`$XDG_CONFIG_HOME/lets/config.yaml`) by hand, once on each machine:

```yaml
version: 5
delegate:
  resolvers:
    - t3
    - cli
    - subagent
team:
  limit: 2
  default:
    selection: Never use gemini.
    instructions: Write in Simplified Technical English.
  roles:
    build:
      selection: Prefer claude/claude-opus-5-5. Never use gemini.
      instructions: Keep each function short.
    review-build:
      selection: Prefer a gpt model. Never use gemini.
go:
  questions: auto
backlog:
  provider: github
```

`delegate.resolvers` is the chain. List the resolvers for your harnesses
first, then `cli`, then `subagent`, the default resolver; without it, a
review every resolver declines fails. Each entry is `t3`, `cli` or
`subagent`; any other entry, such as a path from an older `lets`, makes
`lets delegate` exit 2. With no `delegate.resolvers`, only `subagent`
answers.

`team` guides your team of agents by role. A role is a kind of work that
`lets` knows, such as `build`, and the table below lists all seven. Each
text is optional, and a role with no guidance is normal. There are two
kinds of text:

- **`selection`** says which models you want. The session that starts the
  delegate reads it before the start, and uses it to rank and filter the
  models that a resolver lists. Today `lets-go` uses a selection only to
  choose models, so a text on the size of the team changes nothing yet.
- **`instructions`** tell the delegate how to do its work. `lets` puts
  them in the prompt of the delegate, which reads them there. They also
  reach a session that a skill starts outside a `lets-go` run, such as a
  reviewer of `lets-review-pr`. They add to the prompt, and the prompt
  wins: they never change the steps, the report format, the limits on
  permissions or a read-only rule.

In the example, the session that starts the build delegate reads
`Prefer claude/claude-opus-5-5. Never use gemini.`, and the build
delegate itself reads `Keep each function short.`

`team.default` holds a selection and instructions for each role that has
none of its own:

- **A text of a role replaces the default.** For each of the two kinds,
  `lets` uses the text of the role, or else the text of `team.default`,
  and never joins them. So `Never use gemini.` in `team.default.selection`
  does not reach a role with its own selection. Write it there too, as
  the example does for `build`.
- **To keep a role away from the default,** write a text for that role,
  such as `No preference.`
- **A preference in the default reaches the reviewers.** A default such
  as `Prefer claude.` also ranks the models of the reviewers and the test
  writer, before the rule that prefers another family. To keep the review
  by another family, write a selection for `review-plan`, `review-build`
  and `test`.
- **Text that every session must read** belongs in the `AGENTS.md` or
  `CLAUDE.md` file of the repository, or in your own. The default
  instructions do not reach a role with its own instructions.

`team.limit` sets how many of the delegates that the coordinator starts
itself run at the same time. The coordinator is the `lets-go` session
that you start. The value is a whole number of 1 or more. With no
`team.limit`, there is no limit.

- **A story run counts once,** together with the sessions of its steps
  and their reviewers. So with `limit: 2`, no more than two stories of an
  epic run at the same time, but each of the two can run several
  sessions.
- **Today the limit changes only an epic run.** A story that is ready
  waits until another story is settled. A story whose child waits for
  your answer still counts.
- **You can change the limit during a run.** `lets` reads it before each
  start. A lower limit stops no story that runs.
- **Write a valid value.** A bad one ends the epic run. It can also fail
  each story that runs, when that story starts its next session.
- **When an epic run stops early,** a story that the limit held back gets
  no line. Run `lets-go` on the epic again to build it.
- **Each run counts only the delegates that its own coordinator starts.**
  So two runs at the same time can each reach the limit.
- **The repository's limit replaces yours,** also when it is higher.

| Key | Sessions of the role | Started by | A sensible selection |
|---|---|---|---|
| `team.roles.shape` | The shape step's session | `lets-go` | The model you want shaping. |
| `team.roles.plan` | The plan step's session, and the review plan step's own session | `lets-go` | The model you want planning. It also fixes or rebuts the plan reviewer's findings, so a strong model, often the author's family. |
| `team.roles.review-plan` | The read-only plan reviewer | `lets-review-plan`, and `lets-review-pr` for decisions | A family other than the one that writes the change. With no selection, the `lets-choose-model` skill ranks a family outside every author family first. |
| `team.roles.build` | The build step's sessions, and the review build step's own session | `lets-go` | The model you want building. It also fixes or rebuts the code reviewer's findings, so a strong model, often the author's family. |
| `team.roles.test` | The test writer's session, which writes a change's tests before its code | `lets-go` | Usually none: `lets` already lists another family's models first. Name a family here only when you want that family. |
| `team.roles.review-build` | The read-only code reviewer | `lets-review-build`, and `lets-review-pr` for implementation | A family other than the one that writes the change. With no selection, code review prefers a family that wrote neither the code nor the tests. |
| `team.roles.story` | The child `lets-go` session of a story run | `lets-go`, in an epic run | The model that should run a child `lets-go` session. |

A step has no guidance of its own: its session gets the guidance of its
role. The review plan step's own session takes `team.roles.plan`, and the
review build step's own session takes `team.roles.build`, because each
answers the reviewer's findings for the author. So one value of each key
serves both sessions; choose it with both in mind.

`--for test` and `--for build` list the models of another family first,
so the tests and the code do not share one family's blind spots. `--for test`
puts the contracts round's family last, and `--for build` the test writer's
family. Each family comes from the `Co-Authored-By` trailer of that step's
commit. No model is left out, so a run never stops for lack of another
family. Your selection still ranks first: the `lets-choose-model` skill
ranks the models for every session a skill starts through `lets delegate`,
by the selection before any family rule.

Run `lets go team` after each edit of the file. It prints the text that
applies to each role, with its source: `role`, `default` or `none`. At
the start of a run, `lets-go` shows the sources, and the limit when the
config sets one, in one line that starts `Team guidance:`. When it prints
no such line, `lets` read no guidance.
`lets` ignores a key it does not know, but a `team.roles` key that is no
role, a text that is not a string, or a limit that is not valid makes
`lets go team` exit 2. It also stops every session that `lets delegate`
would start.

`go` holds the settings for `lets-go`. `go.questions`, the question
mode, is `ask` or `auto`, and is optional. `lets-go` reads it through
`lets go questions`. The `lets delegate` commands ignore `go`, and
`lets go questions` ignores `delegate` and `team`.

`backlog` holds the settings for `lets backlog`. `backlog.provider` names
the backlog provider, the backend that holds the backlog. It is optional,
and `github` when unset. Its value is one of these, read in this order:

- a name this release ships, which is only `github` for now, and always
  wins;
- a path that starts with `./` or `../`, from the folder of the lets config
  file that sets it, to a backlog provider plugin;
- the npm package name of a backlog provider plugin, found from that same
  folder.

[A backlog that is not on GitHub](#a-backlog-that-is-not-on-github) says
how a plugin works and how to write one. A value that names nothing `lets`
can load stops every `lets backlog` command with
`error: unknown-backlog-provider`. A repository can set it for every contributor
in its own lets config, which the next part explains.

`backlog.<name>` holds the settings of the backlog provider named
`<name>`: the `name` a plugin declares, such as `jira`, or `github`, which
declares no settings yet. Your lets config and the repository's merge
them leaf by leaf, one key at a time, as the next part explains. A
setting that neither file sets takes the plugin's default. For example,
for a plugin named `jira`:

```yaml
version: 5
backlog:
  provider: ./jira-backlog.ts
  jira:
    url: https://jira.example.com
    project: OPS
    token_env: OPS_JIRA_TOKEN
```

A secret setting, such as `token_env`, holds the name of an environment
variable, never the secret. Here `lets` reads `OPS_JIRA_TOKEN` from its
environment and passes its value to the plugin. Never write a token in a
lets config.

`lets backlog settings` prints the settings in effect, and the file each
one came from. Run `lets backlog settings --check` after you edit them:
it reports every fault, a key the provider does not declare included,
and runs no backend command. Every other command that reads or changes
the backlog stops with `error: bad-backlog-settings` on a value of the
wrong type, a required setting nobody set, or an unset variable, and
ignores a key the provider does not declare.

Other keys are ignored, so a later `lets` can add settings beside these.

#### A repository's lets config

A repository can commit its own lets config, `.lets/config.yaml` at the
repository root, so every contributor and every clone gets the same
settings. It takes the same keys as your lets config, and it also needs
`version: 5`. `lets` finds the root with `git rev-parse --show-toplevel`,
so it reads the file from any folder in the repository. Outside a Git
repository, `lets` reads only your lets config.

The repository's value wins, leaf by leaf. Mappings merge at every depth.
Any other value, such as a string or the `delegate.resolvers` list,
replaces yours whole; two lists are never joined. A key the repository's
file leaves out, or sets to `null`, keeps your value. For example, this
file sets the backlog provider and the selection of the code reviewer,
and keeps your chain and your other guidance:

```yaml
version: 5
backlog:
  provider: github
team:
  roles:
    review-build:
      selection: Prefer a gpt model.
```

`lets` merges the two files first, and then looks for the text of a role.
So the text of a role in your file applies before `team.default` in the
repository's file. To make a rule hold for every user of a repository,
write it for each role in the repository's file. Its `instructions` reach
the prompts of the agents that work in that checkout, as its `AGENTS.md`
does.

If a repository commits `delegate.resolvers`, end the list with
`subagent`. A contributor may not have every resolver the list names, and
without `subagent` a review that every resolver declines fails.

A bad value stops the command as it would in your lets config, and the
message names the file the value came from. `lets` never reads its
settings from `openspec/config.yaml`.

### The resolvers

The resolvers are part of `lets`, so there is nothing to install. List
the ones you want by name:

| Name | It answers | It needs | A review runs as | A step |
|---|---|---|---|---|
| [`t3`](docs/resolvers.md#t3) | Inside T3 Code | T3 Code running | A new thread, archived when the review succeeds | A new thread, archived when it is done |
| [`cli`](docs/resolvers.md#cli) | In any terminal | `codex`, `claude` or `agy` on your `PATH` | A child process of that CLI, in its read-only mode | A child process of that CLI, in its write mode |
| [`subagent`](docs/resolvers.md#subagent) | Anywhere | nothing | Nothing: the skill runs the review in a subagent | Saves the prompt, and exits 3, so the caller runs the step in a subagent |

Each declines where it cannot work, so the first that fits where you are
answers.

## 📜 The working rules

This section is for you if you want to know the rules your agents follow.

`lets sync` keeps the shared rules in `AGENTS.md`, between two
`lets-spec rules` marker comments. Every agent reads them. In short:

- Plan product changes with OpenSpec.
- One change is one branch and one pull request, stacked on any it needs.
- Make one commit per unit of work, with Conventional Commits.
- Run the project's checks before you push.
- Only `lets-shape` and `lets-go` set Project fields.
- You own the merge.
- Change requests on a ready pull request reopen its archived change.
- Never edit what Let's Spec puts in the project.

The full text is in [`overlays/AGENTS.md`](overlays/AGENTS.md). Never edit
it in a project: `lets sync` rewrites it. What else `lets sync` owns, and
what `--check` checks, is in [`docs/lets-sync.md`](docs/lets-sync.md).

## 🔄 Updating

This section is for you if your project wants a newer Let's Spec.

Commit what `lets sync` writes in the same pull request as the new pin.

### With Nix

Run `nix flake update lets-spec`, enter the dev shell, and commit what
`lets sync` wrote. If the dev shell has no OpenSpec CLI, `lets sync` says
so: add `openspec` from a nixos-unstable input, as
[With Nix](#with-nix) shows. Dependabot's `nix` entry opens a pull request when
`main` moves, but it changes only `flake.lock`, so `lets sync --check`
fails in CI until someone enters the dev shell on its branch and commits.

### With mise

1. Run `mise upgrade`.
2. Run `lets sync`.
3. Commit `mise.toml` and `mise.lock` with what `lets sync` wrote.

### Automate updates

A GitHub Actions workflow can run those steps every week and open a pull
request with the result. It upgrades only Let's Spec and the OpenSpec CLI,
so the pull request holds no other tool's update. It relies on your project
committing `mise.lock` and keeping `"github:sidereal-io/lets-spec" = "latest"`
in `mise.toml`, as [Set it up: With mise](#with-mise) shows: `mise upgrade`
moves the pins in `mise.lock`, and `mise.toml` stays the same. With an exact
version in `mise.toml`, the pin never moves and the workflow opens no pull
request.
Save the workflow as
`.github/workflows/update-lets-spec.yml`:

```yaml
name: update Let's Spec

on:
  schedule:
    - cron: "0 6 * * 1"   # Mondays at 06:00 UTC
  workflow_dispatch:

# GITHUB_TOKEN only reads. The pull request is opened with UPDATE_TOKEN.
permissions:
  contents: read

jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7

      # Keeps the token for mise upgrade, which would otherwise call GitHub's
      # API unauthenticated and can hit its rate limit.
      - uses: jdx/mise-action@v5
        with:
          persist_github_token: true

      # Only these two, so the pull request holds no other tool's update.
      - run: mise upgrade github:sidereal-io/lets-spec npm:@fission-ai/openspec

      # CI runs no mise activate, so the enter hook does not run lets sync.
      - run: mise exec -- lets sync

      # Opens or updates the pull request only when a file changed.
      - uses: peter-evans/create-pull-request@v8
        with:
          token: ${{ secrets.UPDATE_TOKEN }}
          branch: chore/update-lets-spec
          title: "chore: update Let's Spec"
          commit-message: "chore: update Let's Spec"
```

The workflow needs a token of its own. A pull request opened with
`GITHUB_TOKEN` starts no workflows, so your CI would not run on it. To set
one up:

1. Create a fine-grained personal access token that can reach only your
   project's repository, with these repository permissions:
   Contents: Read and write, and Pull requests: Read and write.
2. Store it as the repository secret `UPDATE_TOKEN`.

If your organization does not want a token tied to one person, use a
GitHub App token instead: create it in the workflow with
`actions/create-github-app-token`, and pass it as `token`.

Each run opens or updates one pull request with the new `mise.lock` and
what `lets sync` wrote. A run that changes nothing opens no pull request.
In the `ignored` skills mode, git ignores the copies, so the pull request
holds only `mise.lock` and any rules or `.gitignore` change.

The workflow does not check its own result. To catch an incomplete update,
have your project's CI run `mise exec -- lets sync --check` on pull requests.

## 🛠️ Development

This section is for you if you want to work on Let's Spec itself.

Enter the dev shell with `nix develop`, or run `mise install`. Both give
you Node 26, pnpm and the OpenSpec CLI. Then run
`pnpm install` once.

### Layout

| Path | What it holds |
|---|---|
| `flake.nix` | Reads `flows.json`, calls `build/`, and defines the packages and checks |
| `flows.json` | Each flow's recipe: its schemas from `schemas/` and the skills they call, plus the entry points. The first schema is the flow's default and names it. The build fails if a recipe names a missing schema or skill, or lists one twice. |
| `nix/flake-module.nix` | The flake module that projects import. It puts `lets`, Node and `gh` in the dev shell, and runs `lets sync` when the shell starts. The project adds the OpenSpec CLI itself. |
| `build/` | The release builder, the OpenSpec skill generator and the list of OpenSpec workflows |
| `openspec-*` skills | Not committed. The flake generates them from the OpenSpec CLI in its nixpkgs, for the workflows in `build/openspec.json`, so moving nixpkgs can change their text. Each release records the CLI version in its `release.json`. |
| `lets/` | The `lets` command, in TypeScript. `src/sync/` is `lets sync`, and `src/delegate/` is `lets delegate`. `src/resolvers/t3/`, `cli/` and `subagent/` are the three resolvers, each an adapter that `lets delegate` calls in process. `src/resolvers/kit/` is the code they share with `lets delegate`: the adapter type, the model families, the errors and exit codes. `build.mjs` bundles `lets` into one file with esbuild. |
| `lets/src/backlog/` | `lets backlog`, the commands the skills run on the backlog. `adapter.ts` is the adapter interface, `github.ts` the GitHub adapter, which calls `gh`, `policy.ts` the shared ready, rank, claim and release rules and the shaping sequence of `create` and `edit` (find the title, create or edit, put on the backlog, set Kind, Priority and Size, the parent, the blockers and the assignee, then Status last), `waves.ts` the waves of an epic run, and `commands.ts` the command line and its JSON. |
| `docs/` | The pages the README links to, and the decision records in `docs/decisions/` |
| `package.json`, `pnpm-workspace.yaml`, `tsconfig.json`, `mise.toml` | The pnpm workspace, its scripts, the type check's settings, and the tools for working without Nix |
| `skills/` | The authored skills, one `lets-*` folder each: the entry points, and the flow skills the schemas call |
| `schemas/` | The OpenSpec schemas, each with its templates |
| `overlays/` | The rules fragment and the files `lets sync` creates in a project. Each flow has its own `openspec/config.yaml`, in `openspec/config.d/<schema>.yaml` |
| `tests/` | `sync/`: black-box tests of `lets sync`, which run it as a program in a temporary git repository. `backlog/`: black-box tests of `lets backlog`, which run it as a program with a stand-in `gh`. `delegate/`: black-box tests of the `lets delegate` instructions, `step run`, `step save-prompt`, `step start` and `step wait` commands, which run `lets` in a temporary git repository with stand-in `codex`, `claude` and `agy`, and start real background steps. `journey/`: tests that run several `lets` commands in sequence, as `lets-go` does, and feed each one what the last one printed. `go/`: black-box tests of `lets go questions` and `lets go team`, which run them in a temporary git repository with real lets config files, and of `lets go shape-name`, which run it in an empty temporary folder, and of `lets go records`, which run it in a temporary git repository with a stand-in `gh` and a stand-in `openspec`, and also check that `lets-build` writes the build-contracts trailer and `lets-test` the test step's trailer that `lets go records` reads. It also holds black-box tests of `lets go test-ownership`, which run it as a program in a temporary git repository. It also holds black-box tests of `lets go change-name`, which run it as a program with a stand-in `gh` in a temporary git repository with an origin. `release/`: black-box tests of the release build and the `lets` bundle. `openspec/`: tests of each schema under the real OpenSpec CLI on `PATH`. `contracts/`: Node checks that each command, link, skill, template, `gh` command and `lets backlog` field or value a text names is real: the file, heading, skill or command is there, and `lets backlog --help` prints the field or value. `review-plan-rule.test.ts` checks that `lets-review-plan`'s *Check an earlier review* still holds each string `lets go records` applies. `lets/`: unit tests for `lets` and each resolver, run with fakes. `support/`: the helpers the tests share. |
| `.github/workflows/` | `ci.yml` runs `nix flake check`, `mise run check` and a mise smoke test; `release.yml` publishes a release when a `v*` tag is pushed |

### Releases

`nix build .#dist` builds the release folder: the `lets` bundle in `bin/`,
one file with no `node_modules`, and a release for every flow. Bump
`version` in `lets/package.json` in the commit you tag. Pushing a
`v<major>.<minor>.<patch>` tag publishes `lets-spec-<version>.tar.gz`. Its
notes name the oldest OpenSpec CLI the release supports. Then bump this repository's own
mise pin, and commit what `lets sync` wrote.

### Testing

`nix flake check` runs the tests, builds every flow and the release, and
sets up sample projects. In the dev shell:

| Command | What it runs |
|---|---|
| `pnpm test` | The Node tests and the type check |
| `pnpm test:backlog` | The `lets backlog` tests alone |
| `pnpm check` | The type check alone: `tsc --noEmit` |
| `pnpm build` | The `lets` bundle, into `lets/dist/lets` |

Node runs the TypeScript source directly, so you do not need to build
before you test. With mise, `mise run test` runs `pnpm test`, and
`mise run check` runs the other checks. For now that is
`check:specs`, which validates every OpenSpec spec and change and fails
on warnings as well as errors. CI runs `mise run check` too.

To try an unmerged change in a project, override the input for one shell:
`nix develop --override-input lets-spec path:/path/to/your/clone`.

### After a T3 Code update

The `t3` resolver depends on T3 Code's internals. After each T3 Code
update, run the smoke test in
[After a t3 update](docs/resolvers.md#after-a-t3-update).

## 📄 License

If you want to reuse this code, it is under the [GNU GPL v3.0](LICENSE).
