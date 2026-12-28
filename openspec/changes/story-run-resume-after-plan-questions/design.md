<!-- Help the next implementer find the approach, understand the choices and act on the plan. Explain necessary technical terms. Put each risk beside its mitigation and each open question beside the decision it affects. -->

## Context

- `lets go step-prompt` writes every step's prompt. Its `## Questions`
  section comes from one function, `questions(mode)` in
  `lets/src/go/step-prompt.ts`, and the shape step and the six walk steps
  share it. The story prompt has a `## Questions` section of its own.
- `lets go records <name>` already finds both forms of #396: the
  `dirty-tree` row and the `brainstorm-without-pull-request` row, in
  `lets/src/go/walk.ts`. `tests/go/records.test.ts` covers each row. This
  change adds no row and changes no row.
- `skills/lets-go/SKILL.md`, *Read the report*, already checks a `done`
  report: it runs `lets go records <name>` again and acts on the walk's
  three stops. A `needs-input` report goes straight to *Relay the
  questions*, or in a story run's child, to *Pass the questions up* in
  `skills/lets-go/references/story-run.md`. Both paths, and the subagent
  path of `references/subagent.md`, read every report through *Read the
  report*.
- `contract-first-builds` already tells the build agent to discard its
  edits for an unfinished task before it asks about a test writer's test.
  That leaves `git status` clean, so it meets the new rule as it is.
- The repository's `CLAUDE.md` asks a change to `skills/` to look first
  for a fix that removes text, then for one that moves a rule into `lets`
  code.

## Goals / Non-Goals

**Goals:**

- State the rule once, in the step prompt, where a test checks the text
  and every step on a change branch receives it.
- Check the rule once, in *Read the report*, for plain walks and story
  run children alike.
- Keep `lets-go` text about the same length: the `needs-input` check
  shares the `done` check's paragraph.

**Non-Goals:**

- No change to `lets go records`, `lets delegate step run` or
  `lets delegate step read`.
- No change to the epic run's relay of a child's questions, to
  *Give the answers to the step*, or to the rounds count.
- No change to the shape step's prompt or report handling (D6).
- No repair of a worktree that an earlier `lets` left in the bad state
  (D5).
- No text in the pull request's description about a merge of the plan
  alone (D4).

## Test Seams

- **Primary test seam:** `lets go step-prompt`, through
  `tests/go/step-prompt.test.ts`. It proves the rule's text in each walk
  step's prompt, its absence from the shape and story prompts, and that
  both question modes give the same rule.
- **Existing seams reused:**
  - `tests/contracts/` text checks on `skills/lets-go/SKILL.md`: the
    reason's fixed part, and that only `skills/lets-review-build/SKILL.md`
    holds `gh pr ready`. The fixed-lines test that already reads
    `the step reported done, but lets go records <name> says it is not done`
    is the model.
  - `tests/journey/journeys.test.ts`, for the two forms: a stand-in plan
    session run by `lets delegate step run` ends with `needs-input`, and
    `lets go records <name>` then prints the row the check reads. Form 1:
    the session leaves `openspec/changes/<name>/` untracked, and the
    records print `dirty-tree`. Form 2: the session commits
    `brainstorm.md` and opens no pull request, and the records print
    `brainstorm-without-pull-request`. A third case, where the session
    commits and opens the pull request, prints no disagreement. These
    tests check the join between the step and the records. The decision
    that turns a disagreement into `failed` is skill text, which the
    contract test checks.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** the prompt of every walk step, in
  `lets/src/go/step-prompt.ts`, and the report handling of
  `skills/lets-go/SKILL.md`. Every `needs-input` round of every walk step
  now ends with a commit, and the plan step's first round with brainstorm
  now opens the draft pull request. No data format, no `lets` command
  output and no backlog write changes.

## Decisions

1. **The rule goes in the step prompt's `## Questions` section, for walk
   steps only.** `questions()` takes whether the step is shape, and adds
   the rule's paragraph for every other step. The paragraph names the
   change's name in `lets go records <name>`, so the step can run it as
   written.
   - *Alternative:* the rule in each skill that can ask: `lets-plan`,
     `lets-brainstorm`, `lets-build`, `lets-test`, `lets-review-plan`,
     `lets-review-build`. Rejected: six copies of one rule, and the skills
     also run outside `lets-go`, where no records are read.
   - *Alternative:* the rule in the schema's brainstorm instruction.
     Rejected: it covers only the plan step.

2. **The check goes in *Read the report*, beside the `done` check.** The
   bullet for `done` and the bullet for `needs-input` share one paragraph:
   after a `done` or `needs-input` report from any step but shape, run
   `lets go records <name>` again; a non-zero exit and a merged or closed
   pull request stop the run as before the walk. Then a `done` report
   acts on disagreements and the row's answer as today, and a
   `needs-input` report with any disagreement becomes `failed`, with the
   reason the spec gives. The `failed` bullet then prints the `Failed`
   line and ends the walk, and in a story run's child, *End the story run*
   gives `failed at <step name>: <reason>`.
   - *Alternative:* the check in `lets delegate step run`, in code.
     Rejected: the command knows the session label, not the change's
     name, so it could not read `brainstorm-without-pull-request`; the
     subagent path of exit 3 does not run it; and it would make the
     delegate command depend on `lets go records`.
   - *Alternative:* a new `lets go` command that rewrites a report from
     the records. Rejected: a new command and new skill text to call it,
     for a rule of three lines that reads a field `lets go records`
     already prints.
   - Why skill lines grow: the detection is already code. What is new is
     one decision on its output, and *Read the report* is where every
     report is decided. Sharing the `done` check's paragraph keeps the
     growth to a few lines.

3. **The check runs first, before the settled-question check and the
   rounds count.** A round that broke the rule is a failed step, not a
   round. It writes no answers pair and adds no line to the rounds file,
   so a fix by hand and a new run start from the same count.

4. **A step meets the rule by commit, or by the discard its own skill
   names.** The prompt says to commit what the step wrote outside
   `.workspace/`, or to discard an edit that its own skill says to
   discard before it asks. `lets-build` keeps its discard of an
   unfinished task's edits before a question about a test writer's test,
   as `contract-first-builds` says. So the build step commits unfinished
   edits only for a question that its skill gives no discard rule for.
   This narrows the consequence that the brainstorm's confirmation named,
   that a build step that stops mid-task commits its unfinished edits: it
   still holds for those other questions. No requirement of
   `contract-first-builds` changes.

5. **The rule asks for a push only to open the draft pull request.**
   `lets go records` does not compare the branch with `origin`. A first
   round that commits only `.openspec.yaml` need not push. A round that
   commits `brainstorm.md` pushes, because the draft pull request needs
   the branch on the remote.

6. **D4 needs no new text.** The spec's scenario holds today: only
   `skills/lets-review-build/SKILL.md` runs `gh pr ready`. The contract
   test keeps it so.

None of these decisions is costly to reverse: each is a few lines of
prompt or skill text. The rule itself, which epic #432 reuses for each
delegate, is the candidate for a decision record in the ADR step.

## Risks / Trade-offs

- [A commit hook refuses the step's commit before it asks] → The tree
  stays dirty, the check makes the report `failed`, and the user sees the
  `dirty-tree` row with its path. The walk does not loop.
- [A step commits a scratch file to meet the rule] → The rule says to
  commit what the step wrote outside `.workspace/`. Scratch files belong
  in `.workspace/` already, as the project's instructions say, and review
  build reads every commit on the branch.
- [A plain walk's plan step now opens the draft pull request at its first
  round with brainstorm] → The pull request is a draft, and only review
  build marks it ready (D4).
- [A `needs-input` round that breaks the rule cannot be resumed with its
  answers] → This is D3: the step failed. The `Failed` line names the row
  and its path, and the fix for that row in
  `skills/lets-go/references/records.md` applies. A new run then walks
  from the first step that is not done.
- [Every walk step's prompt is a few lines longer] → The lines replace
  nothing, but they are in one function and one test file.

## Migration & Rollback

N/A for data. A worktree that `lets` 0.12.0 left in either form still
stops on "records disagree" (D5); the workarounds in #396 fix it by hand.
Rollback is a revert of the change's commits.
