<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- `selectProvider` in `lets/src/backlog/config.ts` reads the lets config once per command, with `readLetsConfig` from `lets/src/delegate/config.ts`. That returns the merged `document` and a `fileOf(key)` that names the file behind any dotted key. `fileOf` answers the user's path for a key neither file sets, so it alone cannot tell "set in the user's file" from "unset". It also splits the key on `.`, so it cannot trace a YAML key that itself holds a dot, such as `"legacy.flag"`. `mergeDocuments` records the keys the repository set as dotted strings too, so `"legacy.flag"` and `legacy: { flag }` share one record.
- `mergeDocuments` already merges `backlog.<name>.<key>` leaf by leaf and drops a repository null. The settings code needs no merge of its own. But it drops a null only at a key it visits: when the user's file has no mapping at the same place, it copies the repository's mapping whole, nulls included. So `backlog: { github: null }` in `.lets/config.yaml` keeps `github: null` in the merged document when the user's file has no `backlog`, and drops it when the user's file has `backlog: {}`.
- `run` in `lets/src/backlog/commands.ts` builds the adapter in one place: `provider.create(deps.io, deps.cwd)`, after key parsing and before `work`. `key` and a plugin's `unmarked` answer through `answer`, without `create`.
- `loadPlugin` in `lets/src/backlog/plugin.ts` checks the default export with `checkPluginExport`, then wraps the plugin as a `Provider`. Every export fault is `unknown-backlog-provider`.
- `Provider.create` takes `(io, cwd)` today, in `providers.ts` and in `types/backlog-provider.d.ts`. `createGithub` has that signature.
- `deps.env` holds the process environment. lets passes no environment variable to a plugin today.
- `readError` in `plugin.ts` keeps a plugin's error message as the plugin wrote it, and `run` prints it. The wrapper's `create` turns an error that the plugin's `create` throws, or that checking the adapter it returned raises, into a `BacklogError` before any adapter exists. A write the plugin fails becomes `WriteFailed` with the plugin's message, which `policy.ts` returns as `{ result: failed, write, message }`, exit 0. `complete`, which has one write, returns `{ result: failed, message }` with no `write`, exit 0. So a plugin's error can carry any text the plugin holds, a token included, in any of these shapes.
- `show` in `plugin.ts` writes a value as JSON, so a token inside a value that `checkedAdapter` quotes, such as what `create` returned, reaches the message escaped: `tok"9f` becomes `tok\"9f`.
- `firstLine` in `plugin.ts` keeps only the first line of an error, and the wrapper uses it before `run` sees the error: for `parseKey`, `compareKeys`, a result lets cannot read, and an adapter that `create` returned and lets cannot read, such as one whose method getter throws. So a message can hold the first line of a value that has several.
- `run` prints a `BacklogError` and rethrows any other error, which Node then prints with its stack on stderr.
- YAML lets a value hold itself through an alias, such as `&loop [*loop]`; `JSON.stringify` throws on such a value.
- YAML's `.inf`, `-.inf` and `.nan` parse as `Infinity`, `-Infinity` and `NaN`, which `JSON.stringify` writes as `null`, the same as a real null, which means unset.
- `tests/contracts/fields.test.ts` reads every field and value from `lets backlog --help`, so the help must print the new output shapes in its `{ … }` form.

## Goals / Non-Goals

**Goals:**

- One pure function computes the settings in effect and every fault. The adapter build, `settings` and `settings --check` all call it, so they cannot disagree.
- A plugin written for the current release keeps type-checking and running, with no change.
- A secret's value never leaves the `create` call through text lets writes, and never through the message of a failure lets prints, even when a plugin puts it in its error message (D9, D13). A value a plugin returns in another field, such as an item's title, is the plugin's to keep clean.

**Non-Goals:**

- Named presets that a config extends. A real GitHub setting.
- Checking keys under `backlog.<other>` for a provider not in effect, or other keys under `backlog`.
- Settings for `parseKey` or `compareKeys` (D3).
- A schema language richer than four types: no enums, ranges, patterns or descriptions.

## Test Seams

- **Primary test seam:** the black-box `runLets(['backlog', …])` suite in `tests/backlog/`. A plugin module written with `withModule`, or the fake plugin with settings read from its JSON, declares the settings. The fake plugin's log records the settings `create` received, so a test sees them without a backend. A test's secrets are made-up values. `runLets` starts from `process.env`, so each test whose plugin declares a `secret` sets, or removes with `undefined`, every variable its settings name, defaults included, in the environment it passes. A token in the developer's shell, such as `JIRA_TOKEN`, then never reaches the plugin, its log or an unset-variable test. `withPlugin`'s `as` gains an optional last argument, an `EnvChanges` it applies after its own.
- **Second seam, for what no plugin can reach:** `run` in `tests/lets/backlog/`, with a `providers` argument that replaces a shipped provider, as `claim.test.ts` does. A test there wraps `PROVIDERS.github` with a `create` that records its third argument, to show GitHub's `create` gets `{}`, and gives a provider whose adapter throws a plain `Error`, which a plugin's wrapper would have turned into `backend-failed`.
- **Existing seams reused:** `tests/backlog/plugin.ts` (`withPlugin`, `withModule`) and `tests/backlog/fixtures/fake-plugin.ts`; `tests/lets/backlog/fixtures/fake-provider.ts`, the typed fake that `run`'s tests use; `tests/contracts/fields.test.ts` for the help's new fields; `tsc --noEmit`, the type check `pnpm test` runs, which type-checks every file under `tests/` against `lets/types/backlog-provider.d.ts`. The release-folder check in `nix flake check` only strips a plugin's types and runs it; it does not type-check. A new fixture, `tests/backlog/fixtures/two-parameter-plugin.ts`, is a plugin written for the previous release: its `create` takes two parameters, it calls `create` with two arguments, and it has no `name` or `settings`. `tsc --noEmit` shows it still type-checks.

## Scrutiny Tier & Blast Radius

- **Tier:** high. The change adds to the public plugin contract (`apiVersion` 1), adds a new error value that skills may read, and handles secrets.
- **Blast radius:** `lets/src/backlog/` (config, plugin, providers, commands, github's `create` signature, a new `settings.ts`), `fileAt` in `lets/src/delegate/config.ts`, `lets/types/backlog-provider.d.ts`, the README, and the backlog tests. Nothing outside `lets backlog` reads `backlog.<name>`.

## Decisions

### 1. A new module, `lets/src/backlog/settings.ts`, owns declaring, resolving and checking

It exports:

- the types `SettingType` (`'string' | 'boolean' | 'integer' | 'secret'`), `SettingDeclaration` (`{ type, default? }`) and `Declared` (a record of declarations by key);
- `checkDeclared(value, label)`: checks a plugin's `name` and `settings` export fields and throws `unknown-backlog-provider`. When the export has no `settings` field, it reads nothing, `name` included (D11);
- `resolveSettings({ section, declared, document, fileAt, env })`: returns `{ entries, faults, unknown, values, secrets }`;
- `redact(message, secrets)`: returns the string `message` with each secret replaced (Decision 5).

`entries` is what `settings` prints. `faults` lists the wrong types, unset required settings and unset secrets, in the order the provider declares them. `unknown` lists the faults for undeclared keys. `values` is the object `create` receives. `secrets` pairs each secret value in `values` with its variable's name, for `redact`.

`resolveSettings` throws nothing. Each caller decides what a fault means:

- the adapter build fails on `faults`;
- `settings --check` fails on `faults` plus `unknown`;
- `settings` prints `entries`.

*Alternative:* resolve inside `selectProvider`. Rejected: `selectProvider` runs before argument parsing, for `--help` too, and a bad setting must not change a usage error or the help.

### 2. A provider gets a `section` name and `settings`; `create` takes the settings as a third argument

In `providers.ts`, `Provider` gains `settings: Declared`. `PROVIDERS.github` declares `{}` (D1). `create(io, cwd, settings)` gets the values. `Selection` gains `section: string | null` and `config: LetsConfig`. `section` is the name under `backlog` that holds the settings: the `PROVIDERS` key for a shipped provider, and the plugin's `name` for a plugin. It is null only when the plugin declares no `name`. A `name` on an export with no `settings` field does not count, because lets does not read it (D11). A null section has no settings and no unknown keys.

In `types/backlog-provider.d.ts`, `Provider` gains `name?: string` and `settings?: Record<string, SettingDeclaration>`. `create` becomes `create(io, cwd, settings?: Settings)`, where `Settings` is `Readonly<Record<string, string | boolean | number>>`, read-only because lets passes a frozen object. The parameter is optional in the declaration file only, and lets always passes it. So a plugin whose `create` takes two parameters still type-checks, because a function with fewer parameters is assignable, and so does a plugin's own code that calls `create(io, cwd)` (D11). Inside lets, `Provider.create` in `providers.ts` takes the settings as a required third parameter, so no lets call can forget them. `apiVersion` stays `1` (D3).

Four kinds of plugin break, and the proposal and ADR-040 say so (D14):

- one whose export already holds a field of its own named `settings`, which lets now checks as a declaration;
- one typed against the declaration file whose `name` is not a string;
- one whose `create` takes an optional third parameter of its own, such as `create(io, cwd, board = 'OPS')`. lets now passes the settings there, so the parameter gets `{}` in place of its default, and its type no longer matches `Settings`;
- one whose `create` checks that it got exactly two arguments, such as `arguments.length === 2`, which now fails, because lets always passes three.

The first two rename a field, the third moves its parameter, such as into a setting, and the fourth drops its check. Passing the settings only when the export declares `settings` would keep the third and fourth kinds running, but the third would still not type-check, and GitHub and plugins would get two different calls. So lets always passes them. A plugin whose `create` takes two parameters ignores the third argument, unless it counts its arguments.

The plugin wrapper in `plugin.ts` passes a frozen copy of `values` to the plugin's `create`. A plugin cannot change the object lets holds, and an extra key never reaches the plugin.

### 3. Name and key rules

- **`name`:** checked only when the export has a `settings` field (D11). It then matches `^[a-z][a-z0-9-]*$`, is not a shipped provider's name, and is not `provider` (D2). It is required when `settings` declares at least one key.
- **Setting key:** matches `^[a-z][a-z0-9_-]*$`, so `token_env` and `page-size` both work in YAML without quoting.
- **Environment variable name:** for a secret's default and for its value in the config, matches `^[A-Za-z_][A-Za-z0-9_]*$`.

A default is optional for every type, a secret included: a setting with no default is required (D4, D5). A declared default must have its setting's type: a string, a boolean, a safe integer, or for a secret, a variable name. A declaration lets cannot use is a plugin fault, `unknown-backlog-provider`, because the plugin's author must fix it, not the person who writes the lets config.

### 4. "Set", "from" and null

A setting counts as set when `document.backlog[section][key]` exists and is not null. `from` is then the file that set it, and `default` otherwise. A path always holds a `/`, so the word `default` can never be a path.

The file is found by the key's literal path, never by splitting a dotted string. `mergeDocuments` in `lets/src/delegate/config.ts` records each path the repository set as its list of parts, encoded with `JSON.stringify`, instead of a dotted string, so `["legacy.flag"]` and `["legacy", "flag"]` stay apart. It gains `fileAt(path: string[])`, which walks the given parts, and `fileOf(key)` becomes `fileAt(key.split('.'))`, so every current caller is unchanged. `resolveSettings` calls `fileAt(['backlog', section, key])`. A declared key cannot hold a dot, but an unknown key can, such as `"legacy.flag"`, and its fault must name the file that set it.

A user-file null counts as unset too. That matches how `mergeDocuments` treats a repository null, and how `backlogProviderFor` treats a null `provider`.

The same goes for every null that `resolveSettings` reads, not only a declared key's. A null `backlog.<section>` counts as absent: it is not a section that is not a mapping, so it gives no fault and no unknown key. A key under the section whose value is null is not an unknown key. `mergeDocuments` keeps a repository null when it copies a mapping whole, and drops it when it merges key by key (see Context), so without this rule the same repository file could pass or fail `settings --check` depending on whether the user's file holds an empty `backlog` mapping. With it, both give the same result. `resolveSettings` applies the rule itself, so `mergeDocuments`, which every other lets config key goes through, does not change.

When `backlog.<section>` exists, is not null and is not a mapping, what happens depends on whether the provider declares any settings (D12):

- **At least one setting:** resolving gives one fault at `backlog.<section>`, in `faults`, and every declared setting counts as unset, so no second fault is added for the same cause. A required setting then has no value either way, and `create` is not reached.
- **No settings:** the section is an unknown key, in `unknown`. Only `settings --check` reports it, so `backlog.github: disabled` stops no command, as today.

### 5. A secret's variable is read from `deps.env`; an unset variable is a fault for every command that builds the adapter

D5 says the check fails when the variable is unset. D6 lists only a wrong type and an unset required setting as failures for every command. This design reads them together:

- an absent or empty variable is a fault in `faults`, not only in `unknown`. A variable is set only when `Object.hasOwn(deps.env, name)` and its value is a string that is not empty, because `deps.env` is `process.env`, which answers an inherited name such as `constructor` with a function;
- so `ready`, `claim` and the other commands fail with `bad-backlog-settings` before `create`, as `--check` does.

The reason: the check says whether the commands will work. A plugin that gets an empty token would otherwise fail later, with a backend error that does not name the variable. A plugin whose backend works without a token can declare the setting as a `string` and read the environment itself. This reading is recorded here for the plan review, because the ledger does not state it outright.

The value goes only into `values` and `secrets`. `entries` holds the variable's name and `set: true|false`. A fault message names the variable, never its value.

A value in the config that is not a variable's name, such as a pasted token, is a wrong-type fault. Its message names the key and the file, and never quotes the value. Its entry shows `value: null` and `set: false` (D10). A pasted token that looks like a variable's name, such as `ghp_abc123`, cannot be told apart from one, so it is shown; ADR-041 says so.

**Redaction (D9, D13, D15, D16).** A plugin's own error message can hold the token, and lets keeps that message. So, once `run` has resolved the settings for the adapter build, it removes each secret from the message of each failure it prints, and from nothing else. That starts before `run` calls `create`, so it covers an error that the plugin's `create` throws, with a code or without, and one raised while lets checks the adapter `create` returned, as well as every error after. It covers:

- the `message` of an error, `{ error, message, … }`;
- the `message` of every failed result, `{ result: failed, message, … }`, with or without `write`: `claim`'s and `release`'s, which name the write, and `complete`'s, which does not. `policy.ts` builds each from the plugin's error.

`redact(message, secrets)` replaces these forms of each secret value with `<VARIABLE>`, such as `<JIRA_TOKEN>`:

- the value as written;
- the value as `JSON.stringify` escapes it, without the quotes, which is how `show` quotes it in a message such as `checkedAdapter`'s;
- for a value that holds a line break (`\n`, `\r\n` or `\r`), each line that is not empty, as written and as `JSON.stringify` escapes it (D15). `firstLine` can cut a message at a line break before `run` sees it, so the message may hold only the first line, and that line must go too.

`redact` finds every match of every form of every secret in the message as it was given, not in a message it has already changed. It merges the matches that overlap or touch into one span, and replaces each span once, with the `<VARIABLE>` of each secret that has a match in it, in the order those matches start, such as `<JIRA_TOKEN><JIRA_USER>`. So two secrets that overlap, such as `xyz123` and `123abc` in `xyz123abc`, leave no part of either (D16). A form that is the same for two secrets counts as a match of each. An empty value is never a secret here, because an empty variable is unset.

A secret's line can appear in its own replacement, such as a first line `TOKEN` inside `<JIRA_TOKEN>`. That needs nothing more: the replacement is the same whatever the secret is, so it tells a reader nothing about it (D16).

`redact` never touches `error`, `result`, `write`, `claim`, a key, a cursor or any other field. So a short secret, such as `1`, can garble a message, but never a value a caller reads and passes back, such as `ACME-100`, and never the outcome of a claim.

Once settings are resolved, `run` also catches every error, not only a `BacklogError`. One that is not a `BacklogError` prints as `{ error: backend-failed, message }`, where `message` names the backlog provider and holds the error's first line, and `run` returns 1. `run` redacts the whole message before it takes the first line. So Node never prints that error's stack, which could hold a secret, on stderr. This applies to every provider, GitHub included, since an unexpected error after the adapter build is a backend failure either way. Before settings are resolved, `run` rethrows as today: no secret has been read.

The `projects` of a `several-backlogs` error, and every field of a success, are printed as the plugin gave them. A plugin must not put a secret there; the declaration file and the README say so.

### 6. Output shapes

- `lets backlog settings` prints `{ provider, settings: [{ key, type, value, from, set? }] }`. `set` appears only on a `secret` entry. `value` is the value as the file holds it, even with the wrong type, or the default. It is null for a required setting nobody set, for a mapping, a list or a number that is not finite, and for a `secret` whose value is not a variable's name (D10).
- A failure, from `--check` or from any adapter build, prints `{ error: bad-backlog-settings, message, faults: [{ key, message }] }`. `message` says how many faults there are and joins their messages, so a reader who reads only `message` still sees each one. `faults` lets a skill or a test read them one by one. It rides on `BacklogError`'s `extra`, as `projects` does for `several-backlogs`.
- `ErrorCode` in `adapter.ts` gains `bad-backlog-settings`.
- A fault message quotes the bad value, so a reader sees what to fix, when it is a string, a number or a boolean. It never quotes a `secret`'s value. For a mapping or a list it says which it is, and `settings` shows `value: null` with `from` the file, since YAML lets such a value hold itself and `JSON.stringify` would throw. A number that is not finite is a wrong type for every type. Its fault names it in YAML's form, `.inf`, `-.inf` or `.nan`, except for a `secret`, whose fault quotes nothing, as for any value of a `secret` that is not a variable's name (D10). `settings` shows `value: null` with `from` the file, as for a list, and for a `secret` also `set: false`. The `from` tells it apart from an unset setting, whose `from` is `default`. A fault for an unknown key names the key and the file, and never quotes the value.
- `--check` with no fault prints exactly what `settings` prints.

*Alternative:* faults only in `message`. Rejected: D7 says the check lists every fault, and a list a program can read is that list.

### 7. Where the check runs in `run`

`settings` is a new subcommand whose action sets `answer`, so it runs no adapter, and no `gh` command for GitHub. The *lets-backlog* delta adds it beside `key` to the commands that read no Project.

The adapter build in `run` calls `resolveSettings` right before `provider.create`, after `typed` and `refs` parse. So a key that a command takes as its argument, or in an option such as `--parent` or `--after`, still returns `not-found` first when it is not the provider's, and a usage error still exits 2. `waves --only` parses its keys inside `work`, after the build, so there a settings fault comes first, as an error from `create` does today.

`key`, `--help` and a plugin's `unmarked` never reach that line, so a bad setting does not stop them (D6).

### 8. Help and README

- `HELP_BODY` gains the `settings` lines, with the shapes above. Its error list gains `bad-backlog-settings`.
- `SETTING` gains two sentences: the settings of a backlog provider live under `backlog.<name>`, and a secret holds a variable's name.
- The README's lets config section and its *Write a backlog provider plugin* section get the text the spec requires, with a Jira example.

### 9. Record in an ADR

The public contract — a `name` and `settings` on the apiVersion 1 export, settings under `backlog.<name>`, and secrets that hold only a variable's name — is costly to reverse once plugins ship against it. The ADR step records it, building on ADR-026 and ADR-035.

## Risks / Trade-offs

- [A plugin's `name` can match a key some other tool already keeps under `backlog`] → lets refuses only `provider` and the shipped names. A later lets key under `backlog` must avoid the names plugins can take; the ADR states that rule.
- [A plugin can still print a secret it received, on its own stdout or stderr or in a log file] → lets cannot stop that. It removes the value only from what lets prints (Decision 5). The declaration file and the README say a plugin must never print or log a setting of type `secret`.
- [A very short secret, such as `1`, makes `redact` replace that text wherever it appears in a failure's message] → only messages change, never a key, cursor, result or code that a caller reads. Real tokens are long, and a garbled message is safer than a leaked one.
- [A plugin can return a secret in a field lets does not redact, such as an item's title or a `several-backlogs` project] → ADR-041 states that limit. Removing it there would change values a caller reads (D13).
- [Catching every error after the adapter build hides the stack of a lets bug] → the message keeps the error's first line and names the provider; a developer reproduces with a test, where `run` is called directly.
- [A pasted token that looks like a variable's name is shown by `settings`] → ADR-041 records it. The fault says the variable is unset, which points the person at the mistake.
- [An unknown key is silent outside `--check`, so a typo such as `projet` takes the default without a word] → `settings` shows `from: default` for that setting, and the README says to run `settings --check` after you edit a provider's settings. This is D6's trade for configs that move ahead of a plugin's version.
- [Treating an unset secret as a fault for every command may block a plugin that could run without it] → such a plugin declares a `string` setting instead and reads the environment itself (Decision 5).
- [Adding a third parameter to `create` changes the interface a plugin author types against] → the parameter is optional in the declaration file, so a two-parameter `create`, and code that calls it with two arguments, still type-check. `tsc --noEmit` type-checks `tests/backlog/fixtures/two-parameter-plugin.ts` to show it.
- [An existing plugin's `name` field may fail the new rule, such as `"Jira Server"`] → lets reads `name` only beside `settings`, so such a plugin keeps working until it adds settings (D11).
- [A plugin that already exports a `settings` field of its own, a typed `name` that is not a string, an optional third `create` parameter of its own, or a `create` that checks it got exactly two arguments, breaks] → accepted (D14). The proposal and ADR-040 tell its author to rename the field, move the parameter or drop the check.
- [A plugin can put a secret in its error message in a form `redact` does not know, such as percent-encoded in a URL] → lets cannot find every form. ADR-041 states the limit, and the declaration file and the README tell a plugin to keep the secret out of its errors in every form.
- [A short line of a multi-line secret, such as `-----BEGIN PRIVATE KEY-----`, is replaced wherever it appears in a failure's message] → as for a short secret, only a message changes (D15).

## Migration & Rollback

N/A. No config changes shape: a lets config with no `backlog.<name>` works as before, and so does a plugin with no `name` or `settings`. Of the four kinds of plugin in D14, two rename a field, one moves a parameter and one drops a check. Rolling back removes the command and the fields; a config that set `backlog.<name>` keys is then ignored, as any unknown key is today.
