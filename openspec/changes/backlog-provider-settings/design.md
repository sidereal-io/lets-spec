<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- `selectProvider` in `lets/src/backlog/config.ts` reads the lets config once per command, with `readLetsConfig` from `lets/src/delegate/config.ts`. That returns the merged `document` and a `fileOf(key)` that names the file behind any dotted key. `fileOf` answers the user's path for a key neither file sets, so it alone cannot tell "set in the user's file" from "unset". It also splits the key on `.`, so it cannot trace a YAML key that itself holds a dot, such as `"legacy.flag"`.
- `mergeDocuments` already merges `backlog.<name>.<key>` leaf by leaf and drops a repository null. The settings code needs no merge of its own.
- `run` in `lets/src/backlog/commands.ts` builds the adapter in one place: `provider.create(deps.io, deps.cwd)`, after key parsing and before `work`. `key` and a plugin's `unmarked` answer through `answer`, without `create`.
- `loadPlugin` in `lets/src/backlog/plugin.ts` checks the default export with `checkPluginExport`, then wraps the plugin as a `Provider`. Every export fault is `unknown-backlog-provider`.
- `Provider.create` takes `(io, cwd)` today, in `providers.ts` and in `types/backlog-provider.d.ts`. `createGithub` has that signature.
- `deps.env` holds the process environment. lets passes no environment variable to a plugin today.
- `readError` in `plugin.ts` keeps a plugin's error message as the plugin wrote it, and `run` prints it. So a plugin's error can carry any text the plugin holds, a token included.
- `tests/contracts/fields.test.ts` reads every field and value from `lets backlog --help`, so the help must print the new output shapes in its `{ … }` form.

## Goals / Non-Goals

**Goals:**

- One pure function computes the settings in effect and every fault. The adapter build, `settings` and `settings --check` all call it, so they cannot disagree.
- A plugin written for the current release keeps type-checking and running, with no change.
- A secret's value never leaves the `create` call. It appears in no output, message or log that lets writes, even when a plugin puts it in an error message (D9).

**Non-Goals:**

- Named presets that a config extends. A real GitHub setting.
- Checking keys under `backlog.<other>` for a provider not in effect, or other keys under `backlog`.
- Settings for `parseKey` or `compareKeys` (D3).
- A schema language richer than four types: no enums, ranges, patterns or descriptions.

## Test Seams

- **Primary test seam:** the black-box `runLets(['backlog', …])` suite in `tests/backlog/`. A plugin module written with `withModule`, or the fake plugin with settings read from its JSON, declares the settings. The fake plugin's log records the settings `create` received, so a test sees them without a backend. A test's secrets are made-up values, so the log holds nothing real.
- **Existing seams reused:** `tests/backlog/plugin.ts` (`withPlugin`, `withModule`) and `tests/backlog/fixtures/fake-plugin.ts`; `tests/contracts/fields.test.ts` for the help's new fields; `tsc --noEmit`, the type check `pnpm test` runs, which type-checks every file under `tests/` against `lets/types/backlog-provider.d.ts`. The release-folder check in `nix flake check` only strips a plugin's types and runs it; it does not type-check. A new fixture, `tests/backlog/fixtures/two-parameter-plugin.ts`, is a plugin written for the previous release: its `create` takes two parameters, it calls `create` with two arguments, and it has no `name` or `settings`. `tsc --noEmit` shows it still type-checks.

## Scrutiny Tier & Blast Radius

- **Tier:** high. The change adds to the public plugin contract (`apiVersion` 1), adds a new error value that skills may read, and handles secrets.
- **Blast radius:** `lets/src/backlog/` (config, plugin, providers, commands, github's `create` signature, a new `settings.ts`), `fileAt` in `lets/src/delegate/config.ts`, `lets/types/backlog-provider.d.ts`, the README, and the backlog tests. Nothing outside `lets backlog` reads `backlog.<name>`.

## Decisions

### 1. A new module, `lets/src/backlog/settings.ts`, owns declaring, resolving and checking

It exports:

- the types `SettingType` (`'string' | 'boolean' | 'integer' | 'secret'`), `SettingDeclaration` (`{ type, default? }`) and `Declared` (a record of declarations by key);
- `checkDeclared(value, label)`: checks a plugin's `name` and `settings` export fields and throws `unknown-backlog-provider`. When the export has no `settings` field, it reads nothing, `name` included (D11);
- `resolveSettings({ section, declared, document, fileAt, env })`: returns `{ entries, faults, unknown, values, secrets }`;
- `redact(value, secrets)`: returns `value` with each secret replaced in every string it holds (Decision 5).

`entries` is what `settings` prints. `faults` lists the wrong types, unset required settings and unset secrets, in the order the provider declares them. `unknown` lists the faults for undeclared keys. `values` is the object `create` receives. `secrets` pairs each secret value in `values` with its variable's name, for `redact`.

`resolveSettings` throws nothing. Each caller decides what a fault means:

- the adapter build fails on `faults`;
- `settings --check` fails on `faults` plus `unknown`;
- `settings` prints `entries`.

*Alternative:* resolve inside `selectProvider`. Rejected: `selectProvider` runs before argument parsing, for `--help` too, and a bad setting must not change a usage error or the help.

### 2. A provider gets a `section` name and `settings`; `create` takes the settings as a third argument

In `providers.ts`, `Provider` gains `settings: Declared`. `PROVIDERS.github` declares `{}` (D1). `create(io, cwd, settings)` gets the values. `Selection` gains `section: string | null` and `config: LetsConfig`. `section` is the name under `backlog` that holds the settings: the `PROVIDERS` key for a shipped provider, and the plugin's `name` for a plugin. It is null only when the plugin declares no `name`. A `name` on an export with no `settings` field does not count, because lets does not read it (D11). A null section has no settings and no unknown keys.

In `types/backlog-provider.d.ts`, `Provider` gains `name?: string` and `settings?: Record<string, SettingDeclaration>`. `create` becomes `create(io, cwd, settings?: Settings)`, where `Settings` is `Record<string, string | boolean | number>`. The parameter is optional in the declaration file only, and lets always passes it. So a plugin whose `create` takes two parameters still type-checks, because a function with fewer parameters is assignable, and so does a plugin's own code that calls `create(io, cwd)` (D11). Inside lets, `Provider.create` in `providers.ts` takes the settings as a required third parameter, so no lets call can forget them. `apiVersion` stays `1` (D3).

The plugin wrapper in `plugin.ts` passes a frozen copy of `values` to the plugin's `create`. A plugin cannot change the object lets holds, and an extra key never reaches the plugin.

### 3. Name and key rules

- **`name`:** checked only when the export has a `settings` field (D11). It then matches `^[a-z][a-z0-9-]*$`, is not a shipped provider's name, and is not `provider` (D2). It is required when `settings` declares at least one key.
- **Setting key:** matches `^[a-z][a-z0-9_-]*$`, so `token_env` and `page-size` both work in YAML without quoting.
- **Environment variable name:** for a secret's default and for its value in the config, matches `^[A-Za-z_][A-Za-z0-9_]*$`.

A default is optional for every type, a secret included: a setting with no default is required (D4, D5). A declared default must have its setting's type: a string, a boolean, a safe integer, or for a secret, a variable name. A declaration lets cannot use is a plugin fault, `unknown-backlog-provider`, because the plugin's author must fix it, not the person who writes the lets config.

### 4. "Set", "from" and null

A setting counts as set when `document.backlog[section][key]` exists and is not null. `from` is then the file that set it, and `default` otherwise. A path always holds a `/`, so the word `default` can never be a path.

The file is found by the key's literal path, never by splitting a dotted string. `mergeDocuments` in `lets/src/delegate/config.ts` gains `fileAt(path: string[])`, which walks the given parts, and `fileOf(key)` becomes `fileAt(key.split('.'))`, so every current caller is unchanged. `resolveSettings` calls `fileAt(['backlog', section, key])`. A declared key cannot hold a dot, but an unknown key can, such as `"legacy.flag"`, and its fault must name the file that set it.

A user-file null counts as unset too. That matches how `mergeDocuments` treats a repository null, and how `backlogProviderFor` treats a null `provider`.

When `backlog.<section>` exists but is not a mapping, what happens depends on whether the provider declares any settings (D12):

- **At least one setting:** resolving gives one fault at `backlog.<section>`, in `faults`, and every declared setting counts as unset, so no second fault is added for the same cause. A required setting then has no value either way, and `create` is not reached.
- **No settings:** the section is an unknown key, in `unknown`. Only `settings --check` reports it, so `backlog.github: disabled` stops no command, as today.

### 5. A secret's variable is read from `deps.env`; an unset variable is a fault for every command that builds the adapter

D5 says the check fails when the variable is unset. D6 lists only a wrong type and an unset required setting as failures for every command. This design reads them together:

- an absent or empty variable is a fault in `faults`, not only in `unknown`;
- so `ready`, `claim` and the other commands fail with `bad-backlog-settings` before `create`, as `--check` does.

The reason: the check says whether the commands will work. A plugin that gets an empty token would otherwise fail later, with a backend error that does not name the variable. A plugin whose backend works without a token can declare the setting as a `string` and read the environment itself. This reading is recorded here for the plan review, because the ledger does not state it outright.

The value goes only into `values` and `secrets`. `entries` holds the variable's name and `set: true|false`. A fault message names the variable, never its value.

A value in the config that is not a variable's name, such as a pasted token, is a wrong-type fault. Its message names the key and the file, and never quotes the value. Its entry shows `value: null` and `set: false` (D10). A pasted token that looks like a variable's name, such as `ghp_abc123`, cannot be told apart from one, so it is shown; ADR-041 says so.

**Redaction (D9).** A plugin's own error message can hold the token, and `readError` keeps that message. So `run` passes everything it prints through `redact(value, secrets)` once settings are resolved: a success, a `BacklogError`, and the message of an error it rethrows. `redact` replaces each secret value with `<VARIABLE>`, such as `<JIRA_TOKEN>`, inside each string of the object, before it becomes JSON, so the JSON stays valid. Longer values are replaced first, so a value that holds another is not half replaced. An empty value is never a secret here, because an empty variable is unset.

### 6. Output shapes

- `lets backlog settings` prints `{ provider, settings: [{ key, type, value, from, set? }] }`. `set` appears only on a `secret` entry. `value` is the value as the file holds it, even with the wrong type, or the default, or null for a required setting nobody set, or null for a `secret` whose value is not a variable's name (D10).
- A failure, from `--check` or from any adapter build, prints `{ error: bad-backlog-settings, message, faults: [{ key, message }] }`. `message` says how many faults there are and joins their messages, so a reader who reads only `message` still sees each one. `faults` lets a skill or a test read them one by one. It rides on `BacklogError`'s `extra`, as `projects` does for `several-backlogs`.
- `ErrorCode` in `adapter.ts` gains `bad-backlog-settings`.
- A fault message quotes the bad value, so a reader sees what to fix, except for a `secret`, whose value it never quotes.
- `--check` with no fault prints exactly what `settings` prints.

*Alternative:* faults only in `message`. Rejected: D7 says the check lists every fault, and a list a program can read is that list.

### 7. Where the check runs in `run`

`settings` is a new subcommand whose action sets `answer`, so it runs no adapter.

The adapter build in `run` calls `resolveSettings` right before `provider.create`, after the keys parse. So a typed key that is not the provider's still returns `not-found` first, and a usage error still exits 2.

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
- [A very short secret, such as `1`, makes `redact` replace that text wherever it appears, in keys and titles too] → the output stays valid JSON, because only strings change. Real tokens are long, and a garbled output is safer than a leaked one.
- [A pasted token that looks like a variable's name is shown by `settings`] → ADR-041 records it. The fault says the variable is unset, which points the person at the mistake.
- [An unknown key is silent outside `--check`, so a typo such as `projet` takes the default without a word] → `settings` shows `from: default` for that setting, and the README says to run `settings --check` after you edit a provider's settings. This is D6's trade for configs that move ahead of a plugin's version.
- [Treating an unset secret as a fault for every command may block a plugin that could run without it] → such a plugin declares a `string` setting instead and reads the environment itself (Decision 5).
- [Adding a third parameter to `create` changes the interface a plugin author types against] → the parameter is optional in the declaration file, so a two-parameter `create`, and code that calls it with two arguments, still type-check. `tsc --noEmit` type-checks `tests/backlog/fixtures/two-parameter-plugin.ts` to show it.
- [An existing plugin's `name` field may fail the new rule, such as `"Jira Server"`] → lets reads `name` only beside `settings`, so such a plugin keeps working until it adds settings (D11).

## Migration & Rollback

N/A. No config or plugin changes shape: a lets config with no `backlog.<name>` and a plugin with no `name` or `settings` work as before. Rolling back removes the command and the fields; a config that set `backlog.<name>` keys is then ignored, as any unknown key is today.
