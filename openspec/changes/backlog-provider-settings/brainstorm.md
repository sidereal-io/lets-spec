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
| D5 | How does a secret setting work? | The config holds only an environment variable's name, such as `token_env: JIRA_TOKEN`, and the plugin declares a default name. lets reads the variable and passes its value to `create`. The print command shows the variable's name and whether it is set, never its value; the check fails when it is unset. | Assumption |
| D6 | What happens with a bad setting or an unknown key? | A wrong type, or a required setting nobody has set, fails every command that creates the adapter, before any backend call, with a new error value, `bad-backlog-settings`. It does not fail `--help` or `key`. An unknown key fails only the check; other commands ignore it, as the rest of the lets config does. | Assumption |
| D7 | What are the commands called, and what do they print? | `lets backlog settings` prints `{ provider, settings: [{ key, type, value, from }] }`, where `from` is the default, the user's lets config file or the repository's lets config file. `lets backlog settings --check` exits 1 with `bad-backlog-settings` and lists every fault. Neither runs a backend command. | Assumption |
| D8 | Which glossary entry does this story add to `openspec/glossary.md`? | Backlog provider setting: a value a backlog provider declares, with its type and its default, that the lets config can override under `backlog.<name>`, one key at a time. A secret setting holds the name of an environment variable, never the secret. | Assumption |

## Changes from the story

- Narrowed: the packet's `backlog.<provider>.*` uses, for a plugin, the short name the plugin declares (D2), since a path or package name makes a poor YAML key.
- Added: a new error value, `bad-backlog-settings` (D6), so a bad setting is told apart from a provider lets cannot find or load.
- Added: the glossary term "Backlog provider setting" (D8).
- Left for later: any real setting of the GitHub provider (D1).

Confirmed by user: yes
