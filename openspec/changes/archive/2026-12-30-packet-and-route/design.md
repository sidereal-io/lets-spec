## Context

`lets go request` (`lets/src/go/request.ts`) reads the run's issue with
`itemView`, which gives `kind`, `size`, `body`, `label` and `parent`
(with the parent's `body`). It reads the thread only for a closed pull
request, in `reshaped`, through `adapter.readThread`, which is undefined
for a backlog provider that keeps no comments. `lets go records` already
reads the flow's schema with `schemaLine` in `lets/src/go/records.ts`.
The GitHub adapter knows the claim comment's exact body as `CLAIM_BODY`
in `lets/src/backlog/github.ts`, but does not export it.

[ADR-058](../../../docs/decisions/ADR-058-lets-go-request-decides-where-a-run-starts-and-names-each-stop.md)
says that later commands take over more of the start of a run, "such as
the packet check", and that the skill acts on what the command prints.
This change follows that decision. It does not change it.

The skill reads the packet result in four places: *Check the issue*, the
`next` case of *Find the source of demand*, *Pick the next story* in
`references/epic-run.md`, and *The step lines*.

## Goals / Non-Goals

**Goals:**

- One pure function decides the packet result and one decides the
  route, from values the command has read already. Each rule of the
  specs maps to one place in code.
- One thread read for each `lets go request` call on an issue that is
  not an epic.
- `skills/lets-go/` loses more lines than it gains.

**Non-Goals:**

- No change to `lets backlog thread`, `lets backlog item` or the
  adapter contract in `lets/types/backlog-provider.d.ts`.
- No change to *Check the prerequisite*: it reads prose (D4).
- No change to how `lets-go` acts on `needs-shape` (D3): the shape step
  rules in *Check the issue* stay.
- No change to `lets go epic`. Its `--why packet` stays.

## Test Seams

- **Primary test seam:** `tests/go/request.test.ts`, which runs
  `lets go request` as a program in a temporary Git repository with a
  bare `origin` and a stand-in `gh` (D8). Each packet result, each
  reason, each route row and the shape line are checked there, through
  the JSON line.
- **Existing seams reused:** the stand-in rows `itemRead`, `thread` and
  `threadPages` in `tests/backlog/github.ts`, and `withPlugin` in
  `tests/backlog/plugin.ts` for a provider with no comment methods. The
  contract tests in `tests/contracts/lets-go-text.test.ts`,
  `tests/contracts/lets-go-loop.test.ts` and
  `tests/contracts/links.test.ts` check the skill's text.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** `lets/src/go/request.ts`, a new
  `lets/src/go/packet.ts`, the help in `lets/src/main.ts`, one export
  each from `lets/src/backlog/github.ts` and `lets/src/go/records.ts`,
  and the text of `skills/lets-go/SKILL.md` and
  `skills/lets-go/references/epic-run.md`. The JSON line of
  `lets go request` gains two keys; `lets-go` is its only reader.

## Decisions

### 1. A pure module `lets/src/go/packet.ts`

It exports `packetOf(item, thread)` and `routeOf(item, readSchema)`.
`thread` is the `Thread` that `readThread` returned, or `null` when the
backlog keeps no comments. `routeOf` takes a function that returns the
flow's schema, and calls it only for a row that uses it, so neither
function does I/O of its own. `request.ts` makes the reads and calls
them.

- *Alternative:* the rules inline in `lookup` in `request.ts`. Rejected:
  `lookup` already holds the checkout and the stops, and the packet rules
  are a separate concern with their own tests.
- *Alternative:* a new command, `lets go packet <i>`. Rejected: the
  story says the command of #434 prints the result (D1), and a second
  command would read the item a second time.

### 2. The packet is checked whenever the issue is read

`packet` and `route` are filled whenever `issue` is not `null`, whatever
the `stop`. An epic run acts on a `blocked` stop as no stop, so it needs
the packet of a blocked story (D13). One rule is simpler to test than a
list of the stops that skip the check. The cost is one thread read for a
`merged`, `rejected` or `blocked` result, where the skill stops anyway.

### 3. One thread read, shared with the reshaped check

`lookup` reads the thread once for an issue that is not an epic, before
the pull request is read. `reshaped` takes that thread as an argument
instead of reading it again. A `BacklogError` with code `unsupported`,
or a missing `readThread`, gives `null`. Any other `BacklogError` goes up
to `openBacklog`, which prints the error object and exits 1, as for the
item read.

### 4. One claim rule

`CLAIM_BODY` moves from `github.ts` to `lets/src/backlog/policy.ts` as an
export, and both `github.ts` and `packet.ts` use it. The author test
(`association` OWNER, MEMBER or COLLABORATOR, `bot` false) is one
function in `packet.ts`, used for the claim comment and the read marker.

### 5. The body is read line by line

- The one-line outcome is the first line with a character other than
  white space that does not start with `>`. It is
  missing when it starts with `#`, `- ` or `* `.
- A required line is `- **<name>**` or `* **<name>**` at the start of
  a line, then an optional note in parentheses, such as
  `(not confirmed)` in #469, then `:`. Its value is the rest of that
  line and each next line that starts with white space; a blank line
  does not end it. This reads a **Scope** written as a nested list, as
  in #443.
- Code spans are taken out with one pass that matches a run of
  backticks and the next equal run. The placeholder test then looks for
  `<[^<>\n]+>` (D11).
- **Relevant code** is `new` when the trimmed value, with one code span
  or one pair of `"` or `'` quotes taken off, is `new` (D10).
- **Shared decisions** has an entry when a list item with text follows
  `## Shared decisions` before the next heading of level one or two
  (D9).

- *Alternative:* a Markdown parser. Rejected: it adds a dependency for
  four line patterns, and the templates are line-based.

### 6. Dates are UTC days

The shape line's date and each unread comment's date are the first ten
characters of the timestamp after `new Date(t).toISOString()`. GitHub
gives UTC timestamps, so the date stays what the skill printed before.
A plugin may give another offset; the UTC day is the one rule that a
test can check.

### 7. The flow's schema is read only for a route

`routeOf` needs the flow's schema only for a route row that uses it,
when `packet` is complete and the `stop` is `null` or `blocked`. A
`merged`, `reshaped` or `rejected` stop gives `route: null`, so a
missing schema cannot hide those stops. `request.ts` passes a function
that reads `openspec/config.yaml` at the repository root with
`schemaLine`, now exported from `records.ts`, and `routeOf` calls it
only then. A Chore or a small issue that routes to `lets-minimal` reads
no file. A missing file,
an unreadable file or no `schema:` line throws `SpawnError`, so the
command exits 4 and names the file.

- *Alternative:* `route` with `schema: null`. Rejected: the run cannot
  plan without a schema, and a value that the skill must check is the
  prose this change removes.

### 8. Key order

`packet` and `route` go after `pull-request` and before `candidates` in
`REQUEST_KEYS`, so the keys about the run's issue stay together.

### 9. The skill reads the keys

- *Confirm the packet* keeps its heading and its three results, and
  returns `packet`'s `result`. It says that `needs-shape` carries the
  `message`. Its required-lines table, its thread rules and its
  **Shared decisions** paragraph go.
- *Route* keeps its heading. It prints `route`'s `line` and keeps
  `route`'s `schema` for *Enter the branch*. The table goes.
- *The step lines* says that shape's `Skipped` line is `packet`'s
  `line`. The two line forms and the date rules go.
- The `next` case of *Find the source of demand* runs
  *Check the prerequisite*, then `lets go request --start <start> --
  '<i>'`, then *Confirm the packet*, for each candidate in rank order.
  The picked candidate's result is the blocker read of *Check the
  issue*. The row of *Read the request* for `candidates` no longer runs
  a second call.
- *Pick the next story* in `epic-run.md` does the same, and its pick
  goes on from *Check the issue* with that result.
- *Backlog errors* loses the exception for `lets backlog thread`.
- The `<issue-url>` row of *Placeholders* takes the URL from the
  `issue` key of the blocker read.
- *Confirm the packet* keeps one link to the *Issue comments*
  reference, where it says that the run shows nothing of what a comment
  says.
- While `next` or an epic run checks a candidate, it reads only the
  `packet` key of that call, and does not act on its `stop`.
  *Check the issue* acts on the `stop` once the candidate is picked, so
  a `blocked` story in an epic run is stacked, not a stop between
  stories.

## Risks / Trade-offs

- [A packet line written in another form, such as `**Scope:**` with the
  colon inside the bold text, now fails the check, where an agent may
  have read it as there.] → The templates write `**<name>**:`, and the
  `message` names the line, so the user can fix it with `lets-shape`.
- [Angle brackets in prose outside a code span, such as `a <b> c`, now
  count as a placeholder.] → The ledger accepts this (D11). The message
  names the line.
- [One more thread read per call on GitHub's API rate.] → `next` reads
  the thread only for the candidates it checks, as before (D13). The
  reshaped check reuses the same read.
- [A candidate's `lets go request` now also runs `gh repo view`,
  `git ls-remote` and `gh pr view` before the pick. A failed read there
  is a stop between stories, and ends the whole epic run, where today it
  comes after the pick and ends only that story's run.] → Accepted.
  These reads rarely fail, and running `lets-go` on the epic again
  resumes the run.
- [A reader of `lets go request` that expects twelve keys breaks.] →
  `lets-go` is the only reader, and this change updates it in the same
  pull request.

## Migration & Rollback

N/A. No data changes shape. A revert of the pull request restores the
command and the skill text together.
