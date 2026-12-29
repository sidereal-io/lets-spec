## Story

#436 epic-state — one lets command prints an epic's stories, each one's state, and which can start now.
https://github.com/sidereal-io/lets-spec/issues/436

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What does the command do? | It takes the key of the epic. It prints each story with its state, its pull request and the reason, and the stories that can start now. The states are built, stacked, merged, closed, in another repository, started, ready and blocked. `lets-go` reads this output in place of the settle text, the pick text and the lines file. | Evidence: #436 packet, **Scope** in 1 to 3 |
| D2 | Which parts stay out? | The start of each story run and the wait for it: *Start the story run*, *Wait for the wave*, *Relay a story run's questions* and the children file. The stack text, for #444: *Stack the story*, *Take up a started story*, and the base edit of *Read a pull request's base*. | Evidence: #436 packet, **Scope** out; #444 packet, **Scope** in 1 and 2 |
| D3 | Do the waves change during the run? | No. The epic run sorts its stories into waves once, when it starts, and starts the next wave only when every story of the current wave is settled. | Evidence: `openspec/glossary.md`, *Wave* |
| D4 | Does the pick's judgment move into the command? | No. The skill still runs *Check the prerequisite* and *Confirm the packet* on each candidate, in rank order, and picks the first that passes. The command gives the candidates. | Evidence: #432 **Scope** (the skill keeps the work that needs judgment); `skills/lets-go/references/epic-run.md`, *Pick the next story*; #434 brainstorm D3 and D6 |
| D5 | How does the command tell a rejected story from one shaped again, when its pull request is closed? | By date, as `lets go request` does: the issue's body edited, or else created, after the pull request closed means shaped again. A provider with no thread gives rejected. | Evidence: #436 packet, **Scope** in; `lets/src/go/request.ts`, `reshaped` |
| D6 | Do the lines change their words? | No. Each story's line keeps the words it has today. | Evidence: #436 packet, **Scope** in 4 |
| D7 | How does a test run the command? | Black-box, in a temporary Git repository with a bare repository as `origin`, and a stand-in `gh` on `PATH`, as `tests/support/lets.ts` gives. | Evidence: `tests/support/lets.ts`; `tests/go/request.test.ts` |

Open questions, not yet settled (see the step report):

1. Where does the epic run's state stay between two calls of the command: the waves, the lines that only the skill knows (a stop, a failed step, a lost claim, a packet that is not complete, an unresolved glossary prerequisite), the order of the lines, and the stories whose run has started?
2. Does the command also settle the dependents of a stopped story, with `not built, it depends on #<failed>, which did not finish`?
3. Which state does a story get when `lets backlog ready` leaves it out for a reason other than an open blocker: another assignee, or its Status, Kind or Priority?
4. Which line does a story get when its pull request closed and the story was shaped again after that?
5. At the start of the run, a ready pull request can target the branch of a blocker that has merged. Who moves its base to the default branch?
6. Does the command print the lines as text that `lets-go` shows as they are?

## Changes from the story

None yet.

Confirmed by user: no
