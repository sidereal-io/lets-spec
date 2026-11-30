<!-- Plain language: Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#236 config-backlog-adapter — Add a backlog provider as a config file that lets runs itself,
https://github.com/sidereal-io/lets-spec/issues/236

## Decisions

<!-- D1–D5 come from code and documents. D6–D13 are the user's answers. -->

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Which file selects a config-file backlog provider? | The lets config: `.lets/config.yaml` merged over the user's lets config, under `backlog`. Never `openspec/config.yaml`, which the packet's *Relevant code* line still names. | Evidence: `openspec/specs/lets-backlog/spec.md` (*The lets config selects the backlog provider*), `lets/src/backlog/config.ts` |
| D2 | Who runs the commands a config file names? | lets runs each command itself, reads its exit code and output, and returns the result. No agent stands between them. | Evidence: `docs/decisions/ADR-021-where-an-outside-command-runs.md` |
| D3 | What can a config file define? | Only the existing adapter primitives in `lets/src/backlog/adapter.ts`, and the provider's key parsing in `providers.ts`. Ready, ranking, claim, release and complete stay in `policy.ts`, unchanged. | Evidence: `lets/src/backlog/adapter.ts`, `lets/src/backlog/providers.ts`; packet scope (out: new primitives, shared policy) |
| D4 | Which skill work does a config-file provider cover? | Only what `lets backlog` covers. Shaping and setup stay GitHub-only (#137), and the pull request's work-item reference is #261. | Evidence: #236 packet scope; #257 packet scope |
| D5 | Does this change decide anything ADR-021 left open? | Yes: ADR-021 says loading an adapter from outside lets "is not decided here". This change decides it, so the design writes an ADR. | Evidence: `docs/decisions/ADR-021-where-an-outside-command-runs.md` |
| D6 | How does the lets config select a backlog provider file? | `backlog.provider: config` plus a new key, `backlog.file: <path>`, with the path relative to the config file that sets it. Leaving `backlog.provider` unset still means GitHub. | User |
| D7 | May the repository's lets config select a backlog provider file, so a clone runs its commands? | Yes. Either the repository's lets config or the user's lets config may select one; the team shares one setup, at a risk like running the repository's tests. | User |
| D8 | Must a backlog provider file define every adapter primitive? | Yes, all 12. lets checks the whole file when it loads it; an incomplete file fails every command with an error that names the file and the missing key. | User |
| D9 | How does a backlog provider file map a command's JSON output to the fields lets needs? | Paths: for each field, the file names a path into the JSON, such as `fields.priority.name`, and lets reads it with no other tool. A field lets would have to compute, such as `free` or `blockers`, must be printed by the command, which may be the team's own script. | User |
| D10 | Which backends do the example backlog provider files target? | This story ships two: a small file-based backlog (a JSON file and a short script beside the example, which the tests' fake command can reuse), and GitHub through `gh`. A third, for an outside backend such as Jira, comes later. | User |
| D11 | Which term names the idea, and with what scope? | "Backlog provider file", shared scope, defined in `openspec/glossary.md`. Not "provider definition", which ADR-015 used for documents an agent would run. | User |
| D12 | Does the later Jira example become a new issue now? | No. It stays a note under *Changes from the story*, with no issue yet. | User |
| D13 | How do the tests check the GitHub example, given CI cannot reach GitHub? | They load it, then run it against a fake `gh` on PATH that prints recorded output, so its commands and mappings cannot break without a failing test. | User |

## Changes from the story

- Added: a second example, GitHub through `gh` (D10). The packet asked for one example config.
- Deferred: the Jira example, for later (D10). It has no issue yet (D12).

Confirmed by user: yes
