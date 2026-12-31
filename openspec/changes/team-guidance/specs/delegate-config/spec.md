## ADDED Requirements

### Requirement: The file format of the lets config
The user's lets config SHALL be one YAML document at `$XDG_CONFIG_HOME/lets/config.yaml` when `XDG_CONFIG_HOME` is set and not empty, and at `~/.config/lets/config.yaml` otherwise. The repository's lets config SHALL be one YAML document at `.lets/config.yaml` in the repository root; *The repository's lets config* says how `lets` finds it. Each file SHALL be a mapping that holds `version` `5`. Each MAY hold `delegate`, a mapping of the settings for `lets delegate`. `delegate` MAY hold `resolvers`, the chain: a list of the resolvers to ask, in order. Each entry SHALL be the name of a resolver built into `lets`: `t3`, `cli` or `subagent`. The list MAY be empty. The document MAY hold `team`, the guidance that the operator writes for the team; *team-guidance* says what it holds and how `lets` checks it. The document MAY hold `go`, a mapping of the settings for `lets go`, which only `lets go questions` reads; *go-questions* says what it holds. The document MAY hold `backlog`, which only `lets backlog` reads; *lets-backlog* says what it holds. The config is the two files merged, as *The repository's value wins, leaf by leaf* says. A `delegate` or `delegate.resolvers` that is null SHALL count as absent. Every `lets delegate step` command SHALL ignore any other key, at the top level or under `delegate`, and SHALL print no message about it. So a key under `delegate` that is not `resolvers` is ignored, whatever it holds. They SHALL exit 2 with a message that names the file and the bad value in each of the cases below. `lets delegate step instructions`, `run` and `save-prompt` SHALL also do so in the cases that *team-guidance*'s *A bad team section stops the command* lists. The cases for every command are:

- either document is not YAML, or is not a mapping
- either document's `version` is not the number `5`
- the `delegate` in effect is not a mapping
- the `delegate.resolvers` in effect is not a list

#### Scenario: A valid config
- **WHEN** the file holds `version: 5` and `delegate.resolvers` listing `t3` and `subagent`, and `t3` declines
- **THEN** `lets delegate step run --for review-build` reads it without error, and asks `t3`, then the default, in that order

#### Scenario: The file under XDG_CONFIG_HOME
- **WHEN** `XDG_CONFIG_HOME` is `/cfg`, and `/cfg/lets/config.yaml` holds `version: 5` and `delegate.resolvers: [cli]`
- **THEN** `lets delegate step run --for review-build` asks `cli`

#### Scenario: The file under the home folder
- **WHEN** `XDG_CONFIG_HOME` is the empty string, and `~/.config/lets/config.yaml` holds `version: 5` and `delegate.resolvers: [cli]`
- **THEN** `lets delegate step run --for review-build` asks `cli`

#### Scenario: An invalid config
- **WHEN** the file's `delegate.resolvers` holds `bin/old-resolver`
- **THEN** `lets delegate step run --for review-build` exits 2, and stderr names the file and `bin/old-resolver`

#### Scenario: The old version
- **WHEN** the file holds `version: 4`, `delegate.resolvers: [cli]` and a mapping `build` under `delegate`
- **THEN** `lets delegate step run --for review-build` exits 2, and stderr is one line that names the file and ends `version must be 5, got 4.`

#### Scenario: A delegate key that is not a mapping
- **WHEN** the file holds `version: 5` and `delegate: [t3]`
- **THEN** `lets delegate step run --for review-build` exits 2, and stderr names the file and `delegate`

#### Scenario: An empty delegate key
- **WHEN** the file holds `version: 5` and a line `delegate:` with nothing under it
- **THEN** `lets delegate step instructions --for review-build` reads it without error, and the JSON line has `"resolver":"subagent"`

#### Scenario: Resolvers that are not a list
- **WHEN** the file holds `version: 5` and `delegate.resolvers: t3`
- **THEN** `lets delegate step run --for review-build` exits 2, and stderr names the file and `delegate.resolvers`

#### Scenario: A key from a later lets
- **WHEN** the file holds `version: 5`, a valid `delegate.resolvers`, a top-level key `sync`, and a key `telemetry` under `delegate`, which this `lets` does not know
- **THEN** `lets delegate step run --for review-build` reads it without error and asks the listed resolvers

#### Scenario: A go key under a delegate command
- **WHEN** the file holds `version: 5`, a valid `delegate.resolvers`, and `go.questions: loud`
- **THEN** `lets delegate step run --for review-build` reads it without error and asks the listed resolvers

#### Scenario: The repository's lets config has the old version
- **WHEN** the user's lets config is valid, and `.lets/config.yaml` holds `version: 2`
- **THEN** `lets delegate step run --for review-build` exits 2, and stderr names `.lets/config.yaml` and says the version must be `5`

### Requirement: A message names the file that set the value
When a `lets` message names the config file, because a value in it is bad or because the chain it lists declined, it SHALL name the file that holds that value: `.lets/config.yaml` when the value in effect came from the repository's lets config, and the user's lets config otherwise. When neither file sets the value, the message SHALL name the user's lets config.

#### Scenario: A bad resolver in the repository's lets config
- **WHEN** the user's lets config holds `delegate.resolvers: [cli]`, and `.lets/config.yaml` holds `version: 5` and `delegate.resolvers: [codex]`
- **THEN** `lets delegate step run --for review-build` exits 2, and stderr names `.lets/config.yaml` and `codex`, and does not name the user's lets config

#### Scenario: A bad selection in the repository's lets config
- **WHEN** `.lets/config.yaml` holds `version: 5` and `team.roles.review-build.selection: 42`
- **THEN** `lets delegate step instructions --for review-build` exits 2, and stderr names `.lets/config.yaml` and `team.roles.review-build.selection`

#### Scenario: The repository's chain declines
- **WHEN** `.lets/config.yaml` holds `version: 5` and `delegate.resolvers: []`
- **THEN** `lets delegate step run --for review-build` exits 2, and stderr says every resolver declined and names `.lets/config.yaml`

#### Scenario: The user's chain declines
- **WHEN** `.lets/config.yaml` holds `version: 5` and no `delegate`, and the user's lets config holds `delegate.resolvers: []`
- **THEN** `lets delegate step run --for build` exits 2, and stderr says every resolver declined and names the user's lets config

## MODIFIED Requirements

### Requirement: The repository's lets config
`lets` SHALL find the repository root by running `git rev-parse --show-toplevel` in the folder it runs in, and SHALL read the repository's lets config from `.lets/config.yaml` under that root. When the folder is not in a Git repository, or Git cannot answer, `lets` SHALL read only the user's lets config. When the root has no `.lets/config.yaml`, `lets` SHALL read only the user's lets config. When `.lets/config.yaml` exists but cannot be read, such as a folder or a file without read permission, the command SHALL fail as it does for a bad config, and the message SHALL name `.lets/config.yaml`. `lets` SHALL never read settings from `openspec/config.yaml`.

#### Scenario: Run from a subfolder
- **WHEN** the repository root holds `.lets/config.yaml` with `version: 5` and `delegate.resolvers: [cli]`, the user has no lets config, and the user runs `lets delegate step run --for review-build` from the folder `docs/` in that repository
- **THEN** it asks `cli`

#### Scenario: Outside a Git repository
- **WHEN** the folder the command runs in is not in a Git repository, and the user's lets config holds `version: 5` and `team.roles.review-build.selection` `Prefer claude.`
- **THEN** `lets delegate step instructions --for review-build` prints `"selection":"Prefer claude."`

#### Scenario: No repository's lets config
- **WHEN** the repository has no `.lets/config.yaml`, and the user's lets config holds `version: 5` and `delegate.resolvers: [cli]`
- **THEN** `lets delegate step run --for review-build` asks `cli`

#### Scenario: Neither file
- **WHEN** the repository has no `.lets/config.yaml`, and the user has no lets config
- **THEN** `lets delegate step instructions --for review-build` reads no config, and the JSON line has `"resolver":"subagent"` and `"selection":null`

#### Scenario: A repository's lets config that is a folder
- **WHEN** `.lets/config.yaml` is a folder
- **THEN** `lets delegate step run --for review-build` exits 2, and stderr names `.lets/config.yaml`

### Requirement: The repository's value wins, leaf by leaf
`lets` SHALL merge the two files into one config. Where both files hold a mapping at the same key, `lets` SHALL merge the two mappings key by key, at every depth. Where the repository's lets config holds any other value at a key, such as a string, a number or a list, that value SHALL replace the user's value at that key whole, and `lets` SHALL NOT join two lists. A key the repository's lets config does not hold, or holds as null, SHALL keep the user's value. Each command SHALL check only the values in effect after the merge, so a bad user's value that the repository replaces SHALL NOT stop it.

#### Scenario: The repository sets one guidance
- **WHEN** the user's lets config holds `team.roles.review-plan.selection` `Prefer gpt.` and `team.roles.review-build.selection` `Prefer claude.`, and `.lets/config.yaml` holds `version: 5` and `team.roles.review-build.selection` `Use gemini.`
- **THEN** `lets delegate step instructions --for review-build` prints `"selection":"Use gemini."`, and `lets delegate step instructions --for review-plan` prints `"selection":"Prefer gpt."`

#### Scenario: The repository's chain replaces the user's
- **WHEN** the user's lets config holds `delegate.resolvers: [t3, subagent]`, `.lets/config.yaml` holds `version: 5` and `delegate.resolvers: [cli]`, and `cli` declines
- **THEN** `lets delegate step run --for review-build` exits 2 and says every resolver declined, and neither `t3` nor `subagent` is asked

#### Scenario: A null key in the repository's lets config
- **WHEN** the user's lets config holds `delegate.resolvers: [cli]`, and `.lets/config.yaml` holds `version: 5` and `delegate.resolvers: null`
- **THEN** `lets delegate step run --for review-build` asks `cli`

#### Scenario: The repository replaces a bad user's value
- **WHEN** the user's lets config holds `version: 5` and `delegate.resolvers: [codex]`, and `.lets/config.yaml` holds `version: 5` and `delegate.resolvers: [cli]`
- **THEN** `lets delegate step run --for review-build` asks `cli`, and does not exit 2

### Requirement: The README's guidance table explains every key
The README's *Set up delegation* section SHALL explain the `team` section. It SHALL say that a role is a kind of work that `lets` knows, and that a role with no guidance is normal. It SHALL hold one table with one row for each role, and no other row. The first cell of each row SHALL name the key, `team.roles.<role>`. Each row SHALL also name the sessions that the role covers, the skill that starts them, and a sensible selection. The section SHALL say each of these:

- `selection` ranks and filters the models that a resolver lists. The session that starts the delegate reads it before the start.
- `instructions` go into the prompt of the delegate. They also reach a session that a skill starts outside a `lets-go` run, such as a reviewer of `lets-review-pr`. They add to the prompt, and the prompt wins: they never change the steps, the report format, the limits on permissions or a read-only rule.
- `team.default` holds a selection and instructions for each role that has none of its own. For each of the two kinds, the text of the role replaces the text of `team.default`, and `lets` never joins them. So a rule such as `Never use gemini.` in `team.default.selection` does not reach a role with its own selection: write it there too. To keep a role away from `team.default`, write a text for that role, such as `No preference.`
- `lets` merges the two files first. So the text of a role in the user's lets config applies before `team.default` in the repository's lets config. To make a rule hold for every user of a repository, write it for each role in the repository's lets config.
- A preference in `team.default.selection`, such as `Prefer claude.`, also ranks the models of the reviewers and the test writer, before the rule that prefers another family. To keep the review by another family, write a selection for `review-plan`, `review-build` and `test`. An example in the section SHALL hold no such preference in `team.default.selection`; a rule such as `Never use gemini.` is a good example.
- Today `lets-go` uses a selection only to choose models, so a text on the size of the team changes nothing yet.
- Text that every session must read belongs in the `AGENTS.md` or `CLAUDE.md` file of the repository or of the user, because `team.default.instructions` does not reach a role with its own instructions.
- A step has no guidance of its own: its session gets the guidance of its role. The review plan step's own session takes `team.roles.plan`, and the review build step's own session takes `team.roles.build`, so one value of each key serves both sessions. The section SHALL give no end date for that rule.
- `lets go team` prints the text that applies to each role, with its source: `role`, `default` or `none`. The `Team guidance:` line of `lets-go` shows the sources. When `lets-go` prints no `Team guidance:` line, `lets` read no guidance, so run `lets go team` after each edit of the file.

The project's Node tests SHALL fail when the table lacks a row for a role that `lets delegate step instructions --for` takes, or holds a row for any other key, and the failure SHALL name the key.

#### Scenario: A row per key
- **WHEN** a reader reads the README's *Set up delegation* section
- **THEN** the reader finds one table with rows for `team.roles.shape`, `team.roles.plan`, `team.roles.review-plan`, `team.roles.build`, `team.roles.test`, `team.roles.review-build` and `team.roles.story`

#### Scenario: What each kind does
- **WHEN** a reader wants the build delegate to use `claude` and to keep functions short
- **THEN** the section shows an example that sets `team.roles.build.selection` and `team.roles.build.instructions`, and says which session reads each text

#### Scenario: A default and a role
- **WHEN** a reader has `Never use gemini.` in `team.default.selection` and `Prefer claude.` in `team.roles.build.selection`, and wants to know if `gemini` can build
- **THEN** the section says that the text of the role replaces the text of `team.default`, so the rule must be written in `team.roles.build.selection` too

#### Scenario: The rows that share a step
- **WHEN** a reader reads the rows for `team.roles.plan` and `team.roles.review-plan`
- **THEN** the row for `team.roles.plan` names the plan step's session and the review plan step's own session, and the row for `team.roles.review-plan` names the read-only plan reviewer and `lets-review-plan`

#### Scenario: The test writer's row
- **WHEN** a reader reads the row for `team.roles.test`
- **THEN** the row names the test writer's session and `lets-go`, and says that `lets` already lists another family's models first

#### Scenario: The shared rows say one value serves both sessions
- **WHEN** a reader reads the README's *Set up delegation* section
- **THEN** the reader finds that the review plan step's own session takes `team.roles.plan`, and the review build step's own session takes `team.roles.build`, so one value of each serves both sessions

#### Scenario: A missing row
- **WHEN** the README's guidance table has no row for `team.roles.story`
- **THEN** `pnpm test` fails, and the failure names `team.roles.story`

#### Scenario: A row for a key lets does not read
- **WHEN** the README's guidance table has a row for `team.roles.security`
- **THEN** `pnpm test` fails, and the failure names `team.roles.security`

### Requirement: The help and the resolvers guide point to the table
`lets delegate --help` SHALL show a config example that holds `version: 5`, `delegate.resolvers`, and a `team` section with a selection and instructions in `default` and in one role. The selection in `default` SHALL be `Never use gemini.`, which prefers no model family. It SHALL say, in one sentence, that `team.roles.review-plan` guides the plan reviewer while the review plan step's own session takes `team.roles.plan`, and that `team.roles.review-build` and `team.roles.build` pair the same way. It SHALL point to the README's *Set up delegation* section for the full table. The *The step's guidance* section of `docs/resolvers.md` SHALL say the same in one sentence, and link to that section.

#### Scenario: The delegate help
- **WHEN** the user runs `lets delegate --help`
- **THEN** the output contains `version: 5`, `default:`, `selection: Never use gemini.`, `instructions`, `team.roles.review-plan`, `team.roles.plan`, `team.roles.review-build`, `team.roles.build` and `Set up delegation`

#### Scenario: The resolvers guide
- **WHEN** a reader reads *The step's guidance* in `docs/resolvers.md`
- **THEN** the reader finds `team.roles.review-plan` and `team.roles.plan`, and a link to `../README.md#set-up-delegation`

### Requirement: One command starts every session
`lets delegate` SHALL have one command group, `step`, with the commands `instructions`, `run`, `start`, `wait`, `read` and `save-prompt`. `lets delegate step run` SHALL start every session `lets delegate` runs: a reviewer for `--for review-plan` and `--for review-build`, and a session that may write files for every other intent. Any other command under `lets delegate`, such as `review` or `handoff`, SHALL be an unknown command: `lets delegate` SHALL exit 2, print nothing on stdout, say on stderr that the command is unknown, and ask no resolver.

#### Scenario: The review command is gone
- **WHEN** the user runs `lets delegate review run --for review-build --name x --prompt-file p.md --source-family claude --effort high --model gpt`
- **THEN** it exits 2, stdout is empty, stderr contains `unknown command 'review'`, and no resolver is asked

#### Scenario: The review instructions are gone
- **WHEN** the user runs `lets delegate review instructions --for review-plan`
- **THEN** it exits 2, stdout is empty, stderr contains `unknown command 'review'`, and no resolver is asked

#### Scenario: The handoff command is gone
- **WHEN** the user runs `lets delegate handoff run --for apply --name build-x --prompt-file p.md --model claude`
- **THEN** it exits 2, stdout is empty, stderr contains `unknown command 'handoff'`, no resolver is asked, and nothing is saved under `.workspace/lets-delegate/`

#### Scenario: The delegate help names one command
- **WHEN** the user runs `lets delegate --help`
- **THEN** the output names `step`, and does not name `review` as a command, nor `handoff`, nor the word `strategy`

#### Scenario: The step help lists its commands
- **WHEN** the user runs `lets delegate step --help`
- **THEN** the output names `instructions`, `run`, `start`, `wait`, `read` and `save-prompt`

## REMOVED Requirements

### Requirement: The config file
**Reason**: *The file format of the lets config* replaces it. The version is `5`, `team` holds the guidance, and the cases for keys of older versions are gone.
**Migration**: Write the file as *The file format of the lets config* says.

### Requirement: A message names the file the value came from
**Reason**: *A message names the file that set the value* replaces it, with the same rule and without the case for a key of an older version.
**Migration**: None. The messages for a bad value name the same file as before.

### Requirement: A version 3 file names each guidance key's new name
**Reason**: The user wants no code for older configs. *The file format of the lets config* covers every wrong version with one plain message, such as `version must be 5, got 3`, and no message is about a key of an older version.
**Migration**: Write the file again by hand, in the format that *team-guidance* and the README's *Set up delegation* section give.
