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
- A parent is recognised today by a line in its body: the template writes `> Discovery status: …`, `> Input: …` and `> Map: …` as an opening quote block. An ordinary issue can hold a line starting `Input:`, such as a bug report's reproduction, and *Add a second product* would then write a `Map:` line into it (round-1 plan review; D8).
- This repository's open parents, #52, #65, #263, #352 and #370, each start with that quote block and carry no label. The repository has no `lets-shape-discovery` label.
- The GitHub adapter already reads a paged GraphQL query whole: `readThread` runs `gh api graphql --paginate --slurp` and `threadOf` fails unless every page says whether another follows and the last says `hasNextPage: false`.
- `complete`'s GitHub close (`github.ts`) reads `gh issue view <i> --json state` and closes unless the state is `CLOSED`; the read helper accepts any JSON, so `{}` would reach the close.
- `apiVersion` 1 has not shipped in a release (#386 merged after v0.10.0), so adding required methods breaks no released plugin (D3).
- This repository has 390 issues and 38 open ones. Its `gh issue list --state all --limit 500` read prints about 705 KB, more than an agent's command tool shows.

## Goals / Non-Goals

**Goals:**

- The discovery-parent mark, set by `create --discovery-parent` and `edit <i> --discovery-parent`, decides what a discovery parent is (D8).
- Four commands, `lets backlog parents`, `lets backlog unmarked`, `lets backlog list` and `lets backlog supersede`, backed by four required adapter methods: `listParents`, `listIssues`, `markDiscoveryParent` and `closeNotPlanned`, and the GitHub adapter's own `listUnmarked`.
- The list reads are whole or fail, with no issue limit (D5).
- `lets-shape` and `lets-go` hold no `gh issue` command afterwards, and never read, ask about or act on an unmarked issue: only `lets-setup-backlog`'s check offers to mark one, and only with the user's yes (D14).

**Non-Goals:**

- lets does not match an `Input:` line to an input, and does not read the status or `Map:` line. The skills keep those rules (D1).
- No display limit or filter flag on either list (D5).
- No command removes the mark.
- No implementation for providers other than GitHub.
- No change to `find`, `ready` or `item`; Ingest reuses `item` (D2).

## Test Seams

- **Primary test seam:** `lets backlog` run as a program in `tests/backlog/`: against the stand-in `gh` of `tests/backlog/github.ts` for the GitHub adapter (new `parents.test.ts`, `unmarked.test.ts`, `list.test.ts`, `supersede.test.ts` and `mark.test.ts`, and the existing create and edit tests), and against the fake plugin of `tests/backlog/fixtures/fake-plugin.ts` for the plugin contract (`plugin.test.ts`).
- **The timed-out close:** `tests/lets/backlog/supersede.test.ts`, with the fake `gh` of `tests/lets/backlog/fixtures/fake-gh.ts` and its `TIMED_OUT` answer, as `complete.test.ts` tests a timed-out close.
- **Existing seams reused:** `tests/backlog/help.test.ts` for the help text; `tests/contracts/fields.test.ts` and `tests/contracts/commands.test.ts`, which check every `lets backlog` command, field and value the skills name against `lets backlog --help`; `tests/contracts/gh.test.ts`, which checks each `gh` command a text names. The skills' prose, `lets-go`'s fixed lines included, has no runtime test: review checks it against the specs, and the live run (D7) exercises the marked parent, the lookup and the resume.

## Scrutiny Tier & Blast Radius

- **Tier:** high. The change adds four required methods to the backlog provider plugin contract, which outside authors write against, changes what makes an issue a discovery parent, and replaces the reads that decide whether a discovery already exists. A wrong parent list starts a second discovery for one input, or rewrites an issue that is not a parent.
- **Blast radius:** `lets/src/backlog/` (`commands.ts`, `policy.ts`, `github.ts`, `plugin.ts`), `lets/types/backlog-provider.d.ts`, the README's plugin section, the glossary, four skill files (`skills/lets-shape/SKILL.md`, `skills/lets-go/references/shape.md`, `skills/lets-go/SKILL.md` and `skills/lets-setup-backlog/SKILL.md`), and a `lets-shape-discovery` label on five issues of this repository. No stored file changes shape.

## Decisions

### 1. Four commands: `parents`, `unmarked`, `list` and `supersede`

- `lets backlog parents` → `{ parents: [{ key, label, title, url, body }] }`.
- `lets backlog unmarked` → `{ unmarked: [{ key, label, title, url, body }] }`.
- `lets backlog list [--page <n>]` → `{ page, pages, total, issues: [{ key, label, title, url, state, closedAs, assignees, parent }] }`, where `parent` is `{ key, label }` or null, at most 100 issues a page.
- `lets backlog list --match <term> [--match <term>]` → `{ issues: [{ key, label, title, state, matches }] }`, every issue whose body holds a term, unpaged.
- `lets backlog supersede <i> --by <m> --reason <text>` → `{ result: closed } | { result: failed, write: close, message }`.

`parents` takes its name from the glossary's *discovery parent*; the help says "the open discovery parents" so no one reads it as an item's `parent` field. `discovery-parents` was the alternative: clearer alone, but longer than every other command, and the help already explains it. `unmarked` names what it lists, and stays apart from `parents` so that only `lets-setup-backlog` pays for its walk (D14). `list` keeps the field `issues`, as `ready` and `find` do. `supersede` names what Revision mode does. A generic `close <i> --reason not-planned --comment <text>` was the alternative: it would let a caller pick any reason and any comment, which no skill needs, and leave the `Superseded by` wording to each caller.

### 2. A parent is an item with the discovery-parent mark

The user chose a structured mark over any text rule (D8). [ADR-039](../../../docs/decisions/ADR-039-a-discovery-parent-carries-a-mark-its-provider-stores.md) records this decision.

- **The option.** `create` and `edit` take `--discovery-parent`. `shapeIssue` in `policy.ts` gains `discoveryParent?: boolean` in `Shaping` and a write named `discovery-parent`, placed right after the issue's create or edit and before the backlog add, so a parent that stops on a later failed write is already found by the next run, whose Resume mode or Finalize then finishes its setup (decision 8). A `create` that finds its issue makes no mark write: the found issue may be an older parent the user declined to mark, or an unrelated issue with the same title, and only `lets-shape` can tell, from its `Input:` line. `lets-shape` marks its own found parent with `edit` (decision 8). The adapter method writes nothing for an item that carries the mark. `ShapeWrite` gains `discovery-parent`, and the help lists it among the `write` values of `create` and `edit`. `edit`'s "give at least one option" check counts it.
- **The adapter method.** `markDiscoveryParent(key)` is required. It is not a `CreatePart`: every backend can add a label after the create, and keeping it separate keeps the create's contract as it is.
- **GitHub.** The mark is the label `lets-shape-discovery`; the `lets-shape-` prefix names the tool and the skill that own it, uses hyphens only, so no search syntax or `key:value` reader misreads it, and later labels of lets-shape follow the `lets-shape-<thing>` pattern (D15). `markDiscoveryParent` reads `gh issue view <i> --json labels`, and returns with no write when `lets-shape-discovery` is there. Otherwise it reads `gh api repos/<owner>/<name>/labels/shape-discovery`. On `HTTP 404` it runs `gh label create shape-discovery --description 'Discovery parent: lets-shape keeps a discovery run here' --color <fixed>`, without `--force`, so a label that exists keeps its color and description; a create that fails because the label exists counts as done, since another run made it first. Then it runs `gh issue edit <i> --add-label shape-discovery`. Reads use the read timeout and writes the write timeout. Any failure, of a read or a write, is `WriteFailed`, which lets reports as `write: discovery-parent`: to the caller the mark is one write.
- **The read.** `parents` returns only marked open items. On GitHub it reads them with the label filter of decision 5. The `Input:` body filter of the earlier plan does not exist; lets keeps every entry the provider gives.

### 3. `unmarked`: older GitHub parents, read-only, offered only by setup

Parents written before the mark have no label. `lets backlog unmarked` lists them, so `lets-setup-backlog`'s check can offer to mark them; nothing acts on one without the user's yes (D14).

- **The rule.** An open issue without the `lets-shape-discovery` label is unmarked when its opening quote block holds an `Input:` line. The opening quote block is the run of lines at the start of the body, after blank lines, that each begin with `>`. An `Input:` line there is one that matches `^>[ \t>]*Input:`. The rule lives in `github.ts`, as GitHub's own compatibility, not in `policy.ts`: no plugin has older parents. It matches the five parents of this repository, and does not match a bug report whose `Input:` line sits in its text or a fenced block.
- **The plumbing.** The plugin contract has no unmarked method. lets's internal adapter type keeps an optional `listUnmarked?(): Promise<Parent[]>` that only the GitHub adapter has; `checkedAdapter` builds a plugin's adapter without it, so `commands.ts` prints `unmarked: []` for a plugin. The GitHub adapter walks every open issue for it, as decision 5 says.
- **The question.** Only `lets-setup-backlog`'s *Check* asks it, after the field check: `Mark these open issues as discovery parents: <list>?`, where `<list>` is each entry's label and title, in order, separated by `; `. It is a confirmation question with no recommendation. On a yes, the check runs `lets backlog edit <i> --discovery-parent` for each entry, then `lets backlog unmarked` again. `lets-shape` and `lets-go` read `parents` only, ask nothing about older parents, and keep no branch for a declined one. The earlier plan asked in all three skills; the user found the branches it needed in `lets-shape` and `lets-go` too heavy for a one-time move (D14).
- **This repository.** Task 6.1 marked #52, #65, #263, #352 and #370 with the earlier name; task 7.6 renames the label, which keeps it on those issues.

### 4. One `list` serves Phase 5, Revision mode and the stale-link check; the skill reads it from a file

The three `gh issue list --state all|closed` reads become one command whose entries hold the union of their fields.

`closedAs` replaces GitHub's `stateReason`, which a plugin would have to imitate. It has two values for a closed issue, `completed` and `not-planned`, because Revision mode needs only "shipped or not". GitHub's mapping: `COMPLETED` → `completed`; `NOT_PLANNED` and `DUPLICATE` → `not-planned`; a closed issue with no reason → `completed`; an open issue → null. A `--state` filter was the alternative; it would save bytes but add an option no read needs, against D5's "no flag".

`list` prints no bodies (D16). With `--page <n>`, 1 when left out, it prints one page of at most 100 issues, ordered by number, with `page`, `pages` and `total`; a page past the last is a usage error, and a repository with no issues has one empty page. With `--match <term>`, which can repeat, it prints every issue whose body holds one of the terms, compared without case, and names the terms each holds in `matches`; an empty term, and `--match` with `--page`, are usage errors. lets reads the whole backlog once per command either way, so a page or a match is cut from a whole read, never from a partial one. `lets-shape` reads every page before it acts on them, runs `--match` with the new work's key terms, such as paths, command names and nouns from its scope, and reads each match in full with `lets backlog item <key>`. At 390 issues a page is about 20 KB, which an agent's command tool shows whole, so the skill needs no saved file and no script. The earlier plan saved the whole output to `.workspace/` and read it with two `node -e` scripts; the user found that block too heavy for a skill, and the paging and the search belong in lets (D16). `parents` needs neither: it lists only the marked open parents, a handful here.

The stale-link check compares link targets, not numbers. The skill counts a link target in the maps stale when it equals the `url` field of an issue whose `state` field is `CLOSED`, with no prefix filter: a plugin's item URLs need not sit under its `issuesUrl` field. That holds for any link whose target is an item's returned URL (ADR-025), where the old `issues/<n>` number did not. Finalize still writes a stage's link as `[#<n>](<issuesUrl>/<n>)`, the main spec's rule (`openspec/specs/shape-backlog-writes/spec.md`, *A discovery map links issues through the issues page lets backlog names*); on GitHub that equals the `url` field. A plugin whose item URLs sit outside `issuesUrl` needs that rule changed, which belongs with the other providers' stories (#139, #141, #144), not here. The thread rule's `issues/<n>` links and `lets go shape-name --issue`'s URL rule come from earlier changes and stay out of scope.

### 5. The GitHub list reads walk `repository.issues`, not the search API

The three reads each run one `gh api graphql --paginate --slurp` query over `repository(owner, name) { issues(first: 100, after: $endCursor, states: …, orderBy: { field: CREATED_AT, direction: ASC }) }`:

- `listParents`: `states: [OPEN]` and `labels: ["lets-shape-discovery"]`, with `number title url body`. The label filter is part of the issue list itself, not of search: it has no result cap and no index lag (D13);
- `listUnmarked`: `states: [OPEN]`, with `number title url body labels(first: 100) { totalCount nodes { name } }`, every open issue;
- `listIssues`: `states: [OPEN, CLOSED]`, with `number title url state stateReason body assignees(first: 100) { totalCount nodes { login } } parent { number url }`.

A shared `issuePages(pages, what)` check, built like `threadOf`, fails with `backend-failed` unless every page holds the issue connection and a boolean `hasNextPage`, and the last says `false`. A read fails when an issue's `labels.totalCount` or `assignees.totalCount` is larger than the names read. The adapter sorts each result by number. The owner and name go with `-f`, as strings, as in `readThread`.

The search API was the alternative. `gh issue list --search` cannot show it read every match: it reports no total, and GitHub search returns at most 1,000 results. Search also lags: an issue created a moment before may be missing from it, so a parent Ingest just wrote could be missed and a second discovery started. `repository.issues` is exact and immediate, and its `labels:` filter serves the marked parents alone, so `parents`, which every `lets-shape` and `lets-go` run makes, reads only the parents. The earlier plan walked every open body for `parents` too, because `unmarked` rode on the same read; it now has its own command (D13, D14). The cost left is every open issue's body for `unmarked`, which only setup runs, and every issue's body for `list`; for this repository that is 38 and 390 issues. [ADR-038](../../../docs/decisions/ADR-038-a-discovery-read-walks-every-issue-not-search.md) records this decision. An issue whose state or label changes during the walk is read as it was when its page was read; no read sees a change made after it.

The paged reads get their own timeout, `LIST_TIMEOUT_MS = 180_000`, three times a single read's, because `gh` reads every page inside one command. The output stays under the 64 MB default of `execFile`; past it, the read fails as `backend-failed`.

The stand-in `gh` matches the thread row by the prefix `api graphql --paginate --slurp`, which the new queries share. The stand-in must tell the queries apart by the query text, such as a row whose answer function reads the `query=` argument, so a test fails when lets stops asking `gh` to read every page.

### 6. `supersede` composes the reason; only an open state reaches the close

`commands.ts` parses `<m>` with the provider's `parseKey`, as `--parent` is parsed: a text that is not a key is `not-found` before any backend command, and lets does not read `<m>`. It builds `Superseded by <label>: <text>` from the parsed label, so a plugin gets the same wording a GitHub user sees. `--reason` is checked as a usage error when it is empty or holds `\n` or `\r`, because the reason is one line of a comment.

`policy.ts`'s `supersede(adapter, key, reason)` calls `closeNotPlanned` and returns `closed`, or `failed` with `write: close` on `WriteFailed`, as `complete` does. The GitHub adapter reads `gh issue view <i> --json state`. `CLOSED` returns with no write; `OPEN` runs one `gh issue close <i> --reason "not planned" --comment <reason>`, as the skill does today; any other value, `{}` included, throws `BacklogError('backend-failed')`, a failed read, with no write. A closed issue is left alone however it was closed (D4): a retry after a timeout must not write again, and Revision mode closes only open stories. `complete` keeps its own check; tightening it is outside this change.

### 7. The four methods are required

`plugin.ts` adds `listParents` and `listIssues` to `READS` and `markDiscoveryParent` and `closeNotPlanned` to `WRITES`, so `checkedAdapter` refuses an adapter without them, as for every other required method (D3, D8). The write wrapper's exception for `complete`, where an error with a plugin code is a failed read, extends to `closeNotPlanned`; `markDiscoveryParent` is a plain write. New checks `PARENT` and `LISTED` build each entry from the declared fields, check keys as other keys are checked, and check that `closedAs` agrees with `state`. Optional methods were the alternative, as ADR-037 allows for what a backend lacks; every backend can list, label or tag, and close issues, so nothing qualifies. ADR-037 still holds: this change adds no optional plugin method.

### 8. The skills

- `lets-shape` *Locate the discovery*, items 1 and 6, and *Add a second product* run `lets backlog parents`, and read each entry's `body` field from the `parents` field. They ask no question about older parents. *Add a second product* reads the parents before its question, names them in it, and reads them again after the yes, asking again when they changed. Phase 1 reads an issue input with `lets backlog item <i>`, creates the parent with `--discovery-parent`, and passes `--discovery-parent` on the empty epic's edit. Phase 1 creates the run's map, when it is missing, before it writes the parent, so a parent whose later writes failed still names a map that exists. When `create` returns `result: found`, Phase 1 reads the issue with `lets backlog item <key>`. When its `state` field is `OPEN` and its `Input:` line names this input, it marks it with `lets backlog edit <key> --discovery-parent` and writes the confirmed body when it differs; otherwise it names the issue, says `create` gave it Kind Epic, and asks for another capability name (D10). Resume mode and Finalize read `lets backlog item <parent>` first and run `lets backlog edit <parent> --kind Epic` when the `kind` field is not `Epic`, except on the one story Phase 5 made (D11). Phase 5 and Revision mode read every page of `lets backlog list --page <n>` and the matches of `--match`, as decision 4 says, and read the `state` field, the `closedAs` field, the `assignees` field, the `parent` field and the `url` field. Revision mode closes with `lets backlog supersede`; `result: failed` stops with the `write` field and the `message` field, and an `error` field stops with the `message` field.
- A read that returns the `error` field stops the run, with `error: no-backlog` sending the user to `lets-setup-backlog`. That is the rule *Check the backlog first* already gives for `lets backlog where`.
- `lets-go`'s `references/shape.md` step 1 runs `lets backlog parents`, and sends an `error` field to *Backlog errors*. It asks nothing about older parents. *Backlog errors* in `SKILL.md` no longer says that the parent query stays as `gh`.
- `lets-setup-backlog`'s *Check* runs `lets backlog unmarked` after the field check, and offers the marking, as decision 3 says.
- Each field the skills read is written as the CLAUDE.md *Fields a text reads* rule says, so `tests/contracts/fields.test.ts` checks it against the help.

## Risks / Trade-offs

- [`unmarked` reads every open issue's body, and `list` every issue's body; a repository with thousands of issues makes these reads slow and large. `parents` reads only the labeled issues] → Pages of 100, a 180-second timeout and the 64 MB output limit. Past either limit the command fails as `backend-failed`; it never returns a partial list. A display limit can come later as a flag (D5).
- [A parent whose label someone removes is no longer found, and a run on its input starts a second discovery] → The label is visible on the issue, and its description says what it does. `lets backlog edit <i> --discovery-parent` puts it back.
- [A repository that already uses a `lets-shape-discovery` label for something else gets those issues listed as parents] → Unlikely: the name is namespaced (D15), and lets never changes a label that exists. The parents are matched by their `Input:` line before any resume, and *Add a second product* names every parent in its question before the yes, so a wrong one is seen before any write.
- [A `create` that finds an issue with exactly the parent's title gives it Kind Epic and puts it on the Project before `lets-shape` reads its `Input:` line, as it does today] → It no longer marks it (D10). When the found issue's `Input:` line does not name this input, `lets-shape` tells the user that `create` gave it Kind Epic, and asks for another capability name.
- [A marked parent whose Project add or Kind write failed is found and resumed by a later run, which skips the `create` retry] → Resume mode and Finalize read `lets backlog item <parent>` and set Kind Epic first, which also puts the issue on the Project (D11).
- [Until someone runs `lets-setup-backlog`'s check and says yes, an older parent is not found, so a run on its input can start a second discovery] → Older parents exist only in repositories that used discovery before this change; the release notes say to run the check once. This repository's parents are marked by this change.
- [The opening-quote-block rule is still a text rule] → It only proposes issues to the user, never acts on one, and exists on GitHub only.
- [`gh issue close --comment` posts the comment, then closes; when the close fails after the comment landed, a retry posts the comment again] → The same happens with today's skill command. The retry still closes the issue once, and the duplicate comment is visible and harmless.
- [Four more required methods make a plugin longer to write] → They are small, and the declaration file and the README say what each must return.
- [The stand-in's shared `api graphql --paginate --slurp` prefix lets a thread row answer a list query, or the reverse] → The stand-in tells queries apart by their text, and each test asserts on the calls made.

## Migration & Rollback

The five open parents of this repository get the `lets-shape-discovery` label (tasks 6.1 and 7.6). Other repositories migrate when `lets-setup-backlog`'s check finds `unmarked` issues and the user says yes. No file changes shape. A plugin written against the unreleased contract of #386 must add the four methods; none has shipped. Rollback is a revert of the branch; the labels can stay, since nothing but this change reads them.
