## MODIFIED Requirements

### Requirement: Review build writes a Test ownership section on every flow
Before it finishes a change, `lets-review-build` SHALL run `lets go test-ownership --base <base>`, with `<base>` found as its *Find the author* says, on every flow, whatever the schema and whether or not it ran a code review. It SHALL write the result to the pull request body, in a section headed `## Test ownership`. The section SHALL run from that heading to the next `## ` heading or the end of the body. Review build SHALL replace only that span when the section exists, add it at the end when it does not, and keep the rest of the body.

The section SHALL hold:

- each test commit, with its `Co-Authored-By` values as information;
- each flagged commit, with its short hash, its subject, its files, and one sentence on what its diff shows, such as that it adds only the builder's own new tests, or that the test writer made it after a message about that test;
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
