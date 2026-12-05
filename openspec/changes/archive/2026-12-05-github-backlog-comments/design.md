## Context

- `lets backlog` (`lets/src/backlog/commands.ts`) runs every command through an `Adapter`. The GitHub adapter (`github.ts`) calls `gh`. A backlog provider plugin's adapter is wrapped by `checkedAdapter` in `plugin.ts`, which refuses an adapter that lacks any method and checks every result against the shapes in `lets/types/backlog-provider.d.ts`.
- The thread read lives today as a `gh api graphql` query in `skills/lets-shape/references/issue-comments.md`, which the skills page by hand with `$after`. `lets-go` reads the creation date with `gh issue view <i> --json createdAt`. `lets-shape` posts its reply with `gh issue comment <i> --body-file <file>`.
- The GitHub adapter already reads an issue's comments, in `claims`, over REST (`gh api repos/<repo>/issues/<i>/comments --paginate --slurp`). REST has no `lastEditedAt`, for the body or for a comment, and the watermark needs both. So the thread read must stay on GraphQL.
- The stand-in `gh` in `tests/backlog/github.ts` answers the Project lookup with a row that matches any call starting `api graphql`. A prefix row shadows every later row it matches, so it would answer the thread query too.
- `apiVersion` 1 has not shipped in a release yet. #380 and #381 will add more methods and commands to the same files.

## Goals / Non-Goals

**Goals:**

- Two commands, `lets backlog thread <i>` and `lets backlog comment <i> --body-file <file>`, backed by two optional adapter methods, `readThread` and `postComment`.
- A plugin with neither method keeps working for every other command, and the comment commands answer `error: unsupported` (D8, D10).
- The skills keep every comment rule; only the commands and the field names they read change (D2).

**Non-Goals:**

- No comment rule in lets: no labels, no read marker, no watermark (D2).
- No implementation for providers other than GitHub (D7).
- No change to `claims`, which keeps its REST read of the claim comments.
- No retry of a failed post, in lets or in the skills (D9).

## Test Seams

- **Primary test seam:** `lets backlog` run as a program, in `tests/backlog/`: against the stand-in `gh` for the GitHub adapter (a new `thread.test.ts` and `comment.test.ts`), and against the fake plugin of `tests/backlog/fixtures/fake-plugin.ts` for the plugin contract (`plugin.test.ts`).
- **The timed-out post:** `tests/lets/backlog/comment.test.ts`, with the fake `gh` of `tests/lets/backlog/fixtures/fake-gh.ts`, as `complete.test.ts` tests a timed-out close. Its `TIMED_OUT` answer reports a timeout at once. A stand-in that hangs would outlast the program harness's 30 seconds before the 60-second write deadline ends.
- **Existing seams reused:** `tests/backlog/help.test.ts` for the help text; `tests/contracts/fields.test.ts` and `tests/contracts/commands.test.ts`, which check every `lets backlog` command, field and value the skills name against `lets backlog --help`. The skills' prose has no runtime test; review checks it against the specs.

## Scrutiny Tier & Blast Radius

- **Tier:** high. The change adds to the backlog provider plugin contract, a contract outside authors write against, and adds an error value every skill must handle.
- **Blast radius:** `lets/src/backlog/` (`commands.ts`, `adapter.ts`, `github.ts`, `plugin.ts`), `lets/types/backlog-provider.d.ts`, the README's plugin section, and three skill files: `skills/lets-shape/references/issue-comments.md`, `skills/lets-shape/SKILL.md` and `skills/lets-go/SKILL.md`. No data changes shape.

## Decisions

### 1. Two commands: `thread` and `comment`

`lets backlog thread <i>` reads, and `lets backlog comment <i> --body-file <file>` posts. The names differ by more than a letter, so an agent cannot run one for the other. `comments` and `reply` were the alternatives: `comments` is one letter from `comment`, and `reply` names the `lets-shape` use, not what lets does, which is post any comment.

### 2. The creation time comes with the thread

D1 moves three `gh` calls. The thread read and the creation-time read become one command and one adapter method: `readThread` returns `createdAt` beside `lastEditedAt` and the comments. One GitHub query gives all three, and `lets-go` needs the creation date only right after it reads the thread, for the `Skipped shape` line. The alternatives were a third method and command, or a `created` field on `lets backlog item`. Each would add a backend call per run, and a third method a plugin author must write. The user's answer on the no-date line already assumed this shape.

### 3. Field names keep the reference's words

The result is `{ createdAt, lastEditedAt, comments: [{ url, author, bot, association, createdAt, lastEditedAt, body }] }`. `createdAt` and `lastEditedAt` keep the names the reference, the watermark rule and its specs already use. `author` is the login, flattened, and null for a deleted account. `bot` replaces GitHub's `__typename`, which means nothing outside GraphQL. `association` keeps GitHub's values (`OWNER`, `MEMBER`, `COLLABORATOR`, `NONE` and so on), because the `candidate` label tests them and D2 keeps that rule in the skills. The association decides whose reply marks a thread read (ADR-013), so it is a trust boundary. The declaration file tells a plugin to give `OWNER`, `MEMBER` or `COLLABORATOR` only to an author the team trusts as GitHub trusts a collaborator with write access: someone who may shape the backlog's items. An author who may only file items or comment, such as a reporter, gets `NONE`, and so does a deleted account. A provider-neutral flag, such as `member: true`, was the alternative. It would move part of the label rule into lets, against D2.

### 4. The two methods are optional, and go together

`Adapter` in the declaration file gains `readThread?(key): Promise<Thread>` and `postComment?(key, body): Promise<void>`. `apiVersion` stays 1 (D8). A plugin gives both or neither. `checkedAdapter` refuses, as `backend-failed`, an adapter that has one and not the other, or holds either name with a value that is not a function. The reason for the pair: a plugin that could read comments but not post the read marker would leave every comment unread for good, and `lets-go` would stop on that issue on every run. Allowing either alone was the alternative. This is a design choice the brainstorm did not record; the plan review can challenge it.

The declaration file and the README tell a plugin author to leave both out only when the backend keeps no comments. Without them, `lets-go` reads every issue as having no comments (D10), so it never stops on an unread one.

`checkedAdapter` returns an adapter without the methods the plugin left out. `commands.ts` checks for the method before it calls it, and throws `BacklogError('unsupported', …)`, whose message names the backlog provider by the value of `backlog.provider`, as other messages do, and the method. It checks after the adapter is built, so `create` runs, but before any adapter method runs. The decision to let a plugin leave out what its backend lacks, and to answer `unsupported`, gets a record in the ADR step: later stories (#380, #381, Beads) will meet the same choice.

### 5. `unsupported` is an error, not a failed write

`unsupported` joins `ErrorCode` in `adapter.ts` and the error list in the help text. It exits 1, like `not-found`: the backlog cannot answer, and nothing was tried. A failed write result was the alternative, but that means "a write was tried and may have landed", which is wrong here. A plugin cannot throw `unsupported`: it stays out of `PluginErrorCode`. lets alone decides it, from a missing method, so the value always means the same thing.

### 6. The GitHub thread read pages with `gh api graphql --paginate --slurp`

The adapter runs `gh api graphql --paginate --slurp -F owner=<owner> -F name=<name> -F number=<i> -f query=<THREAD_QUERY>`. The query takes `$endCursor`, which `gh` needs to page a GraphQL query, and asks for `issue { createdAt lastEditedAt comments(first: 100, after: $endCursor) { pageInfo { hasNextPage endCursor } nodes { url author { __typename login } authorAssociation createdAt lastEditedAt body } } }`. `--slurp` gives a list of pages, as `claims` reads REST pages. The adapter takes `createdAt` and `lastEditedAt` from the first page, and the comments of every page in order. It fails as `backend-failed` when the answer is not a list of at least one page, when a page lacks the issue or a boolean `pageInfo.hasNextPage`, or when the last page does not say `hasNextPage: false`: it cannot show then that it read every comment. A loop in TypeScript with `$after` was the alternative. It is more code for what `gh` already does.

A missing issue makes GraphQL answer "Could not resolve to an Issue", which the adapter's existing `NOT_FOUND` pattern turns into `not-found`.

### 7. The GitHub post sends the body on standard input

`postComment` runs `gh issue comment <i> --body-file -`, with the body on standard input, as `createIssue` and `editIssue` do. The body never meets the length limit of one argument, and no shell reads it. It throws `WriteFailed`, and `TIMED_OUT_WRITE` on a timeout. `commands.ts` maps that to `{ result: failed, write: comment, message }`, like `add`. It reads `--body-file` with the existing `bodyFile` parser, so a file lets cannot read is a usage error before any backend command.

Before it posts, `comment` reads the item with `readItem`, as `add` and `edit` do. A key that names no issue then returns `not-found`, and nothing is posted. A post that fails after that read is a failed write, even when the issue was deleted in between.

### 8. The stand-in narrows the lookup row

`lookup()` in `tests/backlog/github.ts` matches on `api graphql -F owner={owner} -F name={repo}`, the lookup's own first arguments, instead of `api graphql` alone. The thread query passes the owner and name as values, not as `{owner}` placeholders, so the two never share a prefix. A `thread()` row helper answers the thread query by prefix with pages a test gives. It matches only a call that holds `--paginate` and `--slurp` and a query that takes `$endCursor`, so a test fails when the adapter stops asking `gh` to page. The stand-in issue in `tests/backlog/issue.ts` records a `gh issue comment` post with its standard input, so a test can read what was posted.

### 9. The skills read `unsupported` as no comments

- `issue-comments.md`, *Fetch the thread*: run `lets backlog thread <i>`, which reads every page itself. Read the `comments` field and the issue's `lastEditedAt` field. On `error: unsupported`, the backlog keeps no comments: show no list, ask nothing, post no reply. On any other error, show the `message` field and stop, and follow the calling skill's rule for backlog errors where it has one. `lets-brainstorm` has no such rule, so it shows the message and stops. *Label each comment* reads the `association` field, the `bot` field and the `author` field, with a null `author` shown as `ghost`. *Reply* posts with `lets backlog comment <i> --body-file <file>`. On `result: failed`, say the reply failed, show the `message` field, say the reply may have landed, run nothing again, and stop (D9).
- `lets-shape/SKILL.md`: its two reply steps run `lets backlog comment <i> --body-file <file>`.
- `lets-go/SKILL.md`: *Backlog errors* lists only the parent query as a read that stays as `gh`, and names the `unsupported` exception. *Confirm the packet* reads the thread through the reference. The `Skipped shape` section takes `<date>` from the `lastEditedAt` field, else the `createdAt` field, of the same result, and prints `Skipped shape: #<i>'s packet is complete; the backlog gives no edit date.` after `error: unsupported`.
- `lets-brainstorm/SKILL.md` is unchanged (D5): it reads the thread as the reference says.

Each field the skills read gets its own code span and the word field, so `tests/contracts/fields.test.ts` checks it against the help.

## Risks / Trade-offs

- [A plugin's backend has roles that are not GitHub's associations] → The declaration file says which value to give. A wrong mapping labels a maintainer's comment `outside`, which only shows the user more, never less: every unread comment stops `lets-go` whoever wrote it.
- [`gh api graphql --paginate` needs a recent `gh`] → `claims` already relies on `--paginate --slurp`, so the minimum `gh` does not move.
- [A comment is posted while the pages are read] → Comments come oldest first, so a new one lands on the last page, and the cursor reaches it. A comment the read misses is newer than every one it returned, and the next fetch finds it, as the skills already fetch again before they reply.
- [A plugin with only one comment method now fails every command] → No plugin with comments exists, and `apiVersion` 1 has not shipped. The message names the missing method.
- [#380 and #381 edit `commands.ts`, the help text and *Backlog errors* in `lets-go`] → Keep each edit local to the lines this change needs. Whichever pull request merges second rebases on the first.

## Migration & Rollback

N/A for data. A plugin written against the declaration file before this change still loads: both new methods are optional. Rollback is a revert of the change's commits; the skills then need the old `gh` calls back, which the revert restores.
