## Story

#444 stack-base — lets works out which branch a stacked story starts from.
https://github.com/sidereal-io/lets-spec/issues/444

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What does `lets` add? | `lets go epic` decides the stack of a story, and moves the base of a stacked pull request after its blocker merges. The text of *Stack the story*, *Read a pull request's base* and *Take up a started story* that the output replaces leaves `lets-go`. | Evidence: #444 packet, **Scope** in 1 to 3 |
| D2 | Which parts stay out? | The start of the story runs, and any change to the conditions in which a story stacks: the met rule, the base rule of the blockers' branches and the rules on a pull request's base stay as `openspec/specs/lets-go/spec.md` says. Restacking after a lower pull request changes in review stays out too. | Evidence: #444 packet, **Scope** out; `openspec/specs/lets-go/spec.md`, *A resumed story's pull request sets its stack* |
| D3 | Do the lines that the user sees change? | No. The `Stacks on #<blocker>: <blocker-branch>, pull request #<blocker-pr>.` line, the `not built, blocked by` lines, the `on different branches` line and the stacked line keep their words. Only the new line that says what a base move did is new. | Evidence: #444 packet, **Scope** in 4 and 2 |
| D4 | When does `lets go epic` decide a story's stack? | Only for the story just picked, at pick time, from the pull requests and branches as they are then. A resumed story whose branch exists counts too, as *Take up a started story* does today, even when all its blockers have closed. | Assumption |
| D5 | Which command moves a stacked pull request's base? | `lets go epic` itself: `start` for a ready pull request, and the stack decision for a resumed story. It prints one line for each move. A failed edit settles the story with a `stopped: <gh error>` line. The `base-moves` key, `then: move-bases` and the exit-2 rule of `next` go away. The spec rule becomes: the command changes only a pull request's base, and only to the default branch after the blocker merged. | Assumption |
| D6 | When the picked story cannot stack, does the call settle it? | Yes. A blocker that is not met, blockers on different branches, a failed `git fetch`, a failed pull request read and a failed base move each settle the story in the call, with today's line. The call returns only `stacked`, `not-stacked` or `settled`, and on `settled` the skill picks again. | Assumption |
| D7 | Does the fix for `brainstorm-without-pull-request` take a stacked story's base from the new output (#399)? | Yes. The fix in `skills/lets-go/references/records.md` names the `Stacks on` line that the epic run printed for the story, and the `## Stack` section of the story prompt for a child. Outside an epic run, the base is the default branch, unless the user stacked the branch by hand, as the blocked stop of `lets go request` tells them to; then the base is that blocker's branch, and the `Stacked on` line names the open pull request of that branch. This pull request closes #399 too. | User, 2026-12-30 |

## Changes from the story

#399 joins this story, as D7 says: its fix is in this pull request, which closes it. The packet left this choice to the plan, and the user chose it on 2026-12-30.

The user confirmed the ledger on 2026-12-30, with D4 to D7 shown as recommendations that lets-go accepted. D4, D5 and D6 stay as `Assumption`. The user changed D7 and decided to fold #399 in, so D7 is `User`.

Confirmed by user: yes
