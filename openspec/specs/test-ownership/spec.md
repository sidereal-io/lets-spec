# test-ownership Specification

## Purpose
Shows the user, before they merge, each commit that changed a file the
test writer wrote without being a test commit itself, so the rule can
be checked that the builder changes a test writer's test only as the
user's answer to its question says.

## Requirements

### Requirement: lets go test-ownership prints the test writer's commits and files
`lets go test-ownership --base <base>` SHALL read the commits that are reachable from `HEAD` and not from `<base>`, leaving out merge commits, and SHALL print one JSON line to stdout: an object with the keys `test-commits`, `files` and `flagged`, in this order.

A commit is a **test commit** when its trailers hold `Lets-Step: test`, read as `lets go records` reads that trailer: from the message's trailer block only, matching the key in any case, and with the value exactly `test`. The command SHALL not use the `Co-Authored-By` family to decide. Every test commit in the range SHALL count, including one that a later commit carrying `Lets-Step: build-contracts` follows: unlike `lets go records`, the command does not tie a test commit to the contracts round.

- `test-commits` SHALL list each test commit, oldest first, as an object with `commit`, its short hash; `subject`, its subject line; and `co-authored-by`, the list of its `Co-Authored-By` trailer values in the order the message holds them, or an empty list.
- `files` SHALL list, sorted and without repeats, every path that a test commit added or modified. A path a test commit only deleted SHALL not be listed.

The command SHALL read no schema name, no change folder and no pull request, and SHALL print the same output whatever the flow's schema.

#### Scenario: One test commit
- **WHEN** the range holds commit `5e1f0aa` (`feat: add the contract`), then commit `9c0ffee` (`test: cover the export`), whose trailer block holds `Lets-Step: test` and `Co-Authored-By: gpt/gpt-6-luna` and which adds `tests/export.test.ts` and modifies `tests/support/fixtures.ts`
- **THEN** `test-commits` holds one entry with `commit` `9c0ffee`, `subject` `test: cover the export` and `co-authored-by` `["gpt/gpt-6-luna"]`, and `files` is `["tests/export.test.ts", "tests/support/fixtures.ts"]`

#### Scenario: The same family as the builder
- **WHEN** commit `9c0ffee` carries `Lets-Step: test` and `Co-Authored-By: claude/claude-opus-5-5`, and every other commit in the range carries `Co-Authored-By: claude/claude-opus-5-5` and no `Lets-Step: test`
- **THEN** `test-commits` holds `9c0ffee` and no other commit

#### Scenario: The trailer in the body
- **WHEN** the only commit whose message holds the line `Lets-Step: test` holds it in a paragraph that another paragraph follows
- **THEN** `test-commits` is `[]` and `files` is `[]`

#### Scenario: The key in another case
- **WHEN** commit `9c0ffee` carries the trailer `lets-step: test` in its message's last paragraph
- **THEN** `test-commits` holds `9c0ffee`

#### Scenario: A deleted file
- **WHEN** test commit `9c0ffee` adds `tests/new.test.ts` and deletes `tests/old.test.ts`
- **THEN** `files` is `["tests/new.test.ts"]`

#### Scenario: A test commit before a later contracts round
- **WHEN** test commit `9c0ffee` adds `tests/export.test.ts`, and a later commit `4b8e2d1`, which carries `Lets-Step: build-contracts` and no `Lets-Step: test`, changes only `src/export.ts`
- **THEN** `test-commits` holds `9c0ffee`, and `files` is `["tests/export.test.ts"]`

#### Scenario: A commit before the base
- **WHEN** `<base>` is `main`, and the only commit that carries `Lets-Step: test` is reachable from `main`
- **THEN** `test-commits` is `[]`

### Requirement: lets go test-ownership flags later commits that change the test writer's files
The `flagged` key SHALL list, oldest first, each commit in the range that is not a test commit and that changes, in any way, a path that a test commit which is its ancestor added or modified. A rename SHALL count as deleting the old path and adding the new one. Each entry SHALL be an object with `commit`, its short hash; `subject`, its subject line; and `files`, the sorted list of those paths it changed. A commit that changes none of them SHALL not be listed, and a test commit SHALL never be listed.

#### Scenario: A builder commit edits a test
- **WHEN** test commit `9c0ffee` adds `tests/export.test.ts`, and a later commit `7c2d9b4` (`feat: export as CSV`), with no `Lets-Step: test`, changes `src/export.ts` and `tests/export.test.ts`
- **THEN** `flagged` is `[{"commit": "7c2d9b4", "subject": "feat: export as CSV", "files": ["tests/export.test.ts"]}]`

#### Scenario: A builder adds a test to a shared file
- **WHEN** test commit `9c0ffee` modifies the existing file `tests/support/fixtures.ts`, and a later commit `7c2d9b4` adds a new helper to that file
- **THEN** `flagged` holds `7c2d9b4` with `files` `["tests/support/fixtures.ts"]`

#### Scenario: A builder renames a test file
- **WHEN** test commit `9c0ffee` adds `tests/export.test.ts`, and a later commit `7c2d9b4` renames it to `tests/csv.test.ts`
- **THEN** `flagged` holds `7c2d9b4` with `files` `["tests/export.test.ts"]`

#### Scenario: A commit before the test commit
- **WHEN** commit `5e1f0aa` changes `tests/support/fixtures.ts`, and the later test commit `9c0ffee` modifies the same file
- **THEN** `flagged` is `[]`

#### Scenario: A second test commit
- **WHEN** test commit `9c0ffee` adds `tests/export.test.ts`, and a later commit `3a7e5b1` that carries `Lets-Step: test` changes it
- **THEN** `flagged` is `[]`, and `test-commits` holds `9c0ffee` and then `3a7e5b1`

#### Scenario: Only source files change
- **WHEN** test commit `9c0ffee` adds `tests/export.test.ts`, and every later commit changes only files under `src/`
- **THEN** `flagged` is `[]`

#### Scenario: No test commit
- **WHEN** no commit in the range carries `Lets-Step: test`, and later commits change files under `tests/`
- **THEN** the command prints `{"test-commits":[],"files":[],"flagged":[]}` and exits 0

### Requirement: lets go test-ownership fails with a named reason
`lets go test-ownership` SHALL exit 0 when it prints its JSON line. When `--base` is missing, or names nothing git can resolve to a commit, it SHALL print nothing to stdout, print a message to stderr that names the flag or the value, and exit 2. When a git command it runs fails, it SHALL print nothing to stdout, print git's error to stderr, and exit 4.

#### Scenario: No base
- **WHEN** `lets go test-ownership` runs without `--base`
- **THEN** it exits 2, prints nothing to stdout, and its stderr names `--base`

#### Scenario: A base git cannot find
- **WHEN** `lets go test-ownership --base no-such-branch` runs in a repository with no ref or commit named `no-such-branch`
- **THEN** it exits 2, prints nothing to stdout, and its stderr names `no-such-branch`

#### Scenario: Not a git repository
- **WHEN** `lets go test-ownership --base main` runs in a folder that is not in a git repository
- **THEN** it exits 4 and prints nothing to stdout

### Requirement: lets go test-ownership explains itself in its help
`lets go --help` SHALL name `test-ownership`. `lets go test-ownership --help` SHALL name the flag `--base`; the trailer `Lets-Step: test`; the keys `test-commits`, `files` and `flagged`; the entry keys `commit`, `subject`, `co-authored-by` and `files`; say that merge commits are left out and that a rename counts as deleting the old path and adding the new one; and name the exit codes 0, 2 and 4.

#### Scenario: The help
- **WHEN** someone runs `lets go test-ownership --help`
- **THEN** the output names `--base`, `Lets-Step: test`, `test-commits`, `files`, `flagged`, `commit`, `subject`, `co-authored-by`, and the exit codes `0`, `2` and `4`

#### Scenario: The go help
- **WHEN** someone runs `lets go --help`
- **THEN** the output names `test-ownership`

### Requirement: Review build writes a Test ownership section on every flow
Before it finishes a change, `lets-review-build` SHALL run `lets go test-ownership --base <base>`, with `<base>` found as its *Find the author* says, on every flow, whatever the schema and whether or not it ran a code review. It SHALL write the result to the pull request body, in a section headed `## Test ownership`. The section SHALL run from that heading to the next `## ` heading or the end of the body. Review build SHALL replace only that span when the section exists, add it at the end when it does not, and keep the rest of the body.

The section SHALL hold:

- each test commit, with its `Co-Authored-By` values as information;
- each flagged commit, with its short hash, its subject, its files, and one sentence on what its diff shows, such as that it adds only the builder's own new tests, or that the Deviations Ledger in `tasks.md` records the change as the user's decision;
- when no commit is flagged and a test commit exists, the line `No later commit changed the test writer's files.`;
- when there is no test commit, the line `No test commit found, so no commit was checked.`

When the command exits non-zero, review build SHALL stop before it finishes the change and show the user the command's stderr.

#### Scenario: A minimal flow
- **WHEN** review build runs on a branch whose flow's schema is `lets-minimal`, the branch holds test commit `9c0ffee`, and no later commit changes its files
- **THEN** the pull request body gains a `## Test ownership` section that names `9c0ffee` and holds the line `No later commit changed the test writer's files.`, and no `## Code review` section

#### Scenario: A flagged commit
- **WHEN** `lets go test-ownership` flags commit `7c2d9b4` with `files` `["tests/export.test.ts"]`
- **THEN** the `## Test ownership` section names `7c2d9b4`, its subject and `tests/export.test.ts`, with one sentence on what its diff shows

#### Scenario: No test commit
- **WHEN** the command prints `{"test-commits":[],"files":[],"flagged":[]}`
- **THEN** the `## Test ownership` section holds the line `No test commit found, so no commit was checked.`

#### Scenario: A second run
- **WHEN** the pull request body already has a `## Test ownership` section followed by a `## Code review` section, and review build runs again
- **THEN** the body has exactly one `## Test ownership` section, holding the new result, and the `## Code review` section is unchanged

#### Scenario: The command fails
- **WHEN** `lets go test-ownership` exits 2 because `<base>` names no commit
- **THEN** review build shows the user the command's stderr, does not archive the change, and does not mark the pull request ready

### Requirement: Review build leaves a flagged commit to the user
For a flagged commit, `lets-review-build` SHALL change no test, revert no commit, raise no code review finding, and ask the user no question. It SHALL go on to finish the change. The user decides about each flagged commit before they merge.

#### Scenario: A flagged commit on lets-standard
- **WHEN** the code review section is written, and `lets go test-ownership` flags commit `7c2d9b4`
- **THEN** review build makes no commit that changes `tests/export.test.ts`, lists no finding for `7c2d9b4` under `## Code review`, archives the change and marks the pull request ready

#### Scenario: A flagged commit in a lets-go step
- **WHEN** review build runs as a `lets-go` step and `lets go test-ownership` flags a commit
- **THEN** the step does not end with a `needs-input` report for that commit
