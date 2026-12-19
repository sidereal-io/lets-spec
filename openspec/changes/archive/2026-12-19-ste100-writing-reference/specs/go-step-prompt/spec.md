<!-- Name the actor, condition and observable result. Explain necessary domain terms using the agreed glossary. Keep requirement and scenario headings and WHEN/THEN syntax exactly as required. -->

## RENAMED Requirements

- FROM: `### Requirement: The step prompt names the plain-language reference`
- TO: `### Requirement: The step prompt names the writing standard`

## MODIFIED Requirements

### Requirement: The step prompt names the writing standard
For every step but `story`, the prompt's `## Writing` section SHALL name, as `Writing standard: <path>.`, the absolute path of `.agents/skills/lets-shape/references/writing-standard.md` under the repository root, which `git rev-parse --show-toplevel` gives from the folder the command runs in. When that file does not exist, the command SHALL exit 2, print nothing on stdout, and name the path on stderr. Outside a git repository, it SHALL exit 2, print nothing on stdout, and say on stderr that the folder is not in a git repository. `--for story` SHALL not read the file.

#### Scenario: The installed reference
- **WHEN** the user runs `lets go step-prompt --for plan` with the required flags in a subfolder of a repository whose root is `/w/repo` and which holds `.agents/skills/lets-shape/references/writing-standard.md`
- **THEN** stdout holds `Writing standard: /w/repo/.agents/skills/lets-shape/references/writing-standard.md.`

#### Scenario: No installed reference
- **WHEN** the user runs `lets go step-prompt --for build` with the required flags in a repository with no `.agents/skills/lets-shape/references/writing-standard.md`
- **THEN** it exits 2, stdout is empty, and stderr names `.agents/skills/lets-shape/references/writing-standard.md`

#### Scenario: Outside a git repository
- **WHEN** the user runs `lets go step-prompt --for plan` with the required flags in a folder that is not in a git repository
- **THEN** it exits 2, stdout is empty, and stderr says the folder is not in a git repository

#### Scenario: A story prompt needs no reference
- **WHEN** the user runs `lets go step-prompt --for story` with the required flags in a repository with no writing reference
- **THEN** it exits 0

### Requirement: lets go step-prompt only prints
`lets go step-prompt` SHALL write no file, start no session, ask no resolver, and run no command but `git rev-parse --show-toplevel`. It SHALL read only `openspec/config.yaml`, for the flow's schema, whether the writing reference exists, and the file that `--dispute-file` names. It SHALL read neither the backlog nor the `lets` config.

#### Scenario: Nothing is written
- **WHEN** the user runs `lets go step-prompt --for plan` with the required flags in a repository
- **THEN** `git status --porcelain` prints the same before and after the run, and no file appears under `.workspace/`

#### Scenario: No outside program
- **WHEN** stand-ins for `gh`, `openspec` and every resolver's CLI are first on `PATH`, and the user runs `lets go step-prompt --for shape --idea "x" --branch main --questions ask`
- **THEN** no stand-in is called

#### Scenario: A dispute round's prompt writes nothing
- **WHEN** the user runs `lets go step-prompt --for test --dispute-file .workspace/lets-go/lets-go-story-test-dispute.md` with the required flags in a repository
- **THEN** `git status --porcelain` prints the same before and after the run, and the dispute file is unchanged

### Requirement: The step prompt names the flow's schema
The **flow's schema** is the value of the first line of `openspec/config.yaml` that starts with `schema:`, under the repository root that `git rev-parse --show-toplevel` gives from the folder the command runs in. The **change's schema** is the value of `--schema`. For every walk step and for `story`, `lets go step-prompt` SHALL read the flow's schema and print it on the prompt's second line, after `Flow schema:`. When `openspec/config.yaml` does not exist, or holds no line that starts with `schema:`, the command SHALL exit 2, print nothing on stdout, and name `openspec/config.yaml` on stderr. Outside a git repository, it SHALL exit 2, print nothing on stdout, and say on stderr that the folder is not in a git repository. `--for shape` SHALL not read `openspec/config.yaml`.

#### Scenario: A lets-minimal change on a lets-standard flow
- **WHEN** the user runs `lets go step-prompt --for review-build --schema lets-minimal` with the other required flags, in a repository whose `openspec/config.yaml` says `schema: lets-standard`
- **THEN** it exits 0, and the second line of stdout holds `Change schema: lets-minimal. Flow schema: lets-standard.`

#### Scenario: Only the first schema line counts
- **WHEN** the user runs `lets go step-prompt --for plan` with the required flags, in a repository whose `openspec/config.yaml` starts with `schema: lets-standard` and holds a later line `schema: lets-minimal`
- **THEN** the second line of stdout holds `Flow schema: lets-standard.`

#### Scenario: No config file
- **WHEN** the user runs `lets go step-prompt --for build` with the required flags, in a repository with no `openspec/config.yaml`
- **THEN** it exits 2, stdout is empty, and stderr names `openspec/config.yaml`

#### Scenario: A config file with no schema line
- **WHEN** the user runs `lets go step-prompt --for plan` with the required flags, in a repository whose `openspec/config.yaml` holds no line that starts with `schema:`
- **THEN** it exits 2, stdout is empty, and stderr names `openspec/config.yaml`

#### Scenario: The story prompt needs the config file too
- **WHEN** the user runs `lets go step-prompt --for story` with the required flags, in a repository with no `openspec/config.yaml`
- **THEN** it exits 2, stdout is empty, and stderr names `openspec/config.yaml`

#### Scenario: A story prompt outside a git repository
- **WHEN** the user runs `lets go step-prompt --for story` with the required flags, in a folder that is not in a git repository
- **THEN** it exits 2, stdout is empty, and stderr says the folder is not in a git repository

#### Scenario: Shape reads no config file
- **WHEN** the user runs `lets go step-prompt --for shape --idea "x" --branch main --questions ask`, in a repository with the writing reference and no `openspec/config.yaml`
- **THEN** it exits 0, and stdout holds no `Flow schema:`
