<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#384 backlog-provider-settings — a backlog provider declares its settings, and the lets config overrides them one key at a time.
https://github.com/sidereal-io/lets-spec/issues/384

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Does the GitHub provider that ships with lets declare settings in this story? | It uses the same mechanism, but declares no settings yet, so any key under `backlog.github` is unknown. GitHub's first real setting, such as which Project to use, is a later story. | Assumption |
| D2 | What is `<provider>` in `backlog.<provider>.*` for a plugin? | A short name the plugin declares in its export, such as `jira`; its settings live under `backlog.jira`. lets refuses a name that is a shipped provider's, such as `github`, or `provider`. A plugin that declares no settings needs no name. | Assumption |
| D3 | How does a plugin declare its settings and receive them? | An optional `settings` field in the apiVersion 1 export; a plugin without it declares none, so existing plugins keep working. lets passes the settings in effect to `create` only; `parseKey` and `compareKeys` still work from the text alone. | Assumption |
| D4 | Which types can a setting have, and can it have no default? | `string`, `boolean`, `integer` and `secret`. A setting with no default is required: a command that needs the backend fails, before any backend call, when nobody has set it. | Assumption |
| D5 | How does a secret setting work? | The config holds only an environment variable's name, such as `token_env: JIRA_TOKEN`. The plugin may declare a default name; a secret without one is required, as D4 says for every setting. lets reads the variable and passes its value to `create`. The print command shows the variable's name and whether it is set, never its value; the check fails when it is unset. | Assumption |
| D6 | What happens with a bad setting or an unknown key? | A wrong type, or a required setting nobody has set, fails every command that creates the adapter, before any backend call, with a new error value, `bad-backlog-settings`. It does not fail `--help` or `key`. An unknown key fails only the check; other commands ignore it, as the rest of the lets config does. | Assumption |
| D7 | What are the commands called, and what do they print? | `lets backlog settings` prints `{ provider, settings: [{ key, type, value, from }] }`, where `from` is the default, the user's lets config file or the repository's lets config file. `lets backlog settings --check` exits 1 with `bad-backlog-settings` and lists every fault. Neither runs a backend command. | Assumption |
| D8 | Which glossary entry does this story add to `openspec/glossary.md`? | Backlog provider setting: a value a backlog provider declares, with its type and its default, if it has one, that the lets config can override under `backlog.<name>`, one key at a time. A secret setting holds the name of an environment variable, never the secret. | Assumption |
| D9 | A plugin's error message can hold a secret's value. Does lets remove it? | Yes. Before lets prints anything for a command that passed secrets to `create`, errors included, it replaces each secret value it passed with the variable's name in angle brackets, such as `<JIRA_TOKEN>`. A test makes a plugin throw a message that holds a made-up token. | Assumption |
| D10 | What do `settings` and the fault show when a secret's value in the config is not a variable's name, such as a pasted token? | The entry shows `value: null`, and the fault names the key and the file but never quotes the value. A token that looks like a variable's name, such as `ghp_abc123`, cannot be told apart and is still shown. | Assumption |
| D11 | Does every current plugin keep working? | Yes. lets checks `name` only when the export has a `settings` field, and the declaration file marks `create`'s third parameter optional, though lets always passes it. | Assumption |
| D12 | What happens to a provider's section that is not a mapping, such as `backlog.github: disabled`, when the provider declares no settings? | It counts as an unknown key: only `settings --check` reports it, and every other command ignores it, as today. | Assumption |
| D13 | Where does lets remove a secret's value, given that removing it from all output can change a short key or cursor, such as `ACME-100`, and can miss a value that lets has already escaped? | Only in the `message` of a failure lets prints, never in success output or in the `error` field. lets replaces each secret both as written and in the form JSON escapes it. Once it builds the adapter, `run` catches every error and prints one that is not lets backlog's own as `backend-failed`, with the secrets removed, so Node never prints a raw stack. This narrows D9. | Assumption |
| D14 | A plugin that already exports its own field named `settings`, or a typed export whose `name` is not a string, breaks. So does one whose `create` takes an optional third parameter of its own, such as `create(io, cwd, board = 'OPS')`. Does the plan accept that? | Yes, all three. The proposal and ADR-040 say that the first two must rename that field, and the third must move that parameter, such as into a setting. ADR-040 says why `apiVersion` stays `1` under ADR-035's rule for breaking changes. Passing the settings only when the export declares `settings` would fix the third kind at run time, but not its type check. | Assumption |
| D15 | lets keeps only the first line of some errors before it removes secrets. How does it handle a secret that holds a line break, such as a PEM key? | It also replaces each line of such a secret on its own, both as written and in the form JSON escapes it, so a message cut at a line break holds no part of it. A test uses a made-up two-line secret. Refusing a variable that holds a line break was the other choice; it rules out PEM keys. | Assumption |

## Changes from the story

- Narrowed: the packet's `backlog.<provider>.*` uses, for a plugin, the short name the plugin declares (D2), since a path or package name makes a poor YAML key.
- Added: a new error value, `bad-backlog-settings` (D6), so a bad setting is told apart from a provider lets cannot find or load.
- Added: lets removes each secret value it passed to `create`, and each line of one that holds a line break, from the message of each failure it prints, a plugin's error messages included (D9, D13, D15).
- Added: the glossary term "Backlog provider setting" (D8).
- Left for later: any real setting of the GitHub provider (D1).

Confirmed by user: yes
