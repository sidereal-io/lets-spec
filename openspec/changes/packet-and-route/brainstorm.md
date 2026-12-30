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

Open questions, not yet settled (see the step report):

1. The *Route* row "the parent epic's **Shared decisions** names one this story relies on or creates" needs judgment. How does `lets` decide it?
2. How does `lets` read the *Route* row "the packet's **Relevant code** says `new`"?
3. Which text in a required line is a placeholder?
4. When a packet fails for more than one reason, does the command give every reason, or only the first?
5. How does `next`, and an epic run's pick, get the packet check of each candidate?
6. A candidate of `next` with unread comments: does the run skip it, or stop?

## Changes from the story

None yet.

Confirmed by user: no
