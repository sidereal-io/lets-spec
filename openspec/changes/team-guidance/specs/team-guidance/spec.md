## Purpose
Says how the operator describes the team in the `team` section of the lets config, how `lets` checks that section, and how `lets go team` prints it for `lets-go`.

## ADDED Requirements

### Requirement: The team section holds the guidance by role
The lets config MAY hold `team`, a mapping, in the user's lets config, in the repository's lets config, or in both. *delegate-config* says how `lets` merges the two files. `team` MAY hold these keys:

- `selection`: a text that steers which delegates are started, for every role.
- `roles`: a mapping with one key for each role that has guidance. A role SHALL be a `--for` value of `lets delegate step`: `shape`, `plan`, `review-plan`, `build`, `test`, `review-build` or `story`.

`team.roles.<role>` MAY hold these keys:

- `selection`: a text that steers which delegate is started for that role, such as the model family.
- `instructions`: a text that tells the delegate of that role how to do its work.

Each text SHALL be a string. A key that is absent or null, and a text that holds only white space, SHALL count as no guidance. `lets` SHALL ignore any other key under `team` and under `team.roles.<role>`, and SHALL print no message about it, so that a later `lets` can add settings there with the same `version`.

#### Scenario: Guidance in both files
- **WHEN** the user's lets config holds `version: 5`, `team.roles.build.selection` `Prefer claude.` and `team.roles.build.instructions` `Keep each function short.`, and `.lets/config.yaml` holds `version: 5` and `team.roles.build.selection` `Prefer gpt.`
- **THEN** `lets go team` prints `Prefer gpt.` as the selection of `build`, and `Keep each function short.` as its instructions

#### Scenario: A key from a later lets
- **WHEN** the config holds `team.budget: 3`, `team.roles.build.effort: high` and `team.roles.build.selection` `Prefer claude.`
- **THEN** `lets go team` exits 0, prints `Prefer claude.` as the selection of `build`, and prints nothing on stderr

#### Scenario: A blank text
- **WHEN** the config holds `team.roles.build.instructions: "  "` and no other key under `team`
- **THEN** `lets go team` exits 0, and stdout is `{"selection":null,"roles":{},"line":null}`

### Requirement: A bad team section stops the command
`lets go team`, `lets delegate step instructions`, `lets delegate step run` and `lets delegate step save-prompt` SHALL each check the whole `team` section in effect before they do any other work with it. Each SHALL exit 2 and print nothing on stdout in each of these cases:

- `team` is not a mapping
- `team.roles` is not a mapping
- `team.roles` holds a key that is not a role
- `team.roles.<role>` is not a mapping, for any role
- `team.selection`, `team.roles.<role>.selection` or `team.roles.<role>.instructions` is not a string

Stderr SHALL name the file that holds the bad value, as *delegate-config*'s *A message names the file that set the value* says, the key and the bad value. For a key that is not a role, stderr SHALL also name the seven roles. The `lets delegate step` commands SHALL then ask no resolver. `lets go questions`, `lets backlog` and `lets delegate step read` SHALL NOT check `team`.

#### Scenario: A number for the instructions
- **WHEN** the user's lets config holds `team.roles.build.instructions: 42`, and the user runs `lets go team`
- **THEN** it exits 2, stdout is empty, and stderr names the user's lets config file, `team.roles.build.instructions` and `42`

#### Scenario: A role that lets does not know
- **WHEN** `.lets/config.yaml` holds `team.roles.biuld.selection` `Prefer claude.`, and the user runs `lets go team`
- **THEN** it exits 2, stdout is empty, and stderr names `.lets/config.yaml`, `team.roles.biuld`, and each of `shape`, `plan`, `review-plan`, `build`, `test`, `review-build` and `story`

#### Scenario: A list of roles
- **WHEN** the config holds `team.roles: [build]`, and the user runs `lets go team`
- **THEN** it exits 2, stdout is empty, and stderr names the config file and `team.roles`

#### Scenario: A team that is not a mapping
- **WHEN** the config holds `team: small`, and the user runs `lets go team`
- **THEN** it exits 2, stdout is empty, and stderr names the config file, `team` and `small`

#### Scenario: A bad role stops a delegate of another role
- **WHEN** the config holds `team.roles.review-build: 42`, and the user runs `lets delegate step run --for build` with every required option
- **THEN** it exits 2, stdout is empty, stderr names the config file and `team.roles.review-build`, and no resolver is asked

#### Scenario: The step instructions command
- **WHEN** the config holds `team.selection: [a, b]`, and the user runs `lets delegate step instructions --for plan`
- **THEN** it exits 2, stdout is empty, stderr names the config file and `team.selection`, and no resolver is asked

#### Scenario: The question mode is still read
- **WHEN** the config holds `team: small` and `go.questions: auto`
- **THEN** `lets go questions` exits 0, and stdout is `{"questions":"auto"}`

### Requirement: lets go team prints the team guidance
`lets go team` SHALL read the config in effect, print one JSON line on stdout, and exit 0. The line SHALL hold these keys, in this order:

- `selection`: the text at `team.selection`, unchanged, or `null`.
- `roles`: an object with one key for each role that has guidance, in the order `shape`, `plan`, `review-plan`, `build`, `test`, `review-build`, `story`. Each value SHALL hold `selection` and `instructions`, each the text in the config, unchanged, or `null`.
- `line`: the line that *The line names what has guidance* describes, or `null`.

The command SHALL NOT check `delegate` or `go`. It SHALL start no session and ask no resolver.

#### Scenario: Guidance for the team and two roles
- **WHEN** the config holds `team.selection` `Use small models.`, `team.roles.review-build.instructions` `Look for races.` and `team.roles.build.selection` `Prefer claude.`, and the user runs `lets go team`
- **THEN** it exits 0, and stdout is one JSON line whose `selection` is `Use small models.` and whose `roles` is `{"build":{"selection":"Prefer claude.","instructions":null},"review-build":{"selection":null,"instructions":"Look for races."}}`

#### Scenario: No config
- **WHEN** neither config file exists, and the user runs `lets go team`
- **THEN** it exits 0, and stdout is `{"selection":null,"roles":{},"line":null}`

#### Scenario: A bad delegate chain
- **WHEN** the config holds `delegate.resolvers: [codex]` and `team.roles.build.selection` `Prefer claude.`
- **THEN** `lets go team` exits 0, and prints `Prefer claude.` as the selection of `build`

#### Scenario: The old version
- **WHEN** the user's lets config holds `version: 4`
- **THEN** `lets go team` exits 2, stdout is empty, and stderr names the file and says `version must be 5, got 4`

### Requirement: The line names what has guidance
When the config in effect holds team guidance, `line` SHALL start with `Team guidance: ` and end with a full stop. Between them it SHALL hold one item for the whole team, when `team.selection` holds guidance, and then one item for each role that has guidance, in the order of `roles`, with `; ` between two items. The item for the whole team SHALL be `selection for the whole team`. The item for a role SHALL be `<kinds> for <role>`, where `<kinds>` is `selection`, `instructions` or `selection and instructions`. When the config holds no team guidance, `line` SHALL be `null`.

#### Scenario: Both kinds
- **WHEN** the config holds `team.selection`, `team.roles.build.selection`, `team.roles.build.instructions` and `team.roles.review-build.instructions`, each with text
- **THEN** `line` is `Team guidance: selection for the whole team; selection and instructions for build; instructions for review-build.`

#### Scenario: One role
- **WHEN** the config holds only `team.roles.test.selection` under `team`
- **THEN** `line` is `Team guidance: selection for test.`

#### Scenario: Resolvers only
- **WHEN** the config holds `version: 5` and `delegate.resolvers: [t3]`, and no `team`
- **THEN** `line` is `null`

### Requirement: The help of lets go team names the keys
`lets go --help` SHALL name `team`. `lets go team --help` SHALL name both config files, say that the repository's value wins, name the keys `team.selection`, `team.roles.<role>.selection` and `team.roles.<role>.instructions`, name the seven roles, say what `line` is for, and list the exit codes 0 and 2.

#### Scenario: The group's help
- **WHEN** the user runs `lets go --help`
- **THEN** the output names `team`

#### Scenario: The command's help
- **WHEN** the user runs `lets go team --help`
- **THEN** the output contains `config.yaml`, `.lets/config.yaml`, `team.selection`, `team.roles.<role>.selection`, `team.roles.<role>.instructions`, `review-build`, `line` and the exit codes `0` and `2`
