## Why

The operator can steer only one thing about the team today: the models for each role. Nothing in the lets config tells a delegate how to do its work, and nothing guides the team as a whole. The settings also sit under `delegate`, beside the resolvers, so the config does not read as a description of a team. Epic [#432 lets-go coordinates a team](https://github.com/sidereal-io/lets-spec/issues/432) turns `lets-go` into a coordinator, and Mo needs one place to influence the team that it forms.

## What Changes

- **BREAKING**: The lets config gets a new top-level section, `team`, and becomes `version: 5` (D7, D12, D16). `team.roles.<role>` holds two kinds of guidance for a role. A role is one of the known set that `lets` holds, which is the `--for` values of today (D13):
  - `selection`: which delegate to start, such as the model family. The session that starts the delegate reads it before the start.
  - `instructions`: how the delegate does its work. `lets` puts this text in the prompt of the delegate.
- `team.default` holds the same two texts for each role that has none of its own (D17). For each kind, one text applies: the text of the role, else the text of `team.default`, else none. `lets` never joins two texts. A step has no guidance of its own: its session gets the guidance of its role (D22). `delegate` keeps only `resolvers`.
- **BREAKING**: `lets` no longer reads `delegate.<step>.guidance`. A file with another version gets one plain refusal, such as `version must be 5, got 4`. The code and the messages for keys from before version 4 are removed too (D12).
- A new command, `lets go team`, checks the `team` section and prints the texts that apply to each role, each with its source: `role`, `default` or `none`. It also prints the one line that `lets-go` shows, which names the source for every role (D1, D20, D25).
- `lets-go` runs that command before it claims anything, and prints the line. It prints nothing when the config holds no team guidance.
- **BREAKING**: `lets delegate step instructions` prints `selection`, the one text that applies, and `selectionSource` in place of `guidance`. `lets-choose-model` applies that text as it applies the guidance today, and names the key that holds it (D8, D25).
- `lets delegate step run` adds the instructions that apply to the role to the prompt of every session that it starts, reviewers included. The instructions add to the prompt, and the prompt wins (D14, D18).
- A new command, `lets delegate step save-prompt`, saves the full prompt of a reviewer. The three review skills run that saved prompt when the review runs in a subagent, so the instructions reach that reviewer too (D19).
- *Set up delegation* in the README explains the `team` section, and warns that a preference in `team.default.selection` also ranks the models of the reviewers and the test writer (D24, D28).

This change does not limit how many delegates run at the same time: [#482 delegate-limit](https://github.com/sidereal-io/lets-spec/issues/482) adds that limit (D21). It adds no roles that the operator defines, no model ranks that code can read ([#428 Structured delegate guidance](https://github.com/sidereal-io/lets-spec/issues/428)) and no effort settings ([#88 delegation-effort](https://github.com/sidereal-io/lets-spec/issues/88)). Each can add its keys to `team` later with no new version (D2).

## Capabilities

### New Capabilities

- `team-guidance`: the `team` section of the lets config, its checks, the rule that finds the text for a role, and `lets go team`, which prints the result.

### Modified Capabilities

- `delegate-config`: the config is `version: 5`; `delegate` holds only `resolvers`; the version 3 messages go away; the README table, the help and the resolvers guide name the new keys; `lets delegate step` gets `save-prompt`.
- `delegate-instructions`: the command prints `selection` and `selectionSource`, and no longer looks for old keys.
- `delegate-step`: the prompt of each session carries the instructions of its role, and `save-prompt` saves the prompt of a reviewer.
- `delegate-default`: the config version in its scenarios, and the reason why the default saves no prompt for a reviewer.
- `delegate-review`: a review in a subagent runs the prompt that `lets` saved.
- `choose-model`: the guidance is the `selection` of the output, and the result and the question name the key that holds it.
- `lets-go`: a run reads the team guidance before it claims anything, and prints one line; the steps name the role of each session in place of a key.
- `go-questions`: the config version, and `team` as a section that the command ignores.
- `lets-backlog`: the config version.

## Impact

- **Every lets config breaks once.** Each user and each repository with a `.lets/config.yaml` edits the file by hand. All repositories of a user read the same `~/.config/lets/config.yaml`. After the user changes it, a repository that is pinned to an older `lets` stops until its pin is updated. The user accepts this (D12).
- **Code:** `lets/src/delegate/config.ts`, `intents.ts`, `instructions.ts`, `step.ts`, `report.ts` and `prompt-file.ts`; the new `lets/src/go/team.ts`; `lets/src/resolvers/kit/` and `lets/src/resolvers/subagent/subagent.ts`, which share the code that saves a prompt; `lets/src/main.ts`.
- **Skills:** `lets-choose-model`, `lets-go` with its `epic-run.md` and `terms.md`, `lets-review-plan`, `lets-review-build` and `lets-review-pr`.
- **Documents and build:** `README.md`, `docs/resolvers.md`, `openspec/glossary.md`, and the config that the release check in `flake.nix` writes.
- **Tests:** each fixture that holds `version: 4`.
