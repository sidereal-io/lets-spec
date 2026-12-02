## Context

- `lets backlog` (#136) has `ready`, `item`, `find`, `key`, `waves`, `claim`, `release` and `complete`. `commands.ts` parses the arguments and prints JSON. `policy.ts` holds the shared rules, and `inOrder` runs a list of named writes and stops at the first that fails. `github.ts` is the one adapter: it finds the Project when it is created, and keeps `repo` and `project` (number, owner, title, URL) for the command.
- The `Adapter` type has the reads and the claim writes: `readItem`, `searchTitles`, `assignees`, `signedInLogin`, `claims`, `postClaim`, `deleteClaim`, `assignSelf`, `unassignSelf`, `setStatus` and `complete`. `readItem` already returns an issue's parent, blockers and assignees.
- `Io.execFile` can write to a command's stdin (`input`), and the stand-in `gh` in `tests/support/lets.ts` records each call's stdin (`inputs()`).
- `gh` 2.100 has `gh issue create --title --body-file`, `gh issue edit --title --body-file --parent --add-blocked-by --add-assignee`, `gh project item-add <n> --owner <o> --url <url>` and `gh project item-edit … --field <name> --value <option>`. Each takes an issue number or URL.
- `lets-shape` gets `<n>`, `<owner>` and `<project title>` from the GraphQL lookup in *The Project*, only to pass them to its writes. The map's links use `<owner>/<repo>` from the same lookup.
- Skill wording is checked by review, not by phrase tests (`2026-11-25-skill-wording-is-reviewed`). `tests/contracts/` checks that each `gh` command a skill names exists, and that each `lets backlog` field or value a skill reads is one `lets backlog --help` prints.

## Goals / Non-Goals

**Goals:**
- One `lets backlog` call shapes one issue: the skill never runs a sequence of backlog writes itself.
- The write order, the Status-last rule and the retry rule are written once, in `policy.ts`, for every backlog provider.
- A provider adds only primitives: create, edit, add to the backlog, set a field, set a parent, add blockers and find by title.

**Non-Goals:**
- Discovery's reads, closing as not planned, the comment calls and `lets-setup-backlog` (#380, #382, #381).
- Undoing a half-made issue, or a journal of writes made. A failed write is a result, as for `claim` (#136's D8).
- Removing a parent, a blocker or an assignee, or setting a field back to unset. Nothing in `lets-shape` does this today.
- Validating the Project's field options. `lets-setup-backlog` checks them; a missing option shows as `gh`'s error in a `failed` result.

## Test Seams

- **Primary test seam:** `lets backlog` run as a program against the stand-in `gh` in `tests/backlog/` (`github.ts` fixture, `backlog(t, rows)`). Each test asserts the JSON printed, the exit code, and the `gh` calls made, in order, with their stdin. This covers every requirement of the `lets-backlog` delta with the GitHub provider.
- **Existing seams reused:** `run()` in process with the fake provider (`tests/lets/backlog/fixtures/fake-provider.ts`) for a provider with Jira-style keys; and `tests/contracts/` for the `gh` commands and `lets backlog` fields the skill names. The `shape-backlog-writes` requirements are prose in `lets-shape`: review checks them, and the live run (D6) exercises them.

## Scrutiny Tier & Blast Radius

- **Tier:** high. It adds four commands to a contract the skills depend on, writes shared backlog state (issues, Project fields, parents, blockers) on a real Project, and rewrites how `lets-shape` writes on every path.
- **Blast radius:** `lets/src/backlog/` (adapter, policy, GitHub adapter, commands), `tests/backlog/`, `tests/lets/backlog/`, `skills/lets-shape/SKILL.md`, `skills/lets-shape/templates/discovery-template.md` and README. A wrong write creates a duplicate issue or makes a half-shaped issue ready.

## Decisions

1. **Four commands: `create`, `edit`, `add` and `where`.** `create` makes an issue and shapes it in one call. `edit` changes an existing one. Both take the same field, parent, blocker and assignee options, so a skill shapes any issue with one call. *Alternatives:* one command per write (`set-field`, `set-parent`, `block`), rejected because the skill would run the write order itself and an agent could set Todo before the blockers; one `shape` command with an optional key, rejected because the title lookup applies only to a new issue and the result would mean two things.

2. **New adapter primitives, and no more.** `describe()` returns `{ title, url, issuesUrl }`. `findTitle(title)` returns issues whose title may match, with `key`, `label`, `title` and `url`. `createIssue(issue)` takes the whole new issue, `{ title, body, fields, parent?, blockedBy }`, and returns the new issue's `key`, `label` and `url`, with `set`: the parts besides the title and body that its create made itself, from `add`, `kind`, `priority`, `size`, `parent` and `blocked-by`. A backlog provider sets what it must or can in the create: Jira needs the Kind as the issue type there, and Beads sets every part in one `bd create`. `policy.ts` makes a separate write only for each part the create did not make. *Alternative:* `createIssue(title, body)`, then one write per part. Rejected: Jira cannot make an issue without its type, and the order of the writes would be GitHub's. `editIssue(key, { title?, body? })`, `addToBacklog(key)`, `setField(key, field, value)` for Kind, Priority and Size, `setParent(key, parent)` and `addBlockers(key, keys)` are writes, and throw `WriteFailed`. `setStatus`, `assignSelf`, `signedInLogin` and `readItem` are reused. `setStatus` stays as it is, because `claim` and `release` use it. *Alternative:* fold Status into `setField`. Rejected: it changes the claim path for no gain.

3. **The sequence lives in `policy.ts`.** A `shapeIssue(adapter, request)` function runs the writes as named steps, in the order of the spec, with Status last, and stops at the first `WriteFailed`, as `inOrder` does. The `write` names are `create`, `edit`, `add`, `kind`, `priority`, `size`, `parent`, `blocked-by`, `assign` and `status`. Once the issue exists, a `failed` result carries its `key`, `label` and `url`.

4. **Exact title, decided in policy.** `create` calls `findTitle`, then keeps only the issues whose title equals the given title character for character. One match is `found`; several is `several`, with no write; none creates the issue. The adapter only narrows the search, so every provider shares the rule.

5. **GitHub's `findTitle` reads two lists.** GitHub's issue search can miss an issue created a few seconds before, which is when a retry after a timeout runs. So the adapter merges, by number, the search `gh issue list --state all --search '"<title>" in:title' --limit 100 --json number,title,url` with the newest issues, `gh issue list --state all --limit 100 --json number,title,url`, which lists from the database with no search delay. Double quotes are removed from the title inside the search phrase, because GitHub search cannot escape them; the exact comparison in policy still uses the whole title. When the search returns 100 issues and neither list holds an exact match, `findTitle` cannot show that no issue has the title, so it throws `BacklogError('backend-failed')` with a message that says the title lookup was incomplete, and `create` writes nothing. *Alternative:* the search alone. Rejected for the delay.

6. **What a found issue gets.** `create` writes no title and no body on a found issue (D4). It writes every field asked for again, since lets cannot know which landed. It reads the issue with `readItem` and `signedInLogin`, and skips a parent, blocker or assignee already in place. `edit` and `add` always read the issue with `readItem` before any write, so a key that names no issue is `not-found` with nothing written, and `edit` skips a parent, blocker or assignee already in place in the same way. A parent or blocker is in place only when its `key` and its `label` both match the issue the option names, as `waves` compares them: `acme/lib#137` shares the key `137` with `#137`. This avoids `gh` errors on a parent or blocker that is already there.

7. **The body goes through stdin.** `commands.ts` reads `--body-file` with `io.readFile`, relative to the working folder, while parsing, so a missing file is a usage error before any `gh` call. The adapter takes the text. GitHub passes it as `--body-file -` with the text as `input`. *Alternative:* pass the path to `gh`. Rejected: other providers need the text, and a usage error after the backlog lookup would come too late. `--body <text>` was rejected too, because a long body can pass the size limit of one argument.

8. **GitHub writes.** `createIssue`: `gh issue create --title <t> --body-file -`, reading the number from the URL it prints. It does not use `--project`, `--parent` or `--blocked-by`, and returns an empty `set`: the same separate writes then serve a new issue and a found one. `addToBacklog`: `gh project item-add <n> --owner <o> --url <url>`, which GitHub answers with the existing item when the issue is on the Project already. `setField`: `gh project item-edit <n> --owner <o> --url <url> --field <Kind|Priority|Size> --value <v>`, the form `setStatus` uses. `setParent`: `gh issue edit <i> --parent <p>`. `addBlockers`: `gh issue edit <i> --add-blocked-by <k>,<k>`. `editIssue`: `gh issue edit <i> [--title <t>] [--body-file -]`.

9. **`where` replaces the skill's Project lookup.** It is the adapter's `describe()`. The GitHub adapter has the Project's title and URL from its lookup, and builds `issuesUrl` from the Project URL's host and `repo`, with no other call. `lets-shape` runs it before its first question, so a missing or doubled backlog stops it before an interview, as the lookup does today. *Alternative:* keep the GraphQL lookup in the skill until #381. Rejected: D3 leaves only the comment calls as `gh`, and the lookup exists only to feed the writes this change moves.

10. **Values are checked by `commands.ts`.** Commander `choices` for `--kind`, `--priority`, `--size` and `--status` make a wrong value exit 2 before the provider is built. These are the values `lets-setup-backlog` creates and the skills already use. `--parent` and `--blocked-by` go through the provider's `parseKey`; a key it does not use is `not-found`, as for `item`.

11. **The help and the fields check.** The help gains a line for each command, with its result shape: `create` `{ result: created|found, key, label, url } | { result: several, issues } | { result: failed, write: …, message, key? }`, and the same for `edit`, `add` and `where`. `tests/contracts/fields.test.ts` then accepts the skill's reads of `result: found`, the `write` field and the `issuesUrl` field.

12. **`lets-shape` changes.** *The Project* becomes *The backlog*: run `lets backlog where`, act on its errors, and list the field values. Every write named in the `shape-backlog-writes` spec becomes the command it names. The Phase 5 retry rule (step 7) and the glossary handoff's retry rule point at the same command. The discovery template's links use `<issuesUrl>`. The discovery reads, `gh issue close` and the comment calls stay as they are.

## Risks / Trade-offs

- [A found issue may be unrelated work with the same title, such as a closed issue from long ago] → `create` reports `found`, and `lets-shape` names the issue to the user. Titles start with a kebab story name, so a real clash is rare. The user chose this rule (D4).
- [The merged lists see only the newest 100 issues and 100 search hits] → A retry runs moments after the first try, so the issue is among the newest. An old issue with the same title is found by the search. When the search fills its 100 and neither list holds the title, `create` stops with `backend-failed` rather than guess (Decision 5).
- [Setting a parent on an issue that has another parent may fail on GitHub] → The write fails as `write: parent` with `gh`'s message, and nothing after it runs. The live run checks what `gh issue edit --parent` does in that case (see Open Questions).
- [A Project field option that does not exist, such as a Size the Project lacks] → `gh` fails, and `create` returns `failed` with that `write`. `lets-setup-backlog` reports the missing option.
- [Each `create` makes more `gh` calls than today's prose: two title reads, a read of the issue when it was found, and one call per field] → About ten calls per issue, each with a 60-second limit. A Phase 5 table of five stories takes under a minute.
- [Skills and `lets` ship together, but an agent could run a new `lets-shape` with an older `lets`] → `lets sync` installs both from one release. An older `lets` prints a usage error for `create`, and `lets-shape` stops on it.

## Migration & Rollback

N/A. No stored data changes shape: issues and Project fields are written as today. Projects on an earlier release keep the `gh` prose until they update. To roll back, revert the merge commit.

## Open Questions

- What `gh issue edit <i> --parent <p>` does when the issue already has another parent: it may replace the parent or fail. The live run (D6) finds out. Either way the spec holds, because lets reports what `gh` does. Record the answer in the skill only if it changes what the user must do.
