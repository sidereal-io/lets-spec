## Why

The operator can steer only one thing about the team today: the models for each role. Nothing in the lets config tells a delegate how to do its work, and nothing guides the team as a whole. The settings also sit under `delegate`, beside the resolvers, so the config does not read as a description of a team. Epic #432 turns `lets-go` into a coordinator, and Mo needs one place to influence the team that it forms.

## What Changes

- **BREAKING**: The lets config gets a new top-level section, `team`, and becomes `version: 5` (D7, D12, D16). `team.roles.<role>` holds two kinds of guidance for a role, which is a `--for` value (D13):
  - `selection`: which delegate to start, such as the model family. The session that starts the delegate reads it before the start.
  - `instructions`: how the delegate does its work. `lets` puts this text in the prompt of the delegate.
- `team.selection` holds the selection for the whole team (D17). `delegate` keeps only `resolvers`.
- **BREAKING**: `lets` no longer reads `delegate.<step>.guidance`. A file with another version gets one plain refusal, such as `version must be 5, got 4`. The code and the messages for keys from before version 4 are removed too (D12).
- A new command, `lets go team`, checks the `team` section and prints it, with the one line that `lets-go` shows (D1, D20).
- `lets-go` runs that command before it claims anything, and prints the line. It prints nothing when the config holds no team guidance.
- **BREAKING**: `lets delegate step instructions` prints `selection` and `teamSelection` in place of `guidance`. `lets-choose-model` applies the text for the role first, and then the text for the whole team (D8).
- `lets delegate step run` adds the instructions of the role to the prompt of every session that it starts, reviewers included. The instructions add to the prompt, and the prompt wins (D14, D18).
- A new command, `lets delegate step save-prompt`, saves the full prompt of a reviewer. The three review skills run that saved prompt when the review runs in a subagent, so the instructions reach that reviewer too (D19).
- *Set up delegation* in the README explains the `team` section.

This change does not limit how many delegates run at the same time: #482 adds that limit (D21). It adds no roles that the operator defines, no model ranks that code can read (#428) and no effort settings (#88). Each can add its keys to `team` later with no new version (D2).

## Capabilities

### New Capabilities

- `team-guidance`: the `team` section of the lets config, its checks, and `lets go team`, which prints it.

### Modified Capabilities

- `delegate-config`: the config is `version: 5`; `delegate` holds only `resolvers`; the version 3 messages go away; the README table, the help and the resolvers guide name the new keys; `lets delegate step` gets `save-prompt`.
- `delegate-instructions`: the command prints `selection` and `teamSelection`, and no longer looks for old keys.
- `delegate-step`: the prompt of each session carries the instructions of its role, and `save-prompt` saves the prompt of a reviewer.
- `delegate-default`: the config version in its scenarios, and the reason why the default saves no prompt for a reviewer.
- `delegate-review`: a review in a subagent runs the prompt that `lets` saved.
- `choose-model`: the guidance is two texts, the role's and the whole team's, with an order between them.
- `lets-go`: a run reads the team guidance before it claims anything, and prints one line; the steps name the new keys.
- `go-questions`: the config version, and `team` as a section that the command ignores.
- `lets-backlog`: the config version.

## Impact

- **Every lets config breaks once.** Each user and each repository with a `.lets/config.yaml` edits the file by hand. All repositories of a user read the same `~/.config/lets/config.yaml`. After the user changes it, a repository that is pinned to an older `lets` stops until its pin is updated. The user accepts this (D12).
- **Code:** `lets/src/delegate/config.ts`, `intents.ts`, `instructions.ts`, `step.ts`, `report.ts` and `prompt-file.ts`; the new `lets/src/go/team.ts`; `lets/src/resolvers/kit/` and `lets/src/resolvers/subagent/subagent.ts`, which share the code that saves a prompt; `lets/src/main.ts`.
- **Skills:** `lets-choose-model`, `lets-go` with its `epic-run.md` and `terms.md`, `lets-review-plan`, `lets-review-build` and `lets-review-pr`.
- **Documents and build:** `README.md`, `docs/resolvers.md`, `openspec/glossary.md`, and the config that the release check in `flake.nix` writes.
- **Tests:** each fixture that holds `version: 4`.
