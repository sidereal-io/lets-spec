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
  report*. Two sentences of *Walk the step table* name only the `done`
  report: the one that says which output of `lets go records <name>` is
  the latest, and the one that says what happens after the step's report.
- `done()` in `lets/src/go/walk.ts` decides each step's `done` key from
  the change state and the records. Plan is done once `tasks.md` makes
  the change `ready`. Build contracts and test are done once their
  record, the commit with their `Lets-Step` trailer, exists. So a commit
  made before a `needs-input` report can finish the step that asked.
  *Give the answers to the step* in `story-run.md` then gives the answers
  to the first row that is not done, which is the next step.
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
- No change to the schemas' brainstorm instruction (D9), and no change to
  `lets-build` or `lets-test` (D7).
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
  - A contract test under `tests/contracts/` that reads
    `skills/lets-go/SKILL.md` and `skills/lets-go/references/story-run.md`,
    with line breaks read as spaces. It finds the two reasons' fixed
    parts in `SKILL.md`, the `needs-input` report in *Walk the step
    table*, and the `needs-input` report in the failed-step bullet of
    *End the story run*. `tests/contracts/review-plan-rule.test.ts`
    is the model: it reads a skill file and checks that each string in a
    list is in it.
  - `tests/go/records.test.ts` already tests the `dirty-tree` row and the
    `brainstorm-without-pull-request` row, which the check reads. This
    change adds no test there. The decision that turns those rows into
    `failed` is skill text, which the contract test checks.

## Scrutiny Tier & Blast Radius

- **Tier:** medium
- **Blast radius:** the prompt of every walk step, in
  `lets/src/go/step-prompt.ts`, and the report handling of
  `skills/lets-go/SKILL.md` and `skills/lets-go/references/story-run.md`. Every `needs-input` round of every walk step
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
   acts on disagreements and the row's answer as today. A `needs-input`
   report becomes `failed` when `disagreements` is not empty, and also
   when the `done` key maps the step to `true`, with the reasons the spec
   gives. The `failed` bullet then prints the `Failed` line and ends the
   walk, and in a story run's child, *End the story run* gives
   `failed at <step name>: <reason>`.
   - Before the `failed` bullet's word that a new run carries on, the
     check says what that run finds. For records that disagree, it
     prints each row's fix from `references/records.md` and says to make
     it first; otherwise the next run stops on the same records. For a
     step that is done, it says that the questions have no answers, and
     that the next run treats the step as done unless the user takes the
     commit off the branch. Both are additions, so the `failed` bullet
     and *A run ends on done, failed, or a repeated question* do not
     change.
   - The two *Walk the step table* sentences that name only the `done`
     report name the `needs-input` report too, and so do the section's
     *Stops when* cell in *The run at a glance* and the `<reason>` row of
     *Placeholders*. The delta spec modifies *lets-go walks the step
     table* and *A skipped step's line carries its evidence and date* to
     match.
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

3. **The check runs first, before the settled-question check, the
   rounds count and any dispute round.** A round that broke the rule is a
   failed step, not a round. It writes no answers pair and adds no line
   to the rounds file, so a fix by hand and a new run start from the same
   count. *Read the report* runs before *Relay the questions* and *Pass
   the questions up*, so neither section changes. The delta spec modifies
   *A story run's child passes its steps' questions up* and *lets-go runs
   a dispute round for a disputed test*, which said that the
   settled-question stop comes first, and *Start finds, confirms, routes
   and claims the issue*, which listed when `lets go records <name>`
   runs.

4. **A step meets the rule by commit, or by a discard.** The prompt says
   to discard, and not commit, work that would finish the step:
   `tasks.md` for plan, and for build contracts and test, the edits of
   the one commit that carries the step's `Lets-Step` trailer. So build
   contracts and test make no commit before they ask, and redo their
   edits in the next round. A commit with no trailer is not an option:
   `contract-first-builds` asks for one contracts commit, and
   `lets go test-ownership` reads only commits with the `test` trailer.
   For every other file, the prompt says to commit what the step wrote
   outside `.workspace/`, or to discard an edit that its own skill says
   to discard before it asks. `lets-build` keeps its discard of an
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
   - The plan round commits `brainstorm.md` as the brainstorm
     instruction's commit paragraph says, on its own as `docs:` and with
     the `issue_kind` line in `.openspec.yaml`, so a bug keeps its test
     step. When the branch already has a pull request, the round opens
     no second one. The prompt says both, so the schema's brainstorm
     instruction does not change.

6. **D4 is one sentence, with no test.** Only
   `skills/lets-review-build/SKILL.md` runs `gh pr ready` today, so a
   requirement for it would describe behavior that already exists, and
   the test step would stop with `failed`. The go-step-prompt requirement
   says it in one plain sentence instead.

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
  and its path, and `lets-go` prints the fix for that row from
  `skills/lets-go/references/records.md`. A new run then walks from the
  first step that is not done.
- [Build contracts and test lose their edits when they ask] → They redo
  them in the next round. Their questions come before the commit, and
  the edits are what the next round writes again.
- [Every walk step's prompt is a few lines longer] → The lines replace
  nothing, but they are in one function and one test file.

## Migration & Rollback

N/A for data. A worktree that `lets` 0.12.0 left in either form still
stops on "records disagree" (D5); the workarounds in #396 fix it by hand.
Rollback is a revert of the change's commits.
