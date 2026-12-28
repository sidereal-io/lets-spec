<!-- Lead with the problem and resulting behavior. Give a reader enough context to decide whether the scope solves that problem. Keep the required headings. -->

## Why

In an epic run, a story run's child stops when it resumes after its plan
step asked questions (#396). The plan step's first round leaves the change
folder uncommitted, or commits `brainstorm.md` with no pull request. The
resumed child runs `lets go records <name>` before the walk, finds a
`dirty-tree` or `brainstorm-without-pull-request` entry, and stops with
"records disagree" before the plan step gets its answers. Each story of an
epic run can stop this way, and epic #432 needs one rule for what a
delegate leaves when it stops.

## What Changes

- **A rule for a step that stops to ask.** When a step on a change branch
  ends with `needs-input`, `lets go records <name>` finds no disagreement:
  no path outside `.workspace/` is uncommitted, and a committed
  `brainstorm.md` has its draft pull request (D1, D2). The step is also
  not done: it discards, and does not commit, work that would finish it,
  such as `tasks.md` for plan, or the commit with the `Lets-Step`
  trailer for build contracts and test (D7). The step prompt of
  every step but shape and story states the rule, so plain walks and story
  runs get the same text (D6). The shape step has no change branch, and
  its prompt stays as it is.
- **A plain walk's plan step commits earlier.** A consequence of the rule:
  at its first round of questions, the plan step commits what it wrote.
  It commits `brainstorm.md` as the brainstorm instruction's commit
  paragraph says: on its own as `docs:`, with the `issue_kind` line in
  `.openspec.yaml`. When the branch has no pull request yet, it pushes
  the branch and opens the draft pull request. A later round opens no
  second one (D2, D9). The schema does not change.
- **The run checks the rule after each `needs-input` report.** After a
  `needs-input` report from any step but shape, `lets-go` runs
  `lets go records <name>` again, as it does after a `done` report. When
  the records disagree, the report becomes `failed`, and its reason names
  the rows found (D3). When the records show the step as done, the report
  becomes `failed` too, so a resumed run cannot give the answers to the
  next step (D8). For records that disagree, `lets-go` also prints the
  fix for each row from `references/records.md`, and says to make it
  before running `lets-go` again (D10). A plain walk and a story run's child read the same
  text, so each child does the same thing, and the epic run learns which
  step broke the rule. A round that leaves records in disagreement is a
  failed step, not a resumable one.
- **The draft state keeps a plan-only pull request from a merge.** The
  draft pull request now exists from the plan step's first round. It stays
  a draft until review build marks it ready, and GitHub does not merge a
  draft. The step prompt's requirement says this in one sentence, and no
  text is added to the pull request (D4).
- **No repair of old worktrees.** A worktree that `lets` 0.12.0 left in the
  bad state still stops on "records disagree". The workarounds in #396 fix
  it by hand (D5).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `go-step-prompt`: the `## Questions` section of every step but shape and
  story states what the step leaves when it reports `needs-input`.
- `lets-go`: a `needs-input` report from any step but shape is checked
  against the records, as a `done` report is, and becomes `failed` when
  they disagree or show the step as done. A resumed story run's child
  then reaches the step that asked. Six requirements change so that the
  archived spec agrees with the check: *Start finds, confirms, routes and
  claims the issue*, *lets-go walks the step table*, *A skipped step's
  line carries its evidence and date*, *A story run's child ends with one
  step report*,
  *A story run's child passes its steps' questions up* and *lets-go runs
  a dispute round for a disputed test*.

## Impact

- `lets/src/go/step-prompt.ts`: the `## Questions` text, which now differs
  between shape and the steps on a change branch.
- `skills/lets-go/SKILL.md`, *Read the report*: the `needs-input` check,
  beside the existing `done` check.
- `skills/lets-go/SKILL.md`, *Walk the step table*: the sentence that
  names the output from after the last `done` report, and the sentence
  that runs `lets go records <name>` again after a `done` report. Both
  name the `needs-input` report too. So do two summaries in the same
  file: the *Stops when* cell of *Walk the step table* in *The run at a
  glance*, and the `<reason>` row of *Placeholders*.
- `skills/lets-go/references/story-run.md`, *End the story run*: the
  bullet for a failed step names a `needs-input` report that the records
  do not bear out.
- Tests: `tests/go/step-prompt.test.ts` for the prompt text, and a
  contract test under `tests/contracts/` for the skill text. The two
  rows that the check reads, `dirty-tree` and
  `brainstorm-without-pull-request`, are already tested in
  `tests/go/records.test.ts`.
- No change to `lets go records`, its rows, or `lets delegate step run`.
  No change to the epic run's relay of a child's questions.
