## Story

#261 pull-request-work-item-reference — a pull request carries its work item's reference, written by the backlog provider.
https://github.com/sidereal-io/lets-spec/issues/261

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Which texts write `Closes #<n>` as fixed text today? | Both schemas' brainstorm step, `lets-review-build`, `lets-review-plan`, `overlays/AGENTS.md`, the `## Stack` section of `lets go step-prompt`, and the docs pull request in `lets-shape`. No code parses the line. | Evidence: `schemas/*/schema.yaml`, `skills/`, `overlays/AGENTS.md`, `lets/src/go/step-prompt.ts:218` |
| D2 | What is GitHub's reference? | `Closes ` and the item's label: `Closes #<n>`, or `Closes owner/repo#<n>` for an issue in another repository. | Evidence: #261 packet; `lets/src/backlog/github.ts:280` (labelOf) |
| D3 | Should the `## Stack` section of `lets go step-prompt` say "after the work item's reference" instead of "after `Closes #<i>`"? | Yes. The wording names no reference, so step-prompt still reads no backlog. One code change and one change to the go-step-prompt spec. | Assumption |
| D4 | Should the `lets-shape` docs pull request (`Closes #<chore>`) change too? | No. That flow creates and edits the chore with `gh`, so it works only on GitHub until #137 moves shaping behind `lets backlog`. | Assumption |
| D5 | What does `lets backlog item <i>` return? | A `reference` field holding the whole line to write, such as `Closes #261`. Each provider writes its own line, and the schemas copy it unchanged. | Assumption |
| D6 | How does the step that opens the draft pull request get the reference? | The schema tells the agent to run `lets backlog item <i>` and copy its `reference` field unchanged into the description. `lets go step-prompt` reads no backlog. | Assumption |
| D7 | Must a backlog provider plugin supply each item's pull request reference? | Yes. It is required under `apiVersion` 1, as the four discovery methods were. Each provider writes its own line, so lets guesses at no other provider's format. A plugin written before this change fails `lets backlog item` until its author adds the reference. | Assumption |
| D8 | Does the shared glossary get a term for the line? | Yes. `openspec/glossary.md` gets Work item reference: "The line a pull request's description holds to name its work item, as the backlog provider writes it, such as `Closes #261` on GitHub." It is not the plugin contract's `Ref` type, which holds an issue's key, label and title. | Assumption |
| D9 | When is `lets backlog item` run, and what if the pull request still fails to open? | First, before anything is written or committed; D11 says where. The `reference` is kept for the pull request. The `brainstorm-without-pull-request` fix in `skills/lets-go/references/records.md`, and the main `lets-go` spec scenario that matches it, say to open the draft pull request with the `reference` of `lets backlog item <i>`; D12 says what a stacked story adds. | Assumption (round 1 plan review; lets-go accepted the recommendation, the user did not decide) |
| D10 | How does the step get the key to pass to `lets backlog item`? | `lets go step-prompt` prints it on its own line, ``Key: `<i>` ``, and `lets-plan` takes `<i>` from that line. Telling the agent to drop the `#` from `Issue: #<i>` is fragile. One change to the go-step-prompt spec and one step-prompt test. | Assumption (round 1 plan review; lets-go accepted the recommendation, the user did not decide) |
| D11 | Where does the plan step read the reference? | In `lets-plan`, before it invokes `openspec-propose`: `openspec new change` writes `.openspec.yaml` before the brainstorm instruction is read, so a read there that fails leaves an untracked folder, and the next run stops on `dirty-tree`. `lets-plan` stops on an `error` field with nothing written, and keeps the `reference` field for the brainstorm instruction, which uses it when it opens the draft pull request. A direct `lets-plan` run with no `Key:` line finds `<i>` as it does today. | Assumption (round 2 plan review; lets-go accepted the recommendation, the user did not decide) |
| D12 | What does the `brainstorm-without-pull-request` fix say for a stacked story? | It adds the line `Stacked on #<blocker-pr>; merge that first.` after the reference, and says that the base and that line come from the blocker's pull request. How a person finds a stacked story's base when a rerun stops before any step prompt is older than this change, and goes to #399. | Assumption (round 2 plan review; lets-go accepted the recommendation, the user did not decide) |

## Changes from the story

- Added: the `## Stack` section of `lets go step-prompt` and its spec stop naming `Closes #<i>` (D3).
- Added: the shared glossary term Work item reference (D8).
- Added: the `Key:` line of `lets go step-prompt` (D10), and the `lets backlog item` fix for `brainstorm-without-pull-request` in `skills/lets-go/references/records.md` and the main `lets-go` spec (D9, D12).
- Added: `lets-plan` reads the reference before it invokes `openspec-propose` (D11).
- Left out: how a person finds a stacked story's base when a rerun stops before any step prompt; #399 holds it (D12).
- Left out: the `lets-shape` docs pull request keeps `Closes #<chore>`, until #137 (D4).

Confirmed by user: yes
