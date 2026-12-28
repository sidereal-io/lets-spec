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
  `brainstorm.md` has its draft pull request (D1, D2). The step prompt of
  every step but shape and story states the rule, so plain walks and story
  runs get the same text (D6). The shape step has no change branch, and
  its prompt stays as it is.
- **A plain walk's plan step commits earlier.** A consequence of the rule:
  at its first round of questions, the plan step commits what it wrote,
  and when that commit holds `brainstorm.md`, it pushes the branch and
  opens the draft pull request (D2).
- **The run checks the rule after each `needs-input` report.** After a
  `needs-input` report from any step but shape, `lets-go` runs
  `lets go records <name>` again, as it does after a `done` report. When
  the records disagree, the report becomes `failed`, and its reason names
  the rows found (D3). A plain walk and a story run's child read the same
  text, so each child does the same thing, and the epic run learns which
  step broke the rule. A round that leaves records in disagreement is a
  failed step, not a resumable one.
- **The draft state keeps a plan-only pull request from a merge.** The
  draft pull request now exists from the plan step's first round. It stays
  a draft until review build marks it ready, and GitHub does not merge a
  draft. The spec states this, and no text is added to the pull request
  (D4).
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
  they disagree. A resumed story run's child then reaches the step that
  asked. A draft pull request that holds only the plan is not merged.

## Impact

- `lets/src/go/step-prompt.ts`: the `## Questions` text, which now differs
  between shape and the steps on a change branch.
- `skills/lets-go/SKILL.md`, *Read the report*: the `needs-input` check,
  beside the existing `done` check.
- Tests: `tests/go/step-prompt.test.ts` for the prompt text, and a test of
  the two forms: a step that reports `needs-input` and leaves an
  uncommitted change folder, and one that leaves a committed
  `brainstorm.md` with no pull request.
- No change to `lets go records`, its rows, or `lets delegate step run`.
  No change to the epic run's relay of a child's questions.
