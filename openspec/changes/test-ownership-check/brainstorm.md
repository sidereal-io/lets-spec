## Story

#377 test-ownership-check — code review flags each builder commit that changes a test the test writer wrote.
https://github.com/sidereal-io/lets-spec/issues/377

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | How does code review tell which commits the test writer made? | A commit is the test writer's when its trailer block holds `Lets-Step: test`. Its `Co-Authored-By` family is shown only as information, because a same-family fallback test writer has the builder's family. | Assumption |
| D2 | Which files count as the test writer's, and which later commits are flagged? | Every file that a test commit added or changed. Code review flags each later commit without `Lets-Step: test` that changes one of them, naming the commit and the file. A builder's own new test in a shared file is flagged too. | Assumption |
| D3 | What does review build do with a flagged commit? | It lists each flagged commit and file in the **Code review** section, with what the commit's diff shows, such as only the builder's own new tests, or a change the Deviations Ledger records as the user's. It changes no test and does not stop; the user decides before merging. | Assumption |
| D4 | On which flows does the check run? | Only where review build runs a code review: when the flow's schema is `lets-standard`. The packet puts the check in code review, and review build runs none on other schemas. | Evidence: `skills/lets-review-build/SKILL.md` (*Start*) |
| D5 | What does the **Code review** section say when the branch has no test commit? | It says that no test commit was found, so no commit was checked. | Assumption |

## Changes from the story

- **Identification:** the packet names the test writer's files by their `Co-Authored-By` family. D1 uses the `Lets-Step: test` trailer instead, because the family cannot tell the two sessions apart when both are the same family. `lets go records` already finds the test commit by this trailer.
- **Files:** the packet counts only the files a test commit added. D2 counts every file it added or changed, so an edit to the test writer's tests inside an existing file is caught.
- **Report form:** the packet reports each flagged commit as a finding. D3 lists it for the user instead, with no verdict and no fix by the author, because #370's shared decision says the builder never changes a disputed test itself.

Confirmed by user: no
