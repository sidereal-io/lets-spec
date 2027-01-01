# team-guidance Specification

## Purpose
Says how the operator describes the team in the `team` section of the lets config, how `lets` checks that section and finds the texts that apply to a role, and how `lets go team` prints them for `lets-go`.

## Requirements

### Requirement: The team section holds the guidance by role
The lets config MAY hold `team`, a mapping, in the user's lets config, in the repository's lets config, or in both. *delegate-config* says how `lets` merges the two files. `team` MAY hold these keys:

- `roles`: a mapping with one key for each role that has guidance of its own. `lets` SHALL hold the known set of roles: `shape`, `plan`, `review-plan`, `build`, `test`, `review-build` and `story`, the `--for` values of `lets delegate step`. No role has to have an entry.
- `default`: a mapping with the guidance for each role that has none of its own.
- `limit`: how many of the delegates that the coordinator starts itself run at the same time. *The limit counts the delegates that the coordinator starts* says what it counts.

`team.roles.<role>` and `team.default` MAY each hold these keys:

- `selection`: a text that steers which delegate is started, such as the model family.
- `instructions`: a text that tells the delegate how to do its work.

Each text SHALL be a string. A step SHALL have no guidance of its own: its session gets the guidance of its role, which is the `--for` value that starts the session. `lets` SHALL ignore any other key under `team`, `team.default` and `team.roles.<role>`, and SHALL print no message about it, so that a later `lets` can add settings there with the same `version`.

#### Scenario: Guidance in both files
- **WHEN** the user's lets config holds `version: 5`, `team.roles.build.selection` `Prefer claude.` and `team.roles.build.instructions` `Keep each function short.`, and `.lets/config.yaml` holds `version: 5` and `team.roles.build.selection` `Prefer gpt.`
- **THEN** `lets go team` prints `Prefer gpt.` as the selection of `build`, and `Keep each function short.` as its instructions

#### Scenario: A key from a later lets
- **WHEN** the config holds `team.budget: 3`, `team.default.effort: low`, `team.roles.build.effort: high` and `team.roles.build.selection` `Prefer claude.`
- **THEN** `lets go team` exits 0, prints `Prefer claude.` as the selection of `build`, and prints nothing on stderr

### Requirement: One text of each kind applies to a role
`lets` SHALL first merge the two files, and then find the selection and the instructions of a role, each of the two separately, in this order:

1. The text at `team.roles.<role>`, when it holds that text. Its source is `role`.
2. The text at `team.default`, when it holds that text. Its source is `default`.
3. No text. The source is `none`.

`lets` SHALL never join the text of a role with the text of `team.default`. A key that is absent or null, and a text that holds only white space, SHALL count as no text. Every command that uses the guidance of a role SHALL use the text that this requirement finds.

#### Scenario: A role with one text of its own
- **WHEN** the config holds `team.default.selection` `Use claude/claude-opus-5-6.`, `team.default.instructions` `Write in Simplified Technical English.` and `team.roles.test.selection` `Use a different family than the builder.`, and the user runs `lets go team`
- **THEN** the entry of `test` is `{"selection":"Use a different family than the builder.","selectionSource":"role","instructions":"Write in Simplified Technical English.","instructionsSource":"default"}`, and the entry of `build` is `{"selection":"Use claude/claude-opus-5-6.","selectionSource":"default","instructions":"Write in Simplified Technical English.","instructionsSource":"default"}`

#### Scenario: A role in the user's file, a default in the repository's file
- **WHEN** the user's lets config holds `team.roles.build.selection` `Prefer claude.`, and `.lets/config.yaml` holds `version: 5` and `team.default.selection` `Prefer gpt.`
- **THEN** `lets go team` prints `Prefer claude.` with the source `role` as the selection of `build`, and `Prefer gpt.` with the source `default` as the selection of `plan`

#### Scenario: A blank text in the repository's file
- **WHEN** the user's lets config holds `team.roles.build.selection` `Prefer gemini.`, and `.lets/config.yaml` holds `version: 5`, `team.roles.build.selection: ""` and `team.default.selection` `Never use gemini.`
- **THEN** `lets go team` prints `Never use gemini.` with the source `default` as the selection of `build`

#### Scenario: A blank text for a role
- **WHEN** the config holds `team.roles.build.instructions: "  "` and `team.default.instructions` `Keep each function short.`
- **THEN** `lets go team` prints `Keep each function short.` with the source `default` as the instructions of `build`

#### Scenario: A blank text only
- **WHEN** the config holds `team.default.selection: "  "` and no other key under `team`
- **THEN** `lets go team` exits 0, every source it prints is `none`, and its `line` is `null`

### Requirement: A bad team section stops the command
`lets go team`, `lets go epic next`, `lets delegate step instructions`, `lets delegate step run` and `lets delegate step save-prompt` SHALL each check the whole `team` section in effect before they do any other work with it. Each SHALL exit 2 and print nothing on stdout in each of these cases:

- `team` is not a mapping
- `team.default` is not a mapping
- `team.roles` is not a mapping
- `team.limit` is not a whole number of 1 or more, and is not null, such as `0`, `-1`, `1.5`, `.inf`, `"2"`, `all`, `true` or `[2]`
- `team.roles` holds a key that is not a role
- `team.roles.<role>` is not a mapping, for any role
- `selection` or `instructions` is not a string, in `team.default` or in `team.roles.<role>` for any role

Stderr SHALL name the file that holds the bad value, as *delegate-config*'s *A message names the file that set the value* says, the key and the bad value. For a key that is not a role, stderr SHALL also name the seven roles. The `lets delegate step` commands SHALL then ask no resolver. `lets go questions`, `lets backlog`, `lets delegate step read` and each call of `lets go epic` other than `next` SHALL NOT check `team`. So an epic run can still settle its running stories when the section becomes bad during the run.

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

#### Scenario: A default that is not a mapping
- **WHEN** the config holds `team.default: Prefer claude.`, and the user runs `lets go team`
- **THEN** it exits 2, stdout is empty, and stderr names the config file, `team.default` and `Prefer claude.`

#### Scenario: A bad role stops a delegate of another role
- **WHEN** the config holds `team.roles.review-build: 42`, and the user runs `lets delegate step run --for build` with every required option
- **THEN** it exits 2, stdout is empty, stderr names the config file and `team.roles.review-build`, and no resolver is asked

#### Scenario: A bad default stops a role that does not use it
- **WHEN** the config holds `team.default.selection: [a, b]` and `team.roles.plan.selection` `Prefer claude.`, and the user runs `lets delegate step instructions --for plan`
- **THEN** it exits 2, stdout is empty, stderr names the config file and `team.default.selection`, and no resolver is asked

#### Scenario: The question mode is still read
- **WHEN** the config holds `team: small` and `go.questions: auto`
- **THEN** `lets go questions` exits 0, and stdout is `{"questions":"auto"}`

#### Scenario: A limit of zero
- **WHEN** the user's lets config holds `team.limit: 0`, and the user runs `lets go team`
- **THEN** it exits 2, stdout is empty, and stderr names the user's lets config file, `team.limit` and `0`

#### Scenario: A limit in quotes
- **WHEN** the user's lets config holds `team.limit: 3`, `.lets/config.yaml` holds `version: 5` and `team.limit: "2"`, and the user runs `lets go team`
- **THEN** it exits 2, stdout is empty, stderr names `.lets/config.yaml`, `team.limit` and `"2"`, and does not name the user's lets config file

#### Scenario: A limit with no end
- **WHEN** the config holds `team.limit: .inf`, and the user runs `lets go team`
- **THEN** it exits 2, stdout is empty, and stderr names the config file and `team.limit`, holds `Infinity`, and does not hold `null`

#### Scenario: A bad limit stops a delegate
- **WHEN** the config holds `team.limit: 1.5`, and the user runs `lets delegate step run --for build` with every required option
- **THEN** it exits 2, stdout is empty, stderr names the config file, `team.limit` and `1.5`, and no resolver is asked

#### Scenario: A bad limit during an epic run
- **WHEN** `lets go epic picked 278 280` has run, the config then holds `team.limit: all`, and `lets go epic next 278` runs
- **THEN** it exits 2, stdout is empty, stderr names the config file, `team.limit` and `all`, and a later `lets go epic settle 278 280 --stopped 'the user stopped it'` exits 0

#### Scenario: A bad text of a role during an epic run
- **WHEN** the config holds `team.limit: 2` and `team.roles.build.instructions: 42`, and `lets go epic next 278` runs
- **THEN** it exits 2, stdout is empty, stderr names the config file, `team.roles.build.instructions` and `42`, and the record is unchanged

### Requirement: lets go team prints the guidance of every role
`lets go team` SHALL read the config in effect, print one JSON line on stdout, and exit 0. The line SHALL hold these keys, in this order:

- `roles`: an object with one key for each of the seven roles, in the order `shape`, `plan`, `review-plan`, `build`, `test`, `review-build`, `story`. Each value SHALL hold, in this order, `selection`, `selectionSource`, `instructions` and `instructionsSource`: each text that applies to the role, unchanged, or `null`, and its source, as *One text of each kind applies to a role* says.
- `line`: the line that *The line names the source for every role* describes, or `null`.

The command SHALL NOT check `delegate` or `go`. It SHALL start no session and ask no resolver.

#### Scenario: Guidance for two roles
- **WHEN** the config holds `team.roles.review-build.instructions` `Look for races.` and `team.roles.build.selection` `Prefer claude.`, and the user runs `lets go team`
- **THEN** it exits 0, and stdout is one JSON line whose `roles` holds the seven roles in order, with `Prefer claude.` and the source `role` as the selection of `build`, `Look for races.` and the source `role` as the instructions of `review-build`, and `null` with the source `none` for every other text

#### Scenario: No config
- **WHEN** neither config file exists, and the user runs `lets go team`
- **THEN** it exits 0, the entry of each of the seven roles is `{"selection":null,"selectionSource":"none","instructions":null,"instructionsSource":"none"}`, and `line` is `null`

#### Scenario: A bad delegate chain
- **WHEN** the config holds `delegate.resolvers: [codex]` and `team.roles.build.selection` `Prefer claude.`
- **THEN** `lets go team` exits 0, and prints `Prefer claude.` as the selection of `build`

#### Scenario: The old version
- **WHEN** the user's lets config holds `version: 4`
- **THEN** `lets go team` exits 2, stdout is empty, and stderr names the file and says `version must be 5, got 4`

### Requirement: The line names the source for every role
When a text applies to at least one role, or the config sets a limit, `line` SHALL be `Team guidance: selection: <groups>; instructions: <groups>.` When the config sets a limit, `line` SHALL also hold `; limit: <n>` before its last period, where `<n>` is the limit. The line SHALL name the limit whatever the run is for, because `lets-go` prints it before it knows if the request is an epic. When no text applies to any role and the config sets no limit, `line` SHALL be `null`.

`<groups>` SHALL put the roles that have the same source for that kind of guidance in one group:

- When all seven roles have the same source, there is one group, `all roles (<source>)`.
- Otherwise there are two groups, with `, ` between them. The first is `<names> (role)`, with the roles whose source is `role`, in the order of `roles`. `<names>` has `, ` between two names, and ` and ` before the last one. The second is `all other roles (<source>)`, where `<source>` is `default` or `none`.

#### Scenario: A default, and one role with its own selection
- **WHEN** the config holds `team.default.selection`, `team.default.instructions` and `team.roles.test.selection`, each with text
- **THEN** `line` is `Team guidance: selection: test (role), all other roles (default); instructions: all roles (default).`

#### Scenario: Roles with no text
- **WHEN** the config holds, under `team`, only `selection` for `build`, `plan` and `test`, and `instructions` for `build` and `review-build`, each with text
- **THEN** `line` is `Team guidance: selection: plan, build and test (role), all other roles (none); instructions: build and review-build (role), all other roles (none).`

#### Scenario: One kind only
- **WHEN** the config holds only `team.default.selection`, with text, under `team`
- **THEN** `line` is `Team guidance: selection: all roles (default); instructions: all roles (none).`

#### Scenario: Resolvers only
- **WHEN** the config holds `version: 5` and `delegate.resolvers: [t3]`, and no `team`
- **THEN** `line` is `null`

#### Scenario: A default and a limit
- **WHEN** the config holds, under `team`, only `default.selection`, with text, and `limit: 2`
- **THEN** `line` is `Team guidance: selection: all roles (default); instructions: all roles (none); limit: 2.`

#### Scenario: A limit and no text
- **WHEN** the config holds only `limit: 3` under `team`
- **THEN** `line` is `Team guidance: selection: all roles (none); instructions: all roles (none); limit: 3.`

### Requirement: The help of lets go team names the keys
`lets go --help` SHALL name `team`. `lets go team --help` SHALL name both config files, say that the repository's value wins, name the keys `team.roles.<role>.selection`, `team.roles.<role>.instructions`, `team.default.selection`, `team.default.instructions` and `team.limit`, say what the limit counts and which values it takes, say that the text of a role replaces the text of `team.default`, name the seven roles and the three sources, say what `line` is for, and list the exit codes 0 and 2.

#### Scenario: The group's help
- **WHEN** the user runs `lets go --help`
- **THEN** the output names `team`

#### Scenario: The command's help
- **WHEN** the user runs `lets go team --help`
- **THEN** the output contains `config.yaml`, `.lets/config.yaml`, `team.roles.<role>.selection`, `team.roles.<role>.instructions`, `team.default.selection`, `team.default.instructions`, `team.limit`, `review-build`, `role`, `default`, `none`, `line` and the exit codes `0` and `2`

### Requirement: The limit counts the delegates that the coordinator starts
`team.limit` SHALL set how many of the delegates that the coordinator starts itself run at the same time. Its value SHALL be a whole number of 1 or more. When `team.limit` is absent or null in the config in effect, there SHALL be no limit. The repository's value SHALL win over the user's, also when it is higher.

Each delegate that the coordinator starts SHALL count once, together with every delegate under it. A story run SHALL count once, with the sessions of its steps and their reviewers. So more sessions than the limit can run at the same time. Each coordinator SHALL count only the delegates that it starts itself, so two runs at the same time can each reach the limit.

In an epic run, `lets go epic next` SHALL apply the limit to the story runs, as *go-epic* says. In a run for one story, the coordinator gives out one step at a time, so every limit is obeyed, and the limit SHALL change nothing. No `lets delegate step` command SHALL refuse or delay a session because of the limit.

#### Scenario: The repository raises the user's limit
- **WHEN** the user's lets config holds `team.limit: 2`, `.lets/config.yaml` holds `version: 5` and `team.limit: 4`, and the user runs `lets go team`
- **THEN** `line` ends with `; limit: 4.`

#### Scenario: A null in the repository's file
- **WHEN** the user's lets config holds `team.limit: 2`, `.lets/config.yaml` holds `version: 5` and `team.limit: null`, and the user runs `lets go team`
- **THEN** `line` ends with `; limit: 2.`

#### Scenario: A null limit
- **WHEN** the config holds only `limit: null` under `team`, and the user runs `lets go team`
- **THEN** it exits 0, and `line` is `null`

#### Scenario: A reviewer under a limit of 1
- **WHEN** the config holds `team.limit: 1`, a plan step's session that `lets delegate step run --for plan` started still runs, and that session runs `lets delegate step run --for review-plan`
- **THEN** the reviewer's session starts, as it does with no limit
