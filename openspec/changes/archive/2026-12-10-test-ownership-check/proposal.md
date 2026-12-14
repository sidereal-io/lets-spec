## Why

Since #374, a test writer commits a change's failing tests before the
builder writes the code, and the builder must not edit them. Nothing
checks that rule today. A builder that weakens or skips a test to make it
pass goes unnoticed unless a reviewer reads the diff closely. This change
makes the rule visible to the user before they merge.

## What Changes

- **New command `lets go test-ownership`.** It reads the branch's commits
  since its base and prints one JSON line:
  - the test commits: each commit whose trailer block holds
    `Lets-Step: test`, with its `Co-Authored-By` values shown only as
    information (D1);
  - the test writer's files: every file a test commit added or changed
    (D2);
  - the flagged commits: each later commit without that trailer that
    changes one of those files, with the commit and the files (D2).

  It reads no schema name and needs no code review (D4).
- **`lets-review-build` runs the check on every flow** before it finishes
  the change. It writes the result to a `## Test ownership` section of
  the pull request body (D6). For each flagged commit it names the
  commit and the files, and says what the diff shows, such as only the
  builder's own new tests, or a change that the Deviations Ledger
  records as the user's (D3). It changes no test and does not stop. The
  user decides before merging (D3).
- With no test commit on the branch, the section says that no test
  commit was found, so no commit was checked (D5).

Not in scope: blocking a push or a commit, and changes to the code
review, its findings or `lets-review-pr`.

## Capabilities

### New Capabilities

- `test-ownership`: the `lets go test-ownership` command, which finds the
  test writer's commits and files and the later commits that change
  them, and the `## Test ownership` section that `lets-review-build`
  writes from it on every flow.

### Modified Capabilities

None. The code review that `delegate-review` describes is unchanged:
the check runs beside it, not inside it.

## Impact

- `lets/src/go/`: a new module for the command, reusing the
  `Lets-Step` trailer constants and trailer reading of `records.ts`.
- `lets/src/main.ts`: the new `go` subcommand and its help.
- `skills/lets-review-build/SKILL.md`: a new step in *Finish the
  change*, and a section on writing `## Test ownership`.
- `tests/go/`: black-box tests of the command in a temporary git
  repository. The contract tests already check that a skill names only
  real `lets` commands and flags.
- `README.md`: the `tests/go/` row of the layout table names the new
  command's tests.
