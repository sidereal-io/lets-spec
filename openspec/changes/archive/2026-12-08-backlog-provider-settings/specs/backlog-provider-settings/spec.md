<!-- Plain language: Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## Purpose

Lets a backlog provider declare its settings, with their types and defaults, and lets the lets config override them one key at a time. A maintainer can print the settings in effect and check them without calling the backend.

## ADDED Requirements

### Requirement: The lets config overrides a backlog provider setting one key at a time
A backlog provider setting is a value a backlog provider declares, with its type and its default, if it has one. Each `lets backlog` command SHALL read the settings of the backlog provider in effect from `backlog.<name>` in the lets config in effect, where `<name>` is the provider's name: `github` for the GitHub provider, and the `name` a plugin declares for a plugin. The user's lets config and the repository's lets config SHALL merge leaf by leaf, as *delegate-config* says, so the repository's value SHALL win for each key it sets, and the user's value SHALL stay in place for each key the repository leaves out or sets to null. A setting that neither file sets, or that both set to null, SHALL take the default the provider declares. A null at `backlog.<name>`, or at any key under it, SHALL count as unset: a null key SHALL be neither a value nor an unknown key, and a null `backlog.<name>` SHALL have no settings set and no unknown keys. The result SHALL be the same whether or not the user's lets config holds a `backlog` mapping. A key under `backlog.<name>` of another provider SHALL be ignored.

#### Scenario: The repository overrides one setting
- **WHEN** the backlog provider is a plugin named `jira` that declares `project` with default `ACME` and `page_size` with default `50`, the user's lets config sets `backlog.jira.project` to `OPS`, and `.lets/config.yaml` sets `backlog.jira.page_size` to `20`
- **THEN** the settings in effect are `project` `OPS`, from the user's lets config, and `page_size` `20`, from `.lets/config.yaml`

#### Scenario: The repository's value wins
- **WHEN** the user's lets config sets `backlog.jira.project` to `OPS`, and `.lets/config.yaml` sets it to `WEB`
- **THEN** the setting in effect is `project` `WEB`, from `.lets/config.yaml`

#### Scenario: A null in the repository's lets config keeps the user's value
- **WHEN** the user's lets config sets `backlog.jira.project` to `OPS`, and `.lets/config.yaml` sets `backlog.jira.project` to null
- **THEN** the setting in effect is `project` `OPS`, from the user's lets config

#### Scenario: No file sets a setting
- **WHEN** neither lets config file sets `backlog.jira.project`, and the plugin declares it with default `ACME`
- **THEN** the setting in effect is `project` `ACME`, from the default

#### Scenario: A null section in the repository's lets config
- **WHEN** the lets config sets no `backlog.provider`, `.lets/config.yaml` sets `backlog.github` to null, and the user's lets config either has no `backlog` key or sets `backlog` to an empty mapping
- **THEN** in both cases `lets backlog settings --check` prints `{"provider":"github","settings":[]}`, and the exit code is 0

#### Scenario: A null unknown key in the repository's lets config
- **WHEN** the plugin `jira` declares `project` only, `.lets/config.yaml` sets `backlog.jira.board` to null, and the user's lets config either has no `backlog` key or sets `backlog.jira` to an empty mapping
- **THEN** in both cases `lets backlog settings --check` reports no fault, and the exit code is 0

#### Scenario: Another provider's settings are ignored
- **WHEN** the backlog provider is `github`, and the user's lets config holds `backlog.jira.project: 7`, a value of the wrong type for any `jira` plugin
- **THEN** `lets backlog ready` reads the GitHub Project, and `lets backlog settings --check` reports no fault

### Requirement: A setting's value has the type its provider declares
Each setting SHALL have one of four types, and lets SHALL check the value in effect against it. A `string` setting SHALL take a YAML string. A `boolean` setting SHALL take `true` or `false`, and not a string such as `"true"`. An `integer` setting SHALL take a whole number from -(2^53 - 1) to 2^53 - 1, and not a string such as `"20"` or a number with a fraction. A `secret` setting SHALL take the name of an environment variable: a string of letters, digits and underscores that does not start with a digit. A default SHALL count as set and never fails this check. A fault for a value a file set SHALL quote that value when it is a string, a number or a boolean, except for a `secret` setting, whose fault SHALL name the key and the file and never quote the value, which may be a pasted secret. For a value that is a mapping or a list, the fault SHALL say which of the two it is and SHALL not quote it, since YAML lets such a value hold itself. A number that is not finite, which YAML writes as `.inf`, `-.inf` or `.nan`, SHALL be a wrong type for every type. Its fault SHALL name it in that form, except for a `secret` setting, whose fault SHALL quote nothing, as for any other value of a `secret` setting. When `backlog.<name>` in effect is neither null nor a mapping and the provider declares at least one setting, each of its settings SHALL count as unset, and the section SHALL give one fault, which names `backlog.<name>`, in place of a fault for each setting it leaves unset, a required one included. When the provider declares no settings, such a section SHALL be an unknown key, as the requirement on unknown keys says.

#### Scenario: A string for an integer
- **WHEN** the plugin `jira` declares `page_size` as an `integer`, `.lets/config.yaml` sets `backlog.jira.page_size` to `"20"`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "bad-backlog-settings"`, its `faults` hold one entry whose `key` is `backlog.jira.page_size` and whose `message` names `.lets/config.yaml`, `integer` and `"20"`, no backend command runs, and the exit code is 1

#### Scenario: A string for a boolean
- **WHEN** the plugin `jira` declares `verify_tls` as a `boolean`, the user's lets config sets `backlog.jira.verify_tls` to `"yes"`, and a user runs `lets backlog item ACME-1`
- **THEN** stdout holds `"error": "bad-backlog-settings"` with a fault for `backlog.jira.verify_tls` that names the user's lets config file and `boolean`, and the exit code is 1

#### Scenario: A secret that is not a variable name
- **WHEN** the plugin `jira` declares `token_env` as a `secret`, `.lets/config.yaml` sets `backlog.jira.token_env` to `abc 123`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "bad-backlog-settings"` with a fault for `backlog.jira.token_env` that names `.lets/config.yaml` and says the value must name an environment variable, stdout does not hold `abc 123`, and the exit code is 1

#### Scenario: A list that holds itself
- **WHEN** the plugin `jira` declares `page_size` as an `integer`, `.lets/config.yaml` sets `backlog.jira.page_size` to `&loop [*loop]`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "bad-backlog-settings"` with one fault for `backlog.jira.page_size` whose `message` names `.lets/config.yaml`, `integer` and a list, and the exit code is 1

#### Scenario: A number that is not finite
- **WHEN** the plugin `jira` declares `page_size` as an `integer`, `.lets/config.yaml` sets `backlog.jira.page_size` to `.nan`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "bad-backlog-settings"` with one fault for `backlog.jira.page_size` whose `message` names `.lets/config.yaml`, `integer` and `.nan`, and the exit code is 1

#### Scenario: A number that is not finite for a secret
- **WHEN** the plugin `jira` declares `token_env` as a `secret`, `.lets/config.yaml` sets `backlog.jira.token_env` to `.nan`, and a user runs `lets backlog settings --check`
- **THEN** stdout holds `"error": "bad-backlog-settings"` with a fault for `backlog.jira.token_env` that names `.lets/config.yaml` and says the value must name an environment variable, the fault's `message` does not hold `.nan` or `NaN`, and the exit code is 1

#### Scenario: The provider's section is not a mapping
- **WHEN** the plugin `jira` declares a required `url`, `.lets/config.yaml` sets `backlog.jira` to `https://jira.example.com`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "bad-backlog-settings"` with exactly one fault, whose `key` is `backlog.jira`, and no fault for `backlog.jira.url`, and the exit code is 1

### Requirement: A setting with no default is required
A setting that its provider declares with no default SHALL be required. When no lets config file sets a required setting, every command that builds the adapter SHALL return `bad-backlog-settings` with a fault that names the key and says it is required, and SHALL run no backend command. When `backlog.<name>` is neither null nor a mapping, the section's one fault SHALL stand in for this fault, as the requirement on a setting's type says.

#### Scenario: A required setting nobody set
- **WHEN** the plugin `jira` declares `url` as a `string` with no default, neither lets config file sets `backlog.jira.url`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "bad-backlog-settings"` with a fault for `backlog.jira.url` that says it is required, the plugin's `create` is not called, and the exit code is 1

#### Scenario: A required setting that is set
- **WHEN** the plugin `jira` declares `url` with no default, and `.lets/config.yaml` sets `backlog.jira.url` to `https://jira.example.com`
- **THEN** `lets backlog ready` calls the plugin's `create` with `url` `https://jira.example.com`

### Requirement: A secret setting names an environment variable, and lets never shows the secret
The value of a `secret` setting SHALL be the name of an environment variable, never the secret itself. Lets SHALL read that variable from its own environment and pass the variable's value to `create`. A variable SHALL count as set only when lets's environment holds it as an entry of its own whose value is a string that is not empty. A variable that is absent or empty SHALL be unset, and so SHALL a name the environment answers only through inheritance, such as `constructor`, for which Node's `process.env` gives a function. Every command that builds the adapter SHALL then return `bad-backlog-settings` with a fault that names the key and the variable, and SHALL run no backend command. Lets SHALL never write a variable's value into text of its own: not on stdout, not on stderr, and not in a `message`. Diagnostics that Node itself prints when a person turns them on, such as `NODE_DEBUG=child_process`, which lists the environment of each process lets starts, are not lets's text, and this requirement does not cover them. So that a plugin's error cannot leak one through lets either, from the moment a command has resolved the settings to call `create` with secrets, lets SHALL replace each secret value it passed to `create` with the variable's name in angle brackets, such as `<JIRA_TOKEN>`, in the `message` of each failure it prints: an error, `{ error, message }`, and every failed result, `{ result: "failed", message }`, with or without `write`. This SHALL cover an error that `create` throws, with a code or without, and one raised while lets checks the adapter `create` returned, as well as every error after. It SHALL apply wherever another requirement says a `message` holds a plugin's or the backend's error, or passes it on as written. It SHALL replace the value both as written and in the form JSON escapes it. For a value that holds a line break, it SHALL also replace each line that is not empty, in both forms, so a message that holds only the first line of an error holds no part of the value. It SHALL find every match of every form in the message as it was given, and SHALL replace the text that matches which overlap or touch cover once, so no part of any secret is left. It SHALL change no other field, so a key, a cursor, a `result` or an `error` stays as it was. From that same moment, an error that is not one of lets backlog's own SHALL print as `{ error: "backend-failed", message }` with the secrets removed from its message, and exit 1, so no stack reaches stderr. Lets SHALL print the other fields a plugin returns, such as an item's title, as the plugin gave them; a plugin SHALL never put a secret there. A secret's default variable name is optional: a `secret` setting with no default is required, as any setting with no default is.

#### Scenario: The default variable is set
- **WHEN** the plugin `jira` declares `token_env` as a `secret` with default `JIRA_TOKEN`, no lets config file sets `backlog.jira.token_env`, `JIRA_TOKEN` is `s3cr3t`, and a user runs `lets backlog ready`
- **THEN** the plugin's `create` receives `token_env` `s3cr3t`, and neither stdout nor stderr holds `s3cr3t`

#### Scenario: The config names another variable
- **WHEN** `.lets/config.yaml` sets `backlog.jira.token_env` to `OPS_JIRA_TOKEN`, and `OPS_JIRA_TOKEN` is `t0k3n`
- **THEN** `lets backlog ready` passes `token_env` `t0k3n` to the plugin's `create`

#### Scenario: The variable is unset
- **WHEN** the plugin `jira` declares `token_env` as a `secret` with default `JIRA_TOKEN`, `JIRA_TOKEN` is absent from the environment, and a user runs `lets backlog claim ACME-1`
- **THEN** stdout holds `"error": "bad-backlog-settings"` with a fault for `backlog.jira.token_env` that names `JIRA_TOKEN` and says it is unset, the plugin's `create` is not called, and the exit code is 1

#### Scenario: A variable name the environment only inherits
- **WHEN** the plugin `jira` declares `token_env` as a `secret`, `.lets/config.yaml` sets `backlog.jira.token_env` to `constructor`, no variable named `constructor` is in the environment, and a user runs `lets backlog settings --check`
- **THEN** stdout holds `"error": "bad-backlog-settings"` with a fault for `backlog.jira.token_env` that names `constructor` and says it is unset, and the exit code is 1

#### Scenario: A plugin's error holds the secret
- **WHEN** the plugin `jira` declares `token_env` as a `secret` with default `JIRA_TOKEN`, `JIRA_TOKEN` is `tok-9f3e2a71`, and the plugin's `listCandidates` throws an error with the code `backend-failed` whose message is `401 for token tok-9f3e2a71`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that holds `<JIRA_TOKEN>`, neither stdout nor stderr holds `tok-9f3e2a71`, and the exit code is 1

#### Scenario: create throws the secret
- **WHEN** the plugin `jira` declares `token_env` as a `secret` with default `JIRA_TOKEN`, `JIRA_TOKEN` is `tok-9f3e2a71`, the plugin's `create` throws an error with the code `backend-failed` whose message is `login failed for tok-9f3e2a71`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that holds `<JIRA_TOKEN>`, neither stdout nor stderr holds `tok-9f3e2a71`, and the exit code is 1

#### Scenario: Two secrets that overlap
- **WHEN** the plugin `jira` declares `token_env` as a `secret` with default `JIRA_TOKEN` and `user_env` as a `secret` with default `JIRA_USER`, `JIRA_TOKEN` is `xyz123`, `JIRA_USER` is `123abc`, the plugin's `listCandidates` throws an error with the code `backend-failed` whose message is `denied xyz123abc`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "backend-failed"` and `"message": "denied <JIRA_TOKEN><JIRA_USER>"`, stderr is empty, and the exit code is 1

#### Scenario: A failed write holds the secret
- **WHEN** the plugin `jira` declares `token_env` as a `secret` with default `JIRA_TOKEN`, `JIRA_TOKEN` is `tok-9f3e2a71`, the plugin's `assignSelf` throws an error whose message is `403 for token tok-9f3e2a71`, and a user runs `lets backlog claim ACME-1`
- **THEN** stdout holds `"result": "failed"` and `"write": "assign"`, with a `message` that holds `<JIRA_TOKEN>`, and neither stdout nor stderr holds `tok-9f3e2a71`

#### Scenario: A failed close holds the secret
- **WHEN** the plugin `jira` declares `token_env` as a `secret` with default `JIRA_TOKEN`, `JIRA_TOKEN` is `tok-9f3e2a71`, the plugin's `complete` throws an error with no code whose message is `500 for token tok-9f3e2a71`, and a user runs `lets backlog complete ACME-1`
- **THEN** stdout holds `"result": "failed"` and no `write`, with a `message` that holds `<JIRA_TOKEN>`, neither stdout nor stderr holds `tok-9f3e2a71`, and the exit code is 0

#### Scenario: A secret with a line break
- **WHEN** the plugin `jira` declares `token_env` as a `secret` with default `JIRA_TOKEN`, `JIRA_TOKEN` is the two lines `private-header` and `private-body`, the adapter that the plugin's `create` returns has a `listCandidates` getter that throws an `Error` whose message is the value of its `token_env` setting, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that holds `<JIRA_TOKEN>`, neither stdout nor stderr holds `private-header` or `private-body`, and the exit code is 1

#### Scenario: An escaped secret
- **WHEN** the plugin `jira` declares `token_env` as a `secret` with default `JIRA_TOKEN`, `JIRA_TOKEN` is `tok"9f3e`, the plugin's `create` returns the value of its `token_env` setting instead of an adapter, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "backend-failed"`, its `message`, as JSON reads it, holds `<JIRA_TOKEN>` and holds neither `tok"9f3e` nor `tok\"9f3e`, and the exit code is 1

#### Scenario: An error that is not lets backlog's own
- **WHEN** a backlog provider declares `token_env` as a `secret` with default `JIRA_TOKEN`, `JIRA_TOKEN` is `tok-9f3e2a71`, its adapter's `listCandidates` throws a plain `Error` whose message is `boom tok-9f3e2a71`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "backend-failed"` with a `message` that holds `<JIRA_TOKEN>`, stderr is empty, and the exit code is 1

#### Scenario: A short secret leaves a key alone
- **WHEN** the plugin `jira` declares `token_env` as a `secret` with default `JIRA_TOKEN`, `JIRA_TOKEN` is `1`, the plugin lists the ready issue `ACME-1`, and a user runs `lets backlog ready`
- **THEN** stdout holds an issue whose `key` is `ACME-1`, and the exit code is 0

#### Scenario: A secret with no default
- **WHEN** the plugin `jira` declares `token_env` as a `secret` with no default, no lets config file sets `backlog.jira.token_env`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "bad-backlog-settings"` with a fault for `backlog.jira.token_env` that says it is required, and the exit code is 1

### Requirement: Lets passes the settings in effect to create only
Lets SHALL pass the settings in effect to the backlog provider's `create`, as an object that holds every setting the provider declares, by its key, with its value in effect: a string, `true` or `false`, a number, or for a `secret`, the variable's value. Lets SHALL pass no settings to `parseKey` or `compareKeys`, which SHALL keep working from the text alone. A provider that declares no settings SHALL receive an empty object.

#### Scenario: create receives every declared setting
- **WHEN** the plugin `jira` declares `url` with no default, `project` with default `ACME` and `page_size` with default `50`, `.lets/config.yaml` sets `backlog.jira.url` to `https://jira.example.com`, and a user runs `lets backlog ready`
- **THEN** the plugin's `create` receives `{"url":"https://jira.example.com","project":"ACME","page_size":50}`

#### Scenario: A plugin without settings
- **WHEN** the plugin's default export has no `settings` field, and a user runs `lets backlog ready`
- **THEN** the plugin's `create` receives an empty object, and stdout holds the plugin's ready issues

### Requirement: A bad setting fails each command that builds the adapter, before any backend command
When a setting in effect has the wrong type, a required setting is unset, or a `secret` setting's variable is unset, each `lets backlog` command that builds the adapter SHALL print `{ error: "bad-backlog-settings", message, faults }` and exit 1, before it calls `create` or runs any backend command. `faults` SHALL list each such fault, as `{ key, message }`, in the order the provider declares its settings. Each fault's `message` SHALL name the key and the rule it breaks, and, for a value a file set, that file. `--help`, `key`, `settings` without `--check`, and a usage error SHALL not fail for a bad setting. A plugin's `unmarked`, which builds no adapter, SHALL not fail for one either.

#### Scenario: Several faults
- **WHEN** the plugin `jira` declares a required `url` and an `integer` `page_size`, no file sets `url`, `.lets/config.yaml` sets `page_size` to `"20"`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "bad-backlog-settings"` and two `faults`, first `backlog.jira.url`, then `backlog.jira.page_size`, and the exit code is 1

#### Scenario: key still answers
- **WHEN** the plugin `jira` declares a required `url` that no file sets, and a user runs `lets backlog key ACME-12`
- **THEN** stdout holds `{"key":"ACME-12","label":"ACME-12"}`, and the exit code is 0

#### Scenario: The help still answers
- **WHEN** the plugin `jira` declares a required `url` that no file sets, and a user runs `lets backlog --help`
- **THEN** the exit code is 0

#### Scenario: A usage error stays a usage error
- **WHEN** the plugin `jira` declares a required `url` that no file sets, and a user runs `lets backlog claim` with no key
- **THEN** stdout is empty, and the exit code is 2

### Requirement: Commands other than the check ignore a key the provider does not declare
A key under `backlog.<name>` that the backlog provider in effect does not declare SHALL be an unknown key. Every `lets backlog` command SHALL ignore an unknown key, except `lets backlog settings --check`, which SHALL report it as a fault.

#### Scenario: An unknown key does not stop a command
- **WHEN** the plugin `jira` declares `project` only, `.lets/config.yaml` sets `backlog.jira.board` to `12`, and a user runs `lets backlog ready`
- **THEN** stdout holds the plugin's ready issues, the plugin's `create` receives no `board`, and the exit code is 0

#### Scenario: The check reports an unknown key
- **WHEN** the plugin `jira` declares `project` only, `.lets/config.yaml` sets `backlog.jira.board` to `12`, and a user runs `lets backlog settings --check`
- **THEN** stdout holds `"error": "bad-backlog-settings"` with a fault for `backlog.jira.board` that names `.lets/config.yaml` and says the `jira` backlog provider declares no such setting, and the exit code is 1

### Requirement: settings prints the settings in effect and where each came from
`lets backlog settings` SHALL print `{ provider, settings: [{ key, type, value, from }] }` and exit 0, and SHALL call neither `create` nor any adapter method, so it runs no backend command. `provider` SHALL be the value of `backlog.provider` in effect, or `github` when it is unset. `settings` SHALL hold one entry for each setting the backlog provider declares, in the order it declares them. `key` SHALL be the setting's key, without `backlog.<name>.` before it. `type` SHALL be `string`, `boolean`, `integer` or `secret`. `value` SHALL be the value in effect as the file holds it, even when it has the wrong type, or the default, or null for a required setting nobody set. A value that is a mapping, a list or a number that is not finite SHALL show as null, with `from` the file that set it. `from` SHALL be `default` when no file sets the value, and otherwise the path of the lets config file that set it. For a `secret` setting, `value` SHALL be the variable's name, and the entry SHALL also hold `set`, `true` when the variable is present and not empty and `false` otherwise; it SHALL never hold the variable's value. When a file sets a `secret` setting to a value that is not a variable's name, such as a pasted token, `value` SHALL be null and `set` SHALL be `false`, so the output never quotes it. When the backlog provider cannot be used, `settings` SHALL return `unknown-backlog-provider`, as every other command does. The help SHALL list the command, its output and `bad-backlog-settings` among the error values.

#### Scenario: Defaults and overrides
- **WHEN** the plugin `jira` declares `url` with no default, `project` with default `ACME` and `token_env` as a `secret` with default `JIRA_TOKEN`, `.lets/config.yaml` sets `backlog.provider` to `./jira.mjs` and `backlog.jira.url` to `https://jira.example.com`, `JIRA_TOKEN` is `s3cr3t`, and a user runs `lets backlog settings`
- **THEN** stdout holds `provider` `./jira.mjs` and, in order, `{ key: url, type: string, value: https://jira.example.com, from: <the path of .lets/config.yaml> }`, `{ key: project, type: string, value: ACME, from: default }` and `{ key: token_env, type: secret, value: JIRA_TOKEN, from: default, set: true }`, stdout does not hold `s3cr3t`, no backend command runs, and the exit code is 0

#### Scenario: A bad value is shown, not refused
- **WHEN** `.lets/config.yaml` sets `backlog.jira.page_size`, an `integer` setting, to `"20"`, and a user runs `lets backlog settings`
- **THEN** the entry for `page_size` holds `value` `"20"` and `from` the path of `.lets/config.yaml`, and the exit code is 0

#### Scenario: A list is shown as null
- **WHEN** `.lets/config.yaml` sets `backlog.jira.page_size`, an `integer` setting, to `&loop [*loop]`, and a user runs `lets backlog settings`
- **THEN** stdout is one JSON object whose entry for `page_size` holds `value` null and `from` the path of `.lets/config.yaml`, and the exit code is 0

#### Scenario: A number that is not finite is shown as null
- **WHEN** `.lets/config.yaml` sets `backlog.jira.page_size`, an `integer` setting with default `50`, to `.inf`, and a user runs `lets backlog settings`
- **THEN** the entry for `page_size` holds `value` null and `from` the path of `.lets/config.yaml`, not `default`, and the exit code is 0

#### Scenario: A pasted token is not shown
- **WHEN** the plugin `jira` declares `token_env` as a `secret`, the user's lets config sets `backlog.jira.token_env` to `abc 123`, and a user runs `lets backlog settings`
- **THEN** the entry for `token_env` holds `value` null, `set` `false` and `from` the path of the user's lets config, stdout does not hold `abc 123`, and the exit code is 0

#### Scenario: GitHub
- **WHEN** the lets config sets no `backlog.provider`, and a user runs `lets backlog settings`
- **THEN** stdout holds `{"provider":"github","settings":[]}`, no `gh` command runs, and the exit code is 0

#### Scenario: A provider lets cannot use
- **WHEN** `.lets/config.yaml` sets `backlog.provider` to `./missing.mjs`, no such file exists, and a user runs `lets backlog settings`
- **THEN** stdout holds `"error": "unknown-backlog-provider"`, and the exit code is 1

### Requirement: settings --check reports every fault
`lets backlog settings --check` SHALL check every setting the backlog provider declares and every key under `backlog.<name>` in effect, and SHALL run no backend command. When it finds no fault, it SHALL print what `lets backlog settings` prints and exit 0. Otherwise it SHALL print `{ error: "bad-backlog-settings", message, faults }` and exit 1, where `faults` lists every fault: each wrong type, each section that is neither null nor a mapping, each required setting nobody set, each `secret` whose variable is unset, and each unknown key. A fault for an unknown key SHALL name the key and the file that set it, and SHALL not quote its value. It SHALL list the faults of declared settings first, in the order the provider declares them, then the unknown keys, in the order the lets config in effect holds them.

#### Scenario: Every fault at once
- **WHEN** the plugin `jira` declares a required `url` and a `secret` `token_env` with default `JIRA_TOKEN`, no file sets `url`, `JIRA_TOKEN` is absent, `.lets/config.yaml` sets `backlog.jira.board` to `12`, and a user runs `lets backlog settings --check`
- **THEN** stdout holds `"error": "bad-backlog-settings"` with three `faults`, for `backlog.jira.url`, `backlog.jira.token_env` and `backlog.jira.board`, in that order, no backend command runs, and the exit code is 1

#### Scenario: An unknown key that holds a dot
- **WHEN** the plugin `jira` declares `project` only, the user's lets config sets the key `"legacy.flag"` under `backlog.jira` to `true`, `.lets/config.yaml` sets `backlog.jira.legacy` to the mapping `{ flag: false }`, and a user runs `lets backlog settings --check`
- **THEN** stdout holds `"error": "bad-backlog-settings"` with two faults: the fault for `legacy.flag` names the user's lets config file and not `.lets/config.yaml`, the fault for `legacy` names `.lets/config.yaml`, and the exit code is 1

#### Scenario: No fault
- **WHEN** every required setting is set, every value has its type, every secret's variable is set, no key is unknown, and a user runs `lets backlog settings --check`
- **THEN** stdout holds the same object `lets backlog settings` prints, and the exit code is 0

### Requirement: The GitHub provider declares no settings
The GitHub backlog provider SHALL use the same mechanism and SHALL declare no settings, so its `create` SHALL receive an empty object, and every key under `backlog.github` SHALL be an unknown key: ignored by every command but `lets backlog settings --check`, which SHALL report it. A `backlog.github` that is neither null nor a mapping SHALL be an unknown key too. A null `backlog.github` has no keys, as the requirement on null says.

#### Scenario: A key under backlog.github
- **WHEN** the lets config sets no `backlog.provider`, `.lets/config.yaml` sets `backlog.github.project` to `Roadmap`, and a user runs `lets backlog ready`
- **THEN** it reads the GitHub Project as before, and returns no error

#### Scenario: The check reports it
- **WHEN** `.lets/config.yaml` sets `backlog.github.project` to `Roadmap`, and a user runs `lets backlog settings --check`
- **THEN** stdout holds `"error": "bad-backlog-settings"` with one fault, for `backlog.github.project`, and the exit code is 1

#### Scenario: A section that is not a mapping
- **WHEN** the lets config sets no `backlog.provider`, and `.lets/config.yaml` sets `backlog.github` to `disabled`
- **THEN** `lets backlog ready` reads the GitHub Project as before and returns no error, and `lets backlog settings --check` returns `"error": "bad-backlog-settings"` with one fault, for `backlog.github`, and exits 1

### Requirement: The README says how to set a backlog provider's settings
The README's section on the lets config SHALL say that `backlog.<name>` holds the settings of the backlog provider named `<name>`, that the two lets config files merge them leaf by leaf, that a `secret` setting holds the name of an environment variable and never the secret, and that `lets backlog settings` prints the settings in effect and `lets backlog settings --check` checks them. Its *Write a backlog provider plugin* section SHALL say how a plugin declares its `name` and its `settings`, which names lets refuses, and that `create` receives the settings in effect.

#### Scenario: A maintainer looks up a plugin's settings
- **WHEN** a reader reads the README's section on the lets config
- **THEN** it holds an example that sets one setting under `backlog.<name>`, names `lets backlog settings --check`, and says a secret setting holds an environment variable's name
