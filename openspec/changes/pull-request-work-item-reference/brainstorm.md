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

## Changes from the story

- Added: the `## Stack` section of `lets go step-prompt` and its spec stop naming `Closes #<i>` (D3).
- Added: the shared glossary term Work item reference (D8).
- Left out: the `lets-shape` docs pull request keeps `Closes #<chore>`, until #137 (D4).

Confirmed by user: yes
