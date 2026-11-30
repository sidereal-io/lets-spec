## MODIFIED Requirements

### Requirement: The lets config selects the backlog provider
Each `lets backlog` command SHALL read `backlog.provider` from the `lets` config: the repository's lets config, `.lets/config.yaml` in the repository root, merged over the user's lets config, `$XDG_CONFIG_HOME/lets/config.yaml`, or `~/.config/lets/config.yaml` when `XDG_CONFIG_HOME` is unset or empty, as *delegate-config* says. It SHALL use the backlog provider in effect: the repository's value when it sets one, and the user's value otherwise. When neither file sets it, because a file, its `backlog` section, or `provider` is absent or null, the backlog provider SHALL be `github`. When `provider` is `config`, the backlog provider SHALL be the backlog provider file that `backlog.file` names, as *backlog-provider-file* says. `backlog.file` SHALL be a path, relative to the folder of the lets config file that set `backlog.file`, or absolute. Either lets config file MAY set `backlog.provider` and `backlog.file`. When `provider` is not `config`, `backlog.file` SHALL be ignored. When `provider` is `config` and neither lets config sets `backlog.file`, or the value in effect is null, the command SHALL return the error `unknown-backlog-provider` and exit 1, with a `message` that names `backlog.file` and the file that set `provider`, and SHALL run no backend command. When the `backlog.file` in effect is set but is not a non-empty string, the command SHALL return `unknown-backlog-provider` too, with a `message` that names `backlog.file` and the file that set it, and SHALL run no backend command. When `provider` names a backlog provider this release does not ship, and is not `config`, the command SHALL return the error `unknown-backlog-provider` and exit 1, with a `message` that names the value, the file that set it, each backlog provider the release ships and `config`, and SHALL run no backend command. When either file cannot be read, is not YAML, or is not a mapping with `version: 4`, or the `backlog` in effect is not a mapping, or the `provider` in effect is not a string, the command SHALL return `unknown-backlog-provider` too, with a `message` that names the file that holds the fault and what is wrong, and SHALL run no backend command. It SHALL never read the backlog provider from `openspec/config.yaml`. The help text SHALL name the backlog provider in use, and the file that set it, or say it is the default. For a backlog provider file, the help text SHALL also name the backlog provider file's path and its `description`, and SHALL run no command the file names.

#### Scenario: No config file
- **WHEN** the user has no lets config, the repository has no `.lets/config.yaml`, and the user runs `lets backlog ready`
- **THEN** it reads the GitHub Project

#### Scenario: No backlog section
- **WHEN** the lets config holds `version: 4` and a `delegate` section, and no `backlog`
- **THEN** `lets backlog ready` reads the GitHub Project

#### Scenario: GitHub named
- **WHEN** the lets config holds `backlog:` with `provider: github`
- **THEN** `lets backlog ready` reads the GitHub Project

#### Scenario: An unknown backlog provider
- **WHEN** the user's lets config sets `backlog.provider` to `jria`, the repository has no `.lets/config.yaml`, and a user runs `lets backlog item 136`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names `jria`, the user's lets config file, `github` and `config`, no `gh` command runs, and the exit code is 1

#### Scenario: A config lets cannot read
- **WHEN** the lets config sets `backlog.provider` to `[jira]`, or the file is not YAML, and a user runs `lets backlog claim 136`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names the file, no `gh` command runs, and the exit code is 1

#### Scenario: openspec/config.yaml is not read
- **WHEN** `openspec/config.yaml` holds `lets:` with `backlog:` and `provider: jria`, the user has no lets config, and the repository has no `.lets/config.yaml`
- **THEN** `lets backlog ready` reads the GitHub Project

#### Scenario: The repository's backlog provider wins
- **WHEN** the user's lets config sets `backlog.provider` to `jria`, and `.lets/config.yaml` holds `version: 4` and `backlog.provider: github`
- **THEN** `lets backlog ready` reads the GitHub Project, and returns no error

#### Scenario: An unknown backlog provider in the repository's lets config
- **WHEN** the user's lets config sets `backlog.provider` to `github`, `.lets/config.yaml` sets it to `jria`, and a user runs `lets backlog item 136`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names `jria`, `.lets/config.yaml` and `github`, no `gh` command runs, and the exit code is 1

#### Scenario: A repository's lets config with the old version
- **WHEN** `.lets/config.yaml` holds `version: 3`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names `.lets/config.yaml` and says the version must be `4`, no `gh` command runs, and the exit code is 1

#### Scenario: The help names the file that set the provider
- **WHEN** `.lets/config.yaml` holds `version: 4` and `backlog.provider: github`, and the user runs `lets backlog --help`
- **THEN** the output says the backlog provider is `github`, set in `.lets/config.yaml`

#### Scenario: The repository's lets config selects a backlog provider file
- **WHEN** `.lets/config.yaml` holds `version: 4`, `backlog.provider: config` and `backlog.file: backlog.yaml`, and `.lets/backlog.yaml` is a complete backlog provider file
- **THEN** `lets backlog ready` runs the `list-candidates` command of `.lets/backlog.yaml`, and no `gh` command runs

#### Scenario: The user's lets config selects a backlog provider file
- **WHEN** the user's lets config, `$XDG_CONFIG_HOME/lets/config.yaml`, holds `backlog.provider: config` and `backlog.file: providers/team.yaml`, and the repository has no `.lets/config.yaml`
- **THEN** `lets backlog ready` runs the commands of `$XDG_CONFIG_HOME/lets/providers/team.yaml`

#### Scenario: The path is relative to the file that set it
- **WHEN** `.lets/config.yaml` sets `backlog.provider: config`, and only the user's lets config sets `backlog.file: team.yaml`
- **THEN** `lets backlog ready` reads `$XDG_CONFIG_HOME/lets/team.yaml`, not `.lets/team.yaml`

#### Scenario: A backlog provider file with no path
- **WHEN** `.lets/config.yaml` sets `backlog.provider: config`, neither lets config sets `backlog.file`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names `backlog.file` and `.lets/config.yaml`, no command runs, and the exit code is 1

#### Scenario: A path that is not a string
- **WHEN** the user's lets config sets `backlog.provider: config`, `.lets/config.yaml` sets `backlog.file` to the list `[team.yaml]`, and a user runs `lets backlog ready`
- **THEN** stdout holds `"error": "unknown-backlog-provider"` with a `message` that names `backlog.file` and `.lets/config.yaml`, and does not name the user's lets config, no command runs, and the exit code is 1

#### Scenario: A path with GitHub selected
- **WHEN** the user's lets config sets `backlog.file: team.yaml`, `.lets/config.yaml` sets `backlog.provider: github`, and no `team.yaml` exists
- **THEN** `lets backlog ready` reads the GitHub Project, and returns no error

#### Scenario: The help names the backlog provider file
- **WHEN** `.lets/config.yaml` selects the backlog provider file `.lets/backlog.yaml`, whose `description` is `a file-based backlog in backlog.json`, and the user runs `lets backlog --help`
- **THEN** the output says the backlog provider is `config`, set in `.lets/config.yaml`, and names the path of `.lets/backlog.yaml` and `a file-based backlog in backlog.json`, and no command the file names runs
