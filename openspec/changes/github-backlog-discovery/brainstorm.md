<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#380 github-backlog-discovery — lets-shape and lets-go find, resume and revise a GitHub discovery through lets backlog.
https://github.com/sidereal-io/lets-spec/issues/380

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What does this story move behind `lets backlog`? | The discovery reads and the close that `lets-shape` and `lets-go` still run with `gh`: listing the open discovery parents whose `Input:` line names the input, one command that both skills run (replacing the copy in `skills/lets-go/references/shape.md`); the search for a parent that says `Discovery status: in-progress`; reading the input issue at Ingest; the whole-backlog read before stories are cut and in revision; the closed-issue read; and closing a superseded story as not planned. Creating and editing issues (#137), comment threads (#388) and other providers stay out. | Evidence: #380 packet, *Scope* |
| D2 | Does reading the input issue at Ingest need a new command? | No. `lets backlog item <i>` already prints the issue's title, body and URL; Ingest uses it instead of `gh issue view`. | Evidence: lets/src/backlog/commands.ts (`item`) |
| D3 | Are the new adapter methods (list the discovery parents, list the backlog, close as not planned) required or optional for a backlog provider plugin? | Required, within apiVersion 1. Every backend can list and close issues, and the plugin contract is unreleased (#386 merged after v0.10.0), so no released plugin breaks. | User |
| D4 | How does `lets backlog` close a superseded story? | One command closes it as not planned and records the reason `Superseded by #<m>: <reason>`. The provider decides where the reason goes (on GitHub, the close's own comment). A story that is already closed gets no second write. | User |
| D5 | Must the discovery reads be complete? | Yes. Read every page, and fail with `error: backend-failed` when lets cannot show it read every matching issue. The old limit of 500 goes; this story adds no display-limit flag. | User |
| D6 | May the glossary define "Discovery parent"? | Yes: the open issue where a discovery run keeps its status line, `Input:` line and `Map:` line, whose sub-issues are the stories it files; an empty epic can be its own. Written to `openspec/glossary.md`. | User |
| D7 | Where does the live discovery-to-build run happen, and what must it show? | In a clone of mstelz/test-repo-pls-ignore and its Project, as #137 used. A discovery of an idea stops after Ingest; a fresh `lets-go` on the same idea finds and resumes it; the discovery files two stories; `lets-go` claims the first. The whole-backlog reads and the close are tested with the stand-in `gh` only. | User |

## Changes from the story

- Cut: the 500-issue limit on the discovery reads and gh's default limit of 30 on the in-progress search. The reads are complete or fail (D5).
- Added: the glossary term "Discovery parent" (D6), because the new command and the plugin declaration file expose the idea to plugin authors.

Confirmed by user: yes
