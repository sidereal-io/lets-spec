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
| D7 | How does the lets config describe the team? | Roles with guidance. Each role keeps its mapping `delegate.<role>`, one for each `--for` value, and #428 and #88 add their keys beside `guidance` there, as ADR-033 expects. One new mapping, `delegate.team`, holds what is true for the whole team: `guidance`, a text on the team's size and when to use each role, and `limit`, how many delegates run at the same time. The design settles the exact key names and the command that prints them. | Assumption |
| D8 | What does the team guidance change in this story? | The limit and the text. `lets delegate step instructions` prints the team text, and `lets-choose-model` applies it to the models of every role, after the role's own guidance. The one line names the limit and says that the text steers model choice. | Assumption |
| D9 | Which delegates does the limit count? | The coordinator's own assignments: each delegate that the coordinator starts counts once, with every delegate under it. `lets go epic next` offers no more stories than the limit allows. This cannot deadlock. #446 can count parallel builders inside one place later. | Assumption |
| D10 | What happens when the config sets no limit, or a bad one? | No limit is the same as today: a whole wave runs at the same time. A limit is a whole number of 1 or more. Any other value makes the command that prints the guidance exit 2 and name the file and the value, so `lets-go` stops before it claims anything, as for a bad `go.questions`. | Assumption |

## Changes from the story

- Added to **Changed paths**: `openspec/glossary.md`, for the term operator (D6); `skills/lets-choose-model/SKILL.md` and the code of `lets delegate step instructions`, because the team text steers model choice (D8); and the code of `lets go epic next`, which obeys the limit (D9).

Confirmed by user: no
