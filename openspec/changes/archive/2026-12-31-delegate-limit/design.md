## Context

- `teamOf` in `lets/src/delegate/config.ts` checks the whole `team` section and finds the texts of each role. It has two callers: `readConfig`, for the three `lets delegate step` commands that start or prepare a session, and `lets go team`. It ignores `team.limit` today, as it does any key it does not know.
- `lineOf` in `lets/src/go/team.ts` words the `Team guidance:` line.
- `next` in `lets/src/go/epic.ts` gives every ready story of the current wave as a candidate. The record already holds which stories were picked (`started`) and which have a line (`lines`). `isRunning` is true for a story that is picked and has no line.
- `lets-go` picks one candidate, starts its child in the background, and calls `next` again until it says `wait`. It then acts on each child as it ends, and calls `next` again only when the whole wave is settled (`references/epic-run.md`, *Wait for the wave*).

## Goals / Non-Goals

**Goals:**

- `lets` code applies the limit. The skill counts nothing and compares nothing.
- One check of the `team` section, which every command that reads it shares.
- No new state: the record of an epic run keeps its version and its fields.

**Non-Goals:**

- A guard in `lets delegate`. No `lets delegate` command knows the limit or refuses a session because of it.
- A limit on all sessions, or on the sessions of one story.
- The builders of [#446 parallel-tasks-in-a-story](https://github.com/sidereal-io/lets-spec/issues/446). That story decides how its builders take places.

## Test Seams

- **Primary test seam:** `lets go epic`, run as a program in a temporary repository with a stand-in `gh` and real lets config files. A sequence of `start`, `next`, `picked`, `skipped` and `settle` calls proves the limit from outside.
- **Existing seams reused:** `tests/go/epic.test.ts` for the calls, `tests/go/team.test.ts` for the line and the bad values, `tests/delegate/step.test.ts` for a bad limit and for a reviewer under a limit of 1, and `tests/go/epic-help.test.ts` for the help. `tests/contracts/team-guidance.test.ts` runs `lets go team` on each config that the README shows. `tests/contracts/epic-wait.test.ts` and `tests/contracts/lets-go-text.test.ts` read the commands and the links of `epic-run.md`. Review checks the rest of the skill text, because the project removed wording tests on purpose.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** every epic run, because the skill's loop changes also with no limit; `lets go team`, and the `lets delegate step` commands that check the `team` section. A config with no `team.limit` gives the same output as today from each command.

## Decisions

### D-1: `teamOf` returns the limit beside the roles

`teamOf(document, fileAt)` returns `{ roles, limit }`. `roles` is the `Team` of today, and `limit` is a `number`, or `null` when `team.limit` is absent or null. A value that is not a whole number of 1 or more throws the `UsageError` that the other checks of the section throw:

```text
<file>: team.limit must be a whole number of 1 or more, got 0.
```

`Number.isInteger(value) && value >= 1` is the whole test. YAML reads `2.0` as the number 2, so it is valid. YAML also reads `.inf` and `.nan` as numbers, and `show` prints both as `null` today. It must print such a value as it is, because the message names the value. `show` words the value in every message of the config check, so another key with such a value, such as `version: .inf`, is then named correctly too.

`readConfig` keeps its result: its `team` is the `roles` of `teamOf`. So the three `lets delegate step` commands refuse a bad limit with no other change.

The alternative, a second function only for the limit, leaves each caller to remember both checks. Then a command could accept a section that another command refuses.

### D-2: `next` reads the config first, and checks the whole section

`next` calls `readLetsConfig` and `teamOf` before its first read of `gh`. It uses only `limit`. A bad value anywhere in the section makes it exit 2, with the record unchanged. The skill already treats exit 2 of an epic call as a stop between stories: it starts no other story, waits for the running children, settles each, and stops.

The whole section is checked, and not only the limit, because a bad text for a role stops every `lets delegate step` command. If `next` accepted that section, `lets-go` would pick, claim and stop each story in turn, and a config mistake would end every story. With the check, the epic run stops once, before the next claim.

The other epic calls do not read the section. `settle` and `lines` must still work after a bad edit, or the running stories could not get their lines.

The limit is read at each call, not once at the start (ledger D10). The operator can then change it during a long run, and the record needs no new field. The alternative, a limit in the record, always agrees with the line shown at the start, but a change needs a new run.

### D-3: `next` cuts the ranked list to the free places

In the loop of `next`, `ranked` is the list of ready stories, as today. The change is what `next` does with it:

| Ready stories | Free places | Result |
|---|---|---|
| one or more | one or more | `then: pick`, with the first ready stories, no more than the free places |
| one or more | none | `then: wait`, no candidate, and no story is settled |
| none | any | As today: settle each story of the wave that did not start, then wait, or go on to the next wave |

The free places are the limit less the number of stories for which `isRunning` is true. With no limit, the list is not cut.

- **No place without a running story.** The limit is 1 or more, so when no place is free, a story runs. `then: wait` thus always has something to wait for, and the run cannot stand still.
- **No story is settled in the second row.** A story of the wave that is not ready now can be ready at a later call. Today it gets its line only when nothing in the wave can start, and that rule stays.
- **States.** `next` gives each story its state from the same read, with no cut. A story that waits for a place is `ready`, with a `line` of `null`. No new state is needed, and no call prints a line about it (ledger D14).

The alternative, to give all ready stories and a separate number of places, leaves the skill to count. The alternative, to refuse `picked` when no place is free, adds an error that a correct run never meets, because `lets-go` calls `next` before each pick.

### D-4: The skill calls `next` after every settle

*Wait for the wave* now goes back to *Pick the next story* after each story that it settles, whether the config sets a limit or not. `next` decides what follows: `pick` for a story that waited, or for the next wave; `wait` while a story still runs or waits for its walk; `end` when all are settled. With no limit, the extra call finds nothing to start in the wave, so the order of an epic run does not change. One rule for both cases needs no text about whether a limit is set.

This removes text from `references/epic-run.md`:

- Action 3 of *Wait for the wave*, which goes back when the wave is settled, is not needed. `next` never says `wait` when nothing runs.
- In *A stop in an epic run*, action 3 has two destinations today. It needs one: *Pick the next story*.
- The two sentences which say that `then: wait` means that every story not started is settled go away. They would be false with a limit.

Action 2 of *Wait for the wave* walks the first story of `handed-back`, and no longer the whole list. After its settle, `next` can start a child for a story that waited, and the next walk then waits until no child runs, as the rule for walks already says.

So with a limit of 2 or more, a story of `handed-back` is walked after every story of the wave that waits for a place and can start in a child session, and it keeps its place meanwhile (ledger D6 and D9). This makes the wave slower only when one child could not start and later ones can. When no child session can start at all, each child ends at once with exit 3, and the walks go on one after the other. The alternative, to walk the story before the next call of `next`, needs a rule in the skill that compares the children with `handed-back`, and no other story could start during that walk.

One path must not call `next`: after a stop between stories, `lets-go` settles the running children and starts no other story. *Settle the story whose run ended* says so beside its last sentence, because that sentence now sends the run to *Pick the next story*. The exception stands only there. *Backlog errors* in `SKILL.md` and *A stop in an epic run* both send a stopped run to *Wait for the wave*, which settles each child through that section, so each of the two links the exception and does not repeat it. Two actions can start or walk a story without that section: action 3 of *A stop in an epic run*, and action 2 of *Wait for the wave*. Each says beside its action that a stop between stories changes it.

The build counts the lines of `skills/` before and after. When the sum grows, the pull request says why no smaller text works, as `AGENTS.md` asks.

### D-5: The line holds the limit, and the JSON of `lets go team` gets no new key

`lineOf` takes the roles and the limit, and adds `; limit: <n>` before the last period. It returns `null` only when there is no text and no limit. `lets-go` already prints any `line` that is not `null`, and compares it again on an existing branch, so *Read the settings* and *Enter the branch* do not change.

A key `limit` beside `roles` and `line` has no reader today, because `next` reads the config itself. #446 can add it when the skill or a command needs it.

### D-6: The limit counts the coordinator's own assignments

The limit counts a story run once, with every session under it (ledger D4). `next` can apply that rule with the record it has. To count every session, the coordinator, its children and their steps would each have to count and start as one action, which needs a lock that the assignment record does not have. A limit of 1 could then never finish: a review step waits for its own reviewer. The meaning of the key is a contract with every config file, so this decision gets a record: [ADR-065](../../../docs/decisions/ADR-065-the-limit-on-delegates-counts-the-coordinators-own-assignments.md).

## Risks / Trade-offs

- [The operator sets `limit: 2` and sees six sessions] → The README says that a story run counts once and that more sessions can run. The glossary and the help of `lets go team` say what the limit counts.
- [A story whose child waits for an answer keeps its place, so a late answer holds up the wave] → Ledger D6 accepts this. No start goes past the limit, and the operator can raise it during the run.
- [Two epic runs at the same time each reach the full limit] → The limit counts the delegates of one coordinator, and each run has a record of its own. The README says that each run counts only its own delegates.
- [The operator lowers the limit and expects sessions to stop] → The spec says that a lower limit only holds back the next start. The README says when `lets` reads the limit.
- [A bad edit during a run ends the epic run, and can fail the stories that run] → `next` stops before the next claim. Each running story reads the same user's lets config: when it starts its next session, `lets delegate step run` exits 2, and the story's run fails, although no `lets delegate` command uses the limit. Each running story still gets its line, and `lets-go` on the epic again goes on with the unfinished stories. The packet asks for this check (ledger D12). The README warns the operator to write a valid value.
- [A stop between stories leaves the stories that wait for a place with no line] → With a low limit, more `next` calls come while stories still wait, so one failed read can leave more stories not started than today. The run prints no line for them, as it prints none today for a story of a later wave (ledger D14). `lets-go` on the epic again builds them, and the README says so.
- [Each settled story costs one more `next`: a list of pull requests and a read of the candidates] → For an epic of ten stories, that is at most ten more calls in a run of hours.
- [The skill sends a run back to `next` after a stop between stories, and `next` offers a story] → The exception stands beside the sentence that sends the run back. The code review checks that path.
- [An older `lets` ignores `team.limit`] → Its `Team guidance:` line shows no limit, so the operator can see it.

## Migration & Rollback

N/A. The key is optional, the config stays `version: 5`, and the record of an epic run keeps its version. To remove the limit, delete the key in each file that sets it: a `null` in the repository's file keeps the user's limit.
