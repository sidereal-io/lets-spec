## Story

#354 plan-review-is-two-steps — lets-go starts the plan reviewer, and plan answers its findings.
https://github.com/sidereal-io/lets-spec/issues/354

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | In a `lets-go` run, who starts the plan reviewer? | `lets-go` does. The review plan step is the read-only reviewer, run with `lets delegate step run --for review-plan`, and `lets-go` passes it the plan author's family from #342's record. The review plan step's own session, and the rule that it takes `delegate.plan`'s guidance, are gone. | Evidence: #354 body, Scope |
| D2 | Who answers the reviewer's findings? | A further round of the plan step. It checks each finding against the repository, fixes or rebuts it, commits each fix and writes the **Plan review** section, as `lets-review-plan` does today. A finding is never applied unchecked. | Evidence: #354 body, Scope; #352 body, Shared decisions |
| D3 | What runs when the review has no findings? | No further round of plan runs. | Evidence: #354 body, Scope |
| D4 | After the reviewer step ends, where does `lets-go` put the findings for the author's round? | In the **Plan review** section of the pull request body. `lets-go` writes `Reviewed: <sha>`, the reviewer and the findings, with no verdict yet. The author's round adds the checks, the verdict and the rebuttals. | User |
| D5 | What happens when a run stops between the reviewer and the author's round? | The next run resumes from the pull request. `lets-go` keeps no state of its own. The walk's done tests and `lets go records` follow the new steps, including the new state: findings with no verdict yet. | Evidence: #354 body, Scope; #352 body, Shared decisions |
| D6 | How does the glossary describe review plan after this story? | Edit only the **Step** and **Reviewer** entries. Review plan becomes the reviewer's session, started with `--for review-plan`, and the author answers its findings in a further round of plan. Review build keeps today's wording until #355. No new term. | User |
| D7 | When the reviewer reports no findings, who writes the **Plan review** section with the APPROVE verdict? | `lets-go`, straight after the reviewer step, in the form `lets-review-plan` gives: `Reviewed: <sha>`, the reviewer and how it ran, the round, `Findings: none` and `- **Verdict:** APPROVE`. No finding needs the author's check, so no judgment of the author's is skipped. | Assumption |
| D8 | Who stops the loop after two REVISE verdicts in a row? | The author's round. When it would set a second REVISE in a row, it asks whether to run another review before it revises, commits or writes the section, and ends with `needs-input`. The findings keep no verdict, so plan stays not done and the answer comes back to a plan round, also in a story run's child. On resume it revises, commits and writes REVISE, then reports `done` on yes, so the next reviewer runs, or `failed` on no. `lets-go` relays the question, so the rule behaves as it does today. | Assumption |
| D9 | What does `lets-go` do when `lets delegate step run` exits 3 for the reviewer step, or when `options` is empty? | It runs the reviewer in a read-only subagent that the guidance does not rule out, as *Review in a subagent* in `lets-review-plan` says today. With empty `options`, it runs no `lets delegate step run`. It compares `git status --porcelain` before and after, and treats the subagent's output as the findings, not as a step report. | Assumption |
| D10 | Which lines does the run print for the reviewer step and the author's round? | Reviewer: `Done review plan: <date>. <family/model> reviewed <sha>: <count> findings.` Author's round: `Done plan: <date>. Plan review: <verdict> for <sha>; <its commits>`. No findings: `Done review plan: <date>. <family/model> reviewed <sha>: no findings; Plan review: APPROVE.` The Skip line for review plan stays as it is. | Assumption |
| D11 | Does `lets-review-plan` change when someone runs it alone, outside a `lets-go` run? | No. Run alone, it still starts its reviewer itself and answers the findings in its own session. | Evidence: #354 body, Scope |
| D12 | What is out of this story? | Review build, which #355 un-nests; what a plan review checks; its verdicts; and its rounds. | Evidence: #354 body, Scope |
| D13 | In an epic run's story child there is no user. What does `lets-go` do when `lets-review-plan` says to ask the user while it prepares the plan reviewer, for example when the guidance rules out every listed model? | It asks no one, and ends the story run with a `failed` report whose reason names the question. This needs no new resume path. | Assumption |

## Changes from the story

None. The story stands as written.

Confirmed by user: yes
