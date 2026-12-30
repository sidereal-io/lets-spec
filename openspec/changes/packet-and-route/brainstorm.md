## Story

#443 packet-and-route — lets says whether an issue's packet is complete, and which route its change takes.
https://github.com/sidereal-io/lets-spec/issues/443

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | What does `lets` add? | `lets go request`, the command of #434, also prints whether the issue's packet is complete, with the reason when it is not, and the route: the schema and the route line. | Evidence: #443 packet, **Scope** in 1 and 2 |
| D2 | Which parts stay out? | Shaping a packet that is not complete stays the work of the shape step. The question mode does not change. | Evidence: #443 packet, **Scope** out |
| D3 | Is a packet that is not complete a `stop` of the command? | No. It is a result that the skill acts on: the skill still decides whether the shape step can run (a named issue, no change's branch, no shape step yet in this run), or whether the run stops. | Evidence: `skills/lets-go/SKILL.md`, *Check the issue* step 4 |
| D4 | Does *Check the prerequisite* of a glossary handoff move into the command? | No. It reads the prose of the **Glossary handoff**, which needs judgment. It stays in `skills/lets-go/references/glossary-handoff.md`. | Evidence: #434 brainstorm D3; #432 **Scope** |
| D5 | Which rules decide that a comment is unread? | The rules that exist, unchanged: the watermark is the later of the body's last edit and the newest read marker; a valid claim comment and a read marker never count; a backlog with no comments has no unread comment. The code applies them. | Evidence: `openspec/specs/issue-comments/spec.md` |
| D6 | Where does the date of the `Skipped shape` line come from? | From the command's output: the day of the issue's `lastEditedAt`, else of its `createdAt`, or no date when the backlog keeps no comments. The two line texts do not change. | Evidence: #443 packet, **Scope** in 4; `openspec/specs/lets-go/spec.md`, *A complete packet means shape is skipped* |
| D7 | Where does the flow's schema come from? | The `schema:` line of `openspec/config.yaml`, as `lets go records` reads it already. | Evidence: `lets/src/go/records.ts`, `schemaLine` |
| D8 | How does a test run the command? | Black-box, in a temporary Git repository with a bare repository as `origin`, and a stand-in `gh` on `PATH`. | Evidence: `tests/support/lets.ts`; `tests/go/request.test.ts` |
| D9 | How does `lets` decide the *Route* row "the parent epic's **Shared decisions** names one this story relies on or creates"? | By a fixed rule: a Story of Size XS or S whose parent's **Shared decisions** section holds at least one entry gets the flow's schema. The route line says: because #<i> is a Story of Size <size>, and its parent #<parent> has Shared decisions. | Assumption |
| D10 | How does `lets` read the *Route* row "the packet's **Relevant code** says `new`"? | The whole value of the **Relevant code** line is the word new, with or without a code span or quotes. The word inside a path does not count. | Assumption |
| D11 | Which text in a required line is a placeholder? | Text in angle brackets outside a code span. A command such as `lets backlog item <i>` in a code span is not a placeholder. | Assumption |
| D12 | When a packet fails for more than one reason, does the command give every reason? | Yes, every reason: no Kind, each missing line, each line with a placeholder, and unread comments. | Assumption |
| D13 | How do `next` and an epic run's pick get the packet check of each candidate? | For each candidate, in rank order, after *Check the prerequisite*, the skill runs `lets go request --start <start> -- '<i>'` and reads its packet result. The epic run uses that result in *Check the issue*, with no second call. `lets go request` and `lets go epic next` add no packet result to `candidates`. | Assumption |
| D14 | A candidate of `next` with unread comments: does the run skip it, or stop? | Skip it and check the next candidate, as the skill and the epic run do now. The issue-comments scenario *The same check for next* changes to agree. | Assumption |

## Changes from the story

None. D14 changes the issue-comments scenario *The same check for next* to agree with what the skill does now; the story's scope stands as written.

Confirmed by user: yes
