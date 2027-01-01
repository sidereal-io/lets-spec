**Why:** An issue that is shaped again after its pull request closed cannot be built again without a rename by hand, because `lets-shape` keeps the old change name and `lets go request` then stops with `reshaped`.

## Story

#429 reshaped-issue-gets-a-new-change-name — lets-shape gives an issue a new change name when it shapes the issue again after its pull request closed. https://github.com/sidereal-io/lets-spec/issues/429

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Which `lets-shape` text writes the title of an existing issue? | Only *Shape one issue* step 7, with `lets backlog edit <i> --title ...`. *Revision mode* writes the body only, and keeps the title. | Evidence: skills/lets-shape/SKILL.md |
| D2 | What stops a run today when the old name is kept? | `lets go request` reads the pull request by the change name. When it is `CLOSED` and the body was edited after it closed, it stops with `reshaped`; otherwise with `rejected`. | Evidence: lets/src/go/request.ts, openspec/specs/go-request/spec.md |
| D3 | Does the new title need its own confirmation? | No. Step 7 already shows the title, body, Kind, Priority and Size, and writes after one yes. The new title is part of that yes. | Evidence: skills/lets-shape/SKILL.md |
| D4 | Does the `reshaped` stop message of `lets go request` change? | No. It already sends the user to `lets-shape` to change the part of the title before ` — `. | Evidence: lets/src/go/request.ts |
| D5 | Where does the check for a used change name go? | In a new `lets go` command. It takes an issue key or a proposed name, and prints the change name and its pull request (number, URL, state). It reuses `changeName` and the `gh pr view` lookup in lets/src/go/request.ts. Tests in tests/go check it, and `lets-shape` runs it. | Assumption |
| D6 | When does `lets-shape` run the check? | On every *Shape one issue* run for an existing open issue, also when the user says that the packet stands unchanged. The entry text of *Shape one issue* also accepts an issue that `lets go request` stopped with `reshaped`. *Revision mode* does not change. | Assumption |
| D7 | Which pull request states mean that the issue needs a new change name? | `CLOSED` and `MERGED`: neither can be resumed, and `lets go request` stops on both. `OPEN`, or no pull request, keeps the name. | Assumption |
| D8 | What new change name does `lets-shape` propose, and what makes it usable? | A lower-case kebab-case name that says the new scope, not the old name with a number added. It is usable when no pull request in any state uses it, no branch here or on origin has that name, and no other open issue's title starts with it and ` — `. The command checks this before the user sees the title. | Assumption |
| D9 | What does step 7 write when the packet stands unchanged but the change name must change? | Only the new title, with `lets backlog edit <i> --title '<title>'`, after the same yes. Project fields stay as they are. | Assumption |

## Changes from the story

- **Changed paths grow.** The packet names only `skills/lets-shape/SKILL.md`. D5 adds a `lets go` command in `lets/src/go/` and its CLI entry, tests in `tests/go/`, and a spec for the command. The packet's scope item 3 left this choice to the plan.
- **A merged pull request counts too.** The packet names a closed pull request only. D7 adds `MERGED`, because `lets go request` also stops on it.
- **The check runs also when the packet stands unchanged.** The packet's expected result says "when `lets-shape` writes a new packet". D6 and D9 extend this, so a user who comes back after the `reshaped` stop, with the packet already rewritten, also gets the new name.

Confirmed by user: yes
