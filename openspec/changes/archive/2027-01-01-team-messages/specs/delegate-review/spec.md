## ADDED Requirements

### Requirement: A review step keeps its narrow fixes and sends a message for any other
In a `lets-go` step, `lets-review-plan` and `lets-review-build` SHALL keep the fixes that they make today: a revision of the plan, a listed required change, and a fix commit that changes only what its finding names. Each skill SHALL send a message for a fix in work that a different delegate must change, and SHALL not make that fix itself:

- **A task that a plan review adds after the first ticked task:** the `done` report of `lets-review-plan` holds a message `to: build` that names the task, what it asks for, the finding and the commit.
- **A confirmed finding of the code review whose fix needs more than its finding names:** `lets-review-build` ends with a `needs-input` report with a message `to: build`, or `to: plan` when the plan is wrong. When the reply comes, the commits are rework, so *Check an earlier review* calls for a new review, in a new session.
- **A confirmed finding about a test, helper or fixture of the test writer:** `lets-review-build` sends a message `to: test`, also for a small fix.

Run alone, outside `lets-go`, each skill SHALL act as it did before, but `lets-review-build` SHALL change no test of the test writer: it tells the user.

#### Scenario: A small finding
- **WHEN** the code review finds a wrong exit code, and a change of one line fixes it
- **THEN** the review build step fixes it in its own commit, and sends no message

#### Scenario: A finding that needs rework
- **WHEN** the code review confirms that a command must read a second record, which changes three files and a contract
- **THEN** the review build step commits no fix for it, and ends with a `needs-input` report with one message `to: build` that names the finding, its file and line, and the evidence

#### Scenario: A plan review adds a task after the build
- **WHEN** every task was ticked, and the plan review adds the unticked task 2.4 in commit `1a2b3c4` for finding 1
- **THEN** the step's `done` report holds a message `to: build` that names task 2.4, finding 1 and `1a2b3c4`

#### Scenario: A finding about a test
- **WHEN** the code review confirms that an assertion of the test writer is too loose
- **THEN** the review build step changes no test, and sends a message `to: test`

### Requirement: A review step sends its reviewer only a finding that it cannot settle
Each review step judges the findings of its reviewer. When the evidence in the repository settles a finding, the step SHALL confirm or refute it itself, and give the evidence, as it does today. In a `lets-go` step, when the step does not agree with a finding and the repository does not settle it, it SHALL end with a `needs-input` report with a message `to: review-plan` or `to: review-build` that quotes the finding in full, and gives its doubt as the evidence. A reviewer that ran in a subagent can be gone, and `lets` keeps no report of it, so the message is all that a new session has. So a review whose findings the repository settles starts no more sessions than today.

The answer of the reviewer SHALL be evidence for the step, which then finishes the same review: it is no new round, and the reviewer gives no new verdict. When the step still does not agree, it says so in a message, and the coordinator decides. The record of the review in the pull request SHALL say what the reviewer answered for that finding, which model answered, and if the reviewer's own session continued, from the `model` and the `continued` of the last assignment of that reviewer in `lets go assignments`. When `continued` is not `true`, the answer came from a session that did not make the finding: the step SHALL judge it as evidence only, and SHALL NOT record that the reviewer took its finding back.

This SHALL hold in the session that ran the review and in a new one. When the prompt of a review step holds a `## Messages` section with an answer of the role `review-plan` or `review-build`, the step SHALL look at that first, before it checks for an earlier review. It SHALL read the findings from the file in which the step saved them, `.workspace/<name>-review-raw.md` for a plan review and `.workspace/<name>-code-review-raw.md` for a code review, take the commit that was reviewed from the last line of that file, and start no reviewer. Only when that file is missing, or does not hold the finding that the message is about, SHALL it run a new review. Run alone, outside `lets-go`, the skill SHALL send no message, and SHALL judge the finding itself.

#### Scenario: The repository settles it
- **WHEN** finding 2 says that no test covers an exit code, and `tests/go/records.test.ts` holds that test
- **THEN** the step refutes finding 2 with the file and the line, and sends no message

#### Scenario: The repository does not settle it
- **WHEN** finding 3 says that a T3 thread can lose a message, and nothing in the repository says if that is so
- **THEN** the step ends with a `needs-input` report with a message `to: review-plan` that quotes finding 3 in full, and writes no **Plan review** section yet

#### Scenario: The reviewer takes its finding back
- **WHEN** the reviewer's own session continued, and it answers that finding 3 does not hold
- **THEN** the step marks finding 3 as refuted with the answer as the evidence, the round counter does not change, and no second reviewer starts

#### Scenario: A new session of the review step gets the answer
- **WHEN** the review plan step ran in a command-line tool, sent finding 3 to its reviewer, and a new session of the step gets the answer, with no **Plan review** section in the pull request
- **THEN** the session reads all the findings from `.workspace/<name>-review-raw.md`, starts no reviewer, and writes the **Plan review** section with the findings of that review

#### Scenario: A different session answers for the reviewer
- **WHEN** the reviewer could not continue, and a new session answers that finding 3 does not hold
- **THEN** the step judges finding 3 itself with the answer as evidence, and the record says that a new session answered and does not say that the reviewer took the finding back

## MODIFIED Requirements

### Requirement: Build review finds what each family wrote
`lets-review-build` SHALL read, for each commit in `<base>..HEAD` other than a merge commit, oldest first in topological order, its subject, its `Lets-Step` trailers and the families its `Co-Authored-By` trailers name, from the message's trailer block only, with folded trailers unfolded and no value split on a comma. A `Co-Authored-By` value SHALL name a family as plan review's does: a whole value of `<family>` or `<family>/<model>`, where `<family>` is `gpt`, `claude` or `gemini`, names `<family>`, and a value of another form that names a family, such as `Claude Opus 5.5 <noreply@anthropic.com>`, names that family. A value that names no family, such as a person's name and email, SHALL name none and be ignored. A commit with no `Co-Authored-By` trailer that names a family SHALL keep today's rule: its author is this session's family when this session wrote it, and otherwise the skill asks the user. From these commits:

- The author families SHALL be every family any commit names.
- A test commit SHALL be a commit whose trailers hold `Lets-Step: test`. The test writer's families SHALL be the families the test commits name.
- A later commit of the test writer, such as one that resolves a dispute about a test, SHALL be a commit whose subject starts `test:`, that is not a test commit, and whose `Co-Authored-By` trailers name at least one family, and only test writer's families. It SHALL count as neither a test commit nor the builder's. When a new session of a family that is not a test writer's family answered the message, its commit names no test writer's family, so it SHALL count as the builder's: a known limitation that ranks that family lower than it needs.
- The builder's commits SHALL be the earliest commit, in that order, whose trailers hold `Lets-Step: build-contracts`, and every later commit that is neither a test commit nor a later commit of the test writer. With no such commit, they SHALL be every commit that is neither. The builder's families SHALL be the families the builder's commits name.

The skill SHALL change no commit, and SHALL write no family to any commit: it reads only what the commits carry.

#### Scenario: A branch from the standard flow
- **WHEN** commit `a1` (`docs: propose`) names `claude`, contracts commit `b2` carries `Lets-Step: build-contracts` and names `claude`, test commit `c3` carries `Lets-Step: test` and names `gpt`, and `d4` (`feat: export`) names `claude`
- **THEN** the author families are `claude` and `gpt`, the test writer's family is `gpt`, and the builder's family is `claude`

#### Scenario: A family seen only before the contracts commit
- **WHEN** `a1` (`docs: propose`) names `gemini`, contracts commit `b2` names `claude`, test commit `c3` names `gpt`, and `d4` names `claude`
- **THEN** `gemini` is an author family but neither the test writer's family nor the builder's

#### Scenario: A dispute round's commit
- **WHEN** test commit `c3` names `gpt`, and a later commit `e5` (`test: keep the CSV header check`) names only `gpt` and carries no `Lets-Step: test`
- **THEN** `e5` is not the builder's, and `gpt` is not a builder's family

#### Scenario: A dispute round's commit with a person as co-author
- **WHEN** test commit `c3` names `gpt`, and a later commit `e5` (`test: keep the CSV header check`) carries `Co-Authored-By: Doe, Jane <jane@example.com>` and `Co-Authored-By: gpt/gpt-6-luna`
- **THEN** `e5` is a later commit of the test writer, and the person's trailer names no family

#### Scenario: A dispute round run on a third family
- **WHEN** test commit `c3` names `gpt`, the builder's commits name `claude`, and a later commit `e5` (`test: keep the CSV header check`) names only `gemini`
- **THEN** `e5` is the builder's, and `gemini` is a builder's family

#### Scenario: A `test:` commit with no family
- **WHEN** test commit `c3` names `gpt`, and a later commit `e5` (`test: keep the CSV header check`) has no `Co-Authored-By` trailer, and this session did not write it
- **THEN** the skill asks the user who wrote `e5`, `e5` is not a later commit of the test writer, and the family the user names is a builder's family

#### Scenario: The builder changes a test as the user allowed
- **WHEN** test commit `c3` names `gpt`, and a later commit `f6` (`test: loosen the date check`) names `claude`
- **THEN** `f6` is the builder's, and `claude` is a builder's family

#### Scenario: No test commit
- **WHEN** no commit carries `Lets-Step: test`, and every commit names `claude`
- **THEN** the test writer's families are none, and the builder's family is `claude`

#### Scenario: No contracts commit
- **WHEN** no commit carries `Lets-Step: build-contracts`, `a1` names `gemini`, test commit `c3` names `gpt`, and `d4` names `claude`
- **THEN** the builder's families are `gemini` and `claude`
