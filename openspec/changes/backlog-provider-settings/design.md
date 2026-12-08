<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- `selectProvider` in `lets/src/backlog/config.ts` reads the lets config once per command, with `readLetsConfig` from `lets/src/delegate/config.ts`. That returns the merged `document` and a `fileOf(key)` that names the file behind any dotted key. `fileOf` answers the user's path for a key neither file sets, so it alone cannot tell "set in the user's file" from "unset".
- `mergeDocuments` already merges `backlog.<name>.<key>` leaf by leaf and drops a repository null. The settings code needs no merge of its own.
- `run` in `lets/src/backlog/commands.ts` builds the adapter in one place: `provider.create(deps.io, deps.cwd)`, after key parsing and before `work`. `key` and a plugin's `unmarked` answer through `answer`, without `create`.
- `loadPlugin` in `lets/src/backlog/plugin.ts` checks the default export with `checkPluginExport`, then wraps the plugin as a `Provider`. Every export fault is `unknown-backlog-provider`.
- `Provider.create` takes `(io, cwd)` today, in `providers.ts` and in `types/backlog-provider.d.ts`. `createGithub` has that signature.
- `deps.env` holds the process environment. lets passes no environment variable to a plugin today.
- `tests/contracts/fields.test.ts` reads every field and value from `lets backlog --help`, so the help must print the new output shapes in its `{ … }` form.

## Goals / Non-Goals

**Goals:**

- One pure function computes the settings in effect and every fault. The adapter build, `settings` and `settings --check` all call it, so they cannot disagree.
- A plugin written for the current release keeps type-checking and running, with no change.
- A secret's value never leaves the `create` call. It appears in no output, message or log that lets writes.

**Non-Goals:**

- Named presets that a config extends. A real GitHub setting.
- Checking keys under `backlog.<other>` for a provider not in effect, or other keys under `backlog`.
- Settings for `parseKey` or `compareKeys` (D3).
- A schema language richer than four types: no enums, ranges, patterns or descriptions.

## Test Seams

- **Primary test seam:** the black-box `runLets(['backlog', …])` suite in `tests/backlog/`. A plugin module written with `withModule`, or the fake plugin with settings read from its JSON, declares the settings. The fake plugin's log records the settings `create` received, so a test sees them without a backend.
- **Existing seams reused:** `tests/backlog/plugin.ts` (`withPlugin`, `withModule`) and `tests/backlog/fixtures/fake-plugin.ts`; `tests/contracts/fields.test.ts` for the help's new fields; the release-folder check in `nix flake check`, which type-checks a plugin against the shipped declaration file.

## Scrutiny Tier & Blast Radius

- **Tier:** high. The change adds to the public plugin contract (`apiVersion` 1), adds a new error value that skills may read, and handles secrets.
- **Blast radius:** `lets/src/backlog/` (config, plugin, providers, commands, github's `create` signature, a new `settings.ts`), `lets/types/backlog-provider.d.ts`, the README, and the backlog tests. Nothing outside `lets backlog` reads `backlog.<name>`.

## Decisions

### 1. A new module, `lets/src/backlog/settings.ts`, owns declaring, resolving and checking

It exports:

- the types `SettingType` (`'string' | 'boolean' | 'integer' | 'secret'`), `SettingDeclaration` (`{ type, default? }`) and `Declared` (a record of declarations by key);
- `checkDeclared(value, label)`: checks a plugin's `name` and `settings` export fields and throws `unknown-backlog-provider`;
- `resolveSettings({ section, declared, document, fileOf, env })`: returns `{ entries, faults, unknown, values }`.

`entries` is what `settings` prints. `faults` lists the wrong types, unset required settings and unset secrets, in the order the provider declares them. `unknown` lists the faults for undeclared keys. `values` is the object `create` receives.

`resolveSettings` throws nothing. Each caller decides what a fault means:

- the adapter build fails on `faults`;
- `settings --check` fails on `faults` plus `unknown`;
- `settings` prints `entries`.

*Alternative:* resolve inside `selectProvider`. Rejected: `selectProvider` runs before argument parsing, for `--help` too, and a bad setting must not change a usage error or the help.

### 2. A provider gets a `section` name and `settings`; `create` takes the settings as a third argument

In `providers.ts`, `Provider` gains `settings: Declared`. `PROVIDERS.github` declares `{}` (D1). `create(io, cwd, settings)` gets the values. `Selection` gains `section: string | null` and `config: LetsConfig`. `section` is the name under `backlog` that holds the settings: the `PROVIDERS` key for a shipped provider, and the plugin's `name` for a plugin, or null when the plugin declares none. A null section has no settings and no unknown keys.

In `types/backlog-provider.d.ts`, `Provider` gains `name?: string` and `settings?: Record<string, SettingDeclaration>`. `create` becomes `create(io, cwd, settings: Settings)`, where `Settings` is `Record<string, string | boolean | number>`. A plugin whose `create` takes two parameters still type-checks, because a function with fewer parameters is assignable. `apiVersion` stays `1` (D3).

The plugin wrapper passes a frozen copy of `values`. A plugin cannot change the object lets holds, and an extra key never reaches the plugin.

### 3. Name and key rules

- **`name`:** matches `^[a-z][a-z0-9-]*$`, is not a shipped provider's name, and is not `provider` (D2). It is required when `settings` declares at least one key.
- **Setting key:** matches `^[a-z][a-z0-9_-]*$`, so `token_env` and `page-size` both work in YAML without quoting.
- **Environment variable name:** for a secret's default and for its value in the config, matches `^[A-Za-z_][A-Za-z0-9_]*$`.

A declared default must have its setting's type: a string, a boolean, a safe integer, or for a secret, a variable name. A declaration lets cannot use is a plugin fault, `unknown-backlog-provider`, because the plugin's author must fix it, not the person who writes the lets config.

### 4. "Set", "from" and null

A setting counts as set when `document.backlog[section][key]` exists and is not null. `from` is then `fileOf('backlog.<section>.<key>')`, and `default` otherwise. A path always holds a `/`, so the word `default` can never be a path.

A user-file null counts as unset too. That matches how `mergeDocuments` treats a repository null, and how `backlogProviderFor` treats a null `provider`.

When `backlog.<section>` exists but is not a mapping, resolving gives one fault at `backlog.<section>`, and every declared setting counts as unset, so no second fault is added for the same cause. A required setting then has no value either way, and `create` is not reached.

### 5. A secret's variable is read from `deps.env`; an unset variable is a fault for every command that builds the adapter

D5 says the check fails when the variable is unset. D6 lists only a wrong type and an unset required setting as failures for every command. This design reads them together:

- an absent or empty variable is a fault in `faults`, not only in `unknown`;
- so `ready`, `claim` and the other commands fail with `bad-backlog-settings` before `create`, as `--check` does.

The reason: the check says whether the commands will work. A plugin that gets an empty token would otherwise fail later, with a backend error that does not name the variable. A plugin whose backend works without a token can declare the setting as a `string` and read the environment itself. This reading is recorded here for the plan review, because the ledger does not state it outright.

The value goes only into `values`. `entries` holds the variable's name and `set: true|false`. A fault message names the variable, never its value.

### 6. Output shapes

- `lets backlog settings` prints `{ provider, settings: [{ key, type, value, from, set? }] }`. `set` appears only on a `secret` entry. `value` is the value as the file holds it, even with the wrong type, or the default, or null for a required setting nobody set.
- A failure, from `--check` or from any adapter build, prints `{ error: bad-backlog-settings, message, faults: [{ key, message }] }`. `message` says how many faults there are and joins their messages, so a reader who reads only `message` still sees each one. `faults` lets a skill or a test read them one by one. It rides on `BacklogError`'s `extra`, as `projects` does for `several-backlogs`.
- `ErrorCode` in `adapter.ts` gains `bad-backlog-settings`.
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
- [A plugin can still print a secret it received] → lets cannot stop that. The declaration file and the README say a plugin must never print a setting of type `secret`.
- [An unknown key is silent outside `--check`, so a typo such as `projet` takes the default without a word] → `settings` shows `from: default` for that setting, and the README says to run `settings --check` after you edit a provider's settings. This is D6's trade for configs that move ahead of a plugin's version.
- [Treating an unset secret as a fault for every command may block a plugin that could run without it] → such a plugin declares a `string` setting instead and reads the environment itself (Decision 5).
- [Adding a third parameter to `create` changes the interface a plugin author types against] → the parameter is extra, so a two-parameter `create` still type-checks. A test in the release check type-checks the existing fake plugin unchanged.

## Migration & Rollback

N/A. No config or plugin changes shape: a lets config with no `backlog.<name>` and a plugin with no `name` or `settings` work as before. Rolling back removes the command and the fields; a config that set `backlog.<name>` keys is then ignored, as any unknown key is today.
