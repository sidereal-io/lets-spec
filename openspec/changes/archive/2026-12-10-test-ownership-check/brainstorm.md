## Story

#377 test-ownership-check — code review flags each builder commit that changes a test the test writer wrote.
https://github.com/sidereal-io/lets-spec/issues/377

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | How does review build tell which commits the test writer made? | A commit is the test writer's when its trailer block holds `Lets-Step: test`. Its `Co-Authored-By` family is shown only as information, because a same-family fallback test writer has the builder's family. | Assumption |
| D2 | Which files count as the test writer's, and which later commits are flagged? | Every file that a test commit added or changed. Review build flags each later commit without `Lets-Step: test` that changes one of them, naming the commit and the file. A builder's own new test in a shared file is flagged too. | Assumption |
| D3 | What does review build do with a flagged commit? | It lists each flagged commit and file in the pull request, with what the commit's diff shows, such as only the builder's own new tests, or a change the Deviations Ledger records as the user's. It changes no test and does not stop; the user decides before merging. | Assumption |
| D4 | On which flows does the check run? | On every flow, whatever its schema. The check reads no schema name and does not depend on a code review running: review build runs it on any change branch, and D5 covers a branch with no test commit. The test step itself runs on any schema (#374, D1). | User |
| D5 | What does review build report when the branch has no test commit? | It says that no test commit was found, so no commit was checked. | Assumption |
| D6 | Where does review build write the result of the check? | In a section of its own in the pull request body, headed `## Test ownership`, on every flow, before it finishes the change. It is one place for the user to check before merging, and depends on neither the schema nor the code review. | Assumption |

## Changes from the story

- **Identification:** the packet names the test writer's files by their `Co-Authored-By` family. D1 uses the `Lets-Step: test` trailer instead, because the family cannot tell the two sessions apart when both are the same family. `lets go records` already finds the test commit by this trailer.
- **Files:** the packet counts only the files a test commit added. D2 counts every file it added or changed, so an edit to the test writer's tests inside an existing file is caught.
- **Report form:** the packet reports each flagged commit as a finding. D3 lists it for the user instead, with no verdict and no fix by the author, because #370's shared decision says the builder never changes a disputed test itself.
- **Flows:** the packet puts the check in code review, which review build runs only on `lets-standard`. D4 runs the check on every flow instead, so it is not tied to a schema.

Confirmed by user: yes
