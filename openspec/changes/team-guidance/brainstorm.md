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

The questions on the term operator, the format of the guidance, what
the guidance changes in this story, which delegates the limit counts,
and a config with no limit are open. The plan step asked them in its
first round.

## Changes from the story

None yet. The open questions can change the scope.

Confirmed by user: no
