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
| D8 | Where does the epic run's state stay between two calls of the command: the waves, the lines that only the skill knows, the order the lines settled in, and the stories whose run has started? | In a record that only `lets` writes, under `.workspace/lets-go/`. The first call of an epic run starts it afresh. The skill gives the command each stop and each skipped candidate. The waves stay fixed, the lines keep their settle order, and the agent writes no file by hand. | Assumption |
| D9 | Does the command also settle the dependents of a stopped story? | Yes, with the line `not built, it depends on #<failed>, which did not finish`. Today action 3 of *A stop in an epic run* does this in the skill; the command already reads each story's blockers. | Assumption |
| D10 | Which state does a story get when `lets backlog ready` leaves it out for a reason other than an open blocker, such as another assignee or its Status, Kind or Priority? | A ninth state, not-ready, with today's reason, such as `assigned to octocat` or `its Status is Done`. Blocked keeps one meaning: an open blocked-by link. | Assumption |
| D11 | Which line does a story get when its pull request closed and the story was shaped again after that? | A rejected story keeps `not built, its pull request was closed: <pr-url>`. A story shaped again gets a new reason that says to give it a new change name, as the `reshaped` stop of `lets go request` says. | Assumption |
| D12 | At the start of the run, a ready pull request can target the branch of a blocker that has merged. Who moves its base to the default branch? | The skill, as today. The command reports the story as built and names the pull request whose base must move. *Read a pull request's base* stays in the skill until #444. | Assumption |
| D13 | Does the command print the lines as text that `lets-go` shows as they are? | Yes: each story line, the wave lines and the Picked or Resumed line, as `lets go records` gives the step lines. The skill holds no copy of the line formats. | Assumption |
| D14 | Which state does a settled story get when its line is not built, stacked, merged, closed or in another repository? | Keep the nine states. A line that starts `failed at` or `stopped:` gives started. A line that says `it depends on` or `on different branches`, or another `blocked by` line, gives blocked. A line that says `taken by`, `its packet is not complete`, `its glossary prerequisite is unresolved`, `assigned to`, or names a Status, Kind or Priority gives not-ready. The reason is the not built reason of any not built line. Every other state has a null reason. | Assumption (plan review round 1, finding 3) |
| D15 | Where do each story's state, pull request and reason come from on each call? | The record keeps each story's last state, pull request and reason. `start` sets them from its reads, with the item read that it makes for the waves. `next` updates ready, blocked and not-ready from its candidate read and the met stories, and keeps the reason of the last item read. `settle` updates them from its own reads. `picked`, `skipped` and `lines` print what the record holds, so `lines` works when GitHub cannot answer. | Assumption (plan review round 1, finding 3) |
| D16 | When is a story started? | Only when its run started in this epic run, and it is not settled yet. A branch from an earlier run still counts through `--started` in the candidate read and in the Resumed line. It does not make a story started by itself. | Assumption (plan review round 1, finding 3) |

## Changes from the story

- **Added:** the command keeps the epic run's record under `.workspace/lets-go/`, and the skill gives it each stop and skipped candidate (D8). The record replaces the lines file that **Scope** in 3 removes.
- **Added:** the command settles the dependents of a stopped story (D9). The packet does not name this; it moves a fixed sequence out of the skill, as #432 asks.
- **Added:** a ninth state, not-ready (D10). **Scope** in 1 lists eight states, and none fits a story that `lets backlog ready` leaves out for a reason other than a blocker.
- **Added:** a new line for a story shaped again after its pull request closed (D11). Every other line keeps its words, as **Scope** in 4 asks.

Confirmed by user: yes
