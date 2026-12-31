## Story

#482 delegate-limit — the lets config limits how many delegates run at the same time
https://github.com/sidereal-io/lets-spec/issues/482

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What must the change deliver? | One key, `team.limit`, in the lets config; `lets go epic next`, which offers no more stories than the limit allows; `lets-go`, which starts the next story of a wave when one ends; a check of the value; the limit in the `Team guidance:` line; and the limit in *Set up delegation* in the README. | Evidence: #482 packet, **Scope** in |
| D2 | What stays out? | The builders of [#446 parallel-tasks-in-a-story](https://github.com/sidereal-io/lets-spec/issues/446), which run at the same time in one story, and a different limit for each role. | Evidence: #482 packet, **Scope** out |
| D3 | Which file wins? | The repository's lets config, as for every other key, also when its limit is higher than the user's. A `null` in the repository's file keeps the user's limit. So a repository can replace the limit of a user, but cannot remove it. | Evidence: #482 packet, item 1; `lets/src/delegate/config.ts`, `mergeDocuments` |
| D4 | What does the limit count? | The coordinator's own assignments. Each delegate that the coordinator starts counts once, together with every delegate under it. A story run counts once, with its steps and their reviewers, so more sessions than the limit can run. | Evidence: #482 packet, item 2 |
| D5 | Where does the limit change a run today? | Only in an epic run. In a run for one story, the coordinator gives out one step at a time, so every limit is obeyed already. A limit of 1 cannot stop a run: a review step and its reviewer count once. | Evidence: #482 packet, item 2; `skills/lets-go/SKILL.md`, *Give out the work* |
| D6 | How long does a story hold its place under the limit? | From the `lets go epic picked` call until the story is settled. So a story keeps its place while its child waits for the user's answer, and while it waits for the epic run to walk its steps because no child session could start. | Assumption |
| D7 | How many candidates does `lets go epic next` give? | The first ones in the rank order, and no more than the places that are free. When `lets-go` skips one of them, the next call offers another. | Evidence: #482 packet, item 3; `skills/lets-go/references/epic-run.md`, *Pick the next story* |
| D8 | What does `lets go epic next` do when no place is free? | When a story of the wave is ready, it settles no story of the wave, and gives `then: wait` with no candidate. The ready story keeps the state `ready`. When no story of the wave is ready, it acts as today: it settles each story of the wave that did not start, and gives `then: wait`. | Evidence: #482 packet, item 3; `lets/src/go/epic.ts`, `next` |
| D9 | When does `lets-go` start the story that waited? | After each story that it settles, `lets-go` runs `lets go epic next` again. That call offers the next story of the same wave, or says to wait or to end. With no limit, the extra call starts nothing new, so a whole wave still runs at the same time. | Assumption |
| D10 | When does `lets` read the limit in an epic run? | At each `lets go epic next`, from the lets config in effect in the checkout of the epic run. So the operator can change the limit during a long run. A lower limit stops no session: it only holds back the next start. | Assumption |
| D11 | Which values are valid? | A whole number of 1 or more. A key that is absent or `null` means no limit. Every other value is refused, such as `0`, `1.5`, `"2"` or `all`. | Evidence: #482 packet, items 4 and 5 |
| D12 | Which commands refuse a bad limit? | Each command that checks the `team` section today: `lets go team` and the three `lets delegate step` commands that start or prepare a session. `lets go epic next` also refuses it, because it reads the limit. Each exits 2 and names the file and the value. `lets-go` runs `lets go team` first, so it stops before it claims anything. | Evidence: #482 packet, item 5; `openspec/specs/team-guidance/spec.md`, *A bad team section stops the command* |
| D13 | How does the `Team guidance:` line name the limit? | As its last part, when the config sets a limit, such as `Team guidance: selection: all roles (default); instructions: all roles (none); limit: 2.` The line shows the limit in every run, also in a run for one story, because `lets-go` prints it before it knows what the request is. With a limit and no text, `lets-go` prints the line too. | Assumption |
| D14 | Does the epic run say that the limit holds back a story? | No. The line of D13 names the limit, the waves show the stories, and the `Picked` line shows each start. | Assumption |
| D15 | Does the config need a new version? | No. It stays `version: 5`. An older `lets` ignores the key. | Evidence: #482 packet, **Why this story**; `docs/decisions/ADR-063-the-lets-config-describes-the-team-by-role.md` |
| D16 | What does the glossary say about a wave? | The entry for Wave starts: "A set of an epic's stories that an epic run can build at the same time. The limit on delegates can hold back some of them until another story is settled." The rest of the entry stays. | User |
| D17 | What does the glossary say about the limit? | The entry for Team guidance ends: "and the limit on how many of the delegates that the coordinator starts itself run at the same time." | User |

## Changes from the story

- Added to **Changed paths**:
  - `openspec/specs/team-guidance/spec.md` and `lets/src/go/team.ts`, because [#438 team-guidance](https://github.com/sidereal-io/lets-spec/issues/438) put the rules and the command of the `team` section there.
  - `openspec/glossary.md`, because the user changed two entries (D16, D17).
- `openspec/specs/delegate-config/spec.md` changes only in its requirement for *Set up delegation* in the README.
- Nothing is cut or split out.

Confirmed by user: yes
