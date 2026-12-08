<!-- Plain language: Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

A backlog provider plugin, such as one for Jira Data Center, needs settings: a server address, a project key, a token. Today lets gives a plugin nothing but `execFile` and the folder it runs in, so every plugin would invent its own config file and its own checks. Story #384 lets a provider declare its settings with their types and defaults, and lets the lets config override them one key at a time, as ADR-026 already layers the rest of the lets config. A maintainer can then see the settings in effect, and check them, without calling the backend.

## What Changes

- A backlog provider declares its settings: for each key, a type (`string`, `boolean`, `integer` or `secret`) and an optional default. A setting with no default is required (D4).
- A plugin declares them in an optional `settings` field of its apiVersion 1 export, beside a short `name`, such as `jira`, that it must declare when it has settings. lets refuses `github`, any other shipped name, and `provider` as a name (D2, D3). lets reads `name` only when `settings` is present, so a plugin without `settings` keeps working as it does today, whatever its `name` holds (D11). Four kinds of plugin break, as the list below says (D14).
- The lets config overrides a setting under `backlog.<name>.<key>`. The user's and the repository's lets config merge leaf by leaf, the repository's value winning, as they do for every other key (D2). A null under `backlog.<name>`, or as `backlog.<name>` itself, counts as unset, so it is neither a value nor an unknown key.
- A `secret` setting holds the name of an environment variable, never the secret. lets reads the variable, passes its value on, and never prints it (D5). In the `message` of each failure it prints from the call to `create` on, a plugin's error messages and every failed result included, lets replaces each secret value with the variable's name, such as `<JIRA_TOKEN>`. For a secret that holds a line break, it also replaces each line on its own, since lets keeps only the first line of some errors (D15). Where two matches overlap or touch, it replaces the text they cover once, so no part of either is left (D16). It changes no other field, so a key, a cursor or a result that a caller reads stays as the plugin gave it (D9, D13). A value in the config that is not a variable's name is a fault that never quotes it (D10).
- lets passes the settings in effect to the provider's `create`, and to nothing else: `parseKey` and `compareKeys` still work from the text alone (D3).
- A command that builds the adapter fails before any backend call, with the new error value `bad-backlog-settings`, when a setting has the wrong type, a required setting is unset, or a secret's variable is unset. `--help` and `key` do not fail. Other commands ignore a key the provider does not declare, and a provider's section that is not a mapping when the provider declares no settings (D6, D12).
- Once lets has built the adapter, an error that is not one of lets backlog's own, which Node prints today with its stack, prints as `backend-failed`, with the secrets removed from its message (D13).
- New command `lets backlog settings` prints the provider and each setting in effect, with its type, its value and where the value came from. With `--check`, it also fails with `bad-backlog-settings` and lists every fault, unknown keys included. Neither form calls the backend (D7).
- The GitHub provider uses the same mechanism and declares no settings yet, so any key under `backlog.github` is an unknown key (D1). `lets backlog settings` reads no Project, as `key` reads none.
- The declaration file `types/backlog-provider.d.ts`, the help text and the README describe the new fields, the command and the error value.
- The glossary term "Backlog provider setting" is already committed (D8).

A lets config written for the current release works unchanged, and so does almost every plugin. Four kinds of plugin break (D14):

- one whose default export already holds a field of its own named `settings`: lets now reads it as a settings declaration, and refuses it when it is not one;
- one written in TypeScript whose export holds a `name` that is not a string: the declaration file now types `name` as a string, so the plugin no longer type-checks, though it still runs;
- one whose `create` takes an optional third parameter of its own, such as `create(io, cwd, board = 'OPS')`: lets now passes the settings there, so the parameter gets `{}` in place of its default, and a typed plugin no longer type-checks. It must move that parameter, such as into a setting;
- one whose `create` checks that it got exactly two arguments, such as `arguments.length === 2`: lets now always passes three, so the check fails. It must drop the check.

The first two must rename a field. `create` now always receives a third argument, which a plugin whose `create` takes two parameters ignores, unless it counts its arguments. `apiVersion` stays `1`; ADR-040 says why.

## Capabilities

### New Capabilities
- `backlog-provider-settings`: how a backlog provider declares its settings, how the lets config overrides them, how lets checks them and passes them to `create`, how a secret works, the `bad-backlog-settings` error, and the `lets backlog settings` command.

### Modified Capabilities
- `backlog-provider-plugins`: the check of a plugin's default export also covers the optional `name` and `settings` fields, the declaration file declares them and the settings `create` receives, and a plugin's error message reaches the output with its secrets removed.
- `lets-backlog`: `lets backlog settings`, like `key`, reads no GitHub Project.

## Impact

- Code: `lets/src/backlog/providers.ts` (a provider's `name` and `settings`; `create` takes the settings), `lets/src/backlog/config.ts` (reading and checking `backlog.<name>`), `lets/src/backlog/plugin.ts` (checking the new export fields and passing settings to the plugin's `create`), `lets/src/backlog/commands.ts` (the `settings` command, the help text, and building the adapter with the settings), `lets/src/backlog/github.ts` (its `create` signature only), `lets/src/delegate/config.ts` (a `fileAt` that traces a key by its literal path).
- Public interface: `lets/types/backlog-provider.d.ts` gains optional fields on the apiVersion 1 `Provider` and an optional third parameter to `create`, which lets always passes. Existing plugins type-check and run unchanged, except the four kinds above (D11, D14).
- Output: one new `lets backlog` error value, `bad-backlog-settings`, and one new command. `tests/contracts/fields.test.ts` reads the new fields from the help.
- Docs: the README's sections on the lets config and on writing a plugin.
- Tests: `tests/lets/backlog/` and `tests/backlog/` gain settings tests; the fake plugin fixture gains a settings variant; a new fixture written for the previous release shows that it still type-checks.
- No new dependency.
