## Why

`lets-shape`, `lets-go` and `lets-brainstorm` still read an issue's comment thread, post the `lets-shape` reply and read when an issue was created with `gh` (D1). While they do, the comment rules work only on GitHub, and a backlog provider plugin cannot serve them. #137 moved the shaping writes behind `lets backlog`, and these are the last comment calls the shaping skills make themselves.

## What Changes

- New `lets backlog thread <i>`: one read that returns the issue's creation time, the body's last edit time and every comment, all pages read, with the fields D3 lists. It answers as it is; lets applies no comment rule (D2). The creation time comes in the same read, because one GitHub query gives it, so `lets-go`'s `Skipped shape` line needs no read of its own (D1).
- New `lets backlog comment <i> --body-file <file>`: posts a comment from a file, as `lets-shape` posts its reply. A failed or timed-out post is a failed write that may have landed. `lets-shape` reports it and stops, with no retry (D9).
- New error value `unsupported`: `lets backlog thread` and `lets backlog comment` return it when the backlog provider plugin lacks the method the command needs. Its message names the plugin and the method (D10).
- The backlog provider plugin contract, `types/backlog-provider.d.ts`, gains two optional adapter methods: one reads the thread, one posts a comment. `apiVersion` stays 1. A plugin may leave both out, and lets still loads it (D8). lets checks what a plugin's thread read returns, as it checks every other result (D4). Only the GitHub adapter implements them here (D7).
- `skills/lets-shape/references/issue-comments.md` fetches the thread with `lets backlog thread <i>` and posts the reply with `lets backlog comment <i> --body-file <file>`. It says that `error: unsupported` from the thread read means an issue with no comments: shaping shows no list and posts no reply (D10). The labels, the read marker, the watermark and claim comments stay as they are (D2).
- `skills/lets-shape/SKILL.md` posts its replies with `lets backlog comment`.
- `skills/lets-go/SKILL.md` reads the thread through the reference and takes the creation date from the same result. On `error: unsupported`, *Confirm the packet* finds no unread comment and goes on. Its `Skipped shape` line then has no date: `Skipped shape: #<i>'s packet is complete; the backlog gives no edit date.` (D10). *Backlog errors* no longer lists the thread read or `gh issue view <i> --json createdAt` among the reads that stay as `gh`.
- `skills/lets-brainstorm/SKILL.md` is unchanged: it follows the reference (D5).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `lets-backlog`: adds the `thread` and `comment` commands and the `unsupported` error.
- `backlog-provider-plugins`: adds the two optional adapter methods, the `unsupported` error when a plugin lacks one, and the check of what the thread read returns.
- `issue-comments`: the reference reads the thread and posts the reply through `lets backlog`; `error: unsupported` counts as an issue with no comments; a failed reply post is reported, not retried.
- `lets-go`: the `Skipped shape` date comes from the thread read, with a second line when the backlog gives no edit date; the creation-time `gh` read and the thread query leave the list of reads that stay as `gh`.
- `shape-backlog-writes`: the comment thread read and the reply leave the list of `gh` calls left in `lets-shape`.

## Impact

- Code: `lets/src/backlog/commands.ts` (two commands, help text), `lets/src/backlog/adapter.ts` (the `unsupported` code), `lets/src/backlog/github.ts` (the thread query and the comment post), `lets/src/backlog/plugin.ts` (optional methods and result checks), `lets/types/backlog-provider.d.ts` (the contract).
- Skills: `skills/lets-shape/references/issue-comments.md`, `skills/lets-shape/SKILL.md`, `skills/lets-go/SKILL.md`.
- Docs: the README's *Write a backlog provider plugin* section names the optional methods.
- Tests: `tests/backlog/` with the stand-in `gh`, and `tests/lets/backlog/` with the fake backlog provider (D6). No live run.
- Out of scope: providers other than GitHub (D7); the discovery reads and the issue close (#380); setup (#381).
