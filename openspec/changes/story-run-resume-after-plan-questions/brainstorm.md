<!-- Write questions and answers so a reader without the conversation can understand each decision and its source. Keep the confirmation marker exactly as written. -->

## Story

#396 story-run-resume-after-plan-questions — a story run that resumes after the plan step's questions goes on with the plan step.
https://github.com/sidereal-io/lets-spec/issues/396

## Decisions

| # | Question | Answer | Source |
|---|---|---|---|
| D1 | Which fix does #396 use: (a) a resumed child ignores the two rows for its own change folder, (b) a step commits before it reports `needs-input`, and opens the draft pull request when that commit holds `brainstorm.md`, or (c) `lets go records` accepts the two states while plan is not done? | (b). It removes the bad state where it starts, and gives epic #432 one rule for every delegate. (a) keeps uncommitted files and helps only story children. (c) changes the plain walk, and a committed `brainstorm.md` would never get its pull request. | Assumption |
| D2 | What rule says what a step can leave in the worktree when it stops to ask? | When a step ends with `needs-input`, `lets go records <name>` finds no disagreement: no path outside `.workspace/` is uncommitted, and a committed `brainstorm.md` has its draft pull request. One rule for every step, in plain walks and story runs, because they share one step prompt. A plain walk's plan step now commits and opens its draft pull request at its first round of questions. | Assumption |
| D3 | What happens when a step breaks the rule and reports `needs-input` with records that disagree? | The run checks `lets go records <name>` right after the `needs-input` report. When the records disagree, the step's report becomes `failed`, with the rows found. Every child then does the same thing, and the epic run learns which step broke the rule. Scope item 1 reads: an unfinished round can only leave agreeing records; any other round is a failed step, not a resumable one. | Assumption |
| D4 | How does the plan cover the side effect, a draft pull request that holds only the plan commits while the story waits for answers? | Rely on draft state. GitHub does not merge a draft, and only review build marks a `lets-go` pull request ready. The spec states this. No text is added to the pull request. | Assumption |
| D5 | Does this change repair worktrees that `lets` 0.12.0 left in the bad state? | No, only the cause. Such a worktree stops on records disagree, and the workarounds in the #396 packet are the fix by hand. No migration, and no new repair text for the `dirty-tree` row. | Assumption |
| D6 | Which steps does the D2 rule and the D3 check cover? | Every step that runs on a change branch. The shape step has no branch yet, so `lets go records <name>` cannot check it, and its `needs-input` handling stays as it is. A reviewer already writes nothing outside `.workspace/`. | Evidence: skills/lets-go/SKILL.md (*failed, for shape*: "there is no branch yet") |
| D7 | Plan review, round 1: what does a step do with work that would finish it, when it stops to ask? | It discards that work, and does not commit it: `tasks.md` for plan, and for build contracts and test, the edits of the commit with the step's `Lets-Step` trailer. A commit of that work would make `lets go records <name>` show the step as done, and a resumed run would give the answers to the next step. | Assumption |
| D8 | Plan review, round 1: what does the check after a `needs-input` report do when the records show the step as done? | The step has failed, with the reason `the step reported needs-input, but lets go records <name> says it is done`. | Assumption |
| D9 | Plan review, round 1: how does a plan round that stops to ask commit `brainstorm.md`? | As the brainstorm instruction's commit paragraph says: on its own as `docs:`, with the `issue_kind` line in `.openspec.yaml`. A later round opens no second pull request when the branch has one. The schema does not change. | Assumption |
| D10 | Plan review, round 1: what does `lets-go` tell the user when the check finds records that disagree? | The fix for each row, as `skills/lets-go/references/records.md` gives it, and that the fix comes before the next `lets-go` run. | Assumption |

## Changes from the story

- **Scope item 1, reworded.** The packet asks that a resumed child gets to the step that asked "whatever the unfinished round of that step left". After D3, a round can only leave records that agree, so the resumed child walks the step table with no disagreement. A round that leaves anything else ends as `failed`, and is not resumed. The one action for the state is that check, in `lets`-run text that every child follows.
- **Scope item 1, tests.** Both forms are still covered: the tests show that a step's `needs-input` report with a `dirty-tree` entry, and one with a `brainstorm-without-pull-request` entry, each become `failed`.
- **Out of scope, added.** A repair of worktrees that a released `lets` left in the bad state (D5).

Confirmed by user: yes
