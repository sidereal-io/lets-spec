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
   `null`, the branch holds no contracts round of this change: skip
   step 3 and go to step 4. A test step can still have run, as for a
   bug whose fix changes no spec.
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
4. Read the `test` record in the same output, whether or not the
   `build-contracts` record is `null`. When it is `null`, no test step
   ran since the contracts round, or since the plan last changed when
   no contracts round is on record: go to step 5 and build as the apply
   instruction says. When it is not `null`, a test writer
   has committed failing tests for this change. The record's `commit`
   is the test commit, `<test>` below. Read its message with
   `git log -1 --format=%B <test>`, and its full diff with
   `git show --format= <test>`. The diff shows each test, helper and
   fixture it adds or changes, even in a file that also holds the
   project's own.

   The test writer's tests are each test that the message's `Tested:`
   paragraph names, the reproduction of a bug among them, and every
   test, helper and fixture that the test commit adds or changes. A
   line of `Tested:` that starts `- bug`, such as
   `- bug #412: tests/go/records.test.ts "records: a bug with no delta spec"`,
   names a bug's reproduction: a failing test that shows the bug before
   its fix. A wording requirement is one that a `- ` line
   of the message's `No test:` paragraph names with a reason that starts
   `about wording that no test can check`: the test writer found that
   no test can check how it reads. A `No test:` line that starts
   `- bug` names a bug that no automated test can reproduce: fix it as
   the apply instruction says. Any other `No test:` line, such as
   one for a missing contract, names a requirement that still needs a
   test from you. Build with these overrides of the apply instruction:
   - **Phase 2:** write no test for a requirement that the `Tested:`
     paragraph names, or for a wording requirement, and no reproduction
     of a bug that a `- bug` line of that paragraph names. Write failing
     tests, as the apply instruction says, for every other requirement
     that the pending tasks build, such as one that a `No test:` line
     names with another reason. You may add them to the same files as
     the test writer's tests.
   - **Keep their tests:** never change, delete, skip or weaken a test,
     helper or fixture of the test writer's. The apply instruction's
     rule for fixing a mistake in a Phase 2 test applies only to your
     own tests. When one of their tests fails, change the code until
     it passes.
   - **A test you think is wrong:** change nothing in it, and stop with
     a `failed` report whose reason names the test and its file.
   - **Ticks:** match the task's requirements to the `Tested:` lines by
     name.
     - A task that builds a requirement the `Tested:` paragraph names:
       tick it only when, after the task's code, the test writer's
       tests for the requirements the task builds pass, and your own
       tests for its other requirements pass too.
     - A task that builds no requirement the `Tested:` paragraph names,
       such as one that only edits a document for a wording
       requirement: tick it when, after the task's code, its planned
       verify command passes, and your own tests for its requirements,
       if you wrote any, pass too. Give the command as its evidence.
   - **Coverage:** in the requirement-coverage check at the end of each
     task, and in the integration task's check that every requirement
     has a test, skip each wording requirement, and count the test
     writer's tests.
   - **A bug's fix:** fix the bug until its reproduction passes. Tick
     the task that fixes the bug only when the reproduction that its
     `- bug` line names passes, and tick the integration task only when
     every such reproduction passes.
5. Invoke the `openspec-apply-change` skill for the change `<branch>`.
   The schema's apply instruction builds the change with the
   `lets-verify-contracts` skill: every task's contracts first, then
   every task's failing tests, then the code, task by task, with the
   overrides of step 4 when a test step ran. When every task is
   ticked, stop, and say that the `lets-review-build` skill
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
