## Story

#438 team-guidance — the lets config guides the team, and lets-go forms the team under it
https://github.com/sidereal-io/lets-spec/issues/438

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What must the change deliver? | Team guidance in the lets config, in the user's and the repository's lets config; a check of it and one command that prints it for `lets-go`; `lets-go` reads it before the first assignment and says in one line how it changed the team; a limit on how many delegates run at the same time, which `lets-go` obeys; and the guidance in *Set up delegation* in the README. | Evidence: #438 packet, **Scope** in |
| D2 | What stays out? | Roles that the operator defines (a Could of #432), model ranks that code can read (#428), and effort settings (#88). The format must let #428 and #88 add their keys later with no second change of the format. | Evidence: #438 packet, **Scope** out |
| D3 | How do the two config files combine for team guidance? | As every other key: the two files merge leaf by leaf, and the repository's value wins. A list or a text in the repository's file replaces the user's value whole. | Evidence: `docs/decisions/ADR-026-a-repository-config-wins-leaf-by-leaf.md`; `lets/src/delegate/config.ts`, `mergeDocuments` |
| D4 | Where can the limit change the team today? | Only in an epic run. Its stories of one wave run at the same time, one child session each. Inside one story, the steps run one at a time, and a review step's session runs while its reviewer runs. | Evidence: `skills/lets-go/references/epic-run.md`, *Pick the next story*; `skills/lets-go/SKILL.md`, *Give out the work* |
| D5 | Can `lets` see every running delegate of a goal? | Yes. `lets delegate step run` writes each session's start and end to the goal's assignment record, which every checkout of the run finds through its pointer, and `lets go assignments <goal>` prints the running sessions. | Evidence: `docs/decisions/ADR-062-lets-keeps-each-goals-assignment-record-as-an-append-only-file-that-a-pointer-names.md`; `lets/src/delegate/step.ts`, `recordStart` |
| D6 | Which meaning of operator goes in `openspec/glossary.md`? The #438 packet says: "The plan of this story agrees the term operator with the user." | Operator: the person who writes the lets config that guides the team: the user's lets config, the repository's lets config, or both. In a repository of one person, the operator and the user are the same person. The glossary now holds it. | User |
| D7 | How does the lets config describe the team? | By role. One entry of the config is for one role, and holds two kinds of guidance. Guidance to select a member says, for example, which model family to use; the coordinator reads it before a session starts. Guidance for the member goes into the context of the delegate. The user must still agree the names of the two kinds. | User |
| D8 | What do the guidance and the limit change in this story? | The guidance to select a member steers the choice of models: `lets delegate step instructions` prints the text for the role and the text for the whole team, and `lets-choose-model` applies the text for the role first. The guidance for the member changes what the delegate reads: `lets delegate step run` adds it to the prompt. The limit changes how many delegates run at the same time. | Assumption |
| D9 | Which delegates does the limit count? | The coordinator's own assignments: each delegate that the coordinator starts counts once, with every delegate under it. `lets go epic next` offers no more stories than the limit allows. This cannot deadlock. #446 can count parallel builders inside one place later. | Assumption |
| D10 | What happens when the config sets no limit, or a bad one? | No limit is the same as today: a whole wave runs at the same time. A limit is a whole number of 1 or more. Any other value makes the command that prints the guidance exit 2 and name the file and the value, so `lets-go` stops before it claims anything, as for a bad `go.questions`. | Assumption |
| D11 | Does the refactor of the config go into this story? | Yes, with both kinds of guidance. If the story is then larger than M, the plan proposes a split. | User |
| D12 | What happens to the keys `delegate.<step>.guidance` and to an older file? | The keys move into the new format, and the config gets a new version. `lets` refuses an older file with a message that names each key to rename, as from version 3 to version 4. There is one format, with no switch. | User |
| D13 | What is a role in the config? | A `--for` value: `shape`, `plan`, `review-plan`, `build`, `test`, `review-build` or `story`. Roles that the operator defines stay out. | Evidence: #438 packet, *Why this story* and **Scope** out; `lets/src/delegate/intents.ts`, `INTENTS` |
| D14 | Which delegates get the guidance of the roles `plan` and `build`? | Each session that starts with that `--for` value. So the review plan step's own session gets the guidance of `plan`, and the contracts round and the review build step's own session get the guidance of `build`. | Evidence: `docs/decisions/ADR-043-a-review-step-keeps-the-authors-guidance.md`; `skills/lets-go/SKILL.md`, *Run a step* |

## Changes from the story

- Added to **Scope**: a refactor of the config around the team, with guidance to select a member and guidance for the member (D7, D11), and a new version of the config that replaces `delegate.<step>.guidance` (D12). The packet has one kind of guidance, and does not name a new version. The user changed the direction on 2026-12-31.
- Added to **Changed paths**:
  - `openspec/glossary.md`, for the term operator (D6) and the terms for the two kinds of guidance (D7).
  - `skills/lets-choose-model/SKILL.md` and `lets/src/delegate/instructions.ts`, because the guidance to select a member steers the choice of models (D8).
  - `lets/src/delegate/step.ts`, which adds the guidance for the member to the prompt (D8).
  - `lets/src/go/epic.ts` and `skills/lets-go/references/epic-run.md`, which obey the limit (D9).
  - `docs/resolvers.md` and each skill that names a `delegate.<step>.guidance` key, because the keys move (D12).

Confirmed by user: no
