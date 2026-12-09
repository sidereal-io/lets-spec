## Why

In a `lets-go` run, the review plan step's own session starts the plan
reviewer and waits for it, so `lets-go` cannot see the reviewer. When the
wait outlasts the step's session, `lets-go` reads the step as `failed` and
stops. In the run of 2026-11-26, this caused six of the eight false `failed`
reports. Epic #352 removes the nesting. This story does it for plan review:
`lets-go` starts the reviewer itself, and a further round of plan answers
the findings.

## What Changes

- **The review plan step is the reviewer.** `lets-go` prepares the
  reviewer as `lets-review-plan` says, starts it with
  `lets delegate step run --for review-plan`, and passes the plan author's
  family as `--source-family` (D1). When `lets` cannot start a fresh session
  (exit 3), the reviewer runs in a read-only subagent (D9).
- **The findings wait in the pull request.** After the reviewer, `lets-go`
  writes the **Plan review** section with the reviewed commit, the reviewer,
  the round and the findings, and with no verdict yet (D4). When there are
  no findings, it writes the section with `Findings: none` and the verdict
  `APPROVE`, and no further round runs (D3, D7).
- **The plan step answers.** While findings wait for a verdict, the plan
  step runs again. Its round checks each finding against the repository,
  fixes or rebuts it, commits each fix and completes the **Plan review**
  section, as `lets-review-plan` does today (D2). After a second REVISE in a
  row, it asks whether to run another review (D8).
- **The walk follows the new steps.** After the reviewer finds something,
  the walk runs plan again, then settles review plan again. `lets go
  records` reports plan as not done while the findings wait for the
  author's answer, so a run that stops in between resumes from the pull
  request (D5).
- **The run prints new lines for review plan** (D10). The reviewer prints
  `Done review plan: <date>. <family/model> reviewed <sha>: <count> findings.`,
  and the author's round prints a `Done plan:` line with the verdict.
- **The review plan step's own session is removed.** Its rule to take
  `delegate.plan`'s guidance goes too: `delegate.plan` now steers only plan
  rounds, and `delegate.review-plan` steers the reviewer. `lets go
  step-prompt` no longer prints a review plan prompt. **BREAKING** for a
  script that runs `lets go step-prompt --for review-plan`.
- **`lets-review-plan` run alone works as it does today** (D11). For an
  OpenSpec change, it now records the findings in the pull request before it
  answers them, so a stopped review resumes from there.
- **The glossary's Step and Reviewer entries describe the new review
  plan** (D6). Review build keeps its own session until #355 (D12).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `lets-go`: review plan runs the reviewer as its step, the walk runs plan
  again while findings wait for the author's answer, `lets-plan` answers a
  plan review, and the run prints new lines for both.
- `go-records`: plan is not done while the plan review waits for the
  author's answer: findings with no verdict, or a required change with no
  fix that holds up.
- `go-step-prompt`: `--for review-plan` prints no prompt, and the report
  rules give the evidence for a plan round that answered a plan review.
- `delegate-review`: `lets-review-plan` records the findings in the pull
  request before it answers them, `lets-go` can run the reviewer part, and
  the author's round answers the findings.
- `delegate-instructions`: `delegate.plan` steers only the plan step's
  session.
- `delegate-config`: the README, `lets delegate --help` and
  `docs/resolvers.md` no longer say that a review plan session takes
  `delegate.plan`. The same rule for review build stays until #355.

## Impact

- Skills: `skills/lets-go/SKILL.md` (*Walk the step table*, *The step
  table*, *The step lines*, *The change's name*, *Run a step*, *Read the
  report*, *Placeholders*), `skills/lets-go/references/terms.md`,
  `skills/lets-go/references/subagent.md`, `skills/lets-review-plan/SKILL.md`
  and `skills/lets-plan/SKILL.md`.
- Code: `lets/src/go/plan-review.ts`, `lets/src/go/walk.ts`,
  `lets/src/go/records.ts`, `lets/src/go/step-prompt.ts`, and the help text
  in `lets/src/main.ts` and `lets/src/delegate/`.
- Documents: `README.md` (*Set up delegation* and the `lets-go` sections),
  `docs/resolvers.md` and `openspec/glossary.md`.
- Tests: `tests/go/records.test.ts`, `tests/go/step-prompt.test.ts`,
  `tests/contracts/review-plan-rule.test.ts`,
  `tests/contracts/guidance-table.test.ts`, `tests/contracts/terms.test.ts`
  and the `lets delegate` help tests.
- No dependency changes. The `lets` config file format does not change.
