**Why:** On a `lets-standard` flow, review build skips the code review for a `lets-minimal` change, because the step prompt's `Schema:` line names only the change's schema. The `lets-go` run then stops with `Records disagree:`, and this has happened more than once.

## Story

#387 review-build-reads-the-flow-schema — on a lets-standard flow, review build runs the code review for a lets-minimal change: https://github.com/sidereal-io/lets-spec/issues/387

The issue's thread holds one comment, the `claim` comment from `lets-go` (andrewduckett, 2026-12-07). It is workflow metadata and raises no question.

## Decisions

The **flow's schema** is the `schema:` line of `openspec/config.yaml`. The **change's schema** is the `schema:` line of the change's `.openspec.yaml`. Both meanings come from the packet and match `skills/lets-go/SKILL.md`, so no glossary entry is added.

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What is in scope? | The walk step prompts and the story prompt name both schemas, each under its own label. `lets-review-build`'s *Start* says only the flow's schema decides the code review. The `go-step-prompt` spec and tests follow the new line. | Evidence: #387 packet, **Scope** |
| D2 | Where does `lets go step-prompt` get the flow's schema? | It reads the first `schema:` line of `openspec/config.yaml` at the repository root, as `lets/src/go/records.ts` does. It takes no new flag, so the `lets-go` skill's command lines stay as they are. | Assumption |
| D3 | What if `openspec/config.yaml` is missing or has no `schema:` line? | Exit 2, print nothing on stdout, and name the file on stderr, as a missing plain-language file does today. | Assumption |
| D4 | Does the story prompt read the file too? | Yes: it prints the flow's schema too, so D2 and D3 apply to `--for story`. It still does not read the plain-language file. Shape reads neither: it prints no schema. | Evidence: `openspec/specs/go-step-prompt/spec.md` and D2, D3 |
| D5 | What is the second line's exact text, for walk steps and the story prompt? | `Issue: #<i>, <issue-url>. Branch: <name>. Change schema: <schema>. Flow schema: <flow schema>. <route line>` | Assumption |
| D6 | What does `--schema` mean now? | It is still the change's schema, as its help already says. Its value goes after `Change schema:`. | Evidence: `lets/src/main.ts` (`--schema` help) |
| D7 | Should step 1 of *Take up the story run* in `skills/lets-go/references/story-run.md` name the label? | Yes: the child takes `<schema>` from the `Change schema:` label on the story prompt's second line, so it cannot take the flow's schema by mistake. | Assumption |
| D8 | What does `lets-review-build`'s *Start* add? | Only the flow's schema decides the code review. The change's schema and the route line in a `lets-go` step prompt do not. | Evidence: #387 packet, **Scope** |
| D9 | Do `lets/src/go/walk.ts`, `lets/src/go/records.ts` and the `go-records` spec change? | No. They already check the flow's schema for `archive-not-ready`, as the skill does. | Evidence: #387 packet, **Scope** (out) |
| D10 | Does the *only prints* requirement still hold? | Yes. The command still writes nothing and runs only `git rev-parse`. The requirement and the module's header comment add that it reads `openspec/config.yaml`. | Evidence: `openspec/specs/go-step-prompt/spec.md`, `lets/src/go/step-prompt.ts` |

## Changes from the story

- Added: `skills/lets-go/references/story-run.md`, which is not among the packet's **Changed paths**. The story prompt's second line now names two schemas, so step 1 of *Take up the story run* names the `Change schema:` label (D7).

Confirmed by user: yes
