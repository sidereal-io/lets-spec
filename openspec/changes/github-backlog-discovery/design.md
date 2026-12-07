<!-- Plain language: Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- `lets backlog` (`lets/src/backlog/commands.ts`) runs every command through an `Adapter`. `policy.ts` holds lets's own rules. The GitHub adapter (`github.ts`) calls `gh`. A backlog provider plugin's adapter is wrapped by `checkedAdapter` in `plugin.ts`, which refuses an adapter that lacks a required method and checks every result against the shapes in `lets/types/backlog-provider.d.ts`.
- The skills run these `gh` reads today, each with its own limit:
  - the parent list, `gh issue list --state open --limit 500 --search '"Input:" in:body' --json number,title,body`, in `lets-shape`'s *Locate the discovery* and in `lets-go`'s `references/shape.md`;
  - the same search without `--limit`, so at most 30 issues, in *Add a second product*;
  - the in-progress search, also at most 30, for a run with no input;
  - `gh issue view <n>` at Ingest;
  - `gh issue list --state all --limit 500` with two field sets, before Phase 5 cuts stories and in Revision mode;
  - `gh issue list --state closed --limit 500` for the stale-link check;
  - and the close, `gh issue close <n> --reason "not planned" --comment "Superseded by #<m>: <reason>"`.
- A parent's lines are quoted: the template writes `> Discovery status: …`, `> Input: …` and `> Map: …`. GitHub's search for `"Input:" in:body` matches the word `input` anywhere in a body, so the skills already compare the lines themselves.
- The GitHub adapter already reads a paged GraphQL query whole: `readThread` runs `gh api graphql --paginate --slurp` and `threadOf` fails unless every page says whether another follows and the last says `hasNextPage: false`.
- `apiVersion` 1 has not shipped in a release (#386 merged after v0.10.0), so adding required methods breaks no released plugin (D3).
- This repository has 390 issues and 38 open ones.

## Goals / Non-Goals

**Goals:**

- Three commands, `lets backlog parents`, `lets backlog list` and `lets backlog supersede`, backed by three required adapter methods: `listParents`, `listIssues` and `closeNotPlanned`.
- Both list reads are whole or fail, with no issue limit (D5).
- `lets-shape` and `lets-go` hold no `gh issue` command afterwards.

**Non-Goals:**

- lets does not match an `Input:` line to an input, and does not read the status or `Map:` line. The skills keep those rules (D1).
- No display limit or filter flag on either list (D5).
- No implementation for providers other than GitHub.
- No change to `find`, `ready` or `item`; Ingest reuses `item` (D2).

## Test Seams

- **Primary test seam:** `lets backlog` run as a program in `tests/backlog/`: against the stand-in `gh` of `tests/backlog/github.ts` for the GitHub adapter (new `parents.test.ts`, `list.test.ts` and `supersede.test.ts`), and against the fake plugin of `tests/backlog/fixtures/fake-plugin.ts` for the plugin contract (`plugin.test.ts`).
- **The timed-out close:** `tests/lets/backlog/supersede.test.ts`, with the fake `gh` of `tests/lets/backlog/fixtures/fake-gh.ts` and its `TIMED_OUT` answer, as `complete.test.ts` tests a timed-out close.
- **Existing seams reused:** `tests/backlog/help.test.ts` for the help text; `tests/contracts/fields.test.ts` and `tests/contracts/commands.test.ts`, which check every `lets backlog` command, field and value the skills name against `lets backlog --help`; the fixed-line tests of `tests/go/` for `lets-go`'s prose. The skills' prose has no runtime test: review checks it against the specs, and the live run (D7) exercises the parent lookup.

## Scrutiny Tier & Blast Radius

- **Tier:** high. The change adds three required methods to the backlog provider plugin contract, which outside authors write against, and replaces the reads that decide whether a discovery already exists. A wrong parent list starts a second discovery for one input.
- **Blast radius:** `lets/src/backlog/` (`commands.ts`, `policy.ts`, `github.ts`, `plugin.ts`), `lets/types/backlog-provider.d.ts`, the README's plugin section, and three skill files: `skills/lets-shape/SKILL.md`, `skills/lets-go/references/shape.md` and `skills/lets-go/SKILL.md`. No stored data changes shape.

## Decisions

### 1. Three commands: `parents`, `list` and `supersede`

- `lets backlog parents` → `{ parents: [{ key, label, title, url, body }] }`.
- `lets backlog list` → `{ issues: [{ key, label, title, url, state, closedAs, body, assignees, parent }] }`, where `parent` is `{ key, label }` or null.
- `lets backlog supersede <i> --by <m> --reason <text>` → `{ result: closed } | { result: failed, write: close, message }`.

`parents` takes its name from the glossary's *discovery parent*; the help says "the open discovery parents" so no one reads it as an item's `parent` field. `discovery-parents` was the alternative: clearer alone, but longer than every other command, and the help already explains it. `list` keeps the field `issues`, as `ready` and `find` do. `supersede` names what Revision mode does. A generic `close <i> --reason not-planned --comment <text>` was the alternative: it would let a caller pick any reason and any comment, which no skill needs, and leave the `Superseded by` wording to each caller.

### 2. `parents` gives bodies; lets checks only the `Input:` line

`listParents` returns open issues with their bodies. It may return issues that are not parents. `policy.ts` keeps an issue only when its body has a line that matches `^[ \t]*(?:>[ \t]*)*Input:`: any `>` quote markers and spaces, then `Input:` at the start. The skills then match the `Input:` line to the input, and read the status and `Map:` lines, from `body`, as they do now.

One read serves four uses: *Locate the discovery* with an input and without one, *Add a second product*, and `lets-go`'s *Find the input's discovery*. That is D1's "one command that both skills run".

The alternatives were to have lets match the input (`parents --input <text>`) or to print parsed `input`, `status` and `map` fields. Matching would move a skill rule into lets: an issue input matches by `#<i>` or by URL, and the URL form is the provider's. Parsed fields would add three fields to the plugin-facing output for a parse the skills already make. Both can come later without breaking this command.

The `Input:` filter sits in lets, not in each adapter, so a plugin can return every open issue and still be right, and the GitHub adapter needs no search.

### 3. One `list` serves Phase 5, Revision mode and the stale-link check

The three `gh issue list --state all|closed` reads become one command whose entries hold the union of their fields. The stale-link check keeps its `grep` for the numbers the maps link, and keeps each that is the `key` of an entry whose `state` is `CLOSED`. The skill compares the two lists; it does not pipe into `jq`, which no install step provides.

`closedAs` replaces GitHub's `stateReason`, which a plugin would have to imitate. It has two values for a closed issue, `completed` and `not-planned`, because Revision mode needs only "shipped or not". GitHub's mapping: `COMPLETED` → `completed`; `NOT_PLANNED` and `DUPLICATE` → `not-planned`; a closed issue with no reason → `completed`; an open issue → null. A `--state` filter was the alternative; it would save bytes but add an option no read needs, against D5's "no flag".

### 4. The GitHub list reads walk `repository.issues`, not the search API

Both reads run one `gh api graphql --paginate --slurp` query over `repository(owner, name) { issues(first: 100, after: $endCursor, states: …, orderBy: { field: CREATED_AT, direction: ASC }) }`:

- `listParents`: `states: [OPEN]`, with `number title url body`.
- `listIssues`: `states: [OPEN, CLOSED]`, with `number title url state stateReason body assignees(first: 100) { totalCount nodes { login } } parent { number url }`.

A shared `issuePages(pages, what)` check, built like `threadOf`, fails with `backend-failed` unless every page holds the issue connection and a boolean `hasNextPage`, and the last says `false`. `listIssues` also fails when an issue's `assignees.totalCount` is larger than the logins read. The adapter sorts the result by number. The owner and name go with `-f`, as strings, as in `readThread`.

The search API was the alternative. `gh issue list --search` cannot show it read every match: it reports no total, and GitHub search returns at most 1,000 results. Search also lags: an issue created a moment before may be missing from it, so a parent Ingest just wrote could be missed and a second discovery started. `repository.issues` is exact and immediate. The cost is reading every open issue's body for `parents`, and every issue's body for `list`; for this repository that is 38 and 390 issues. [ADR-038](../../../docs/decisions/ADR-038-a-discovery-read-walks-every-issue-not-search.md) records this decision.

The two paged reads get their own timeout, `LIST_TIMEOUT_MS = 180_000`, three times a single read's, because `gh` reads every page inside one command. The output stays under the 64 MB default of `execFile`; past it, the read fails as `backend-failed`.

The stand-in `gh` matches the thread row by the prefix `api graphql --paginate --slurp`, which the new queries share. The stand-in must tell the three queries apart by the query text, such as a row whose answer function reads the `query=` argument, so a test fails when lets stops asking `gh` to read every page.

### 5. `supersede` composes the reason; the provider decides where it goes

`commands.ts` parses `<m>` with the provider's `parseKey`, as `--parent` is parsed: a text that is not a key is `not-found` before any backend command, and lets does not read `<m>`. It builds `Superseded by <label>: <text>` from the parsed label, so a plugin gets the same wording a GitHub user sees. `--reason` is checked as a usage error when it is empty or holds `\n` or `\r`, because the reason is one line of a comment.

`policy.ts`'s `supersede(adapter, key, reason)` calls `closeNotPlanned` and returns `closed`, or `failed` with `write: close` on `WriteFailed`, as `complete` does. The GitHub adapter reads `gh issue view <i> --json state`, returns when it is `CLOSED`, and otherwise runs one `gh issue close <i> --reason "not planned" --comment <reason>`, as the skill does today. A closed issue is left alone however it was closed (D4): a retry after a timeout must not write again, and Revision mode closes only open stories.

### 6. The three methods are required

`plugin.ts` adds `listParents` and `listIssues` to `READS` and `closeNotPlanned` to `WRITES`, so `checkedAdapter` refuses an adapter without them, as for every other required method (D3). The write wrapper's exception for `complete`, where an error with a plugin code is a failed read, extends to `closeNotPlanned`. New checks `PARENT` and `LISTED` build each entry from the declared fields, check keys as other keys are checked, and check that `closedAs` agrees with `state`. Optional methods were the alternative, as ADR-037 allows for what a backend lacks; every backend can list and close issues, so nothing qualifies (D3). ADR-037 still holds: this change adds no optional method.

### 7. The skills

- `lets-shape` *Locate the discovery*, items 1 and 6, and *Add a second product* run `lets backlog parents` and read each parent's `body` field. Phase 1 reads an issue input with `lets backlog item <i>`. Phase 5's *Read the backlog before you cut* and Revision mode run `lets backlog list`, and read the `state` field, the `closedAs` field, the `assignees` field and the `parent` field. Revision mode closes with `lets backlog supersede`.
- A read that returns the `error` field stops the run, with `error: no-backlog` sending the user to `lets-setup-backlog`. That is the rule *Check the backlog first* already gives for `lets backlog where`.
- `lets-go`'s `references/shape.md` step 1 runs `lets backlog parents`, and an error goes to *Backlog errors*. *Backlog errors* in `SKILL.md` no longer says that the parent query stays as `gh`.
- Each field the skills read is written as the CLAUDE.md *Fields a text reads* rule says, so `tests/contracts/fields.test.ts` checks it against the help.

## Risks / Trade-offs

- [`parents` reads every open issue's body, and `list` every issue's body; a repository with thousands of issues makes these reads slow and large] → Pages of 100, a 180-second timeout and the 64 MB output limit. Past either limit the command fails as `backend-failed`; it never returns a partial list. A display limit can come later as a flag (D5).
- [An `Input:` line written in another form, such as `**Input:**`, is not listed] → The template and every parent `lets-shape` writes use `> Input:`. The filter takes any number of `>` markers and spaces, which covers a quoted or nested quote.
- [`gh issue close --comment` posts the comment, then closes; when the close fails after the comment landed, a retry posts the comment again] → The same happens with today's skill command. The retry still closes the issue once, and the duplicate comment is visible and harmless.
- [Three more required methods make a plugin longer to write] → They are small, and the declaration file and the README say what each must return. A plugin may return every open issue from `listParents`.
- [The stand-in's shared `api graphql --paginate --slurp` prefix lets a thread row answer a list query, or the reverse] → The stand-in tells queries apart by their text, and each test asserts on the calls made.

## Migration & Rollback

N/A. No stored data changes shape. A plugin written against the unreleased contract of #386 must add the three methods; none has shipped. Rollback is a revert of the branch.
