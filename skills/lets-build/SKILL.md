---
name: lets-build
description: Build one planned change in an OpenSpec project, on the change's branch. Runs openspec-apply-change: contracts first, then failing tests, then the code. Stops when every task is ticked. Use when lets-go runs the build step, or when someone asks to build or carry on building the planned change on the current branch. To start an issue or the next story, use lets-go.
---

# Let's build

Build one planned change, on its branch. This is the build step.
`lets-go` claims the issue and plans it first, and `lets-review-build`
reviews and finishes the change afterward. Run every command below from the
repo root.

Read [Plain language](../lets-shape/references/plain-language.md) before
writing.
Use it for progress and stop messages: name the state, what is unfinished
and the next action.

## Find where you are

1. Find the default branch:
   `gh repo view --json defaultBranchRef --jq .defaultBranchRef.name`.
2. Run `git branch --show-current`.
3. If the branch has a folder `openspec/changes/<branch>/`, read its state:
   `openspec instructions apply --change <branch> --json`.
   If the command fails, or prints no JSON object with a `state`, show
   what it printed, and stop. Do not guess a state or retry.
4. Use the table from top to bottom. Follow the first matching row;
   later rows do not override it:

| The current branch | `state` | Do |
|---|---|---|
| is the default branch | — | Say that `lets-go` starts an issue, and stop. |
| has a change folder | `ready` | When the prompt says `in its contracts round`, [The contracts round](#the-contracts-round). Otherwise, [Apply](#apply). |
| has a change folder | `blocked` | Say that the plan is not finished: run the `lets-plan` skill. Stop. |
| has a change folder | `all_done` | Say that every task is ticked, and that the `lets-review-build` skill finishes the change. Stop. |
| has a change folder | anything else | Show the user the CLI's `instruction`, and stop. When `instruction` is absent or unusable, show the full output instead. |
| has an archived folder whose whole name is `<date>-<branch>` in `openspec/changes/archive/` | — | Say the change is archived, and that its pull request shows whether it is ready. Stop. |
| anything else | — | Say that `lets-plan` plans a claimed change on its branch, and that `lets-go` starts an issue. Stop. |

## Apply

Follow these steps for any prompt that does not say
`in its contracts round`.

1. Run `lets go records <branch>` from the repo root. When it exits
   non-zero, show its stderr, build nothing, and stop.
2. Read the `build-contracts` record in its output. When the record is
   `null`, the branch holds no contracts round of this change. Go to
   step 4: the build runs in this one session, as the apply instruction
   says.
3. When the record is not `null`, a contracts round ran. The record's
   `commit` is the contracts commit, `<commit>` below, and the contracts
   it holds are already committed. Run
   `git diff --quiet <commit> HEAD -- openspec/changes/<branch>/tasks.md`
   to see whether `tasks.md` changed since that commit:
   - **Exit 0, unchanged:** hand off from the contracts round. Your
     first commit that ticks a task also ticks each shared-contracts
     task whose contracts are committed, with its evidence on the same
     line. When `tasks.md` has a `## Deviations Ledger` heading, that
     commit also copies each `- ` line of the `Deviations Ledger:`
     paragraph of the contracts commit's message
     (`git log -1 --format=%B <commit>`) under that heading. When it has
     no such heading, as on `lets-minimal`, add none and copy nothing:
     the notes stay in the contracts commit's message.
   - **Exit 1, changed:** a later commit changed `tasks.md`, such as an
     earlier session's hand-off. Copy no note. Your first commit that
     ticks a task still ticks each shared-contracts task whose contracts
     are committed and that is not yet ticked.
   - **Any other exit:** show its stderr, build nothing, and stop.

   Either way, tick a shared-contracts task only in your first commit
   that ticks a task, never in Phase 1 as the apply instruction says,
   and commit no edit to `tasks.md` before it. When every pending task
   is a shared-contracts task, that commit is a commit of its own.
4. Invoke the `openspec-apply-change` skill for the change `<branch>`.
   The schema's apply instruction builds the change with the
   `lets-verify-contracts` skill: every task's contracts first, then
   every task's failing tests, then the code, task by task. When every
   task is ticked, stop, and say that the `lets-review-build` skill
   finishes the change.

## The contracts round

Follow these steps only when the prompt says `in its contracts round`.
`lets-go` runs this round in a session of its own, before the code
round, for a change whose delta specs add, change or remove a
requirement. It overrides two rules of the apply instruction, for this
round only: the shared-contracts tick in Phase 1, and that a phase that
changes no file makes no commit.

1. Invoke the `openspec-apply-change` skill for the change `<branch>`,
   but do only Phase 1, Constrain, of the `lets-verify-contracts`
   skill, for the pending tasks only. Write no test and no code.
2. In this round, tick no task, not even a shared-contracts task, and
   change nothing under `openspec/changes/<branch>/` or
   `docs/decisions/`. The delta specs are already contracts, and a
   change there changes the plan, which voids this round's record.
3. Make exactly one commit, of its real type. Put
   `Lets-Step: build-contracts` in its trailer block, the message's last
   paragraph, beside the `Co-Authored-By` line from the prompt's
   `## Author` section. When Phase 1 changes no file, make it with
   `git commit --allow-empty`, as `chore:`, with a message that says the
   specs are the only contracts.
4. Put each Deviations Ledger note in that commit's message, never in
   `tasks.md`: a paragraph whose first line is `Deviations Ledger:` and
   whose other lines each start `- `, before the trailer block. The code
   round copies the notes into `tasks.md`.
5. Do not push. Stop with a `done` report whose evidence names the
   commit.

A contracts commit's message, with one note:

```text
feat: add the shared contracts for the records command

Types, signatures and usage text only. No task is ticked.

Deviations Ledger:
- The record type is named StepRecord, as records.ts names the others.

Lets-Step: build-contracts
Co-Authored-By: claude/claude-opus-5-5
```

## Rules

- Build only. Never claim, plan, review or finish a change.
- Never write code or an artifact outside the skills you invoke.
- One change per run.
- When the prompt has an `## Author` section, put its `Co-Authored-By`
  line in the trailer block of every commit this step makes: the
  message's last paragraph, after a blank line, with any other
  trailers. Git reads trailers only from that paragraph, and review
  build reads this one to find the code's model family.
