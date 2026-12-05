<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#382 github-backlog-comments — lets-shape and lets-go read and answer an issue's comments through lets backlog.
https://github.com/sidereal-io/lets-spec/issues/382

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Which backlog `gh` calls does this change move behind `lets backlog`? | Three: the comment thread read, posting the `lets-shape` reply from a file, and reading when an issue was created, for `lets-go`'s `Skipped shape` line. | Evidence: #382 packet, **Scope** |
| D2 | Does lets apply the comment rules, such as the labels, the read marker, the watermark and claim comments? | No. lets returns the thread as it is. The skills and `skills/lets-shape/references/issue-comments.md` keep the rules the `issue-comments` spec gives. | Evidence: #382 packet, **Scope** (out) |
| D3 | What does the thread read return? | Every comment, all pages read, with its URL, author login, whether the author is a bot, author association, creation time, last edit time and body; and the issue's own last edit time. A deleted author stays readable as no author. | Evidence: #382 packet, **Scope**; `openspec/specs/issue-comments/spec.md`, *The thread query returns what the labels need* |
| D4 | Are the new reads and the post part of the backlog provider plugin contract? | Yes. Each is an adapter primitive in `lets/types/backlog-provider.d.ts`, the GitHub adapter implements it, and the checking layer in `lets/src/backlog/plugin.ts` checks what a plugin returns for it. | Evidence: ADR-035, ADR-036; #382 **Direction** |
| D5 | Does `lets-brainstorm` need its own edit? | No. It reads the thread only through the *Issue comments* reference, so it follows the reference's new command. | Evidence: `skills/lets-brainstorm/SKILL.md` |
| D6 | How is the change tested? | With the stand-in `gh` and a fake backlog provider, as `tests/backlog/` and `tests/lets/backlog/` do. No live run. | Evidence: #382 packet, **Scope** |
| D7 | Do providers other than GitHub get the commands? | No. Only the GitHub adapter implements them here; other providers are out of scope. | Evidence: #382 packet, **Scope** (out) |
| D8 | Must a backlog provider plugin implement the new comment methods (D4), or may it leave them out? | It may leave them out: they are optional methods. lets still loads such a plugin, and `lets backlog` returns an error for the commands that need them. Reason: a file-based backlog has no real comments. | User |
| D9 | What happens when posting the `lets-shape` reply fails or times out? | `lets-shape` reports the failure and stops, saying the reply may have landed. Nothing retries it, the same way claim and complete report a failed write. | User |
| D10 | Under D8, what does `lets backlog` return for a comment command when the plugin lacks its method, and what do `lets-go` and `lets-shape` do with it? | A new error value, `unsupported`, whose message names the plugin and the missing method. `lets-go` and `lets-shape` read it as an issue with no comments and carry on: the watermark is the body's last edit, shaping shows no list and posts no reply. The `Skipped shape` line needs another date when the creation time is missing too. Reason: a plugin with no comments, such as a file-based backlog, must still let a story past `lets-go`'s thread check. | User |

## Changes from the story

None.

Confirmed by user: yes
