## Context

- The test step (#374) ends with one commit whose trailer block holds
  `Lets-Step: test`. `lets/src/go/records.ts` exports the key and value
  as `STEP_TRAILER_KEY` and `TEST_TRAILER_VALUE`, and reads trailers with
  `git log --format=%(trailers:key=Lets-Step,valueonly,unfold,...)`, so
  only the trailer block counts and the key matches in any case.
- `lets go records <name>` is the model for a read-only `lets go`
  command: a module in `lets/src/go/`, wired in `lets/src/main.ts` with
  its help text, run inside `guarded`, which maps `UsageError` to exit 2
  and `SpawnError` to exit 4. Its flags are optional to commander and
  checked in `run`, so a missing flag exits 2, not commander's 1.
- `lets-review-build` reaches *Finish the change* on every flow: on
  `lets-standard` after the code review, on any other schema straight
  from *Start*. Its *Find the author* section already defines `<base>`.
- The skill writes the `## Code review` section by replacing the span
  from its heading to the next `## ` heading. The new section follows the
  same rule.

## Goals / Non-Goals

**Goals:**

- One deterministic read that finds the test commits, the test
  writer's files and the flagged commits, so the agent applies no git
  rule of its own.
- A `## Test ownership` section on every pull request that review build
  finishes, whatever the schema.

**Non-Goals:**

- Blocking a commit or a push, or any hook.
- Judging a flagged commit. The agent describes the diff; the user
  decides.
- Changing the code review, its findings, its *Check an earlier review*
  rules, or `lets go records`.

## Test Seams

- **Primary test seam:** `lets go test-ownership` run as a program in a
  temporary git repository, as `tests/go/records.test.ts` runs `lets go
  records`. A new file `tests/go/test-ownership.test.ts` builds commits
  with the trailers each scenario names and asserts the JSON line, the
  stderr and the exit code. It builds the trailer from
  `STEP_TRAILER_KEY` and `TEST_TRAILER_VALUE`, never from typed text.
- **Existing seams reused:** `tests/support/lets.ts` (`runLets`, `git`,
  `tempDir`); `tests/contracts/commands.test.ts`, which already fails
  when a skill names a `lets` command or flag that `--help` does not
  list. The review build requirements are instructions to an agent; the
  contract test covers the command the skill names, and plan and code
  review cover the rest.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** a new read-only `lets go` subcommand, the `go` help,
  and one skill, `lets-review-build`. No existing command's output
  changes. Every flow's review build gains one step and one section in
  the pull request body.

## Decisions

### A command, not git steps in the skill

`lets go test-ownership --base <base>` does the whole read. The
alternative was a few `git log` and `git diff-tree` lines in the skill.
That would leave the agent to apply trailer parsing, ancestry and
rename rules by hand, and the rules could not be tested. A command can
be tested black-box, and the test writer can write those tests from the
specs.

### Read the trailer as `lets go records` does

The module imports `STEP_TRAILER_KEY` and `TEST_TRAILER_VALUE` from
`records.ts` and reads trailers with the same `%(trailers:...)` format,
so both commands agree on what a test commit is. One `git log` lists
the range:

```text
git log --no-merges --reverse --topo-order
  --format=%H%x00%h%x00%s%x00<Lets-Step values>%x00<Co-Authored-By values>
  <base>..HEAD
```

Each trailer list uses the unit separator, as `records.ts` does. One
line is one commit: `%s` and unfolded trailers hold no newline, and the
NUL between fields never appears in a commit message.

### Files from `diff-tree --no-renames`

For each commit, `git diff-tree -r --root --no-commit-id --name-status
--no-renames -z <oid>` lists its paths. A test commit owns the paths
with status `A` or `M`. Any path a later commit lists, under any status,
counts as a change. `--no-renames` turns a rename into a delete of the
old path and an add of the new one, so renaming a test file away is
caught on its old path.

### Ancestry decides "later"

A non-test commit is checked against the paths of the test commits that
are its ancestors (`git merge-base --is-ancestor`). On a linear branch
this is the order of the log; on a branch with merged side lines it
keeps a commit from being flagged for a test commit it never saw. The
command runs the ancestry check only when a commit's paths meet some
test commit's paths, so a typical branch makes few extra git calls.

### Validate `--base` before any read

`run` throws `UsageError` (exit 2) when `--base` is missing, starts with
`-`, or `git rev-parse --verify --quiet <base>^{commit}` fails. So a
value such as `--all` never reaches `git log` as an option. A failure of
any other git command is a `SpawnError` (exit 4).

### Run the check as the first step of *Finish the change*

Every route through `lets-review-build` that finishes a change passes
through *Finish the change*, so a new first step there runs on every
flow with no schema test (D4). It comes before `operationGuidance`,
verify and archive, so a failed command stops the step before anything
is archived.

### The section's form

Review build reads the body with `gh pr view --json body` just before it
writes, and writes it back with `gh pr edit --body-file`, as for
`## Code review`. The section holds:

```text
## Test ownership

Checked: <base> <base-sha>..<head-sha>

Test commits:
- <commit> <subject> (Co-Authored-By: <values, or none>)

Flagged commits:
- <commit> <subject>: <files>. <one sentence on what the diff shows>.
```

With no flagged commit, the *Flagged commits* list is replaced by the
line `No later commit changed the test writer's files.` With no test
commit, the whole body of the section after the `Checked:` line is the
line `No test commit found, so no commit was checked.` The `Checked:`
line tells the user which range the result covers, as `Reviewed:` does
for the code review.

For the sentence, the agent reads `git show <commit> -- <files>` and
the Deviations Ledger in the change's `tasks.md`. It describes what it
sees, for example "adds two new tests and changes none of the test
writer's", or "loosens the assertion in `exports CSV`; the Deviations
Ledger records no decision for it". It gives no verdict and makes no
fix.

## Risks / Trade-offs

- [A builder's own new test in a shared file is flagged (D2)] → The
  sentence on the diff says so, and the user reads one line per false
  flag.
- [A merge commit that resolves a conflict in a test file is left out]
  → Branches in this workflow rebase rather than merge; the help says
  merges are left out, so the user knows the limit.
- [A test commit from before a later contracts round still counts] →
  ADR-046 ties the test step's record in `lets go records` to the
  newest contracts commit, because that record decides whether the
  step must run again. Ownership is a different question: the old
  tests were still written by the test writer, and a builder's edit to
  one that a newer test commit left in place is what the user must
  see. Counting it costs at most one line per flag; leaving it out
  would hide the edit.
- [A builder could add `Lets-Step: test` to its own commit to hide an
  edit] → Out of scope: the check catches a mistake, not an attacker.
  The `Co-Authored-By` values beside each test commit let the user spot
  a second test commit from the builder's session.
- [The agent's sentence misdescribes a diff] → The section names the
  commit and the files, so the user can read the diff themselves.

## Migration & Rollback

N/A. The command is new and read-only. Reverting the change removes the
command and the skill step; pull requests that already hold a
`## Test ownership` section keep it as text.
