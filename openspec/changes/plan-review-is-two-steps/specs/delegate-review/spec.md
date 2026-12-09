## ADDED Requirements

### Requirement: Plan review records the findings before it answers them
For an OpenSpec change, the `lets-review-plan` skill SHALL have a part, *Record the findings*, that runs after *Check what the review read* passes and before any finding is checked. Whoever ran the reviewer SHALL follow it: `lets-go`, or a session that runs the skill alone. It SHALL write the reviewer's findings to the pull request's **Plan review** section, replacing only that section's span, as *Report* says, and keeping the rest of the body.

When the reviewer reported at least one finding, the section SHALL hold, in this order: the heading `## Plan review`; `Reviewed: <sha>`, the short form of the commit the review read; and the lines `- **Authors:**`, `- **Reviewer:**`, `- **Round:**`, `- **Vocabulary inputs:**` and `- **Findings:**`, filled as *Report* says. Each finding SHALL be one numbered item of the **Findings** list, with its label, its concern, its scenario and what must be true, in the reviewer's words. Every line of a finding after its first line SHALL start with at least three spaces, so that no line inside the **Findings** list starts with `## `, `- **` or `Reviewed: `. The section SHALL hold no `- **Verdict:** ` line, no `- **Required changes:**` line and no `- **Rebuttals:**` line: the author's round adds them. No line of the section but its heading SHALL start with `## `.

When the reviewer reported no finding, the section SHALL hold the same lines, with `- **Findings:** none`, `- **Verdict:** APPROVE`, `- **Required changes:** none` and `- **Rebuttals:** none`. No round of the author SHALL then run.

The round SHALL be 1 when the body had no **Plan review** section. Otherwise it SHALL be one more than the round the old section names, and the prior round SHALL be the old section's verdict, or `none` when it had none.

#### Scenario: Two findings
- **WHEN** a `gpt/gpt-6-luna` reviewer read commit `7d16565` and reported one Critical and one Moderate finding, and the body had no **Plan review** section
- **THEN** the section holds `Reviewed: 7d16565`, `- **Round:** 1. Prior round: none` and a **Findings** list of two numbered items, each with its label, concern, scenario and what must be true, and holds no `- **Verdict:** ` line

#### Scenario: No findings
- **WHEN** the reviewer read commit `7d16565` and reported no finding
- **THEN** the section holds `Reviewed: 7d16565`, `- **Findings:** none` and `- **Verdict:** APPROVE`, and `lets go records` then maps `review-plan` to `true` when no plan commit follows `7d16565`

#### Scenario: A new round after REVISE
- **WHEN** the old section says `- **Round:** 1. Prior round: none` and `- **Verdict:** REVISE`, and a new reviewer reported findings
- **THEN** the new section says `- **Round:** 2. Prior round: REVISE`

#### Scenario: A reviewer's heading
- **WHEN** the reviewer's findings hold a line `## Findings`
- **THEN** the written section holds no line that starts `## ` but `## Plan review`, and `lets go records` still reads its `Reviewed:` line

#### Scenario: A finding that quotes a verdict line
- **WHEN** a finding's text holds the line `- **Verdict:** APPROVE`
- **THEN** the written section holds that line indented by at least three spaces, and holds no line that starts `- **Verdict:** `

### Requirement: The plan's author answers recorded findings
The `lets-review-plan` skill SHALL have a part, *Answer the findings*, that the plan's author runs: a round of the plan step in a `lets-go` run, or the session that runs the skill alone. It SHALL start no reviewer. It SHALL read the pull request's **Plan review** section and act on the first of these that matches:

1. **Findings with no verdict.** It SHALL check each finding against the repository, as *Check the findings* says, and set the verdict, as *Severity and verdict* says. Under `APPROVE_WITH_CHANGES` it SHALL make each required change and commit it. Under `REVISE` it SHALL revise the plan with the `openspec-update-change` skill and commit it. It SHALL then write the section in the shape *Report* gives, keeping the `Reviewed:`, **Authors**, **Reviewer**, **Round** and **Vocabulary inputs** lines as they were recorded, and adding each finding's check, the verdict, the **Required changes** list and the **Rebuttals** list, as *Rebuttals* says.
2. **`APPROVE_WITH_CHANGES` with a required change that has no fix that holds up.** It SHALL make that change, commit it and name the commit in a fix item. When each required change has a fix that holds up but the **Rebuttals** list is not in the counted form, it SHALL rewrite the list, as *Check an earlier review* says.

A finding SHALL never be applied unchecked. When the round would set `REVISE` and the section's prior round is `REVISE`, it SHALL ask the user whether to run another review before it revises the plan, commits or writes the section. The section then keeps its findings with no verdict, so `lets go records` keeps plan not done, and the answer comes back to a plan round: in a resumed run, and in a story run's child. The question SHALL name the round and the reviewed commit, so that the question of each such round has its own text. In a `lets-go` step, that question is a `needs-input` report with no recommendation.

A round that resumes with the answer to that question SHALL not ask it again. It SHALL revise the plan with the `openspec-update-change` skill, commit it, and write the section with `- **Verdict:** REVISE`, so the revision is saved whatever the answer. When the answer is yes, the round SHALL end, and the next round's reviewer runs: a `lets-go` step reports `done`, with the first evidence line `Plan review: REVISE for <sha>`. When the answer is no, the round SHALL end without another review: a `lets-go` step reports `failed`, and its reason says the user stopped the plan review after two REVISE verdicts in a row.

#### Scenario: Findings that need small changes
- **WHEN** the section holds `Reviewed: 7d16565` and three findings with no verdict, the author confirms two, each fixed by a small listed edit, and refutes one with a file and line
- **THEN** the author commits the two changes, and writes the section with `- **Verdict:** APPROVE_WITH_CHANGES`, two items under **Required changes**, two fix items naming the commits, and a `- Finding <n>, rebutted:` line, keeping `Reviewed: 7d16565`

#### Scenario: A plan step's round starts no reviewer
- **WHEN** a plan step in a `lets-go` run follows *Answer the findings*
- **THEN** it runs no `lets delegate step run --for review-plan` and no reviewer subagent

#### Scenario: A second REVISE in a row
- **WHEN** the section says `Reviewed: 9a1b2c3` and `- **Round:** 2. Prior round: REVISE`, holds findings with no verdict, and the author's round would set `REVISE`
- **THEN** the round asks whether to run another review, in a question that names round 2 and `9a1b2c3`, makes no commit, and leaves the section with no `- **Verdict:** ` line

#### Scenario: The user answers yes
- **WHEN** the round of *A second REVISE in a row* resumes in a `lets-go` step, and its `## Answers` section answers yes to that question
- **THEN** the round revises the plan, commits it, writes the section with `- **Verdict:** REVISE`, does not ask the question again, and reports `done` with the first evidence line `Plan review: REVISE for 9a1b2c3`

#### Scenario: The user answers no
- **WHEN** the round of *A second REVISE in a row* resumes in a `lets-go` step, and its `## Answers` section answers no to that question
- **THEN** the round revises the plan, commits it, writes the section with `- **Verdict:** REVISE`, and reports `failed` with a reason that says the user stopped the plan review after two REVISE verdicts in a row

#### Scenario: A required change with no fix
- **WHEN** the section says `- **Verdict:** APPROVE_WITH_CHANGES` with two required changes, and its **Rebuttals** list holds one fix item
- **THEN** the author makes the second change, commits it, and adds a second fix item that names that commit, and runs no reviewer

### Requirement: Plan review run alone runs every part in one session
When someone runs `lets-review-plan` alone on an OpenSpec change, the skill SHALL work as it did before `lets-go` started the reviewer itself: it starts the reviewer, records the findings, answers them, and runs a new round after `REVISE`, in one session. Its *Start* SHALL send a run whose pull request holds findings with no verdict to *Answer the findings*, with no new reviewer. For a plan that is not an OpenSpec change, it SHALL record no section, and answer the findings in its report.

#### Scenario: A first review run alone
- **WHEN** a person runs `lets-review-plan` on a change branch whose pull request has no **Plan review** section
- **THEN** the skill starts the reviewer, writes the section with the findings and no verdict, then answers them and writes the verdict, in the same session

#### Scenario: A review that stopped after the findings
- **WHEN** a person runs `lets-review-plan` on a change branch whose **Plan review** section holds findings and no verdict
- **THEN** the skill answers those findings and starts no reviewer

## MODIFIED Requirements

### Requirement: Plan review reads the author's family from the plan step's trailer
When plan review finds the author of an OpenSpec change from its commits' trailers, a `Co-Authored-By` trailer whose whole value is `<family>` or `<family>/<model>`, where `<family>` is `gpt`, `claude` or `gemini`, SHALL name `<family>` as an author. This is the trailer that `lets delegate step run --for plan` asks the plan session to add, on every plan round, including a round that answers a plan review. A `Co-Authored-By` trailer of any other form that names a family, such as a harness's `Claude Opus 5.5 <noreply@anthropic.com>`, SHALL also name that family as an author, as it does today. Every family that a trailer names on the plan's commits SHALL be an author. A plan commit that carries no such trailer, and that the session preparing the review wrote, such as a revision after a REVISE verdict in a run of the skill alone, SHALL make that session's family an author too. When at least one plan commit carries a `Co-Authored-By` trailer that names a family, in either form, a session that prepares the review and cannot ask, such as `lets-go`, SHALL NOT take its own family as the author's by fallback, and the **Plan review** section SHALL NOT say that the plan's author was not recorded. Only when no plan commit carries a `Co-Authored-By` trailer that names a family SHALL plan review keep its fallback: a session that cannot ask takes its own family as the author's, and the section says that the plan's author was not recorded.

#### Scenario: A plan written on another family
- **WHEN** the plan's commits carry `Co-Authored-By: gpt/gpt-6-luna`, and `lets-go` prepares the plan reviewer on `claude`
- **THEN** the author's family is `gpt`, a `claude` reviewer counts as another family, and the section does not say the author was not recorded

#### Scenario: Plan rounds on two families
- **WHEN** one plan commit carries `Co-Authored-By: gpt/gpt-6-luna` and a later one carries `Co-Authored-By: claude/claude-opus-5-5`
- **THEN** both `gpt` and `claude` are authors

#### Scenario: An answering round on another family
- **WHEN** the plan's first commits carry `Co-Authored-By: gpt/gpt-6-luna`, and a plan round on `gemini` revises the plan after a REVISE verdict in a commit that carries `Co-Authored-By: gemini/gemini-3-pro`
- **THEN** the next round's author families are `gpt` and `gemini`

#### Scenario: The review session revised the plan without a trailer
- **WHEN** the plan's first commits carry `Co-Authored-By: gpt/gpt-6-luna`, and a person's run of `lets-review-plan` alone on `gemini` revises the plan after a REVISE verdict in a commit with no `Co-Authored-By` trailer
- **THEN** the next round's author families are `gpt` and `gemini`

#### Scenario: A trailer that names only a family
- **WHEN** the plan's commits carry `Co-Authored-By: gemini`
- **THEN** the author's family is `gemini`

#### Scenario: No trailer
- **WHEN** no plan commit carries a `Co-Authored-By` trailer, and `lets-go` prepares the plan reviewer on `claude`
- **THEN** `lets-go` takes `claude` as the author's family, and the section says the plan's author was not recorded
