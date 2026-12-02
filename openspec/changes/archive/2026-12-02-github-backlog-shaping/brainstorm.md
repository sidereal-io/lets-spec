## Story

#137 github-backlog-shaping — Set up and shape GitHub work through the shared backlog boundary.
https://github.com/sidereal-io/lets-spec/issues/137

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | #137 looks like 13 or more tasks, over the 5 to 12 one change holds. How does it split? | Three stories. This one shapes one issue through `lets backlog`: create, edit, Kind, Priority, Size and Status, parent, blockers, safe retry and the glossary-handoff calls. Discovery and setup become new stories under #52, each blocked by #137. | User |
| D2 | Do the comment thread read, the reply comment and the `createdAt` read move behind `lets backlog`? | Not in this change: they stay as `gh`. A fourth new story moves them, under #52 and blocked by #137. | User |
| D3 | Does each slice also move the backlog calls on its path that the packet does not list? | Yes: the whole-backlog and closed-issue reads, the in-progress search, closing as not planned, adding an existing issue to the Project and the glossary-handoff calls all move, so only the comment calls stay as `gh`. | User |
| D4 | When a create is retried after a partial failure, how does lets recognise work it already made? | It matches an issue in this repository with exactly the same title, open or closed, reuses it, finishes the writes left (fields, parent, blockers) and reports the issue as found, not created. | User |
| D5 | Does #137 move every issue create, edit and Project-field write in `lets-shape`, or only those on the one-issue path? | Every one, wherever it is: the epic created at Ingest, parent body edits, story creation in Phase 5 and body edits in Revision mode too. The discovery story keeps only the discovery query, the in-progress search, the input-issue read, the whole-backlog and closed-issue reads, and closing as not planned. | User |
| D6 | Where does the live shape-to-build run happen? | In a clone of `mstelz/test-repo-pls-ignore` and its Project, as #136 did: the one-issue pass creates a story with its fields, parent and blocker, and `lets-go` then picks and claims it. | User |
| D7 | Should Beads, Linear and Jira Cloud discovery (#139, #141, #144) also wait for the new discovery story? | Yes: the discovery story is a blocker on each of them. | User |

## Changes from the story

- **Split out: discovery reads and the close** to #380 (github-backlog-discovery), blocked by #137 (D1, D5). It takes the discovery query that `lets-shape` and `lets-go` share, the in-progress search, the input-issue read, the whole-backlog and closed-issue reads, closing as not planned, and a live discovery-to-build run. It now also blocks #139, #141 and #144 (D7). Reason: #137 was too big for one change.
- **Split out: the Project create and check in `lets-setup-backlog`** to #381 (github-backlog-setup), blocked by #137 (D1). Reason: as above.
- **Added as new work: the comment calls** to #382 (github-backlog-comments), blocked by #137 (D2). In this change, the comment thread read, the reply comment and the `createdAt` read stay as `gh`.
- **Added to this change: writes the packet did not list** (D3, D5): adding an existing issue to the Project; the glossary-handoff calls (assign yourself, set In Progress, add blockers); and every issue create, edit and field write on the discovery paths of `lets-shape`.
- **Settled: the live run's place** (D6): `mstelz/test-repo-pls-ignore` and its Project, not this repository's backlog.

Confirmed by user: yes
