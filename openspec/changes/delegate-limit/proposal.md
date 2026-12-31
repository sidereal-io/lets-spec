## Why

An epic run starts every ready story of a wave at the same time, and the operator cannot make that number smaller. On a machine or an account with little capacity, a large wave starts more sessions than Mo wants. Epic [#432 lets-go coordinates a team](https://github.com/sidereal-io/lets-spec/issues/432) lists this limit as part of the team guidance that it must have, and [#438 team-guidance](https://github.com/sidereal-io/lets-spec/issues/438) made the section of the lets config where it belongs.

## What Changes

- The `team` section of the lets config gets one key, `team.limit`: a whole number of 1 or more. It sets how many of the delegates that the coordinator starts itself run at the same time (D1, D11). With no `team.limit`, there is no limit, as today. The config stays `version: 5` (D15).
- A delegate that the coordinator starts counts once, together with every delegate under it. A story run counts once, with its steps and their reviewers, so more sessions than the limit can run (D4). Today only an epic run can reach the limit (D5).
- `lets go epic next` reads the limit at each call, and offers no more stories than the limit has places for (D7, D10). A story takes a place when it is picked, and gives the place back when it is settled (D6). When every place is taken and a story of the wave is ready, the call settles nothing and says to wait (D8).
- `lets-go` runs `lets go epic next` after each story that it settles, and not only after the whole wave. So a story that waited for a place starts when another story ends (D9).
- A bad limit makes these commands exit 2, with the file and the value on stderr: `lets go team`, the `lets delegate step` commands that check the `team` section today, and `lets go epic next` (D12). `lets-go` runs `lets go team` before it claims anything, so it stops there.
- The `Team guidance:` line ends with the limit when the config sets one, such as `limit: 2`. It is printed also when the config holds a limit and no text (D13).
- *Set up delegation* in the README explains the limit and what it counts.

This change does not limit the builders of [#446 parallel-tasks-in-a-story](https://github.com/sidereal-io/lets-spec/issues/446), which run at the same time in one story: that story applies the limit to them. It adds no limit for each role (D2).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `team-guidance`: the `team` section holds `limit`; what the limit counts; a bad limit stops the commands that check the section, and `lets go epic next` is now one of them; the line and the help of `lets go team` name the limit.
- `go-epic`: `next` offers no more candidates than the limit has places for, and keeps a ready story that has no place; `next` exits 2 for a bad `team` section; the help names the limit.
- `lets-go`: an epic run asks for the next story after each story that it settles, and starts no more than the limit allows.
- `delegate-config`: the README's *Set up delegation* section explains `team.limit`.

## Impact

- **Users:** nothing changes for a config with no `team.limit`, but an epic run makes one more `lets go epic next` call for each story it settles, and so a few more GitHub reads. An older `lets` ignores the key, and then applies no limit.
- **Code:** `lets/src/delegate/config.ts`, `lets/src/go/team.ts`, `lets/src/go/epic.ts`, and the help in `lets/src/main.ts`. The record of an epic run does not change.
- **Skill:** `skills/lets-go/SKILL.md` and `skills/lets-go/references/epic-run.md`.
- **Documents:** `README.md`, `openspec/glossary.md` (D16, D17).
